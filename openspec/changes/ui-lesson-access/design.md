# Design: per-student lessons page (open and close lessons)

## Context

The backend serves the feature already (lesson-access R1-R3, closed). The change is frontend only: one API module, a page, a route, a link in the course page's Students table, i18n. Flyway migrations: none. New dependencies: none (every part exists in `src/ui`). The frontend only hides UI; the backend 404 and 403 stay the guard (constitution §3, §8). Copy is in `en` and `ru` (constitution §9) and the page needs no external resource (§10).

## Decisions

- Route `/teacher/courses/:courseId/students/:studentId` in `App.tsx` next to the course route, inside the same teacher guard; page `StudentLessonsPage` in `src/pages/` (proposal decision 4). A new `studentId` or `courseId` starts a fresh page state (as `AdminTeacherPage` keys its view).
- `api/lessonAccess.ts`, from the template `api/courseStudents.ts`: `listStudentLessons(courseId, studentId)` for the `GET` (`Array.isArray` check and a `toLesson` validator of `{id, title, position, open, openedAt}`; a malformed body is a load error), `openLesson(courseId, studentId, lessonId)` for `PUT` and `closeLesson(...)` for `DELETE` (204, no body), all through `apiRequest` (CSRF header, web-client R4; translated errors, web-client R5; 401 goes through the session-ended flow of web-auth R6), with `encodeURIComponent` on every id.
- The name (proposal decision 5): the link state `{title, courseTitle}` when it is a string; otherwise one `listCourseStudents(courseId)` request (the `lookUp` pattern of `AdminTeacherPage`): found gives the name, a failure shows no error and leaves the `h1` "Lessons", an answer without the student id gives the not-assigned state. The lookup runs next to the lessons request and its answer never replaces a name that came from the state. A wrong name is never shown.
- The not-assigned state comes from a 404 on the lessons `GET`, from a 404 on the reload after a failed press, or from the lookup answering without the student. A bad id such as `not-a-uuid` is the same 404.
- Pessimistic update (decision 9): a press sets the page's busy row, the `PUT` or `DELETE` runs, and only after the 204 the row's `open` flips locally (no reload; `openedAt` is not shown). The page holds one `actionLock` ref: a press is ignored while a request runs and the buttons stay enabled, except the busy row's own button, which is natively disabled with `aria-busy` and restored to focus after the answer (the `onMove` pattern of `CoursePage`).
- A press is not retried on its own. A failure other than 404 shows the translated error as a danger banner and keeps the row; a 404 reloads the list: a 404 there is the not-assigned state, a 200 shows the new rows and the "lesson gone" banner (`lessons.errors.gone`), and a failing reload shows the translated generic error and keeps the rows. Late answers (leaving the page, a new student id) are ignored through a request sequence, as `CoursePage` does with `loadSeq`.
- One status line above the table, `role="status"` for the success text and `role="alert"` for the danger banner, one at a time: the next press clears it when it starts (decision 9).
- The students table on `CoursePage`: only the name cell changes, `TextLink` with `to` the new route and `state={{title: name, courseTitle}}`; the date line, the "Unassign" button, the shape and the lock are unchanged (decision 15).
- Back (decision 8): below 64rem `PageHeader` gets `back` with the course title as its label (the state's `courseTitle`, else the existing `lessons.pageTitleFallback` "Course") leading to `/teacher/courses/:courseId`; at 64rem and wider no back control. The new view's `h1` takes focus on arrival, as every view change does.
- Table: the `DataTable` shape `primary-secondary-fit` of the Courses and lessons tables: Lesson (position number slot and title), Access (the badge cell, empty on an open row) and Actions (one muted word button). The Russian rule of the shape (actions under the title when the main container is 72rem or less) applies as it is.
- The page reads and writes nothing else; no per-student summary is added to the course page (decision 12).

## Notes for the next phase's orchestrator

- The final screenshot set covers every state of "UI design" below, taken with one capture method; take working shots early, after the main UI slice; after each fix compare by pixel diff.
- When a reviewer proposes a fix, quote it verbatim in the decision and in the fix brief (do not paraphrase the mechanism).
- Focus and keyboard rules are walked case by case ("A11y" below), never bundled.
- This change edits nothing under `.agents/design/` (proposal decision 6): `lock` keeps its fixed meaning and no Open badge is added.

## UI design

### Screens touched

- New: `/teacher/courses/:courseId/students/:studentId` (the student's lessons page).
- Changed: `/teacher/courses/:courseId`, the Students table: the name is a link (one cell).
- Unchanged: the lessons table, the Students section's heading, button, dates, "Unassign" and dialogs.

### Layout

Desktop (64rem and wider) and 360 px share one column: `PageHeader` (the `h1` "Lessons for <name>"; below 64rem the title bar with the back button and the course title), the status line `--space-block` above the table, then the `DataTable` edge to edge in the shape `primary-secondary-fit`: Lesson (muted position number in its fixed slot, then the title), Access (the badge "Closed" on closed rows, empty on open rows), Actions (a muted word button). No page action, no outer box, no shadow. On wide there is no link back in the body (decision 8).

```
 Lessons for Anna Smith                                 (h1)
 (ok) At the market is open.                            (status, when shown)
 ------------------------------------------------------------
  Lesson                                  Access      Actions
 ------------------------------------------------------------
  1  Greetings                       (lock) Closed       Open
  2  At the market                                      Close
  3  Past simple                     (lock) Closed       Open
 ------------------------------------------------------------
```

At 360 each row is a block: the number and title, the badge on its own line when shown, then the word button on its own line. In Russian, with the main container 72rem or less, the button sits under the title (the shape's existing rule).

### States per screen

- Loading: the `h1` (the name from the state, else "Lessons") and "Loading…" in the body; no table.
- Load error: `ErrorWithRetry` (danger banner `role="alert"`, secondary "Try again", `--space-block` apart); no table.
- Empty (no lessons): plain text and the `TextLink` "Go to the course"; no table, no button.
- Loaded: the table; closed rows have the badge, open rows none.
- Busy row: that row's button reads "Opening…" or "Closing…", disabled, `aria-busy`, its width kept by the existing `Button` reserve; the badge is unchanged until the 204; other presses are ignored.
- Success: a success `StatusMessage` above the table; row and button flipped; focus on the row's button.
- Failure (not 404): a danger banner above the table; the state unchanged; focus on the row's button.
- Lesson gone: the danger line `lessons.errors.gone` above the table; the rows from the reload.
- Not assigned: the danger banner, the link "Go to the course", no table.
- Disabled: only the busy row's button; the other row buttons are never disabled.

### Copy (i18n keys and text)

Namespace `lessonAccess`; neutral tone, second person, `ru` formal «вы» (decisions 2 and 10). The wording is the researcher's; the keys and tone are fixed, small rewording is allowed.

| key | en | ru |
|---|---|---|
| title | Lessons for {{name}} | Уроки ученика: {{name}} |
| titleFallback | Lessons | Уроки |
| tableLabel | Lessons of the course | Уроки курса |
| columns.title / access / actions | Lesson / Access / Actions | Урок / Доступ / Действия |
| state.closed | Closed | Закрыт |
| open.action / actionFor / busy | Open / Open lesson: {{title}} / Opening… | Открыть / Открыть урок: {{title}} / Открытие… |
| close.action / actionFor / busy | Close / Close lesson: {{title}} / Closing… | Закрыть / Закрыть урок: {{title}} / Закрытие… |
| opened / closed (status) | {{title}} is open. / {{title}} is closed. | Урок открыт: {{title}}. / Урок закрыт: {{title}}. |
| empty | This course has no lessons yet. Add a lesson on the course page. | В курсе пока нет уроков. Добавьте урок на странице курса. |
| toCourse | Go to the course | К курсу |
| loadFailed | The lessons could not be loaded. | Не удалось загрузить уроки. |
| notAssigned | This student is no longer assigned to this course. | Ученик больше не прикреплён к этому курсу. |

The key `state.open` of the researcher's table is dropped: an open row has no badge (decision 6). Reused: `lessons.errors.gone`, `lessons.pageTitleFallback` (the back label without a state), `ui.loading`, `ui.tryAgain`, the generic error key of `errors`. A name or a lesson title stays in the base case through the colon form (`design-code.md#Copy and languages`). The busy labels are nouns ending with a single «…». The «Открыть»/«Закрыть» buttons and the «Закрыт» badge are in different columns; the button names carry the lesson title.

### A11y

Focus walks, one case at a time (sources: `design-code.md#Accessibility`, `#States`):

- Arrive from the name link (Enter or click): the view changes and the `h1` takes focus. Arrive from a pasted address: the same.
- Press "Open" or "Close": the button is busy and natively disabled; after the 204 focus is put back on the same row's button (its word flipped) and the status is announced once (`role="status"`).
- Press fails (not 404): the danger banner (`role="alert"`) above the table, the row unchanged, focus on the same row's button.
- Press answered 404: the list reloads. Not assigned: the table goes and the `h1` takes focus. Lesson gone: the pressed row may be gone; focus goes to the same position's button (the next row, else the previous), else the `h1` when no row is left. A failing reload: focus on the pressed button.
- Load error: `ErrorWithRetry`; "Try again" is busy and keeps focus while pending (`aria-disabled`, no native `disabled`); after success focus goes to the `h1`, after failure it stays.
- Phone back button: to the course page, whose `h1` takes focus (view change).
- A second press while a request runs does nothing and moves no focus.

**Screen reader.** The table is named "Lessons of the course" and carries explicit ARIA roles (web-client R37). The badge is text with an `aria-hidden` icon, read with its row; an open row is announced by its button name "Close lesson: <title>" (the button carries the state; no `aria-pressed`, so the state is not announced twice). The button names put the visible word first (WCAG 2.5.3). The status is `role="status"`, the errors `role="alert"` (`StatusMessage`). No toast.

Tab order: the app frame controls, the row buttons in order, the tab bar below 64rem. On the course page the name link comes before "Unassign" in each row.

### Components and tokens

Reused as is: `Page`, `PageContent`, `PageHeader`, `DataTable` (`primary-secondary-fit`, position and badge slots), `StatusBadge` (neutral, `lock`), `Button` (`variant="muted"`, `busy`, `busyLabel`, `rowAction`), `StatusMessage`, `ErrorWithRetry`, `Text`, `TextLink`. New components: none. New tokens: none (all of `--space-block`, `--text-title`, `--text-small`, `--weight-strong`, `--color-text`, `--color-text-muted`, `--color-neutral-*`, `--color-divider`, `--color-surface-sunken` exist). New dependency: none. `.agents/design/` is not edited.

### Visual plan per screen and state

Route `/teacher/courses/:courseId/students/:studentId`, desktop 1280, the same single column at 360. Changed from the researcher's plan (decisions 6 and 8): there is no "Open" success badge with `check` (open rows show no badge), and no wide-only link to the course in the body.

**Main screen, loaded (mixed open and closed).**
- Hierarchy: primary = the `h1` "Lessons for Anna Smith" (`--text-title`) and the lesson titles; secondary = the badge "Closed" (`--text-small`, 600, neutral, `lock`); tertiary = the muted Open/Close words, the muted position numbers and, below 64rem, the muted parent line. No primary button on the page (the rows repeat the action); the accent is only for links.
- Layout: `PageHeader`, the status line `--space-block` above the table, then the `DataTable` edge to edge: Lesson (number slot and title), Access (badge or empty), Actions (muted word). Divider and hover from the table component. No outer box, no shadow.
- Tokens: `--space-block`, `--text-title`, `--text-small`, `--weight-strong`, `--color-text`, `--color-text-muted`, `--color-neutral-*`, `--color-divider`, `--color-surface-sunken`. Density: the lessons table's, one line per row.
- 360 px: block rows: the title with its number, the badge on its own line when shown, the word button on its own line; the Russian wide rule: the button under the title at a main container of 72rem or less (the existing rule).

**Busy row.** That row's button shows "Opening…" or "Closing…", disabled, `aria-busy`; the badge is unchanged until the answer; width kept as far as `Button`'s existing reserve allows (no new token); the rest unchanged.

**After success.** On "Open" the badge disappears and the word becomes "Close"; on "Close" the badge "Closed" appears and the word becomes "Open"; a success `StatusMessage` ("<title> is open." or "<title> is closed.") above the table; focus on the row's button. The row's height is the same with and without the badge (the badge sits in its own cell).

**Failure (not 404).** A danger `StatusMessage` above the table (the translated error), state unchanged, focus on the row's button.

**Lesson gone (404, list reloaded).** The danger line `lessons.errors.gone` above the table, rows from the reload.

**Loading.** The `h1` and "Loading…" `Text` in the body, no table; the layout space is kept as the course page does.

**Load error.** `ErrorWithRetry` (danger `role="alert"`, secondary "Try again", `--space-block` apart), no table.

**Empty (no lessons).** `Text` "This course has no lessons yet. Add a lesson on the course page." and a `TextLink` "Go to the course"; no table, no button.

**Not assigned.** The danger banner "This student is no longer assigned to this course." and the link "Go to the course"; the `h1` takes focus; no table.

**Course page, Students table (changed look).** The name is accent link text with `--underline-offset` (as the Courses titles); the muted date line and the muted "Unassign" are unchanged. Before shot only for this table.

Left out of the plan: dialog states (no dialog), Russian wide widths (live check).

### Live-check items

All as a teacher, route `/teacher/courses/<id>/students/<studentId>` unless noted. None is a desktop shot.

1. 360 px, `en` and `ru`: the loaded list with a 60-letter Cyrillic lesson title, the badge and the button wrap, no truncation, no horizontal scroll, the last row clear of the tab bar. Reason: phone widths are not shot.
2. 360 px, `ru`: the busy label «Открытие…» and the status «Урок закрыт: <long title>.» wrap; the title bar's long student name wraps. Reason: Russian at 360 is not a shot.
3. Main container 64rem to 72rem and wider, `ru`: the actions under the title at 72rem or less and beside it wider (the existing shape rule, check only). Reason: container widths between shots.
4. 200% zoom, `en`: the page, rows and banners, and the course page's Students table with its links: no clipped text. Reason: zoom is not a shot.
5. Keyboard pass at 64rem and above and below: Tab order (the rows' buttons, the tab bar), Enter and Space on Open and Close, focus kept on the row's button after the answer; on the course page the order name link, "Unassign". Reason: focus is not visible in a still.
6. VoiceOver and NVDA: the status after Open or Close is announced once; the button name "Open lesson: <title>" is read; the badge text is read with its row and an open row, which has no badge, is understood from its "Close lesson: <title>" button. Reason: screen readers.
7. A pasted URL with no link state and a reload on the page: the title does not show a wrong name (decision 5), and the name appears after the lookup. Reason: browser history state.
8. Two tabs: unassign the student (or delete the lesson) in tab B, then press Open in tab A: the "no longer assigned" or "lesson gone" states, focus lands on a named element. Reason: concurrency.
9. A course with 100 lessons and a student with all lessons open: scroll, no jank, order by position. Reason: data volume.
10. A student who has just been assigned: all lessons closed (lesson-access R3). Reason: needs data.
11. The session ends (401) during a press: the login page appears (web-auth R6). Reason: not a shot.
12. Safari/WebKit and iOS: the muted buttons' focus ring and the badge icon render. Reason: engine.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Direction`: "One accent, petrol `#155770`, used rarely, for actions and place, never for status ... Status is never colour alone: success, neutral and danger always carry an icon and a word."
- `design-code.md#Space and shape`: "A box is a surface fill plus a divider; a card is not wrapped around everything ... Shadow only on overlays ... Buttons never touch fields, cards or each other (`--space-button-gap` ...)." "Parents lay children out with `gap`; components do not carry outer margins."
- `design-code.md#Type`: "`--text-large` 600: dialog titles and section headings ... Never below `--text-small`. Sentence case, no all-caps." "Numbers in columns ... `tabular-nums`."
- `design-code.md#States`: "Focus: `:focus-visible` ... `outline: none` is never used." "Loading: the button is disabled, its label becomes the progressive form, `aria-busy='true'`, and its minimum width is kept ... Page loading is the text 'Loading…' in the page body, with the layout space kept." "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets." "The focus-keeping pending retry ('Try again' while its retry runs): `aria-disabled='true'` and no native `disabled`."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Edit actions ... are words only, in muted text colour." "Icon-only buttons only for repeated row actions and universal symbols ... Other buttons show their label." Danger fill only for the confirmation in a dialog (no dialog here).
- `design-code.md#Buttons, icons and tooltips/Icons`: "`lock` is a closed lesson ... `check` marks the chosen language, a saved state and 'just added'. Never emoji." "Decorative icons carry `aria-hidden`."
- `design-code.md#Components/Badge`: "Icon + word, `--text-small`, weight 600 ... Tones: neutral, success, danger." Banner: "Error banners are `role='alert'`; success and neutral banners are `role='status'`."
- `design-code.md#Components/Data table`: "the table always carries explicit ARIA roles" (`role="table"` etc.). "A third shape serves the Courses table: Title (a link to the course screen, accent text with `--underline-offset`), Language and row actions." "A fifth shape serves the course screen's lesson list: Title (a muted position number in a fixed slot before the title ...)". "Wide: ... rows reach the edge of the main area, content stops at `--list-width`; no outer box." "Narrow: each row is a block ... actions below ... dividers between rows, the table edge to edge." "In Russian the actions sit under the title when the main container is 72rem or less."
- `design-code.md#Components/Page header`: the title and the page action in one row; below `64rem` the title bar has the back button and the parent line (`#Components/Rail and phone tab bar`).
- `design-code.md#Tokens/Layout`: "A custom property whose value uses `cqi` ... must not be read inside `editor` or any other nested container" (so the table is not placed in a dialog).
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll ... Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ..., not by truncating."
- `design-code.md#Copy and languages`: "neutral, sentence case, second person, no apologies." Russian: formal «вы»; action buttons infinitive; a busy label is a noun («Вход…»); "A name stays in the base case through a colon form: «Деактивировать: {{name}}?»"; "Avoid demonstratives and possessives next to a name"; always ё; no «пожалуйста»; labels wrap and are not shortened.
- `design-code.md#Accessibility`: "When the pressed control disappears, focus moves to a named target, never to `<body>`; a view change focuses the new view's heading." Icon-only and visible-name rules: the visible word starts the accessible name (WCAG 2.5.3, "Unassign: <name>"). "Target size: controls are `--control-height`."
- `project-rules.md`: base rules (tokens only, no inline styles, pages in `src/pages/` import no CSS and set no `className`), C3 (new token only when none fits, listed), C7 (native elements, no key handlers on `<button>`), C9, C10, C14 (empty state = text + `src/ui/` action), C16 (no icon set, no emoji).
- `checklist.md`: "`<button>` for actions, `<a>`/`<Link>` for navigation"; "Async updates need `aria-live='polite'`"; "Handle empty states"; "Numerals for counts"; "Large lists (>50 items): `content-visibility: auto` on the rows, or paging; no list library (no new dependencies)".
- `accessibility.md#Operable/Focus visible` and `#Robust/Live regions`: "`StatusMessage` renders error banners with `role='alert'` and success or neutral banners with `role='status'`." Prefer native elements (`<button>`).
- `refactoring-ui.md#1 Visual hierarchy`: "Combine levers, don't multiply ... Labels are secondary ... a muted secondary button often beats loud red." `#7`: "Left-align by default."
- `critique-rubric.md`: personas Alex (many toggles by keyboard), Sam (screen reader), Casey (phone), Riley (0 and 100 lessons, two tabs); chunking: up to 4 visible options per decision point (here: one action per row).
- `visual-criteria.md` 1, 2, 6: one clear primary, spacing from tokens with groups closer inside than between, empty/loading/error states without layout jumps.

### Shot list

Desktop 1280x800, `en`, `frontend/screenshots/ui-lesson-access/`. Changed from the researcher's list (decision 6): shot 1 shows closed rows with the badge and open rows without one, and the busy crop shows an open row going to closed.

Full screens (4):
1. `lesson-access-en.png`: the page with 4 lessons, mixed open and closed, one success status. The main screen.
2. `lesson-access-empty-en.png`: a course with no lessons (text and link).
3. `course-students-links-en.png`: the course page's Students table with the name links (the changed look).
4. `lesson-access-not-assigned-en.png`: the "no longer assigned" state with the link.

Crops (states of the changed components):
5. `lesson-access-row-busy-en.png`: one row with "Closing…".
6. `lesson-access-failed-en.png`: the danger banner above the table after a failed press.
7. `lesson-access-loading-en.png`: the `h1` and "Loading…".
8. `lesson-access-load-error-en.png`: `ErrorWithRetry`.
9. `lesson-access-row-focus-en.png`: a row's Open or Close button with the focus ring.
10. `lesson-access-gone-en.png`: the "lesson gone" line above the table.

Before shot (the look changes): `before/course-students-en.png`: the Students table from `main` (a crop of shot 3). No phone or Russian shots (assertions and the live check).

## Risks

- An open row shows no state word: the state is carried by the button "Close lesson: <title>" and by the absence of the badge. A teacher who scans the Access column sees blanks for open lessons; adding an "Open" badge later is additive (decision 6). The `visual-reviewer` looks at it in shot 1.
- Toggling the wrong student: a pasted address has no link state, so no name; the `h1` shows "Lessons" until the lookup finds the name (R3-S3).
- A native `disabled` busy button loses focus: it is restored after the answer (R3-S6), else focus lands on `<body>`.
- A 404 on `PUT` or `DELETE` is ambiguous (lesson gone, student unassigned, course gone): the reload decides (R3-S9, R3-S10).
- 100 lessons: plain table rows, no paging (the backend returns an unpaged array of at most 100); `content-visibility` only if a measurement shows jank, no list library.
- Russian: «Открыть» and «Закрыть» differ by two letters from «Открыт» and «Закрыт»; the badge is in its own column with the icon and the button is a verb with the lesson title in its name.
- Follow-ups #360 and #364 restyle the Students table rows: this change touches only the name cell.
