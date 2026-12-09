# Design: teacher's student list

## Context

The backend serves the teacher's students already (student-enrolment R1, R2, R12, R13, R15). The page copies the admin teachers page (web-admin-teachers R1-R3) for a teacher: a header with count and action, a `DataTable`, an add dialog with the language select, and the issued-link follow row. Flyway migrations: none. New dependencies: none.

## Decisions

- Route `/teacher/students`, guarded by `RequireRole` for TEACHER like `/teacher`. In `Rail`, a role item takes its own match: Courses is current on `/teacher` exactly and on `/teacher/courses/*`; Students on `/teacher/students` and below. Exactly one role item is current (R36-S3).
- Rail items for the teacher: Courses, Students (`people` icon, `rail.students`), then Profile. The phone tab bar's `grid-template-columns` follows the item count (a CSS custom property or a `data-` count set by `Rail.tsx`, no raw width): 3 for the teacher, 2 for the admin and the student.
- `api/teacherStudents.ts` follows `api/adminTeachers.ts`: `listStudents`, `addStudent({name, email, timeZone, nativeLanguage})` returning `{id, setPasswordLink}`, `issueResetLink(id)` returning `{link}`. It reuses `api/client.ts` (CSRF, 401 flow).
- The page follows `AdminTeachersPage`: the just-added student is kept first until a reload; one issued link at a time; the same focus rules for Close. The load error uses `ErrorWithRetry` with `students.loadFailed` (not the raw API message), as the Courses page does.
- The `issuedLink.note` text is role-neutral and shared with the admin page ("your session").
- 409 `ALREADY_ENROLLED` and `STUDENT_EXISTS` have new `errors.*` keys and, like `EMAIL_TAKEN`, are shown as a form banner (`role="alert"`) because `useFieldErrors.place` handles only the 400 field array. The messages do not mention a join link, which has no UI yet.
- The list has no `hasPassword`, so there is no status column and one neutral row action serves a first link and a reset (student-enrolment R12-S4). The 201 of an assignment of an existing passwordless student looks like a new student's (R1-S15), so the page shows no special message; the refreshed list shows the stored details.
- ru "Just added" is its own key, `students.justAdded` «Только что добавлен» (masculine for «ученик»); `adminTeachers.justAdded` stays feminine.

## UI design

### Screens touched

- New: `/teacher/students` (the Students page) and its "Add student" dialog.
- Changed: the rail and the phone tab bar (a second teacher item, tab-bar columns by item count); the issued-link note (also on `/admin`).
- Docs: `.agents/design/design-code.md` "Components/Rail and phone tab bar" (Students is added now; Courses and Students are current by their own routes).

### Layout

Desktop (1280):

```
+------+--------------------------------------------------------+
| rail | Students  2                            [+ Add student] |
|      |--------------------------------------------------------|
|Courses| Name / email      | Native language | Time zone | Act. |
|[Stud.]| Anna Smith [Just added]  English     Europe/Berlin  ...|
|Profile|   [ Link for Anna Smith  [read-only field]  Copy Close ]|
|      | Boris Ivanov      | Russian         | Europe/Moscow | link Password reset link |
+------+--------------------------------------------------------+
```

- `Page layout="full"`, `PageHeader` with `phoneTitleBar`: h1 "Students" with the muted count, the primary "Add student" (icon `plus`) on the right; below 64rem the count and the action sit under the title bar. The table is `DataTable` shape `primary-secondary-secondary-fit`: Name with the email under it, Native language, Time zone, Actions. Content is capped at `--list-width`; rows reach the main edge.
- Phone (360): rows are blocks: name, the email below it with the time zone on the same line, the language beside the name (end-top), the action on its own line; dividers edge to edge; the fixed tab bar has three equal items. In Russian at a main width of 72rem or less the action goes under the name (R40 rule of the data table).
- Dialog: `Dialog` + `Form` + `DialogActions`, one column, fields `--space-block` apart: Name, Email, Time zone (native `Select`), Native language (`LanguageSelect` with the hint under it). `--dialog-width`; footer right-aligned, stacked when narrow.

