# Design: assigned students on the course page

## Context

The backend serves the feature already (course-assignment R1-R3, lesson-access R3). The change is frontend only: one API module, a section and two dialogs on `CoursePage`, i18n. Flyway migrations: none. New dependencies: none (every part exists in `src/ui`). The frontend only hides UI; the backend 404 and 403 stay the guard (constitution §3, §8).

## Decisions

- `api/courseStudents.ts`: `listCourseStudents(id)` for `GET /api/teacher/courses/{id}/students` (unpaginated, `Array.isArray` check, a non-array is a load error), `assignStudent(courseId, studentId)` for `PUT` and `unassignStudent(courseId, studentId)` for `DELETE`; both return 204 with no body, so the client updates the list locally (assign: re-`GET` the course students so the new row has its `assignedAt` and its name order; unassign: remove the row, decision 16). All through `apiRequest` (CSRF header, web-client R4; translated errors, web-client R5; 401 goes through the session-ended flow of web-auth R6).
- The students request is separate, with its own state (decision 21, D16): it starts after the course and the lessons have answered and does not join their `Promise.allSettled`, so the lessons table and "Add lesson" are shown while the students load. A 404 on it gives the not-found state even though the lessons were shown a moment before, and also over an open lesson dialog or a running lesson move: the page is replaced at once, the dialog goes, the late lesson answer is ignored, focus goes to the `h1` as in the lessons' not-found path (R1-S5, decisions 15 and 26); any other failure is the section's own `ErrorWithRetry` and does not touch the lessons. The section renders only when the course and the lessons have loaded (decision 17), so web-content-structure R5-S3 and R5-S5 stay true.
- The students load once on mount and on their own "Try again". The lesson reloads after a move or a delete (`onMove`, `onDeleted`, `onDeleteGone`) do not request the students: the section's rows and status stay as they are (R1-S19).
- One lock: the lessons and the students share the page's `actionLock` ref. A students dialog never opens while a lesson move or delete runs, and a lesson action is ignored while a lesson request runs; after an assign `PUT` answers 204 the dialog stays open and the lock stays held until the re-`GET` settles (R1-S18); the buttons are not disabled.
- The assign dialog keeps a request sequence (the `loadSeq` pattern of the page): closing the dialog or reopening it makes an older student-list answer change nothing and show no error, and the assigned-ids set is taken from the page's rows when the dialog opens (R1-S12).
- Assign: after the `PUT` answers 204 the re-`GET` of the course students can fail. The dialog stays open with "Assign" busy and the lock stays held until the re-`GET` settles (decision 25); then a 500 closes the dialog and shows the section's load error with "Try again" (no success status; the assignment is not lost); a 404 is the not-found state (R1-S7).
- The assigned date: `new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long' })` in the browser zone, as `JoinLinkPanel` does (decision 22, D17); tests fix the zone to UTC.
- Picker data: `listStudents()` (already loads every page, 100 per request, deduped) when the dialog opens, minus the assigned ids on the client (decision 12). No server search, no pager. Several requests per open past 100 students are accepted; about tens of students per teacher is the product figure.
- Same-name students: the select label is "Name (email)" only for a name that occurs more than once (decision 18); the table tells them apart by the date line. A repeated name keeps the same accessible name "Unassign: Zed" (accepted; the table row order is stable).
- `PUT` 404 is ambiguous (the student is gone or the course is gone): reload the dialog's list, call `getCourse`; a second 404 for the course closes the dialog and opens the not-found state, as `onCreateNotFound` does (decision 19).
- The dialogs reuse `Dialog`, `Form`, `Select`, `StatusMessage`, `useSubmit`, `useFieldErrors` and the `DeleteLessonDialog` pattern (`keep` ref as initial focus, `useRefocusAfterError`, 404 to `onGone`).
- Two live regions (the lessons status and the students status) never show at once: starting any action clears the other (R1-S19).
- Technical notes: Chrome closes a `<dialog>` on a second Escape, so the guard is `dialog.open || !dialog.isConnected`, never a flag (StrictMode runs effects twice); a native `<select>` in WebKit logs two CSP errors that web-client R8-S1 already ignores exactly, so the CSP is not loosened; the global 401 handler can end the session under an open dialog, so the login page replaces the app and no dialog stays (R1-S20).

