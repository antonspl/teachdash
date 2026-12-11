# Design: per-student lessons page (open and close lessons)

## Context

The backend serves the feature already (lesson-access R1-R3, closed). The change is frontend only: one API module, a page, a route, a link in the course page's Students table, i18n. Flyway migrations: none. New dependencies: none (every part exists in `src/ui`). The frontend only hides UI; the backend 404 and 403 stay the guard (constitution §3, §8). Copy is in `en` and `ru` (constitution §9) and the page needs no external resource (§10).

## Decisions

- Route `/teacher/courses/:courseId/students/:studentId` in `App.tsx` next to the course route, inside the same teacher guard (an admin, a student or a signed-out visitor never reaches the page or its requests, R3-S14); page `StudentLessonsPage` in `src/pages/` (proposal decision 4). A new `studentId` or `courseId` starts a fresh page state (as `AdminTeacherPage` keys its view).
- `api/lessonAccess.ts`, from the template `api/courseStudents.ts`: `listStudentLessons(courseId, studentId)` for the `GET` (`Array.isArray` check and a `toLesson` validator of `{id, title, position, open, openedAt}`; a malformed body is a load error), `openLesson(courseId, studentId, lessonId)` for `PUT` and `closeLesson(...)` for `DELETE` (204, no body), all through `apiRequest` (CSRF header, web-client R4; translated errors, web-client R5; 401 goes through the session-ended flow of web-auth R6), with `encodeURIComponent` on every id.
- The name (proposal decisions 5 and 23): the link state `{title, courseTitle}` when it is a string; otherwise one `listCourseStudents(courseId)` request (the `lookUp` pattern of `AdminTeacherPage`) started together with the lessons request. Without link state the page stays in the loading state (the `h1` "Lessons", no table, no row button) until both answered: found gives the name and the table, a failure other than 404 is the load error with "Try again" (it requests both again), an answer without the student id or a 404 gives the not-assigned state. So a row button is never live without the student's name on the page. The lookup's answer never replaces a name that came from the state. A wrong name is never shown.
- The not-assigned state comes from a 404 on the lessons `GET`, from a 404 on the reload after a failed press, or from the lookup answering without the student or with a 404. A bad id such as `not-a-uuid` is the same 404.
- Pessimistic update (decision 9): a press sets the page's busy row, the `PUT` or `DELETE` runs, and only after the 204 the row's `open` flips locally (no reload; `openedAt` is not shown). The page holds one `actionLock` ref: a press is ignored while a request runs. While it runs every row button, the pressed one included, has `aria-disabled="true"` (dimmed, never the native `disabled`), so focus stays where it is (proposal decision 22; the focus-keeping pattern of "Try again", `design-code.md#States`). Departure (proposal decision 28): `design-code.md#States` names "Try again" as the one `aria-disabled` exception; this page applies the same pattern to its row buttons while a request runs, because focus must stay on the pressed button (WCAG 2.4.3, the accessibility sources); `design-code.md` is not edited. Undo: native `disabled` with focus restore. The pressed button keeps its word and shows no busy label, because `Button`'s `busy` forces the native `disabled`; the pending action is announced by the status line ("Opening <title>…" / "Closing <title>…", `role="status"`), which the answer's status replaces. After the answer focus is still on the same row's button; the code puts it back only if the row's button was remounted.
- A press is not retried on its own. A failure other than 404 shows the translated error as a danger banner and keeps the row; a 404 reloads the list: a 404 there is the not-assigned state, a 200 shows the new rows and the "lesson gone" banner (`lessons.errors.gone`), and a failing reload shows the translated generic error and keeps the rows. Late answers (leaving the page, a new student id) are ignored through a request sequence, as `CoursePage` does with `loadSeq`.
- One status line above the table, `role="status"` for the success text and `role="alert"` for the danger banner, one at a time: the next press clears it when it starts (decision 9).
- The students table on `CoursePage`: only the name cell changes, `TextLink` with `to` the new route and `state={{title: name, courseTitle}}`; the date line, the "Unassign" button, the shape and the lock are unchanged (decision 15).
- Back (decision 8): below 64rem `PageHeader` gets `back` with the course title as its label (the state's `courseTitle`, else the existing `lessons.pageTitleFallback` "Course") leading to `/teacher/courses/:courseId`; at 64rem and wider no back control. The new view's `h1` takes focus on a view change within the app (arrival from the name link), not on a first load by a pasted address or a reload (web-client R36-S17, proposal decision 30).
- Table (proposal decision 19): the fifth `DataTable` shape, the one of the course screen's lesson list and of the Students section (`design-code.md#Components/Data table`): Lesson (the optional muted position slot, then the title) and Actions (one muted word button). The "Closed" badge sits on the title line after the title, as "Just added" sits on the name line; an open row has the visually hidden word "Open" after the title (decision 24). No Access column, no new shape, no design-code edit. The Russian rule of the shape (the actions under the title when the main container is 72rem or less) applies as it is.
- The page reads and writes nothing else; no per-student summary is added to the course page (decision 12).

## Notes for the next phase's orchestrator

- The final screenshot set covers every state of "UI design" below, taken with one capture method; take working shots early, after the main UI slice; after each fix compare by pixel diff.
- When a reviewer proposes a fix, quote it verbatim in the decision and in the fix brief (do not paraphrase the mechanism).
- Focus and keyboard rules are walked case by case ("A11y" below), never bundled.
- This change edits nothing under `.agents/design/` (proposal decisions 6 and 19): `lock` keeps its fixed meaning, no Open badge and no new table shape are added.

## UI design

### Screens touched

- New: `/teacher/courses/:courseId/students/:studentId` (the student's lessons page).
- Changed: `/teacher/courses/:courseId`, the Students table: the name is a link (one cell).
- Unchanged: the lessons table, the Students section's heading, button, dates, "Unassign" and dialogs.

### Layout

Desktop (64rem and wider) and 360 px share one column: `PageHeader` (the `h1` "Lessons for <name>"; below 64rem the title bar with the back button and the course title), the status line `--space-block` above the table, then the `DataTable` edge to edge in the fifth shape: Lesson (muted position number in its fixed slot, then the title, then the badge "Closed" on closed rows; open rows carry a visually hidden word "Open" after the title), Actions (a muted word button). No page action, no outer box, no shadow. On wide there is no link back in the body (decision 8; decision 20 keeps it).

```
 Lessons for Anna Smith                                 (h1)
 (ok) At the market is open.                            (status, when shown)
 ------------------------------------------------------------
  Lesson                                                Actions
 ------------------------------------------------------------
  1  Greetings  (lock) Closed                              Open
  2  At the market                                        Close
  3  Past simple  (lock) Closed                            Open
 ------------------------------------------------------------
```

At 360 each row is a block: the number and title with the badge after the title (it wraps under the title when narrow), then the word button on its own line. In Russian, with the main container 72rem or less, the button sits under the title (the shape's existing rule).

### States per screen

- Loading: the `h1` (the name from the state, else "Lessons") and "Loading…" in the body; no table. Without link state it lasts until the lessons and the students lookup have both answered. The `design-code.md#States` line "with the layout space kept" is a design rule checked in shot 7; no scenario asserts it (R3-S4 asserts the text and no table).
- Load error: `ErrorWithRetry` (danger banner `role="alert"`, secondary "Try again", `--space-block` apart); no table. It also covers a failed students lookup (not 404).
- Empty (no lessons): plain text and the `TextLink` "Go to the course"; no table, no button.
- Loaded: the table; closed rows have the badge after the title, open rows the visually hidden word "Open".
- Pending: the pressed row's button keeps its word, `aria-disabled="true"`, dimmed, focus kept; the status line reads "Opening <title>…" or "Closing <title>…"; the badge is unchanged until the 204; other presses are ignored.
- Success: a success `StatusMessage` above the table; row and button flipped; focus on the row's button.
- Failure (not 404): a danger banner above the table; the state unchanged; focus on the row's button.
- Lesson gone: the danger line `lessons.errors.gone` above the table; the rows from the reload.
- Not assigned: the danger banner, the link "Go to the course", no table.
- Disabled: while a request runs every row button is `aria-disabled="true"` and dimmed (never native `disabled`); otherwise none.

### Copy (i18n keys and text)

Namespace `lessonAccess`; neutral tone, second person, `ru` formal «вы» (decisions 2 and 10). The wording is the researcher's; the keys and tone are fixed, small rewording is allowed.

| key | en | ru |
|---|---|---|
| title | Lessons for {{name}} | Уроки ученика: {{name}} |
| titleFallback | Lessons | Уроки |
| tableLabel | Lessons of the course | Уроки курса |
| columns.title / actions | Lesson / Actions | Урок / Действия |
| state.closed | Closed | Закрыт |
| state.open (visually hidden, open rows) | Open | Открыт |
| open.action / actionFor | Open / Open lesson: {{title}} | Открыть / Открыть урок: {{title}} |
| close.action / actionFor | Close / Close lesson: {{title}} | Закрыть / Закрыть урок: {{title}} |
| opening / closing (pending status) | Opening {{title}}… / Closing {{title}}… | Открытие урока: {{title}}… / Закрытие урока: {{title}}… |
| opened / closed (status) | {{title}} is open. / {{title}} is closed. | Урок открыт: {{title}}. / Урок закрыт: {{title}}. |
| empty | This course has no lessons yet. Add a lesson on the course page. | В курсе пока нет уроков. Добавьте урок на странице курса. |
| toCourse | Go to the course | К курсу |
| loadFailed | The lessons could not be loaded. | Не удалось загрузить уроки. |
| notAssigned | This student is no longer assigned to this course. | Ученик больше не прикреплён к этому курсу. |

The researcher's `columns.access` and the button busy labels are dropped (no Access column, decision 19; no busy label on an `aria-disabled` button, decision 22), and `state.open` is a visually hidden word, not a badge (decision 24). Reused: `lessons.errors.gone`, `lessons.pageTitleFallback` (the back label without a state), `ui.loading`, `ui.tryAgain`, the generic error key of `errors`. A name or a lesson title stays in the base case through the colon form (`design-code.md#Copy and languages`). The pending statuses are nouns ending with a single «…». The «Открыть»/«Закрыть» buttons and the «Закрыт» badge are in different cells; the button names carry the lesson title.

### A11y

Focus walks, one case at a time (sources: `design-code.md#Accessibility`, `#States`):

- Arrive from the name link (Enter or click): the view changes and the `h1` takes focus. First load by a pasted address or a reload: the app moves no focus (web-client R36-S17), and so the `h1` is not focused there; the same holds for the not-assigned state on a first load.
- Press "Open" or "Close": the button stays focused (`aria-disabled`, not natively disabled), the status line announces "Opening <title>…" or "Closing <title>…"; after the 204 focus is on the same row's button (its word flipped) and the status is announced once (`role="status"`). A repeated Enter or Space during the wait is ignored and moves nothing.
- Press fails (not 404): the danger banner (`role="alert"`) above the table, the row unchanged, focus on the same row's button.
- Press answered 404: the list reloads. Not assigned after a press: the table goes and the `h1` takes focus (on a first load no focus moves, R36-S17). Lesson gone: the pressed row may be gone; focus goes to the same position's button (the next row, else the previous), else the `h1` when no row is left. A failing reload: focus on the pressed button.
- Load error (the lessons or, without link state, the students lookup): `ErrorWithRetry`; "Try again" is busy and keeps focus while pending (`aria-disabled`, no native `disabled`); after success focus goes to the `h1`, after failure it stays.
- Phone back button: to the course page, whose `h1` takes focus (view change).
- A second press while a request runs does nothing and moves no focus.

**Screen reader.** The table is named "Lessons of the course" and carries explicit ARIA roles (web-client R37). The badge is text with an `aria-hidden` icon, read with its row; an open row has the visually hidden word "Open" after its title, so a reader that moves by cell hears the state, and its button is named "Close lesson: <title>" (no `aria-pressed`, so the state is not announced twice). The button names put the visible word first (WCAG 2.5.3). The status is `role="status"`, the errors `role="alert"` (`StatusMessage`). No toast.

Tab order: the app frame controls, the row buttons in order, the tab bar below 64rem. On the course page the name link comes before "Unassign" in each row.

### Components and tokens

Reused as is: `Page`, `PageContent`, `PageHeader`, `DataTable` (the fifth shape, the optional position slot; the badge after the title), `StatusBadge` (neutral, `lock`), `Button` (`variant="muted"`, `ariaDisabled`; the row buttons drop `rowAction` (proposal decision 31), so their words render at `--text-base` like the course page's muted words in the same fifth shape and `Button`'s plain branch dims the label while a request runs; the `Button` edit of decision 29 stays, as a fix of `Button`'s own documented contract with its unit test, but this page no longer relies on it; the row buttons do not use `reserveLabel`), `StatusMessage`, `ErrorWithRetry`, `Text`, `TextLink`. Two `src/ui` edits in `DataTable` (proposal decision 32): (a) numbered rows wrap the title and the badge in a `.titleGroup` flex-wrap span so the badge wraps under a long title (no token, radius or shadow change; non-numbered rows are unchanged; the course page lesson list, the other numbered caller, looks unchanged); (b) a new exported `CellHiddenText` in `DataTable.tsx` for the visually hidden word, with its own visually hidden class beside it (a copy of the rule, as `DataTable` and `Field` do) and not the header's `.hidden`, which carries a header-only Russian grid rule. No other new components. New tokens: none (all of `--space-block`, `--text-title`, `--text-small`, `--weight-strong`, `--color-text`, `--color-text-muted`, `--color-neutral-*`, `--color-divider`, `--color-surface-sunken` exist). New dependency: none. `.agents/design/` is not edited.

### Visual plan per screen and state

Route `/teacher/courses/:courseId/students/:studentId`, desktop 1280, the same single column at 360. Changed from the researcher's plan (decisions 6, 8, 19 and 24): there is no "Open" success badge with `check` (open rows show no badge, only a visually hidden word), no Access column (the badge is on the title line), and no wide-only link to the course in the body.

**Main screen, loaded (mixed open and closed).**
- Hierarchy: primary = the `h1` "Lessons for Anna Smith" (`--text-title`) and the lesson titles; secondary = the badge "Closed" after the title (`--text-small`, 600, neutral, `lock`); tertiary = the muted Open/Close words, the muted position numbers and, below 64rem, the muted parent line. No primary button on the page (the rows repeat the action); the accent is only for links.
- Layout: `PageHeader`, the status line `--space-block` above the table, then the `DataTable` edge to edge in the fifth shape: Lesson (number slot, title, then the badge when closed), Actions (muted word). Divider and hover from the table component. No outer box, no shadow.
- Tokens: `--space-block`, `--text-title`, `--text-small`, `--weight-strong`, `--color-text`, `--color-text-muted`, `--color-neutral-*`, `--color-divider`, `--color-surface-sunken`. Density: the lessons table's, one line per row.
- 360 px: block rows: the title with its number and the badge after it (wrapping under the title), the word button on its own line; the Russian wide rule: the button under the title at a main container of 72rem or less (the existing rule).

**Pending row.** That row's button keeps its word, dimmed, `aria-disabled="true"` and focused (every other row button is `aria-disabled` too); the status line above the table reads "Opening <title>…" or "Closing <title>…"; the badge is unchanged until the answer; the dimmed look comes from `Button`'s plain branch (the row buttons have no `rowAction`, decision 31; no `reserveLabel`), and the words Open and Close are close in width in en and ru, so the row does not visibly shift.

**After success.** On "Open" the badge disappears and the word becomes "Close"; on "Close" the badge "Closed" appears and the word becomes "Open"; a success `StatusMessage` ("<title> is open." or "<title> is closed.") replaces the pending status above the table; focus on the row's button. The row's height is the same with and without the badge (one line; the badge may wrap under a long title).

**Failure (not 404).** A danger `StatusMessage` above the table (the translated error), state unchanged, focus on the row's button.

**Lesson gone (404, list reloaded).** The danger line `lessons.errors.gone` above the table, rows from the reload.

**Loading.** The `h1` and "Loading…" `Text` in the body, no table; the layout space is kept as `design-code.md#States` says (a design rule, no scenario; the visual reviewer looks at shot 7).

**Load error.** `ErrorWithRetry` (danger `role="alert"`, secondary "Try again", `--space-block` apart), no table; also shown when the name lookup failed.

**Empty (no lessons).** `Text` "This course has no lessons yet. Add a lesson on the course page." and a `TextLink` "Go to the course"; no table, no button.

**Not assigned.** The danger banner "This student is no longer assigned to this course." and the link "Go to the course"; the `h1` takes focus when the state follows a view change or a press, and none on a first load (web-client R36-S17); no table.

**Course page, Students table (changed look).** The name is accent link text with `--underline-offset` (as the Courses titles); the muted date line and the muted "Unassign" are unchanged. Before shot only for this table.

Left out of the plan: dialog states (no dialog), Russian wide widths (live check).

### Live-check items

All as a teacher, route `/teacher/courses/<id>/students/<studentId>` unless noted. None is a desktop shot.

1. 360 px, `en` and `ru`: the loaded list with a 60-letter Cyrillic lesson title, the badge and the button wrap, no truncation, no horizontal scroll, the last row clear of the tab bar. Reason: phone widths are not shot.
2. 360 px, `ru`: the pending status «Открытие урока: <long title>…» and the status «Урок закрыт: <long title>.» wrap; the title bar's long student name wraps. Reason: Russian at 360 is not a shot.
3. Main container 64rem to 72rem and wider, `ru`: the actions under the title at 72rem or less and beside it wider (the fifth shape's existing rule, with a numbered row and the badge after the title; check only). Reason: container widths between shots.
4. 200% zoom, `en`: the page, rows and banners, and the course page's Students table with its links: no clipped text. Reason: zoom is not a shot.
5. Keyboard pass at 64rem and above and below: Tab order (the rows' buttons, the tab bar), Enter and Space on Open and Close, focus kept on the row's button while the request runs and after the answer, a repeated Enter ignored; on the course page the order name link, "Unassign". Reason: focus is not visible in a still.
6. VoiceOver and NVDA: the status after Open or Close is announced once; the button name "Open lesson: <title>" is read; the status "Opening <title>…" is heard while the request runs; the badge text is read with its row and an open row is read with its hidden word "Open" and its "Close lesson: <title>" button. Reason: screen readers.
7. A pasted URL with no link state and a reload on the page: the title does not show a wrong name (decision 5), and the name appears after the lookup. Reason: browser history state.
8. Two tabs: unassign the student (or delete the lesson) in tab B, then press Open in tab A: the "no longer assigned" or "lesson gone" states, focus lands on a named element. Reason: concurrency.
9. A course with 100 lessons and a student with all lessons open: scroll, no jank, order by position (all rows are rendered, proposal decision 21; #367 owns `content-visibility`). Reason: data volume.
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
- `design-code.md#Components/Data table`: "the table always carries explicit ARIA roles" (`role="table"` etc.). "A third shape serves the Courses table: Title (a link to the course screen, accent text with `--underline-offset`), Language and row actions." "A fifth shape serves the course screen's lesson list: Title (a muted position number in a fixed slot before the title ...)" and Actions; "the position slot is optional"; "Just added" is "on the name line after the name (it wraps under the name when narrow)", the model for the badge after the title here. "Wide: ... rows reach the edge of the main area, content stops at `--list-width`; no outer box." "Narrow: each row is a block ... actions below ... dividers between rows, the table edge to edge." "In Russian the actions sit under the title when the main container is 72rem or less."
- `design-code.md#Components/Page header`: the title and the page action in one row; below `64rem` the title bar has the back button and the parent line (`#Components/Rail and phone tab bar`).
- `design-code.md#Tokens/Layout`: "A custom property whose value uses `cqi` ... must not be read inside `editor` or any other nested container" (so the table is not placed in a dialog).
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll ... Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ..., not by truncating."
- `design-code.md#Copy and languages`: "neutral, sentence case, second person, no apologies." Russian: formal «вы»; action buttons infinitive; a busy label is a noun («Вход…»); "A name stays in the base case through a colon form: «Деактивировать: {{name}}?»"; "Avoid demonstratives and possessives next to a name"; always ё; no «пожалуйста»; labels wrap and are not shortened.
- `design-code.md#Accessibility`: "When the pressed control disappears, focus moves to a named target, never to `<body>`; a view change focuses the new view's heading." Icon-only and visible-name rules: the visible word starts the accessible name (WCAG 2.5.3, "Unassign: <name>"). "Target size: controls are `--control-height`."
- `project-rules.md`: base rules (tokens only, no inline styles, pages in `src/pages/` import no CSS and set no `className`), C3 (new token only when none fits, listed), C7 (native elements, no key handlers on `<button>`), C9, C10, C14 (empty state = text + `src/ui/` action), C16 (no icon set, no emoji).
- `checklist.md`: "`<button>` for actions, `<a>`/`<Link>` for navigation"; "Async updates need `aria-live='polite'`"; "Handle empty states"; "Numerals for counts"; "Large lists (>50 items): `content-visibility: auto` on the rows, or paging; no list library (no new dependencies)". Departure, recorded: the lessons list is unpaged, up to 100 rows, all rendered, as the course page's lesson list is; follow-up #367 applies `content-visibility` to long `DataTable` lists (proposal decision 21).
- `accessibility.md#Operable/Focus visible` and `#Robust/Live regions`: "`StatusMessage` renders error banners with `role='alert'` and success or neutral banners with `role='status'`." Prefer native elements (`<button>`).
- `refactoring-ui.md#1. Visual hierarchy`: "Combine levers, don't multiply ... Labels are secondary ... a muted secondary button often beats loud red." `#7`: "Left-align by default."
- `critique-rubric.md`: personas Alex (many toggles by keyboard), Sam (screen reader), Casey (phone), Riley (0 and 100 lessons, two tabs); chunking: up to 4 visible options per decision point (here: one action per row).
- `visual-criteria.md` 1, 2, 6: one clear primary, spacing from tokens with groups closer inside than between, empty/loading/error states without layout jumps.

### Shot list

Desktop 1280x800, `en`, `frontend/screenshots/ui-lesson-access/`. Changed from the researcher's list (decisions 6, 19, 22): shot 1 shows closed rows with the badge after the title and open rows without one, and the pending crop shows an open row going to closed with the status "Closing <title>…" and the dimmed button.

Full screens (4):
1. `lesson-access-en.png`: the page with 4 lessons, mixed open and closed, one success status. The main screen.
2. `lesson-access-empty-en.png`: a course with no lessons (text and link).
3. `course-students-links-en.png`: the course page's Students table with the name links (the changed look).
4. `lesson-access-not-assigned-en.png`: the "no longer assigned" state with the link.

Crops (states of the changed components):
5. `lesson-access-row-busy-en.png`: one row while its request is pending: the dimmed button and the status "Closing <title>…".
6. `lesson-access-failed-en.png`: the danger banner above the table after a failed press.
7. `lesson-access-loading-en.png`: the `h1` and "Loading…".
8. `lesson-access-load-error-en.png`: `ErrorWithRetry`.
9. `lesson-access-row-focus-en.png`: a row's Open or Close button with the focus ring.
10. `lesson-access-gone-en.png`: the "lesson gone" line above the table.
11. `lesson-access-long-title-en.png`: a closed row with a long title that wraps, the "Closed" badge wrapping under it (the `.titleGroup` state; decision 33).

Before shot (the look changes): `before/course-students-en.png`: the Students table from `main` (a crop of shot 3). No phone or Russian shots (assertions and the live check).

## Risks

- An open row shows no visible state word: the state is carried by the visually hidden word "Open" after the title (decision 24), by the button "Close lesson: <title>" and by the absence of the badge. A teacher who scans for open lessons sees only the missing badge; adding an "Open" badge later is additive (decision 6). The `visual-reviewer` looks at it in shot 1.
- Toggling the wrong student: a pasted address has no link state, so no name; the list and its buttons wait for the lookup (decision 23, R3-S3), so a button is never live with an unnamed student. The cost is a longer loading state without link state, and a failed lookup blocks the page behind "Try again".
- Focus during a request: the buttons are `aria-disabled`, not native `disabled`, so focus never drops to `<body>` (decision 22); the cost is that a repeated press is ignored silently, and the status line is the only feedback.
- A 404 on `PUT` or `DELETE` is ambiguous (lesson gone, student unassigned, course gone): the reload decides (R3-S9, R3-S10); a reload that still lists the lesson shows the generic error, never "no longer exists".
- 100 lessons: the backend allows up to 100 per course, above the 50-item rule of `checklist.md`; all rows are rendered, as on the course page (decision 21); `content-visibility` is follow-up #367, no list library.
- No way back to the course on wide screens (decision 20): a teacher who moves from one student to the next goes through the rail "Courses", the Courses list and the course, or the browser's back button. Undo: a wide-only `TextLink`.
- Russian: «Открыть» and «Закрыть» differ by two letters from «Открыт» and «Закрыт»; the badge is on the title line, the hidden word is not visible and the button is a verb with the lesson title in its name.
- Follow-ups #360 and #364 restyle the Students table rows: this change touches only the name cell. Bulk open and close is #365.