### States per screen

- List, loading: plain text "Loading…" (existing loading text), no count; "Add student" usable.
- List, empty: the empty sentence and the header's "Add student"; count 0; no table.
- List, error: alert banner with `students.loadFailed` and secondary "Try again"; the last list stays on a failed refresh (R1-S5).
- Dialog, empty: language empty at `languages.choose`, time zone the browser's zone; the hint visible.
- Dialog, error: field error (danger border, alert icon, text under the field, `aria-invalid`, `aria-describedby`; hint stays in the description) or the form banner for 409 and generic errors; the language-list failure is `ErrorWithRetry` in the form.
- Dialog, busy: submit shows "Adding…" with `aria-busy="true"` and a kept minimum width; Cancel disabled; Escape ignored.
- Success: the dialog closes and focus returns to the "Add student" button (the opener rule); the new row first with the "Just added" badge and the link row after it, reached by Tab after the new row's "Password reset link" button. After a row action succeeds, focus stays on that row's action button and the next Tab reaches the link row's Copy (decision 19).
- Row action busy: "Creating link…" on that button, every row action disabled.

### Copy (i18n keys and text; the engineer reviews it at the spec gate)

| Key | en | ru |
|---|---|---|
| `rail.students` | Students | Ученики |
| `students.add` | Add student | Добавить ученика |
| `students.table` (table name) | Students | Ученики |
| `students.columns.name` | Name | Имя |
| `students.columns.nativeLanguage` | Native language | Родной язык |
| `students.columns.timeZone` | Time zone | Часовой пояс |
| `students.columns.actions` | Actions | Действия |
| `students.empty` | No students yet. Use the button above to add the first one. | Учеников пока нет. Добавьте первого с помощью кнопки выше. |
| `students.loadFailed` | The students could not be loaded. | Не удалось загрузить учеников. |
| `students.justAdded` | Just added | Только что добавлен |
| `students.create.title` | Add a student | Добавление ученика |
| `students.create.submit` | Add student | Добавить ученика |
| `students.create.submitting` | Adding… | Добавление… |
| `students.create.name` / `.email` / `.timeZone` / `.nativeLanguage` | Name / Email / Time zone / Native language | Имя / Электронная почта / Часовой пояс / Родной язык |
| `students.create.languageHint` | If the student's language is not listed, choose the language they understand best, usually English. | Если языка ученика нет в списке, выберите язык, который он понимает лучше всего, обычно английский. |
| `students.resetLink.label` | Password reset link | Ссылка для сброса пароля |
| `students.resetLink.aria` | Password reset link: {{name}} | Ссылка для сброса пароля: {{name}} |
| `students.resetLink.busy` | Creating link… | Создание ссылки… |
| `errors.ALREADY_ENROLLED` | This student is already in your list. | Этот ученик уже есть в вашем списке. |
| `errors.STUDENT_EXISTS` | A student with this email already has a password or another teacher, so you cannot add them here. | Ученик с этой электронной почтой уже имеет пароль или другого учителя, поэтому добавить его здесь нельзя. |
| `issuedLink.note` (changed) | You can see this link only now. It works once, within 7 days, and replaces any earlier unused link. Do not open it in this browser, or your session will end. | Вы увидите эту ссылку только сейчас. Она действует один раз, в течение 7 дней, и заменяет любую предыдущую неиспользованную ссылку. Не открывайте её в этом браузере, иначе ваш сеанс завершится. |

Existing keys reused: `languages.choose`, `languages.required`, the loading text, Cancel, `errors.EMAIL_TAKEN`, `errors.NOT_FOUND`, `errors.TARGET_ACCOUNT_DEACTIVATED`, `issuedLink.*`. The ru `issuedLink.note` changes only «ваш сеанс администратора» to «ваш сеанс». The admin's `adminTeachers.*` keys stay.