## Notes for the next phase's orchestrator

- The final screenshot set covers every state of "UI design" below, taken with one capture method; take working shots early, after the main UI slice; after each fix compare by pixel diff.
- When a reviewer proposes a fix, quote it verbatim in the decision and in the fix brief (do not paraphrase the mechanism).
- Focus and keyboard rules are walked case by case ("A11y" below), never bundled.
- Task 3.1 edits `.agents/design/design-code.md` on purpose (proposal decision 14).

## UI design

### Screens touched

- Changed: `/teacher/courses/:courseId` (a "Students" section under the lessons table).
- New: the assign dialog and the unassign confirmation dialog (both native `<dialog>` through `src/ui/Dialog`).
- Unchanged: the lessons table, the page header and "Add lesson".
- Docs: `.agents/design/design-code.md` (task 3.1).

### Layout

Desktop (64rem and wider, main area) and 360 px share one column: the lessons table, `--space-section`, the `h2` "Students" (`--text-large`, 600), the quiet button "Assign student" (plus icon) on its own line under the `h2`, the status line `--space-block` above the table (with no table: between the button and the empty text), then the `DataTable` edge to edge with the `primary-fit` shape (Name with the muted date line, Actions with a muted word button "Unassign"). At 360 each row is a block: the name, the date line, then "Unassign" on its own line. In Russian, with the main container 72rem or less, the single «Открепить» button sits under the name: the written `primary-fit` rule applies as it is, with no change of the shape (decision 24, D19); with a wider container it sits beside the name.

```
 Course title                                  [+ Add lesson]
 ------------------------------------------------------------
  1  Greetings                       Rename  Up  Down  Delete
  2  At the market                   Rename  Up  Down  Delete
 ------------------------------------------------------------
 Students                                      (h2, space-section above)
 [+ Assign student]                            (quiet button)
 (ok) Boris Ivanov is assigned to this course. (status)
 ------------------------------------------------------------
  Anna Smith                                          Unassign
  Assigned December 1, 2026
 ------------------------------------------------------------
  Boris Ivanov                                        Unassign
  Assigned December 3, 2026
 ------------------------------------------------------------
```

Dialogs: `--dialog-width` clamped to the viewport minus `--space-group` each side; the assign dialog is title, label, select, foot (Cancel, Assign), stacked with Cancel first on narrow; the confirmation is title, text, foot (Keep student, Unassign student).

### States per screen

- Section loading: the lessons table and "Add lesson" are already shown; the `h2` and "Loading…" in the body, the button's height reserved so nothing jumps when it arrives; no button, no table.
- Section empty: the `h2`, the button, the plain text (R1-S3); no table.
- Section load error: the `h2` and `ErrorWithRetry` (danger banner `role="alert"`, secondary "Try again", `--space-block` apart), no button, no table (R1-S4). A 404 is the page not-found state (R1-S5).
- Success: a success `StatusMessage` (`role="status"`, check icon) above the table (with no table: between the button and the empty text), cleared when the next press opens a dialog or a lesson action starts; "no longer assigned" is a danger banner (`role="alert"`) in the same place.
- Assign dialog: loading ("Loading…", Cancel only active, Assign disabled), ready, load error (`ErrorWithRetry`), no students (neutral banner, link, "Close"), all assigned (neutral banner, "Close"), field error (R1-S8), busy ("Assigning…", `aria-busy`, width kept; Cancel and the close control disabled; Escape inert), generic and gone banners (R1-S9, R1-S11); in the `assign-dialog-error-en.png` crop the generic failure banner shows with the same component as the gone banner.
- Unassign dialog: ready, busy ("Unassigning…", Keep and the close control disabled), failure banner (R1-S13, S16).
- Disabled: only the busy dialogs' buttons; the row buttons are never disabled (presses are ignored while any lessons or students request runs, R1-S18).

### Copy (i18n keys and text)

Neutral tone, second person, `ru` formal «вы» (decisions 3, 11). The wording is the researcher's; the keys and tone are fixed, small rewording is allowed.

