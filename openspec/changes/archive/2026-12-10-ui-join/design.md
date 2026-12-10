# Design: join link, teacher's panel and public join page

## Context

The backend serves the join link and the join already (student-enrolment R8 to R11). This change adds the two screens that use it: the teacher's "Join link" panel on `/teacher/students` (R4 of `web-teacher-students`) and the public page `/join` (R7 and R8 of `web-auth`), with the join-form part of #144. Flyway migrations: none. New dependencies: none.

## Decisions

- API: `api/joinLink.ts` holds `getJoinLink`, `createJoinLink` (both `{link, expiresAt}`, both null when none), `turnOffJoinLink` (204), `previewJoinLink(token)` (`{teacherName}`) and `joinWithToken(...)`, all through `api/client.ts` (CSRF, 401 flow). A 429 is an `ApiError` with code `RATE_LIMITED`; `messageForCode` finds the new `errors.RATE_LIMITED` text. `expiresAt` is an ISO instant, formatted with `Intl.DateTimeFormat(resolvedLanguage, {dateStyle: 'long', timeStyle: 'short'})` in the browser's time zone (no time zone option, decision 21; the `en` output is for example "December 17, 2026 at 3:05 PM" and a test compares with the formatter's own output).
- `AuthProvider` gets `joinWithLink`: it posts the join, then loads `/me` and sets the user (the join returns only an id), so the same function serves the visitor (201) and the signed-in student (200). When `/me` fails after the join answered, the auth status becomes `error` (the account and session exist): `JoinPage` shows the startup error with "Try again" (`retry`), never the join form; `JoinPage` keeps a "joined" marker in state, set before the join request (state, not a ref: the render reads it, and the lint rule `react-hooks/refs` forbids reading a ref in render), so the user change that follows the answer neither shows the signed-in student view nor sends a second preview, and after a successful retry it navigates to `/student` with the one-time status (R7-S1, R7-S16); the marker lives only in `JoinPage` memory and is not kept across reloads (after a reload the signed-in student view, R8-S1, appears). The XSRF cookie of a visitor's first `/me` is needed by the preview, so `JoinPage` waits until the auth status is not `loading` before it asks for the preview.
- `/join` is a route inside the `PublicFrame` layout route in `App.tsx` with no guard: `AnonymousOnly` would send a signed-in person away, and the page must serve them. The page reads the token with the existing fragment parser and does NOT remove the fragment (decision 12; `SetPasswordPage` removes it, `JoinPage` does not). A page state machine: `waiting` (auth loading), `error` (the session check failed: startup error and "Try again", R7-S15), `noToken` (checked before the role: a visitor gets the "Sign in" link, a signed-in person the cabinet link, R7-S3), `checking`, `invalid`, `checkFailed`, `form` (visitor), `student` (signed in student with no teacher), `staff`, with `refused` results (`alreadyEnrolled`, `studentExists`) after a press. A signed-in teacher or admin sends no preview.
- A student with no teacher joins only on the press. The page cannot know whether a signed-in student has a teacher (`/me` has no such field), so every signed-in student sees the button. After a 409 the button is replaced (no retry of a refused action) and focus moves to the heading (`tabIndex=-1`).
- Success navigates to `/student` with a one-time navigation state `{joined: teacherName}`. `CabinetPage` copies it into its own state in a `useState` initialiser (so React strict mode's second render does not lose it) and replaces the history entry without it, so a reload or a return by the Back button does not show the status again.
- `IssuedLink` is generalised, its existing look and tests unchanged: `onClose` optional (no Close button without it), `note` and `label` given by the owner (the existing one-time note stays the default for the password links), an `actions` slot after Copy. The join panel passes its own label, expiry note, no Close and the Replace and Turn off buttons. One new `src/ui` component, `Panel` (decision 27): the same box as `IssuedLink` (a `<section>` with surface fill, `--color-divider` edge, `--radius`, `--space-group` padding, at most `--content-width`) for the panel states with no link in it (loading, load error, no link); its optional `reserve` text keeps the height of the state that follows, so nothing below the panel jumps. `design-code.md` "Components/Data table" has a `Panel` entry in its issued-link bullet.
- Panel state lives in `StudentsPage` (or a small component it owns): closed on arrival, loads on each opening, one request in flight at a time, all panel buttons and the header toggle disabled while one runs (closing the panel mid-request would drop the answer and a reopening would send a GET beside the POST; the `busyRef` pattern of `StudentsPage` row actions, R4-S13). Turn off uses `Dialog` with the safe choice first (the Deactivate dialog is the model), stays open on failure, and on success focus goes to "Create link". After "Create link" focus goes to the link field and a success status announces the new link (decision 20; the button that was pressed is gone).
- The join form reuses `SetPasswordPage`'s structure, `passwordRules`/`passwordHints`, `PasswordInput`, `LanguageSelect` (with its hint prop and `languages.required`), the time zone `Select` and `timeZoneOptions`/`defaultTimeZone`, `useFieldErrors` and `useSubmit`. `EMAIL_TAKEN`, 429 and other join errors are a form-level banner because `useFieldErrors.place` handles only the 400 field list.
- The join page has its own message keys for `ALREADY_ENROLLED` and `STUDENT_EXISTS` (the existing `errors.*` texts are written for the teacher). `LINK_INVALID` keeps its existing text.
- Tests: Vitest per page state with a mocked client, Playwright for the frame, focus, 360 and keyboard cases, and an e2e helper in `frontend/e2e/accounts.ts` style that makes a teacher with a join link. New frame tests are not appended at the end of `frontend/src/frame.test.tsx`; new i18n keys are not placed between `adminTeachers` and `profile` (both avoid merge conflicts with PR #328).
- `web-client` R20 is modified in the delta (decision 19): the band select also shows on `/join` for a signed-in person, because the page has no Profile menu; R20-S1 and R20-S3 get the join cases and R43-S8 the signed-in clause.
- `web-client` R27 is modified in the delta (decision 25): the full-width button variant is also used by the join page's submit and its "Join {teacher}" button, so R27-S9 names `JoinPage` among its users, as the slice 3 test in `frontend/src/styles/cssRules.test.ts` asserts, and the requirement's last sentence reads "only by a submit of the public pages (R43) and "Join {teacher}"" instead of naming only login and set-password (kept no longer than the current text, which `openspec validate --strict` requires of a MODIFIED requirement over 500 characters). "Full width" in `[web-auth/R7-S5]` ("the submit button is full width") means this full-width variant of `web-client` R27: full width below 64rem, natural width from 64rem (R27-S9); the approved scenario text stays (decision 29). With it the change has 6 requirements: `web-teacher-students` R4, `web-auth` R7 and R8, `web-client` R43, R20 and R27.
- `web-client` R36 is untouched; R36-S27 (the public pages that have no rail) gets the join page in a follow-up after #328 merges.

## UI design

### Screens touched

- Changed: `/teacher/students` (a "Join link" header button and an inline panel under the header, a Turn off dialog).
- New: `/join` (public, in the `PublicFrame`), in states checking, no token, invalid, check failed, visitor form, signed-in student, student refused, teacher or admin.
- Changed: the student cabinet (`/student`) shows a one-time "You joined {teacher}." status; the generalised `IssuedLink` is used by the password-link row, `/admin` and the new panel.
- Docs, all in task 1.5: `.agents/design/design-code.md` Icons (`link` also names the teacher's "Join link" button), Components/Page header (a quiet button beside the primary action), Components/Data table (the issued-link box note and the inline panel; the `Panel` entry of decision 27 is in place, written after task 1.5), Components/Login and set-password (the join page, and the signed-in language-select exception on `/join`).

### Layout

`/teacher/students`, desktop (1280), panel open with a link:

```
+------+----------------------------------------------------------------+
| rail | Students  3                        [link Join link] [+ Add student] |
|      |----------------------------------------------------------------|
|      | +------------------------------------------------------------+ |
|      | | Join link                                                  | |
|      | | [ https://.../join#token=...                    (read-only)] | |
|      | | Works until December 17, 2026 at 3:05 PM. Anyone with the link | |
|      | | can sign up as your student. A replacement stops this link. | |
|      | | [Copy]  [Replace link]  [Turn off]                          | |
|      | | Copied.                                                     | |
|      | +------------------------------------------------------------+ |
|      | Name / email         | Native language | Time zone | Actions   |
|      | ...                                                            |
+------+----------------------------------------------------------------+
```

- `PageHeader` action is a `ButtonRow`: quiet "Join link" with the `link` icon, then the primary "Add student". Below 64rem the count and both buttons sit under the title bar (PageHeader rule) and wrap at 360. The panel is a box in `PageContent` under the header (surface fill, `--color-divider` edge, `--radius`, `--space-group` padding, at most `--content-width`), full width inside the gutters at 360; the link field scrolls inside itself, the buttons wrap.

`/join`, desktop (1280), visitor form:

```
+----------------------------------------------------------------+
| teachdash                                        [globe English v] |   (band)
+----------------------------------------------------------------+
            Join your teacher
            Create an account to join Мария.
            Name            [______________________]
            Email           [______________________]
            Time zone       [Europe/Berlin       v ]
            Native language [Choose a language   v ]
            If your language is not listed, choose the one you
            understand best, usually English.
            Password        [______________] [Show]
            Repeat password [______________] [Show]
            [      Create account and join       ]
            Already have an account? Sign in
```

- `Page layout="form"`: the `--form-width` column centred, top `--login-top-offset` under the band (`--space-section` below 40rem). Fields `--space-block` apart, labels above, one primary button in the full-width variant: full width below 64rem (R27-S9), natural width from 64rem (at 1280, as in the drawing above, the button has its natural width; the drawn bracket is not to scale). "Full width" in `[web-auth/R7-S5]` means this variant (decision 29). Form banners sit inside the form above the submit; in the form-less states (invalid, no token, staff, refused) they are direct children of `Page`. The submit may be below the fold at 1280x800 (estimate); the page scrolls (R43-S4 accepts it).
- Signed-in student: title, muted "You are signed in as Anna." and a primary "Join Мария" in the full-width variant (full width below 64rem (R27-S9), natural width from 64rem). Student refused: banner then "Go to your cabinet" link. Teacher or admin: neutral banner and the cabinet link.

### States per screen

Teacher panel:

- Closed: only the header button, `aria-expanded="false"`.
- Open, loading: "Loading…" in muted text, panel height kept to the no-link state so nothing jumps.
- Open, load error: `ErrorWithRetry` (danger banner + secondary "Try again").
- Open, no link: muted text and one primary "Create link".
- Open, link: field, expiry note, Copy (primary), Replace link and Turn off (secondary); "Copied." or the manual-copy status below the buttons.
- Busy: the pressed button shows its busy label, every panel button and the header toggle are disabled and keep their width.
- After create: success status "The join link is created." and focus on the link field.
- After replace: success status "The link was replaced. The previous link no longer works."; after turn off: neutral status "The join link is turned off."; cleared on the next action.
- Action error: danger `StatusMessage` in the panel, buttons enabled, focus on the pressed button.
- Turn off dialog: title, one muted paragraph, "Keep link" (secondary, first, focused) then danger "Turn off link"; stays open on error; Escape and Keep disabled while the request runs.

Join page:

- Waiting for auth or checking: title and "Loading…" muted, layout space kept.
- Startup error (the session check failed, or `/me` failed after a successful join): title and `ErrorWithRetry` with `startup.error`, no form.
- No token: title and the "link is incomplete" message, no form; a visitor gets the "Sign in" link, a signed-in person the "Go to your cabinet" link.
- Invalid (410 on preview or join): title, danger banner `errors.LINK_INVALID`, muted "Sign in" link (a signed-in student gets the cabinet link instead).
- Check failed (network, 5xx, 429): `ErrorWithRetry` with the mapped message.
- Visitor form: fields as in R7-S5; field errors under fields (danger border, icon, text, `aria-invalid`, `aria-describedby`), focus on the topmost; form banners (EMAIL_TAKEN with "Sign in" link, 429, generic) above the submit; submit busy "Creating account…".
- Signed-in student: button "Join {teacher}", busy "Joining…"; a failed join shows a danger alert above the button.
- Refused: neutral banner (`ALREADY_ENROLLED`) or danger banner (`STUDENT_EXISTS`) with the cabinet link, focus on h1.
- Teacher or admin: neutral banner and the cabinet link.
- Language list failed: the select's own `languages.loadFailed` error with "Try again" in the form; while loading the select shows its first option.
- Success: `/student` with a neutral status under the title.

### Copy (i18n keys and text; the engineer reviews it at the spec gate)

| Key | en | ru |
|---|---|---|
| `students.joinLink.open` | Join link | Ссылка для присоединения |
| `students.joinLink.label` | Join link | Ссылка для присоединения |
| `students.joinLink.create` / `.creating` | Create link / Creating… | Создать ссылку / Создание… |
| `students.joinLink.replace` / `.replacing` | Replace link / Replacing… | Заменить ссылку / Замена… |
| `students.joinLink.turnOff` / `.turningOff` | Turn off / Turning off… | Отключить / Отключение… |
| `students.joinLink.none` | You have no active join link. Create one and send it to students, so they can sign up with you. | Активной ссылки для присоединения нет. Создайте её и отправьте ученикам, чтобы они зарегистрировались у вас. |
| `students.joinLink.note` | Works until {{date}}. Anyone with the link can sign up as your student. A replacement stops this link. | Действует до {{date}}. Любой, у кого есть ссылка, может зарегистрироваться как ваш ученик. Замена отключает эту ссылку. |
| `students.joinLink.replaced` | The link was replaced. The previous link no longer works. | Ссылка заменена. Предыдущая ссылка больше не работает. |
| `students.joinLink.off` | The join link is turned off. | Ссылка для присоединения отключена. |
| `students.joinLink.confirm.title` | Turn off the join link? | Отключить ссылку для присоединения? |
| `students.joinLink.confirm.body` | Nobody can join with it any more. Students already in your list stay. You can create a new link at any time. | По ней больше нельзя присоединиться. Ученики из вашего списка остаются. Новую ссылку можно создать в любое время. |
| `students.joinLink.confirm.keep` / `.confirm.submit` | Keep link / Turn off link | Оставить ссылку / Отключить ссылку |
| `students.joinLink.created` | The join link is created. | Ссылка для присоединения создана. |
| `students.joinLink.loadFailed` | The join link could not be loaded. | Не удалось загрузить ссылку для присоединения. |
| `join.title` | Join your teacher | Присоединение к учителю |
| `join.intro` | Create an account to join {{teacher}}. | Создайте учётную запись, чтобы присоединиться к учителю: {{teacher}}. |
| `join.name`, `join.email`, `join.timeZone`, `join.nativeLanguage`, `join.password`, `join.confirm` | Name, Email, Time zone, Native language, Password, Repeat the password | Имя, Электронная почта, Часовой пояс, Родной язык, Пароль, Повторите пароль |
| `join.languageHint` | If your language is not listed, choose the one you understand best, usually English. | Если вашего языка нет в списке, выберите язык, который вы понимаете лучше всего, обычно английский. |
| `join.submit` / `.submitting` | Create account and join / Creating account… | Создать учётную запись и присоединиться / Создание учётной записи… |
| `join.haveAccount` | Already have an account? | Уже есть учётная запись? |
| `join.signIn` | Sign in | Войти |
| `join.emailTaken` | An account with this email already exists. Sign in, then open this link again to join {{teacher}}, or use another email. | Учётная запись с этой электронной почтой уже существует. Войдите, затем откройте эту ссылку снова, чтобы присоединиться к учителю: {{teacher}}, или укажите другую почту. |
| `join.linkIncomplete` | This link is incomplete. Ask your teacher for a new link. | Ссылка неполная. Попросите учителя прислать новую. |
| `join.signedInAs` | You are signed in as {{name}}. | Вы вошли как: {{name}}. |
| `join.joinButton` / `.joining` | Join {{teacher}} / Joining… | Присоединиться к учителю: {{teacher}} / Присоединение… |
| `join.alreadyEnrolled` | You are already a student of {{teacher}}. | Вы уже ученик учителя: {{teacher}}. |
| `join.studentExists` | You already have a teacher. A student can have only one teacher, so you cannot join another. | У вас уже есть учитель. У ученика может быть только один учитель, поэтому присоединиться к другому нельзя. |
| `join.staff` | Teacher and administrator accounts cannot join a teacher. To join as a student, log out in your cabinet and open the link again. | Учителя и администраторы не могут присоединяться к учителю. Чтобы присоединиться как ученик, выйдите из системы в кабинете и откройте ссылку снова. |
| `join.cabinet` | Go to your cabinet | Перейти в кабинет |
| `join.joined` | You joined {{teacher}}. | Вы присоединились к учителю: {{teacher}}. |
| `errors.RATE_LIMITED` | Too many requests. Try again in a few minutes. | Слишком много запросов. Попробуйте через несколько минут. |

The dialog's busy label is `students.joinLink.turningOff`. Existing keys reused: `startup.error`, `languages.loadFailed`, `issuedLink.copy`, `issuedLink.copied`, `issuedLink.copyByHand`, `languages.required`, `languages.choose`, `errors.LINK_INVALID`, the loading text, `errors.generic`, `login.*`/`setPassword.*` password hints. Copy follows `design-code.md` "Copy and languages": the UI says "Sign in" (not "log in"), ru formal «вы», infinitive buttons, nouns for busy labels, names after a colon.

### A11y

- Header button: `aria-expanded` and `aria-controls` (the panel's id); Tab order: Join link, Add student, then the panel (field, Copy, Replace link, Turn off) when open. The field has a visible label. Statuses are `role="status"`, errors `role="alert"`, so each is announced once.
- Turn off dialog: native `<dialog>`, first focus on "Keep link", Escape closes and returns focus to "Turn off" (guard on open/isConnected, not a flag). After a confirmed turn off the opener is gone: focus goes to "Create link". After Create focus goes to the link field (its label and value are read) and the status "The join link is created." is announced (decision 20). The header toggle is disabled while a panel request runs.
- Join page: h1 constant with `tabIndex=-1`; after a refused join (409) focus moves to the h1; after a failed field check focus goes to the topmost field with a message; after `EMAIL_TAKEN` to the email field, which gets `aria-invalid="true"` and `aria-describedby` naming the banner, so the message is read with the field. The language select of the band is the first tab stop. Autocomplete: `name`, `email`, `new-password` on both password fields; none on the time zone and the language; email `spellCheck={false}`.
- Banners: danger `role="alert"`, neutral and success `role="status"`; inside the form above the submit in the form states, direct children of `Page` in the form-less states.
- The one-time "You joined" status on the cabinet is present on mount, so a screen reader may not announce it as a live region; focus goes to the h1 (R36-S9) and the status is the next text in reading order. Accepted: it is not relied on as an announcement.

### Components and tokens

Reused as is: `PageHeader`, `ButtonRow`, `Button`, `Dialog`, `DialogActions`, `StatusMessage`, `ErrorWithRetry`, `TextLink`, `Text`, `Title`, `Page`, `Form`, `PublicFrame`, `TextInput`, `PasswordInput`, `Select`, `LanguageSelect`, `useFieldErrors`, `useSubmit`, `timeZoneOptions`, `defaultTimeZone`, `passwordRules`, icon `link`. Adapted: `IssuedLink` (optional Close, own note and label, actions slot; look unchanged), `CabinetPage` (one-time status), `StudentsPage` (header action, panel), `AuthProvider` (`joinWithLink`). New components: `Panel` in `src/ui` (decision 27), the issued-link box for the join panel's loading, load error and no-link states, with an optional reserved height; built from existing tokens only. New tokens: none (no new token, to avoid a conflict with PR #328's token list).

### Visual plan

Screen 1. `/teacher/students`, join link (teacher, 1280 and 360)
- *Collapsed (default).* Header: title + count left, `ButtonRow` right: quiet "Join link" (icon `link`, `aria-expanded=false`) then primary "Add student" (the one primary). Table unchanged. Tertiary: the quiet button; primary: Add student; density as today.
- *Open, loading.* Panel box (surface fill, `--color-divider` edge, `--radius`, `--space-group` padding, max `--content-width`) in `PageContent`; "Loading…" text in `--color-text-muted`; panel height reserved to the no-link state so nothing jumps.
- *Open, load error.* `ErrorWithRetry` (danger banner + secondary "Try again") in the panel.
- *Open, no link.* Muted `Text` (what it is, what to do) + primary "Create link". One primary, nothing else.
- *Open, link active.* Hierarchy: 1 the link field (sunken fill, `--color-control-border`, read-only) with label "Join link" 600; 2 primary "Copy"; 3 secondary "Replace link", secondary "Turn off" (`--space-button-gap`, wrap at 360); 4 muted note with expiry. Panel gap `--space-inline` as IssuedLink.
- *Copied / replaced / turned off.* Success `StatusMessage` under the buttons ("Copied.", "The link was replaced…") or neutral for off; `role=status`; cleared on the next action.
- *Busy.* Pressed button shows its busy label, all panel buttons disabled (`--opacity-disabled`), widths kept.
- *Action error.* Danger `StatusMessage` in the panel, buttons re-enabled, focus stays on the pressed button.
- *Turn off dialog.* `Dialog` `--dialog-width`: title, one muted paragraph, foot "Keep link" (secondary, first, focused) then danger "Turn off link"; stacked on narrow. After success: panel shows no-link state, focus on "Create link".
- *360.* Title bar + count + both header buttons wrap under the title (`PageHeader` rule); panel full width inside `--space-group` gutters; link field scrolls inside; buttons wrap, labels never shortened (ru longer).
- *Phone ru.* Same; "Заменить ссылку", "Отключить" may take two lines.

Screen 2. `/join#token=...` (public, 1280 and 360)
- *Frame.* `PublicFrame` band; `Page layout="form"`: `--form-width` column centred, top `--login-top-offset` (`--space-section` under 40rem). h1 `--text-title`, constant. Primary = submit / Join; secondary = h1; tertiary = muted lines and the sign-in link.
- *Checking.* h1 + "Loading…" muted text in the form space.
- *Invalid / failure.* h1 + danger banner (no form) + muted "Sign in" `TextLink`; failure/429 on preview: `ErrorWithRetry`.
- *Visitor form.* h1, muted intro with the teacher's name, 6 fields (`--space-block` apart; hint under language in `--text-small` muted), primary submit in the full-width variant (full width below 64rem (R27-S9), natural width from 64rem), muted "Already have an account? Sign in" below (`Text` + `TextLink`, accent link). Banners (EMAIL_TAKEN, 429, generic) above the submit inside the form.
- *Visitor, busy / field errors.* Busy label, fields kept; per-field danger border + icon + message, focus on the topmost.
- *Signed-in student, no teacher.* h1, muted "You are signed in as X.", primary "Join <teacher>" in the full-width variant (full width below 64rem (R27-S9), natural width from 64rem; wraps if long); no form.
- *Student refused.* Join button replaced by the banner (neutral for already enrolled, danger for another teacher) + `TextLink` "Go to your cabinet"; focus on h1.
- *Teacher/admin.* h1 + neutral banner + `TextLink` "Go to your cabinet" (decision 5); no form, no Log out, no preview call.
- *360.* Same column at screen width minus `--space-group` each side; band select drops under the wordmark at 320; long time zone names stay inside the select; long teacher names wrap (`Text wrap`).
- *Density.* Same as login/set-password: same gaps, no card around the form (`design-code.md#Space and shape`).

Left out of the plan by name: dark mode (out of scope), a "just replaced" highlight on the link (not proposed).

Changes to the researcher's plan, by the engineer's decisions: the teacher/admin state has the cabinet link and no "Log out" (decision 5); the repeat-password field stays (decision 11); the `/student` landing message is accepted (decision 13), shown as shot 5.

### Live-check items

| # | Route, account, locale | State | Why not a shot |
|---|---|---|---|
| 1 | `/teacher/students`, teacher, en and ru, 360 | header with both buttons, panel open with link, no-link, confirm dialog | phone width is not shot |
| 2 | `/join#token=...`, anonymous, en and ru, 360 | visitor form fully scrolled, submit reachable, hint wraps, no horizontal scroll | phone width |
| 3 | `/join#token=...`, anonymous, ru, 1280 | visitor form and "Присоединение к учителю" title, Russian wrap of submit and hint | other locale |
| 4 | `/join#token=...`, student with a teacher (same, other), en | after Join: neutral and danger banner, focus on h1 | many states, only main ones shot |
| 5 | `/join#token=...`, teacher then admin, en | message, cabinet link, no Log out, no preview request (network panel) | role variants |
| 6 | `/join#token=...`, anonymous, en | 429 on preview and on join (limit lowered in the local stack), values kept | needs a stack with a low limit |
| 7 | `/teacher/students`, teacher, ru, 1280 and 64rem to 72rem | expiry note «Действует до 17 декабря 2026 г. в 15:05» (browser zone), header buttons do not wrap into the title | date locale, width band |
| 8 | `/join` with a very long teacher name and long time zone, 360 | wraps, no overflow | extreme content |
| 9 | `/teacher/students`, teacher, en, keyboard | Tab: Join link, Add student, panel (field, Copy, Replace, Turn off); Escape in dialog returns focus; after Turn off focus on Create link; VoiceOver announces statuses once | keyboard and AT pass |
| 10 | Copy in Safari/WebKit, `manual` fallback | clipboard denied: field selected, neutral message | browser-specific |
| 11 | `/join#token=...`, reload, back/forward | the token survives (decision 12) | behaviour |
| 12 | `/student` after a join, en and ru, 1280 and 360 | the one-time status under the title, gone on return and reload, focus on the h1 | changed screen, one state |
| 13 | `/teacher/students`, teacher, en, held and stubbed answers | panel loading (height kept), busy button, header toggle disabled, "turned off" and manual-copy statuses, action error | needs held or stubbed requests |
| 14 | `/join#token=...`, anonymous, en, stubbed answers | no token, startup error, check failed, visitor busy, language list failed with "Try again" | needs stubs |
| 15 | `/admin` and the password-link row on `/teacher/students`, en | `IssuedLink` after the generalisation: label, one-time note, Close, Copy unchanged | regression of a shared component |
| 16 | `/join#token=...`, signed-in student, en and ru | the band select is shown and works | R20 clause |
| 17 | `/teacher/students`, teacher, en, 1280 | header "Join link" hover, pressed and focus ring, expanded look | interaction states of the unchanged quiet `Button` |
| 18 | `/join`, en | signed-in person without a token (cabinet link), invalid link for a signed-in student (cabinet link), generic join error banner (stub 500), time zone and language selects open inside the column | role variants of shot states, a stub, native popups drawn outside the page |
| 19 | `/join`, slice 4 additions | student with no teacher, en and ru, 360: "Join {teacher}" full width, wraps, busy "Joining…"/«Присоединение…», stub 429 for the alert above the button, button enabled again; student with this or another teacher, ru: banners wrap, focus on h1; teacher and admin, ru, 360: staff banner and cabinet link, no request; Profile menu language on `/student` and `/admin` with Enter and Space returns focus to Profile | phone width, other locale, stubs, keyboard |

Item 11 answers decision 12: the token survives reload and back/forward.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- Precedence: "the change's spec > design code > `project-rules.md` > `visual-criteria.md` > vendored sources" (`index.md#Precedence`).
- Tokens only, no raw colours/px, a font is one `var(...)`, pages import no CSS and set no `className`, no inline styles in `.tsx` (`project-rules.md#Base rules`). A new token only when none fits (C3).
- "A box is a surface fill plus a divider; a card is not wrapped around everything." "Shadow only on overlays: dialog, tooltip, menu, picker." (`design-code.md#Space and shape`)
- Buttons: "Primary: accent fill... one primary per group." "Danger: ... only for the destructive confirmation inside a dialog." "Create and page-level quiet actions are icon + word in text colour." "Form buttons, primary buttons, dialog footer buttons ... keep their text." (`design-code.md#Buttons, icons and tooltips/Button roles`)
- Icon meanings are fixed; `link` is an admin row action; a change that alters a design-code behaviour updates the file (`design-code.md#Buttons, icons and tooltips/Icons`; `index.md#Precedence`).
- Fields: "label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart." Select is native with an inset chevron. "Optional fields get "(optional)"" is deferred (#165). (`design-code.md#Components/Fields`)
- States: "Loading: the button is disabled, its label becomes the progressive form, `aria-busy="true"`, and its minimum width is kept." "Page loading is the text "Loading…" in the page body, with the layout space kept." "Error: ... `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner." "Empty: text that says what is missing and ... a `src/ui/` action." (`design-code.md#States`)
- Banner: "Error banners are `role="alert"`; success and neutral banners are `role="status"`." (`design-code.md#Components/Banner`)
- Dialog: "The safe choice comes first. First focus ... goes to the first field, or to the safe choice when there are no fields." Closing returns focus to the opener unless the confirmed action removed it; then a named target, "never `<body>`". (`design-code.md#Components/Dialog`, `#Accessibility`)
- Public frame: "A band at the top (`--color-rail`, `--topbar-height`...): the wordmark ... and the language select... The form is centred, `--form-width` wide, with its top at `--login-top-offset`... labelled fields, one primary button, the help line muted." (`design-code.md#Components/Login and set-password`; `web-client` R43)
- Language select: signed-in pages offer the interface language in the Profile menu; `/join` has no Profile menu and keeps the band select for a signed-in person (decision 19; `web-client` R20; updated in `design-code.md#Components/Login and set-password`).
- Layout: "At 360 every page fits without horizontal scroll." "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ... not by truncating." Page header: title + count left, action right; below `64rem` the action sits under the title bar. (`design-code.md#Layout and screens`, `#Components/Page header`)
- Disclosure: "`aria-expanded` and `aria-controls` on every disclosure." (`design-code.md#Accessibility`)
- Focus: `:focus-visible` outline always; "a view change focuses the new view's heading" (h1 `tabindex="-1"`); focus on a failed submit goes to the topmost field with a message, no error summary (`design-code.md#States`, `#Accessibility`; `web-client` R14-S12, R17-S3; C12).
- Copy: "neutral, sentence case, second person, no apologies"; an error says what happened and how to fix it; ru: formal «вы», infinitive buttons, nouns for busy labels, names after a colon, no «пожалуйста», `…`, ё, no truncation (`design-code.md#Copy and languages`; C1, C10, C11).
- Forms: personal-data fields get autocomplete tokens, never turned off; never block paste; labels above inputs; placeholders never the only label (C8; `checklist.md#Forms`; `refactoring-ui-patterns.md#Form design`).
- Target size: controls `--control-height`; 44x44 does not apply (C9, C18). Landing and hero patterns do not apply (C19).
- Hierarchy: "one clearly primary element per screen"; space inside a group smaller than between groups; body lines under about 80 characters (`visual-criteria.md#1. Hierarchy`, `#2. Spacing scale`, `#3. Type scale`).
- Distill: "One primary action, few secondary actions, everything else tertiary or hidden." "Hide complexity behind clear entry points." (`visual-passes.md#Distill`)
- Working memory: up to 4 options at a decision point (`critique-rubric.md#The working memory rule`).
- Destructive actions need a confirmation dialog or undo window (`checklist.md#Navigation & State`).
- Dates through `Intl.DateTimeFormat` (`checklist.md#Locale & i18n`).

### Shot list

Desktop 1280x800, en (phone, ru and other widths are in the live-check list).

Full screens (5):
1. `students-join-link-open-en.png`: teacher with 3 students, panel open with an active link (the changed main screen).
2. `join-visitor-form-en.png`: anonymous, empty visitor form, viewport only (submit may be below the fold; see Risks).
3. `join-student-en.png`: signed-in student with no teacher, "Join <teacher>" button.
4. `join-invalid-en.png`: unknown token, danger banner and sign-in link.
5. `student-joined-en.png`: `/student` right after a join, with the one-time status.
Before shot (look changes): `before/students-list-en-1280.png` (header gains a button); one only.
Crops (element, each a changed-component state):
- `students-join-link-none-en` (panel, no link); `students-join-link-replaced-en` (panel with success status); `students-join-link-turnoff-dialog-en` (dialog); `students-join-link-error-en` (panel load error, stubbed response, named as such).
- `students-join-link-off-en` (panel after turn off, neutral status); `students-password-link-en` (the password-link row, regression of the generalised `IssuedLink`);
- `students-join-link-created-en` (panel after "Create link": success status "The join link is created." and the focus ring on the link field) and `students-join-link-copied-en` (panel after Copy: "Copied." status; Chromium needs the clipboard permission). Reason: each is a new status placement of the generalised `IssuedLink` (the copy status, then the owner's status), reachable with the real backend.
- `join-no-token-en` (incomplete-link message); `join-visitor-errors-en` (form with the field errors only, focus on the topmost field with a message; a stubbed 400 whose entered values match the messages, for example a name of spaces that passes the browser's `required` check, named as a stub, unless the implementer reaches it with the real backend); `join-visitor-email-taken-en` (the extra crop for the `EMAIL_TAKEN` banner with its "Sign in" link and the marked email field; reason: a new submit clears the field errors, so the field errors and this banner cannot be on screen together); `join-student-already-enrolled-en`, `join-student-exists-en` (the two 409 results); `join-staff-en` (teacher message).
Not shot, unreachable without a stub, a held request or a low limit: 429 states, checking and loading states, busy states, startup error, check failed, language list failed, manual-copy status. Listed in the live check (items 13 and 14).

Reason for each: the changed main screen (1), the new public form (2), the signed-in state (3) and the invalid state (4); the cabinet status (5) is a changed screen; each crop is one state of a changed or generalised component. No more shots unless a written reason is added.

## Risks

- The visitor form is long: at 1280x800 the submit lands below the fold (estimate, not measured); R43-S4 already accepts scrolling.
- "Replace link" has no confirmation: a teacher who presses it only to copy the link silently stops every link already sent. Mitigation: the note beside the buttons, the secondary variant and the status after.
- A person who has an account must sign in and then open the link again; there is no return address until the follow-up issue.
- The token stays in the address bar and the browser history (decision 12); it is a shared invite, never sent in a request line or Referer.
- One IP shared by a school can hit 429 on the preview for many students at once (R11 limits per IP); the general message only, for now.
- A signed-in person on `/join` sees the band's language select; decided (decision 19): R20 is modified to allow it.
- A join that worked while the following `/me` failed leaves an account and a session; the page shows the startup error and the retry opens `/student` (R7-S16).