### A11y

- Rail: one `aria-current="page"` among the role items and Profile (R36-S3). Tab order: page controls, Courses, Students, Profile.
- Dialog: native `<dialog>`; first focus on Name (the head close button is skipped); Tab order Name, Email, Time zone, Native language, Cancel, Add student; Escape closes and focus returns to "Add student" (guard on open/isConnected, not a flag). Field errors keep focus on the topmost invalid field; the hint is the select's `aria-describedby` with the error.
- Row action accessible name "Password reset link: {{name}}" starts with the visible text (WCAG 2.5.3). The table has explicit ARIA roles; the link row is outside the count and the table's data rows' semantics as in the admin page.
- Banners: errors `role="alert"`, "Copied." `role="status"`.

### Components and tokens

Reused as is: `PageHeader`, `DataTable` (+ `follow`), `IssuedLink`, `Dialog`, `Form`, `DialogActions`, `TextInput`, `Select`, `LanguageSelect`, `StatusBadge`, `ErrorWithRetry`, `useSubmit`, `useRefocusAfterError`, `useFieldErrors`, `timeZoneOptions`/`defaultTimeZone`, icons `people`, `link`, `plus`, `check`. Adapted: `Rail.tsx` (second teacher item, own match per item), `Rail.module.css` (`.tabBar` columns by item count). New components: none. New tokens: none.

### Visual plan