| key | en | ru |
|---|---|---|
| title | Students | Ученики |
| assign | Assign student | Прикрепить ученика |
| tableLabel | Assigned students | Прикреплённые ученики |
| columns.name / actions | Name / Actions | Имя / Действия |
| assignedOn | Assigned {{date}} | Дата прикрепления: {{date}} |
| empty | No students assigned yet. Use the button above to assign the first one. | Ученики пока не прикреплены. Прикрепите первого кнопкой выше. |
| loadFailed | The assigned students could not be loaded. | Не удалось загрузить прикреплённых учеников. |
| assignDialog.title | Assign a student | Прикрепление ученика |
| assignDialog.field / placeholder | Student / Choose a student… | Ученик / Выберите ученика… |
| assignDialog.required | Choose a student. | Выберите ученика. |
| assignDialog.submit / submitting / cancel | Assign / Assigning… / Cancel | Прикрепить / Прикрепление… / Отмена |
| assignDialog.none + link | You have no students yet. Add a student on the Students page first. + Go to students | Учеников пока нет. Сначала добавьте ученика на странице «Ученики». + К списку учеников |
| assignDialog.allAssigned + close | All your students are already assigned to this course. + Close | Все ваши ученики уже прикреплены к этому курсу. + Закрыть |
| assignDialog.loadFailed / gone | Your students could not be loaded. / This student no longer exists. The list has been updated. | Не удалось загрузить список учеников. / Этого ученика больше нет. Список обновлён. |
| unassign.action / actionFor | Unassign / Unassign: {{name}} | Открепить / Открепить: {{name}} |
| unassign.title / body | Unassign {{name}}? / The student no longer sees the course, and the lessons opened for them are closed. Assigning the course again starts with all lessons closed. | Открепить ученика: {{name}}? / Ученик больше не видит курс, а открытые для него уроки закрываются. После повторного прикрепления все уроки закрыты. |
| unassign.keep / confirm / confirming | Keep student / Unassign student / Unassigning… | Оставить ученика / Открепить ученика / Открепление… |
| assigned / unassigned (status) | {{name}} is assigned to this course. / {{name}} is unassigned from this course. | Ученик прикреплён к курсу: {{name}}. / Ученик откреплён от курса: {{name}}. |
| errors.notAssigned | This student is no longer assigned. The list has been updated. | Этот ученик уже не прикреплён. Список обновлён. |

`{{date}}` is `Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long' })`: for 2026-12-01T10:00:00Z in UTC, "December 1, 2026" and "1 декабря 2026 г." (decision 22, D17; ru line decision 23, D18). Russian name stays in the base case through a colon form (`design-code.md#Copy and languages`). The busy labels end with a single «…» and are nouns (Прикрепление…, Открепление…). The spec-writer may reword; the keys and tone are the point.

Existing keys reused: `ui.loading`, `ui.tryAgain`, `ui.closeDialog`, `rail.students`, the generic error keys.

### A11y

Focus walks, one case at a time (sources: `design-code.md#Accessibility` focus after actions; web-client R14-S12 for a field error):

