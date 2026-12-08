# Design

## Context

`/profile` is composed of earlier redesign steps and already follows `design-code.md` except for G1-G3 (proposal, Research). The decisions are in the proposal's Clarifications (items 1-8). `ProfileForm` already has `noValidate` and inline REQUIRED; `PasswordForm` has `<Form>` without `noValidate` and `required` inputs; both forms set `disabled={submitting}` on their fields while sending; `PasswordInput` shows a secondary `Button` with `ui.show` or `ui.hide` in `TextInput`'s adornment slot.

## Goals / Non-Goals

- Goals: focus never on `<body>` after Save or Change password; inline REQUIRED in the password form; a toggle that keeps its width; balanced headings; shots and tests for the changed states.
- Non-goals: see the proposal's "Out of scope".

## Decisions

1. **Focus after a request (decisions 1, 9).** Each form remembers, when the request starts, the focused control if it is one of the form's controls (the field that submitted by Enter, or the submit button), else the submit button: Safari and Firefox on macOS and touch do not focus a clicked button, so `document.activeElement` is `body` at that moment and there is nothing else to remember. The restore is an effect after the commit that runs once `submitting` is false and the fields are enabled again (in `finally` the fields are still disabled and `focus()` does nothing). It is built either in the two forms or by extending `useFieldErrors`, whose `submitActive` already records the control at submit and whose effect already waits for an enabled field; the implementer picks one and says which in the PR. The restore is also skipped when the person moved focus to another control during the request (for example clicked Name while the password change ran): focus stays where the person put it (R5-S8). A pending R17 focus (`useFieldErrors.place`, R17-S3, R17-S8) wins whatever the order of the effects: the restore is skipped when a field error is pending, not decided by a `document.activeElement === body` test, which cannot tell "R17 focus pending" from "nothing pending". The restore is skipped when the remembered element is no longer connected (`isConnected`), after a 401 or a navigation during the request; a click on an empty area during the request leaves `activeElement` on `body`, so the restore takes focus back, which is accepted. After a successful password change the fields are remounted by `key={round}`, so focus goes to the submit button. The fields stay disabled while sending; no change to R13-S4 or `selectArrow.spec.ts`. Chromium drops focus on a disabled control, WebKit keeps it on the disabled element, so the end state is the same and the R5 end-state assertions run on `desktop-chromium`, `phone-chrome` and `phone-safari`; R5-S6 covers the submit with no control focused (forced by the test, not left to the browser, and run on all three projects, plus a Vitest case). `AdminTeachersPage` and the dialogs use the same disabled-while-sending pattern and `useFieldErrors`; they are unchanged by design, and the `useFieldErrors` tests stay green if the hook is extended.
2. **Empty password fields (decisions 2, 10).** `PasswordForm` gets `noValidate`. `useFieldErrors` gets a third key, `repeat`, next to `current` and `next`, so `show()` and the focus can reach the repeat field and `edit('repeat')` clears its error. On submit, before `passwordProblem`, each empty field gets `fieldErrors.REQUIRED` (existing key) through that error state, and nothing is sent. An empty field always shows REQUIRED. REQUIRED and the hints are mutually exclusive by construction: `passwordHints` gives the mismatch hint in the repeat slot only when `repeat` is non-empty, and gives no hint for an empty `next`, so REQUIRED and a hint are never on at once for a field (this is what the engineer's "takes precedence" in proposal 10 amounts to; no code for a precedence is needed); `next` keeps `hint ?? errors.next`. `useFieldErrors.show()` knows only the hook's errors, not the computed hints, so the form itself picks the first field from the top that has an error from either source (the hook's errors or the `passwordHints`) and focuses it, which R6-S5 needs (new "abc" with a hint, repeat empty with REQUIRED: focus on new). Focus goes to the first field from the top (current, new, repeat) that has any error, REQUIRED or a hint (R14-S12): current filled, new too short, repeat empty focuses the new field and the repeat field shows REQUIRED (R6-S5). Without the ordering before `passwordProblem` an empty submit would be silent, because `passwordHints` shows nothing for an empty field. An error clears when that field is edited. The `required` attribute stays on the inputs (it feeds `aria-required`). Login and set-password are untouched (#165).
3. **Toggle width (decisions 7, 11).** The toggle's label switches between `ui.show` and `ui.hide`. The stacked-labels technique of `Button` (both labels in one grid cell, the inactive one `visibility: hidden` and `aria-hidden`), today only in the busy branch, is generalised into a shared `Button` option that reserves the width of the widest label (for example a `reserveLabel` prop holding the other label); `PasswordInput` passes it for the toggle, so the button is as wide as the longer word. No `.toggle` rule in `Field.module.css` (R30-S8). The accessible name stays the `ariaLabel` (`ui.showPassword` or `ui.hidePassword` with the field label). `Button.tsx`, `Button.module.css` and `Button.test.tsx` change (R45-S4); a `Button` without the option renders as before, so R29 stays green. The option is for a button that is never busy (the toggle); the render order in `Button.tsx` stays busy with a `busyLabel` first (`showBusyLabel = busy && busyLabel !== undefined`), then `rowAction`, then the new reserve branch, then plain children. So with `busy` and a `busyLabel` the busy grid wins and is the only one rendered (and `ariaLabel` is dropped, as today); with `busy` and no `busyLabel` the reserve grid still renders, the button is disabled and `aria-busy`, and `ariaLabel` is kept; with `rowAction` the `rowAction` branch wins over the reserve option. `Button.test.tsx` has a line for each. The change is in the shared component, so login and set-password follow. Red-before: by the code the toggle shifts in ru (no min-width on the toggle, `.input` is `flex: 1`), so R45-S1 and R45-S2 are written first and must fail on current main in ru; the measurement is the toggle's `getBoundingClientRect().width` and the input's left edge and width in both states, and "not narrower than its longer word" is compared with an offscreen probe button holding the longer word. The failing run is recorded for the PR.
4. **Heading balance (decision 5).** One `text-wrap: balance;` line in `Title.module.css` `.title` and in `Section.module.css` `.heading`. `TitleBar` renders `Title`, so the phone title bar is covered. Shared CSS: a wrapped heading on any page now breaks evenly; the live check looks at one long Russian h1 on a list page. R46-S2 proves two things: at the natural 360 width a long Russian title has computed `text-wrap-style: balance`, no horizontal scroll and no truncation; and in a heading the test narrows to a width where `text-wrap: wrap` gives a 2-line uneven wrap, the balanced lines have a strictly greater shortest-to-longest ratio than with `text-wrap: wrap`. The narrowing is the test's own setup, not the page.
5. **Column width (decision 4).** Unchanged. The width question was open only in the research.
6. **Buttons (decision 3).** Save and Change password both stay primary (`design-code#Buttons, icons and tooltips/Button roles`: one primary per group); no markup change.

## Existing scenarios and tests this change touches

Unchanged in text, kept green, and re-run:

- `web-profile` R3-S2 (success empties the fields; the test now also sees focus on the button, R5-S4), R3-S3 to R3-S5 (local checks: still no request; their forms are filled so REQUIRED does not apply, `typePasswords`), R3-S6 to R3-S8 and R3-S9 to R3-S11 (messages and the busy and waiting states). R3-S1 and R2-S1 in `e2e/profile.spec.ts`.
- `web-profile` R2-S4 (empty name, the profile form already shows inline REQUIRED), R2-S8, R2-S11.
- `web-client` R13-S4 (select disabled while saving; `e2e/selectArrow.spec.ts`), R14-S12 (focus on the first field with a hint; its test fills the current password; re-checked with the new `repeat` key and in `PasswordHints.test.tsx`), R17-S2, R17-S3, R17-S8 (`ProfilePage.test.tsx` and `useFieldErrors.test.tsx`, focus not overridden), R29-S3 and the other R29 scenarios (busy labels, both buttons; `Button.test.tsx` gains R45-S4) and R29-S7 (login: the busy state moves no focus), R30-S8 (toggle is a `Button` with `aria-pressed`, `Field.test.tsx`, `ruPages.test.tsx`), R15-S6 (Russian fit specs for `/profile`, login and set-password in `e2e/russianFit.spec.ts`), R43 login and set-password layout specs for the toggle row.
- Tests that submit the password form with an empty field, if any, change under R6 (`ProfilePage.test.tsx` was not found to have one; the implementer greps first).
- `Field.test.tsx` and `ruPages.test.tsx` (R30-S8, the toggle) re-run with the new `Button` option.
- Tests that read the heading CSS: `cssRules.test.ts` gains R46-S1.

No existing scenario text is modified.

## Risks / Trade-offs

- G1 restore after a backend field error would steal the R17 focus; guarded by skipping the restore when a field error is pending, whatever the effect order (Decision 1), and covered by R5-S3.
- Browser differences (Chromium blurs a disabled control, WebKit does not, and WebKit does not focus a clicked button): R5 scenarios assert the end state, which is the same in all three; the e2e runs on all three projects and R5-S6 covers the click case.
- `Button` is shared: the reserve option is opt-in and a button without it renders as before (R45-S4).
- `text-wrap: balance` reaches every page with a `Title` or `Section`; low risk, short headings are unchanged.
- Login and set-password keep native bubbles, so the app is briefly inconsistent across pages until #165; accepted.

## Migration Plan

None. No Flyway migration, no dependency, no new i18n key, no new token.

## UI design

### Screens touched

- `/profile` (teacher, student, admin): the profile form and the password form; the headings.
- `/login` and `/set-password`: only the password toggle (shared `PasswordInput`).
- Every page with a `Title` or a `Section` heading: `text-wrap: balance` only.

### Layout (desktop and 360 px)

- Unchanged. Desktop: left-aligned column of 576px (`.page`) beside the rail. 360: title bar with back button and parent line, page padding `--space-block` by `--space-group`, Save and Change password at natural width, toggle 44px high beside the input at `--space-button-gap`. The toggle has one width in both states.

### States per screen (empty, error, loading, disabled, success)

- Empty password fields (changed): three REQUIRED errors under the fields (also in the repeat slot, ahead of the mismatch hint); border, alert icon, message; focus on the first field from the top with an error.
- Saving: unchanged (button disabled with its busy label, other form's button disabled, fields disabled at `--opacity-disabled`).
- Saved or password changed (changed): the success `StatusMessage`; focus is on the control that had it (the field that submitted, Save), else on the submit button, or on "Change password" after a password success.
- Error, loading and the language-list failure: unchanged.

### Copy (i18n keys and text)

- No new key. `fieldErrors.REQUIRED`: en "Please fill this in.", ru «Заполните это поле.» (existing). The toggle keeps `ui.show`, `ui.hide`, `ui.showPassword`, `ui.hidePassword`.

### A11y (focus order, keyboard, aria-*)

- Order unchanged. After a request ends focus is on a named control, never `<body>` (design code, Accessibility, Focus after actions). An empty submit focuses the first field with an error, which reads its REQUIRED description (`aria-invalid`, `aria-describedby`); no error summary takes focus. Statuses stay `role="status"` and `role="alert"` and take no focus. The toggle keeps `aria-pressed` and its name starting with the visible word.

### Components and tokens (reused or new)

- Reused: `Page`, `TitleBar`, `Section`, `Form`, `TextInput`, `PasswordInput`, `Button`, `StatusMessage`, `ButtonRow`, `useFieldErrors`.
- Changed: `Button` (shared reserve-width option, with `Button.module.css`), `PasswordInput` (toggle uses it), `useFieldErrors` (`repeat` key; possibly the focus restore), `Title.module.css` and `Section.module.css` (one declaration each), `PasswordForm` and `ProfileForm` (focus restore, REQUIRED).
- New tokens: none; no existing token needs a change. No new dependency or icon.

### Visual plan per screen and state


Profile page, all roles. Tokens: reuse only; no new token (none fits a gap: G1 is behaviour, G2 reuses `--color-danger-text`, `--border-width-strong`, `--text-small`, G3 is a CSS property).
- Default, desktop (1280; rail + main): primary = h1 "Your profile" (`--text-title` 600); secondary = h2 "About you" and "Password" (`--text-large` 600); tertiary = muted email line, labels 600 base, hints/errors `--text-small`. Layout: column left-aligned beside the rail, fields full column width, 12px under h2 (`--space-group`), fields `--space-block` apart, Save `--space-block` under the last field, sections `--space-section` apart. Density: two stacked forms, no card, no divider; unchanged.
- Default, 360: the title bar (`--color-rail`, back button, parent line "Courses", h1 `--text-large`) replaces the h1; page padding `--space-block` by `--space-group`; same stack; Save/Change password natural width (not full width, R27-S9); toggle word button 44px high beside the input (`--space-button-gap`); Russian labels wrap, no truncation.
- Empty name error (profile form): unchanged: strong danger border, alert icon, `--text-small` message, focus on Name.
- Password form, empty submit (G2, changed): each empty field shows the border, alert icon and `fieldErrors.REQUIRED` below it, no native bubble, focus on Current password; the layout of the field does not move (padding minus one border width, existing rule). Buttons keep `--space-block` below the last message.
- Password live hints: unchanged (R14, R30): first field with a hint focused on a bad submit.
- Saving (busy): button disabled, "Saving…" / "Changing password…", `aria-busy`, width kept; the other form's button disabled and idle-labelled; fields disabled at `--opacity-disabled` (kept, R13-S4).
- Saved / password changed (G1, changed): `StatusMessage` success (check icon, `role=status`) above the button as now; after the request ends focus returns to the control that had it, else to the submit button (outline `--border-width-strong` `--color-focus-ring` at `--focus-offset`), the submit button after a password success.
- Server error banner (danger, `role=alert`) inside the affected form only; language list failed: danger banner plus secondary "Try again" under the select, then Save, 20px apart; unchanged.
- Headings (G3): `text-wrap: balance` on h1 and h2; no size, weight or colour change.
- Admin and student: same page without the Native language select; same states.
- Left out of this plan by name: student/admin 360 and ru; the logout-failure banner state (`FrameBanner`, unchanged); 768 and 1024-1920 widths (live check).

- Toggle (R45): the secondary Show/Hide `Button` is as wide as the longer word in both states (shared reserve-width option); the input keeps its left edge and width.
- Password form after a successful change (G1, changed): fields empty, success `StatusMessage` above the button, focus ring on "Change password".

### Live-check items


- `/profile` teacher, ru, 360: all states (default, empty name error, password empty-submit errors, hints, saved, busy, language list failed, server error); no horizontal scroll; Russian labels, errors and busy labels wrap; reason: phone and ru are not shot.
- `/profile` teacher, en and ru, 768 and 1024: title bar and reading column at the 64rem boundary (`TitleBar` `reading` margins, `@media (40rem <= width < 64rem)`), rail appears at 1024; reason: intermediate widths.
- `/profile` teacher at 1920: column stays left beside the rail; reason: width beyond the shot list.
- `/profile` student and admin (en, ru, 360 and 1280): no Native language select, same forms; reason: roles not shot.
- Keyboard pass, Chrome and Safari (mouse click and touch tap on Save and Change password too, where the button is not focused by the click): Enter in Name, Space on Save, Enter in a password field, success and failure; focus lands as G1 says (Chrome differs from WebKit today); reason: focus behaviour is not visible in a still shot.
- Screen reader (VoiceOver): the empty-password errors are read as field descriptions (no double announcement), "Saved." announced once; reason: not shot.
- Teacher with a 200-character name and a long email at 360 (R1-S5), and time zone "America/Argentina/ComodRivadavia" (R13-S2); reason: overflow extremes.
- A long Russian h1 on one list page after G3 (`text-wrap: balance` is shared); reason: effect outside the profile page.
- Zoom 200% and reduced motion on `/profile`; reason: not shot.

- Toggle on `/profile`, `/login` and `/set-password` in en and ru at 1280 and 360, pressed twice: no shift of the input; first confirm on current main whether it shifts (#247).
- The `design-code.md` rule "one primary per group" with two primary buttons on one page: look at the page at 1280 and 360.

### Shot list

Desktop 1280x800, teacher, en, "after" only, except shots 4 and 5 (ru; shot 4 is 360 wide); no "before" set (the default look does not change and the native bubble cannot be captured). Folder: `frontend/screenshots/ui-profile-page/`.

1. Full screen: `/profile` default (title, email line, both sections, buttons). Reason: the main screen audited against the design code.
2. Full screen: the password form after an empty submit (three REQUIRED errors, focus on Current password). Reason: G2 changes this state's look.
3. Element crop: the profile form after a successful save ("Saved." status, Save with the focus ring). Reason: G1 changes where focus is; the crop shows the ring and the banner.
4. Full screen, 360 wide, ru: `/profile` default. Reason: the one phone and Russian look the issue asks for; other 360 and ru states go to tests and the live check.
5. Element crop, ru (1280): the new password row in both states, toggle "Показать" and toggle "Скрыть", one crop per state. Reason: R45 is a visual requirement and the width change is largest in ru; the two crops show the same input edges.
6. Element crop, en: the password form after a successful change (empty fields, success banner, focus ring on "Change password"). Reason: the new G1 state of that form.

No other shots (student, admin, hints, busy, error states are unchanged).

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#Layout and screens`: "Forms and text pages (profile, not found) use `--content-width`"; "At 360 every page fits without horizontal scroll"; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ... not by truncating"; narrow page padding `--space-block` vertical by `--space-group` horizontal.
- `design-code.md#Components/Fields`: "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart"; "The password toggle is the word Show/Hide"; "An input row (input + button) uses `--space-button-gap`"; select: native, inset chevron `--icon-size`.
- `design-code.md#States`: "Error: an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner."; "Loading: the button is disabled, its label becomes the progressive form, `aria-busy="true"`, and its minimum width is kept"; "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`; `outline: none` is never used."; "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute."
- `design-code.md#Components/Banner`: tone fill and text, padding `--space-group`, `--radius`, icon at `--icon-size`, no shadow; error banners `role="alert"`, success and neutral `role="status"`; icon aligned to the first text line.
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Primary: accent fill, on-accent text; one primary per group"; height `--control-height`, padding `0 var(--space-group)`, weight 600; form buttons keep their text (no icon).
- `design-code.md#Space and shape`: "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons ...)"; "Parents lay children out with `gap`; components do not carry outer margins"; "A card is not wrapped around everything"; shadow on overlays only.
- `design-code.md#Type`: "Page title: `--text-title`, weight 600, `--line-height-tight`"; "`--text-large` 600: ... section headings (h2)"; "Labels are 600 at base size. Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`"; "Never below `--text-small`".
- `design-code.md#Accessibility`: "Error banners `role="alert"`, success and neutral `role="status"`"; "Focus after actions ... When the pressed control disappears, focus moves to a named target, never `<body>`; a view change focuses the new view's heading"; "Contrast: every text and control pair in Colour meets WCAG 2.2 AA".
- `design-code.md#Copy and languages`: neutral, sentence case, second person, no apologies; ru: formal «вы», infinitive buttons («Сохранить»), noun busy labels («Сохранение…», «Смена пароля…»), toggle name «Показать: {{label}}» starting with the visible word, labels not shortened ("a long Russian label wraps").
- `design-code.md#Components/Page header` and `#Rail and phone tab bar`: phone title bar (`--color-rail`, at least `--topbar-height`, h1 `--text-large` 600, wraps, back icon button, muted parent line); wide has no top bar.
- `project-rules.md` base rules and C3, C8, C10, C12, C18: tokens only, pages set no `className`, personal-data fields carry autocomplete tokens (`name`, `current-password`, `new-password`), focus on error follows web-client R14-S12 and R17-S3, no 44px rule.
- `critique-rubric.md#Forms and multi-step flows`: personas Jordan, Sam, Casey; heuristics 1 (system status), 5 (error prevention), 9 (errors next to the source).
- `visual-criteria.md` sections 1, 2, 5, 6: one primary per screen reading first, no touching, shared left edges, steady layout across empty, loading and error states.
- `accessibility-patterns.md#Error handling`: the focus moves once, to the field, which reads its description; no error summary takes the focus after it.