Students page, wide (1280), loaded
- Hierarchy: primary = "Add student" accent button; secondary = h1 "Students" + count; student names (600 via the table) then email/language/time zone muted; tertiary = column headers (`--text-small` muted 600).
- Tokens: all existing (`--color-surface`/`--color-divider` rows, `--color-surface-sunken` hover, `--space-page`, `--list-width`, `--list-gutter`, `--text-title`, `--text-small`, `--color-text-muted`). New: none.
- Layout: rail left with Courses, Students (current: white tab + 3px accent bar), Profile; header row (title, count, action right); table edge to edge, content capped at `--list-width`; columns name 2 : language 1 : time zone 1 : actions fit.
- Density: same as admin teachers; no status column.
Students page, phone (360)
- Title bar with h1 and, below it, count + "Add student"; rows are blocks: name, then email with time zone on the second line, language beside the name (end-top), actions on their own line; dividers edge to edge; fixed tab bar with 3 equal items (Courses, Students, Profile), current one has the top 3px bar.
- Tokens: existing (`--tabbar-height`, `--space-group`, `--space-block`). New: none.
Add student dialog (wide and phone)
- Primary = "Add student" submit (accent), secondary = "Cancel"; title h2 `--text-large`; four fields `--space-block` apart; hint `--text-small` muted under Native language; `--dialog-width` (28rem), at 360 `100% - 2 * --space-group`; footer right-aligned, stacked in a column when narrow. Tokens existing.
- Native language starts at "Choose a language"; time zone shows the browser zone (decision 12).
Dialog, error states
- Field error: `--border-width-strong` danger border, alert icon, danger text `--text-small` under the field (`languages.required` / REQUIRED / INVALID_FORMAT); focus on the first/topmost invalid field (web-client R14-S12, R17-S3). 409: danger banner (`role="alert"`) above the buttons, values kept, focus on the Name field (`useRefocusAfterError` given the Name input's ref, as CourseDialogs/LessonDialogs give their first field). Language list failed: `ErrorWithRetry` in the form, no request on submit.
Dialog, busy
- Submit shows "Adding…", `aria-busy`, disabled with min width kept; Cancel disabled; Escape ignored while pending.
After add / after reset link
- New row first with neutral "Just added" badge (check icon) after the name; below it the link row (`grid-column: 2 / -2`, surface box with divider edge, `--content-width`): label "Link for {{name}}", read-only field `--color-surface-sunken`, note muted, "Copy" primary + "Close" secondary; "Copied." success status below. Reset link: no badge, same link row under that student; the row's button shows the busy label while the request runs and all row buttons are disabled.
Empty
- h1 + count "0" (shown only when loaded, as admin), the sentence plus the header's "Add student" as the action (C14); no table.
Loading / load error
- "Loading…" text in the page body; error: danger banner + secondary "Try again", the header action stays usable; a failed refresh keeps the last list (admin R1-S8 model).
Left out by name: Students page at 1920 (same as admin, left-aligned), the ru 72rem actions-under-name layout (covered by the DataTable rule), the session-ended 401 flow (existing frame behaviour).

### Live-check items

- `/teacher/students`, teacher, en and ru, 360 px: rows with a long name, a 40-character email and a long time zone (`America/Argentina/ComodRivadavia`); no horizontal scroll; language beside the name, time zone on the email line; reason: phone is not shot.
- `/teacher`, `/teacher/students`, teacher, ru 360: tab bar with three items «Курсы» «Ученики» «Профиль» fits on one row, one `aria-current` only, content not covered; at 320 px too.
- `/teacher/students`, teacher, ru 1280 and 1100 px: row actions (24-character «Ссылка для сброса пароля») under the name at main width <= 72rem; reason: language not shot.
- Add dialog, teacher, en/ru, 360: hint wraps, native select and time zone select show inset arrows, footer buttons stacked, keyboard on a phone does not hide the focused field; ru hint length.
- Add dialog, keyboard-only and a screen reader (VoiceOver): Tab order Name, Email, Time zone, Native language, Cancel, Add student (close button skipped at open); Escape closes and focus returns to "Add student"; field-error focus goes to the topmost invalid field; the hint is read with the select.
- After add and after reset link at 360 en/ru: the link row wraps, Copy/Close stack or sit side by side without touching; Close returns focus to the issuing button (or "Add student"); after add, focus is on "Add student", and after a row action it stays on that row's button.
- 409 `STUDENT_EXISTS` / `ALREADY_ENROLLED` / `EMAIL_TAKEN` banners in ru (long) in the dialog at 360 and 1280.
- Empty list and load-error with retry, teacher, en/ru, 360; a list of 50 students scrolls without the tab bar covering the last row's actions.
- 200% zoom and `prefers-reduced-motion` pass on the dialog; Windows high-contrast for the native selects.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- Direction: "Status is never colour alone: success, neutral and danger always carry an icon and a word." "No dead space: data tables ... reach the edge of the main area" (`design-code.md#Direction`).
- Tokens only; no raw colours/px; pages import no CSS and set no `className`; sentence case; neutral second-person copy; buttons never touch fields or each other (`project-rules.md` Base rules, C1, C2, C3, C10).
- Type: page title `--text-title` 600; count beside it muted; `--text-small` for hints, table headers, badges; never below it; labels 600 at base size (`design-code.md#Type`).
- Space: `--space-adjacent` inside a thing, `--space-block` between fields, `--space-section` between sections; parents lay out with `gap` (`design-code.md#Space and shape`).
- States: "Loading (a request in flight): the button is disabled, its label becomes the progressive form ... `aria-busy="true"`, and its minimum width is kept. Page loading is the text "Loading…" ... no spinner or skeleton." "Error: an input gets a `--border-width-strong` `--color-danger-text` border, an alert icon ... `aria-invalid` and `aria-describedby`. A form-level error is a banner." "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets" (`design-code.md#States`).
- Fields: "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart." Select is native with an inset chevron. Optional fields get "(optional)"; required are not marked (`design-code.md#Components/Fields`).
- Dialog: native `<dialog>`, `min(var(--dialog-width), 100% - 2 * var(--space-group))`; foot buttons right-aligned, stacked when narrow; "First focus skips the head close button and goes to the first field" (`design-code.md#Components/Dialog`).
- Banner: error `role="alert"`, success/neutral `role="status"` (`design-code.md#Components/Banner`).
- Page header: "title and the count (muted) on the left, the page action on the right ... Below `64rem` the action sits under the title bar next to the count" (`design-code.md#Components/Page header`).
- Data table: explicit ARIA roles; columns "name with the email under it, status badge, time zone, row actions"; wide = one grid, rows reach the main edge, content capped at `--list-width`; narrow = blocks with the header visually hidden; "Issued link and 'Just added'": link in its own row after the student's row, spanning all columns, no divider between; "Just added" is a neutral badge with `check` after the name (`design-code.md#Components/Data table`).
- Row actions: "icon + word at every width, in `--text-small`, icon muted"; Russian actions go under the name when the main container is 72rem or less (`design-code.md#Buttons, icons and tooltips/Button roles`).
- Rail: "A role's item stays current on its sub-routes ... matched by prefix"; items `--rail-item-height`, icon above a `--text-small` label; current = white surface + 3px accent bar + weight 600 + accent icon + `aria-current="page"`; narrow = fixed bottom tab bar, marker on its top edge; Students (teacher) added by #35 (`design-code.md#Components/Rail and phone tab bar`).
- Copy: Russian rail labels «Ученики»; glossary «ученик», «родной язык», «часовой пояс»; buttons are infinitives, busy labels nouns («Добавление…»); no «пожалуйста»; ё always; action labels at most 24 characters; text wraps, never truncated (`design-code.md#Copy and languages`).
- Accessibility: "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element"; "a view change focuses the new view's heading"; field error keeps focus on that field (web-client R17); sticky bars reserve their height (`design-code.md#Accessibility`; `project-rules.md` C12).
- Icon buttons / row labels: accessible name starts with the visible text (WCAG 2.5.3) (`design-code.md#Buttons, icons and tooltips/Tooltips and icon-only buttons`).
- Forms: labels above, never placeholder as label, one column; empty states "say what goes here and offer the action" (`refactoring-ui-patterns.md#Form design`, `#Empty states`).
- Checklist: native `<button>`/`<select>`; `…` for ellipsis; no key handlers on buttons; submit enabled until request starts (`checklist.md#Forms`, C7).
- Touch/targets: controls `--control-height`; floor 24 CSS px (C9, C18).

### Shot list

Desktop 1280x800, teacher account, en (phone, ru and other widths not shot).
Full screens:
1. `/teacher/students` with 5-6 students (mixed languages and time zones): the main screen, rail with Students current, header, table.
2. `/teacher/students` right after adding: "Just added" first row with the link row open and "Copied." (the success state of the main flow, covers the follow row).
3. Add student dialog open, native language empty with the hint visible (the new form, hierarchy, field order).
4. Add student dialog with errors (native language REQUIRED + one 409 banner shown in a second shot only if the banner and a field error cannot be shown together; otherwise one shot): states of the form.
Crops:
5. Rail crop on `/teacher/students` (three items, Students current) and a "before" crop of the rail on `/teacher` from `main` (the look of the rail changes: one more item).
6. Empty state crop (header + sentence, no table).
7. Load error crop (banner + "Try again").
8. Row crop with the reset-link link row open under an existing student (no badge) and the row's busy label state ("Creating link…") as a second crop.
9. Add student dialog crop in the busy state ("Adding…", Cancel disabled): the busy label and kept minimum width.
10. Add student dialog crop with the language-list-failed state (`ErrorWithRetry` in the form).
Reason for each is the state it proves; shots 9 and 10 are element crops of states of the changed dialog (the source allows crops for states); the full screens stay at 4. No more shots unless a written reason is added.

## Risks

- Both rail items current if the Courses match stays a prefix: covered by R36-S3.
- A third tab-bar item with two columns wraps and doubles the bar: covered by R36-S2.
- Browser autofill into the student's Name and Email (no token set): a teacher's own email is caught by `EMAIL_TAKEN`, the name is not; accepted by decision 17.