- Open "Assign student" (Enter or click): the dialog opens; first focus goes to the select when the list is ready, else to Cancel (the safe choice; there is no field yet). When the list arrives: if focus is on Cancel it moves to the select (ready), or to "Close" (none and all-assigned states: "Close" is the one element, not the link); if the teacher has moved focus elsewhere it stays.
- "Try again" in the dialog's load error: it is busy and keeps focus while pending; after a success focus moves to the select (ready), or to "Close" (none, all-assigned); after another failure it stays on "Try again". Tab order: Close icon button, select, Cancel, Assign (the existing Dialog). Escape closes, focus goes back to "Assign student".
- Submit with nothing chosen: no request, "Choose a student." under the select, focus on the select, `aria-invalid` and `aria-describedby`.
- Submit succeeds: the dialog closes, focus returns to "Assign student" (opener), the status "Anna Smith is assigned to this course." (`role="status"`) shows above the table, the new row is in name order.
- Submit fails (not 404): banner `role="alert"` in the dialog, the dialog stays, the choice stays, focus goes to the "Assign" button that was pressed (as `useRefocusAfterError` does).
- Submit succeeds but the re-`GET` fails (500): the dialog closes, the section shows its load error, focus goes to its "Try again"; with 404 the not-found state takes the `h1`.
- Submit 404 (student gone): banner "This student no longer exists. The list has been updated.", the select is reloaded and cleared, focus on the select; a course check opens the page's not-found state if the course is gone, with the h1 taking focus; if the course check fails with 500, the generic error banner shows, the choice is cleared, no gone message, focus on "Assign".
- While submitting: "Assign" disabled, "Assigning…", `aria-busy`, "Cancel" and Close disabled, Escape does nothing (`busy`); same as lessons R7-S9.
- Press "Unassign: Anna Smith": the dialog opens with focus on "Keep student"; Escape or "Keep student" closes it with no request and focus returns to that row's Unassign button.
- Confirm succeeds: the row goes at once, status "Anna Smith is unassigned from this course."; focus goes to the next row's "Unassign", else the previous row's, else "Assign student" (never `<body>`; the same order as R7-S8).
- Confirm fails (not 404): the banner in the dialog, the dialog stays, focus on the "Unassign student" button that was pressed.
- Confirm 404 (already unassigned or student removed): the dialog closes, the row goes, alert "This student is no longer assigned. The list has been updated.", focus as above.
- Presses while a request runs are ignored through the page's one `actionLock` ref shared by the lessons and the students (R1-S18), as R7-S4: "Assign student" and "Unassign" do nothing while a lesson move or delete runs, and no lesson button can be pressed while the assign dialog is open (it is modal); a dialog of the students never overlaps a lesson action.
- Load of the assigned list fails: alert plus a secondary "Try again"; no "Assign student" button; retry keeps its focus while pending (`ErrorWithRetry busy`); after a success focus goes to "Assign student" (the table or the empty text follows) only when focus is still on "Try again", on `<body>` or on nothing; a lesson dialog opened while the retry ran keeps its own focus return to its opener (code-gate review round 2, F9).
- Link "Go to students" inside the dialog: a plain link; the page changes and focus goes to the Students h1 (app frame view-change rule).

**Screen reader.** Dialog is named by its title; the select has a visible label; success is `role="status"`, errors `role="alert"` (`StatusMessage`); the button names are "Unassign: <name>" (visible word first, WCAG 2.5.3). The assigned table is named "Assigned students" with `role="table"` as the other tables. No toast exists in the codebase, so none is added.

Tab order: the page controls of web-content-structure R8-S3, the lessons rows' buttons, "Assign student", each row's "Unassign", then the tab bar below 64rem. The table is named "Assigned students" and carries explicit ARIA roles (web-client R37).

### Components and tokens

Reused as is: `Page`, `PageContent`, `Section`, `DataTable` (`primary-fit`, `detail` line), `Dialog`, `Form`, `Select`, `StatusMessage`, `ErrorWithRetry`, `Button`, `ButtonRow`, `TextLink`, `Text`, `LiveStatus`, icon `plus`. New components: none. New tokens: none (all of `--space-section`, `--space-block`, `--space-group`, `--space-adjacent`, `--space-button-gap`, `--text-large`, `--text-small`, `--weight-strong`, `--color-text`, `--color-text-muted`, `--color-divider`, `--color-surface-sunken`, `--color-danger-action`, `--dialog-width`, `--control-height` exist). New dependency: none.

### Visual plan per screen and state

Page `/teacher/courses/:courseId`, students section (desktop 1280; same single column at 360). No new token; all tokens exist.

**Students section, loaded with rows (main screen).**
- Hierarchy: primary = the page's accent "Add lesson" and the lesson rows (unchanged); secondary = the h2 "Students" (`--text-large`, 600) and the rows' names; tertiary = the quiet "Assign student" button, the muted "Assigned <date>" line (`--text-small`, `--color-text-muted`) and the muted "Unassign" word buttons.
- Layout: a `PageContent` block (gutters `--space-page`, narrow `--space-group`) with the h2 and the button under it (button `--space-adjacent`..`--space-group` below the h2 as the `Section` heading margin gives), then the `DataTable` edge to edge with `primary-fit` (Name; Actions hidden header). `--space-section` between the lessons table and the section; the status line `--space-block` above the table.
- Tokens: `--space-section`, `--space-block`, `--space-group`, `--text-large`, `--text-small`, `--weight-strong`, `--color-text`, `--color-text-muted`, `--color-divider`, `--color-surface-sunken` (row hover). Density: the lessons rows' density, one line plus the date line; at 360 the "Unassign" button is on its own line under the name (the lessons rule).

**Section empty (none assigned).** The h2, the button, then muted-free body `Text` "No students assigned yet. Use the button above..." (like `lessons.empty`); no table, no second button. Tokens as above.

**Section loading.** The lessons are already shown; the h2 and "Loading…" text in the body; the button's height is reserved (no jump when it arrives); nothing else.

**Section load error.** The h2, then `ErrorWithRetry` (danger banner `role="alert"` and a secondary "Try again", `--space-block` apart); no button, no table.

**Status line.** Success banner (`StatusMessage` success, check icon, `role="status"`) above the table inside the section; replaced by a danger banner for "no longer assigned"; with no table it sits between the button and the empty text; cleared when the next press opens a dialog or a lesson action starts.

**Assign dialog, ready.** `Dialog` `--dialog-width` (clamped to the viewport minus `--space-group` each side), title h2 `--text-large`; one labelled `Select` (label 600, placeholder "Choose a student…", `--control-height`, arrow inset); `DialogActions`: "Cancel" (secondary) then "Assign" (primary), `--space-button-gap`, stacked on narrow with Cancel first. Primary = "Assign"; selects and Cancel are secondary.

**Assign dialog, other states.** Loading: "Loading…" text, Cancel only active, Assign disabled. Load error: `ErrorWithRetry` (secondary) in the body. No students: neutral banner + `TextLink` "Go to students" + "Close" (secondary, the only button). All assigned: neutral banner + "Close". Field error: danger text, alert icon, `--color-danger-text` 2px border on the select (the Fields rule). Busy: "Assigning…" and `aria-busy`, width kept. Banner for 404 or a generic failure above the buttons.

**Unassign confirm dialog.** Title h2 "Unassign Anna Smith?", body `Text` (`--text-base`), buttons "Keep student" (secondary, first, initial focus) and "Unassign student" (danger fill `--color-danger-action`, on-accent text). Busy: "Unassigning…", Keep and Close disabled. Failure: banner in the dialog.

**Page after a gone row.** Danger banner "This student is no longer assigned. The list has been updated." above the table; rows reflect the reload.

**Phone (360).** One column; the h2 and the button stacked; table block rows (name and date, then the word button on its own line); dialogs with stacked buttons, safe choice first; no horizontal scroll; the last row clear of the fixed tab bar (the app frame reserves it).

### Live-check items

All with a teacher account, route `/teacher/courses/<id>` unless noted. None is a desktop shot.

1. 360 px, `en` and `ru`: the section (rows, empty, load error), both dialogs (select with a long Cyrillic name 60 letters, stacked buttons). Reason: phone widths are not shot.
2. 360 px, `ru`: «Прикрепить ученика» and «Открепить: <long name>» wrapping, no truncation, no horizontal scroll; also the status banner «Ученик откреплён от курса: <60 letters>.» and the unassign dialog title «Открепить ученика: <60 letters>?» with a long unbroken name wrap and are not truncated.
3. 1280 and 64-72rem containers, `ru`: the single «Открепить» sits under the name when the main container is 72rem or less and beside it when wider (the written `primary-fit` rule as it is, decision 24, D19; check only, no shape change).
4. 200% zoom, `en`: section, both dialogs: no clipped text or control.
5. Safari/WebKit (desktop and iOS): the native select inside the dialog opens, keeps the arrow inset, and logs only the two CSP errors that R8-S1 ignores.
6. Chrome: a second Escape on the assign dialog and on the confirm dialog does not leave a dead page (dialog guard `open`/`isConnected`).
7. Keyboard pass at 64rem+ and below 64rem: order lessons rows, "Assign student", the rows' "Unassign", tab bar; focus after assign, after unassign (next, previous, the "Assign student" button).
8. Screen reader (VoiceOver and NVDA): the status after assign and unassign is announced once; the dialog empty states are announced; "Unassign: <name>" read as a name.
9. Two tabs: remove a student on `/teacher/students` in tab B, then assign them in tab A (404 text) and unassign a student already unassigned in tab B (gone text). Reason: concurrency cannot be a screenshot.
10. A teacher with 120 students (two pages of `fetchAllPages`): the select lists them all, in name order.
11. A teacher with a student that has a same-name twin: the select shows the email, the table shows the dates.
12. The session ends (401) during assign or unassign: the login page appears (web-auth R6).

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Direction`: "A calm working tool ... One accent, petrol `#155770`, used rarely, for actions and place, never for status ... Status is never colour alone: success, neutral and danger always carry an icon and a word."
- `design-code.md#Space and shape`: "A box is a surface fill plus a divider; a card is not wrapped around everything ... Shadow only on overlays ... Buttons never touch fields, cards or each other (`--space-button-gap` between buttons ...). Native parts such as the select arrow are inset like text, by `--space-group`."
- `design-code.md#Space and shape`: "Space by role: `--space-adjacent` inside a thing, `--space-inline` between siblings on a line, `--space-group` inside a group ..., `--space-block` between blocks and as pane padding, `--space-section` between sections."
- `design-code.md#Type`: "`--text-large` 600: dialog titles and section headings (h2) ... Never below `--text-small`. Sentence case, no all-caps."
- `design-code.md#States`: "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` ... `outline: none` is never used." "Loading (a request in flight): the button is disabled, its label becomes the progressive form ('Saving…'), `aria-busy='true'`, and its minimum width is kept ... Page loading is the text 'Loading…' in the page body, with the layout space kept." "Error: ... an alert icon ... `aria-invalid='true'` and `aria-describedby`. A form-level error is a banner." "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Primary: accent fill ...; one primary per group. Secondary ... Quiet ... Danger: `--color-danger-action` fill and on-accent text, only for the destructive confirmation inside a dialog." "Create and page-level quiet actions are icon + word in text colour ... Their icon is `plus`." "Edit actions on part and item heads (Rename, Up, Down, Delete) are words only, in muted text colour." "Danger and Delete ... always open a confirmation dialog."
- `design-code.md#Components/Fields`: "Select: native `<select>` with `appearance: none` and an inset chevron icon ... A field is a label (600), the control, an optional hint and an error, with `--space-adjacent` between them."
- `design-code.md#Components/Banner`: "Error banners are `role='alert'`; success and neutral banners are `role='status'`."
- `design-code.md#Components/Dialog`: "Native `<dialog>`: width `min(var(--dialog-width), 100% - 2 * var(--space-group))` ... foot: buttons right-aligned, `--space-button-gap` apart, stacked in a column when narrow. The safe choice comes first ... First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields."
- `design-code.md#Components/Data table`: "A fifth shape serves the course screen's lesson list: Title ... and Actions ... In Russian the four buttons sit under the title when the main container is 72rem or less." "Narrow: ... each row is a block ... the actions below ... dividers between rows, the table edge to edge." "A table always carries explicit ARIA roles."
- `design-code.md#Layout and screens`: "Wide is `64rem` and up (rail); narrow is below ... At 360 every page fits without horizontal scroll ... Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ..., not by truncating."
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies." "Verb forms: action buttons are verbs in the infinitive; messages are in the imperative ... A busy label on a button is a noun ... A name stays in the base case through a colon form: «Деактивировать: {{name}}?» ... Always write ё ... No «пожалуйста»."
- `design-code.md#Accessibility`: "When the pressed control disappears, focus moves to a named target, never to `<body>` ... A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element; then the delete rule applies." "Inside a dialog, Escape ... A pending request keeps the dialog open." "Target size: controls are `--control-height`."
- `project-rules.md` base rules and C3, C5, C7, C9, C14: tokens only, no inline styles, pages set no `className`, native elements first, empty states are text plus a `src/ui/` action, no image assets, a new token only when none fits and is listed.
- `checklist.md#Navigation & State`: "Destructive actions need a confirmation in a native `<dialog>` (`src/ui/Dialog`) or an undo window; never immediate." `checklist.md#Forms`: "Placeholders end with `…`."
- `refactoring-ui-patterns.md#Dropdowns and menus`: "Prefer a native `<select>` (`src/ui/` Select) for choosing one value."
- `refactoring-ui-patterns.md#Dialogs`: "Put the safe choice first: focus moves to the first button. A destructive action is confirmed in a dialog."
- `accessibility.md#Perceivable/Color contrast` and `#Understandable/Error handling`: "Show each error under its field, set `aria-invalid='true'` ... the message says what happened and how to fix it (C10)." Live regions: "`StatusMessage` renders error banners with `role='alert'` and success or neutral banners with `role='status'`."
- `critique-rubric.md` personas for the walk-through: Alex (efficiency), Sam (keyboard and screen reader), Casey (phone), Riley (0, 1 and very many students, two tabs).
- `visual-criteria.md` 1, 2, 6 as the yardstick: one clear primary per screen, spacing from tokens with groups closer inside than between, empty/loading/error states without layout jumps.

### Shot list

Desktop 1280x800, `en`, `frontend/screenshots/ui-course-assign/`.

Full screens (5):
1. `course-students-en.png`: course page, 3 lessons and 3 assigned students, one success status. The main screen.
2. `course-students-empty-en.png`: course page, lessons and no students assigned (the new section's empty text).
3. `course-assign-dialog-en.png`: the assign dialog ready, select open or showing "Choose a student…", over the page.
4. `course-unassign-dialog-en.png`: the confirm dialog over the page.
5. `course-students-gone-en.png`: the page after a 404 on unassign (danger alert above the table).

Crops (states of the changed components):
6. `assign-dialog-loading-en.png`: dialog loading (Cancel only).
7. `assign-dialog-load-error-en.png`: dialog load error with "Try again".
8. `assign-dialog-no-students-en.png`: no students, the link and "Close".
9. `assign-dialog-all-assigned-en.png`: all assigned.
10. `assign-dialog-field-error-en.png`: "Choose a student." error.
11. `assign-dialog-busy-en.png`: "Assigning…".
12. `assign-dialog-gone-en.png`: the 404 banner.
13. `unassign-dialog-busy-en.png`: "Unassigning…".
14. `students-section-loading-en.png` and 15. `students-section-load-error-en.png`: the section's loading and load error.
16. `students-section-row-focus-en.png`: a row's "Unassign" button with focus (one crop).
17. `assign-dialog-error-en.png`: the generic failure banner of the assign dialog (500) with the choice kept.
18. `unassign-dialog-error-en.png`: the failure banner of the unassign dialog (500).
19. `students-section-status-en.png`: the section after an assign, the success status above the table with the new row.
21. `students-section-status-empty-en.png`: the section after unassigning the only student: the h2, "Assign student", the success status "<name> is unassigned from this course.", then the empty text (the status with no table).

Before shot (the look changes):
20. `before/course-page-en.png`: the course page from `main`, lessons only.

Fifteen crops are small (the numbers 6-19 and 21 are crops; 21 was added after visual review round 1, F1); each state needs its own crop because the states differ in text and structure. No phone or Russian shots (assertions and the live check cover them).

## Risks

- R5 scenarios: a section shown before the course and lessons load would break web-content-structure R5-S3 and R5-S5; it is gated on the same condition as "Add lesson" (R1-S2).
- Same-name students: the select adds the email, the table the date; the accessible names of two rows can match (accepted).
- Focus when the list arrives: moving focus to the select while the teacher presses Cancel would steal it; the rule is "only if focus is still on Cancel" (R1-S6).
- `PUT` 404 is ambiguous (student or course gone): reload and check the course (R1-S11).
- A second Escape in Chrome closes the `<dialog>` natively: the guard is on `open`/`isConnected` (R1-S12).
- A teacher with hundreds of students gets a long native select; type-ahead works; no search is planned.
- Unassign is not fully reversible (lesson-access R3): hence the confirmation (R1-S13).
