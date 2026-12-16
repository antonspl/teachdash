# Design

## Context

See proposal.md for the motivation and the decisions (D1-D26; D1, D4, D14 and D24 decided by the main agent on the engineer's delegation, the others by the orchestrator in the unattended run). On `main` the student's lessons page (`pages/StudentLessonsPage.tsx`, web-course-students R3 and R4) lists a course's lessons for one student, each row with the title, a "Closed" badge and a muted Open/Close button in one `ButtonRow flush`. The registry (`items/registry.ts`) has the entries `theory` and `gap-fill`; only gap-fill has an `AnswerResult`. `ButtonLink` (`ui/ButtonLink.tsx`) is the quiet link look used by "Preview" on the lesson page. `LessonPreviewPage` and `useLessonPreview` are the model for the page shell and the loader.

Backend contract (done; nothing to change): `GET /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/answers` (answers R9) returns, in part then item order and for answered items only, entries `{itemId, result (correct|wrong|unchecked), answer, submittedAt, itemChanged, acceptedAnswers|null, marks|null, checkedAt, comment, commentedAt, previous|null, item {type, title|null, payload}}`; `item` is the snapshot as answered. It has no part ids, no lesson title and no student name. `[]` means the lesson exists and has no answers; 404 is one identical `NOT_FOUND` for a removed student, a deleted lesson, another course or another teacher's data and a malformed id; 403 for a student or admin; 401 for no session. Closed lessons are readable.

## Goals / Non-Goals

- Goals: the "Results" link in every row; the results page with its states; the answered-item component; `en` and `ru`; 360 px; the whole-flow Playwright scenario.
- Non-goals: verdicts and comments (#481); voice and photo views (#479, #480); grouping by part; counts of answered items; the `/progress` request; hiding the link for lessons with no answers; a backend change; edits to `.agents/design/`; a per-page `document.title`.

## Decisions

1. **Names from the router state only (D4, D16).** The link passes `{lessonTitle, studentName}`. The page reads them when each is a non-empty string and ignores anything else. The h1 is `lessonResults.title` with the lesson title, else `lessonResults.titleFallback`; the back link is `lessonResults.back` with the name, else `lessonResults.backFallback`. No lookup of the student or the lesson; the page makes the answers request and the course request together. A reload keeps the history state, a pasted address has none (R5-S4); each key is read on its own. Without state the phone title bar shows the parent line "Lessons" (`lessonAccess.titleFallback`) and the back button "Back: Lessons" (D19); the back link of the page carries no state, so the student's page runs the R3-S3 lookup on return (R5-S9). Reason: the answers payload carries neither name; two lookups would add three requests on a pasted address and three scenario branches.
2. **Loader hook `useStudentResults(courseId, studentId, lessonId)` in `pages/`.** Reads the answers and the course (`getCourse`, for the content language) together with `Promise.allSettled`. The answers: a 404 is not found, a 401 reaches the session-ended flow of `api/client`, any other failure is a load error with retry (retry re-reads both). The course: a 404 is not found, a 401 as above, any other failure is tolerated (the UI language is the content language and the content carries no `lang` of its own), as D16 of the lesson preview.
3. **The answered-item component (D6, D7).** A new small `src/ui` component (working name `AnswerResultItem`), props `type`, `title`, `payload`, `result`, `answer`, `marks`, `acceptedAnswers`, `lang`. It renders a `Section` (`h2`: the title when non-empty, else the catalogue full name `items.types.<key>.full`, else `items.types.other.full`), then `ResultLine`, then, only when `registry.entryFor(type)` has an `AnswerResult`, `ItemBoundary` with `fallback={null}` around `AnswerResult` given `content = entry.project(payload)` (the projection runs inside the boundary, so a throwing `project` or `AnswerResult` leaves the heading and the result line), `answer`, `marks`, `acceptedAnswers` and `lang`. An unknown type or an entry without `AnswerResult` shows the heading and the result line only, with no "cannot be shown" line. `LessonItemView` is not reused. The result words are `studentLesson.result.*`.
4. **Flat list (D8).** The page maps the entries in the order returned to the component; no part headings, no unanswered items. Gap spacing: `--space-section` between items, `--space-group` inside an item.
5. **The link (D2 superseded by D24, D3).** In `StudentLessonsPage` the actions cell's `ButtonRow flush` gets `ButtonLink` (`muted` variant, D24) "Results" before the button. `ariaLabel` is `lessonResults.actionFor` with the lesson title; the link never has `aria-disabled`. The only change to the page is this link; R3-S6 to R3-S11 are untouched.
6. **Route and guard.** `App.tsx` gets `/teacher/courses/:courseId/students/:studentId/lessons/:lessonId` inside `<AppFrame>` and `<RequireRole role="TEACHER">`, next to the student lessons route; the rail item "Courses" stays current. AppFrame focuses the h1 after a link move; a first load moves no focus.
7. **Back and focus (D5).** The wide `BackLink` and the phone `TitleBar` back button lead to `/teacher/courses/{courseId}/students/{studentId}`; the student page focuses its h1 on arrival (R3-S12 precedent). Focus after a successful retry goes to the h1; after a failed one stays on "Try again"; a retry that turns into not found moves focus to the h1.
8. **Content language (D10).** `lang` is the course's `targetLanguage`, else its `instructionLanguage`; the code names no language (constitution section 9). Part-free page text carries the UI language.
9. **No new dependency; no migration.** Nothing under `backend/` changes and no Flyway migration is added. Constitution sections that apply: 3 (the frontend only hides UI; authorization is the backend's), 8 (the answers are the teacher's own student's; another teacher's address gives the same 404 state, R5-S7) and 9 (languages from the course, `en` and `ru` scenarios), 10 (no third-party host); section 5: no answer text goes to logs from the page.

## Existing tests this change edits

D1 (MODIFIED R3 and R4): an existing test is extended where the link makes it untrue, and no assertion or THEN is dropped or weakened. A fresh test-diff `reviewer` checks every changed existing test against its scenario (tasks 5.2). Tests are named by their titles, not by line numbers.

- `frontend/src/pages/StudentLessonsPage.test.tsx` "[web-course-students/R3-S1] The lessons of one student are listed with their access": the row-text expectations (regexes on the row's text content) and the "no link" assertion (`queryByRole('link')` is null) are extended to the three "Results" links and the rule "the only links in the page body are the Results links"; the badge, hidden-word and button assertions stay.
- Same file "[web-course-students/R3-S12] The phone back button leads to the course": the check that no link is on the page at 64rem and wider is extended to "no link but the Results links".
- `frontend/e2e/studentLessonsFit.spec.ts` "[web-course-students/R4-S2] The page fits a phone in ...": the row-shape assertion ("the word button on its own line") gets the link on that line; the no-scroll and the long-title checks stay.
- Same file "[web-course-students/R4-S3] Keyboard order and focus": the walk gets one more stop, the link "Results" before each row button; each focus-ring check covers both.
- Checked, edited only if they fail for the link: "[web-course-students/R4-S1] The page reads in Russian" and "[web-course-students/R4-S4] The page works at 200% zoom in ..." (`studentLessonsFit.spec.ts`), `frontend/e2e/courseStudentsFit.spec.ts`, `frontend/e2e/courseAssign.spec.ts` and `frontend/src/ruPages.test.tsx`. A changed line is named in the slice report.
- `frontend/e2e/studentSetup.ts` `Seeded`/`seedStudent` (first slice that needs it, task 1.1; D20): new return fields (the teacher's credentials, the student's id) and the options for the student's `name`, the course's `targetLanguage` and closing a lesson after the answer are additive; defaults keep today's behaviour; no existing spec reads fewer fields. The helper edit goes to the test-diff `reviewer` too.
- `frontend/src/i18n/busyLabels.test.ts` and the `copyRules` and `parity` tests read the new keys and the new `ru` strings: a rule they enforce that a new string breaks is fixed in the string, not in the test.

## Stale design-source lines

`.agents/design/` is NOT edited by this change (the run's standing decision: stale design lines are only listed for the engineer). No task edits it. The lines, for the engineer, with what each would need:

- `design-code.md#Components/Short link list`: "the open row is not a link until #135". Stale since #135 shipped the lesson page.
- `design-code.md#Redesign plan` intro: "The builder, student home, lesson and homework are not built (#115-#120, #134-#136 ...)" is stale for the built ones; `#Deferred`: "The right answer after a wrong pick ...: #126, #135" shipped in #135.
- `product-brief.md` "Capabilities and Constraints": "Planned (backlog)" lists #115-#120 and #132-#135 as planned, and "Current screens: login, set password, cabinet, profile, admin teachers, not found" is stale.
- `design-code.md#Components/Data table` lists five shapes and has no entry for the per-student lessons table (Lesson with badge, a "Results" link and Open/Close) that R3 shipped and this change extends.

## UI design

### Screens touched

- The student's lessons page `/teacher/courses/<c>/students/<s>`: each row's actions cell gains the muted link "Results" before the Open/Close button. No other change.
- The new results page `/teacher/courses/<c>/students/<s>/lessons/<l>`: back link or title bar, `h1`, the flat list of answered items, and the page states.
- No new dialog; no change to the rail or the tab bar.

### Layout (desktop and 360 px)

Student's lessons page, wide: the Actions cell (fit track) holds one `ButtonRow flush`: "Results" (muted link), `--space-button-gap`, then "Open"/"Close" (muted). The toggle keeps its x position in every row, the row height is unchanged. At 360 each row stays a block (title with number and badge, then the actions on their own line); the link and the button share that line and wrap under each other only when the language needs it (Russian «Результаты» + «Открыть» about 14.5rem of 21rem, an estimate, live-check item 1).

Results page: `Page layout="lesson"` as the lesson pages: a white reading area with a centred `--reading-width` column, `--text-reading` on `--line-height-reading`. From 64rem a `BackLink` stands above the `h1`; below 64rem the title bar holds the back button, the muted parent line (the student's name, or "Lessons" without a router state) and the `h1` (`--text-large`, wraps, no ellipsis). Order in the column: back link, `h1`, items (`--space-section` apart; inside an item `--space-group` between the result line and the per-gap rows). No card, shadow or divider between items; no part headings.

```
Results page, 1280 px (ready)                 Results page, 360 px (ready)
+--------------------------------------+      +------------------------+
| rail |  < Back: Anna Smith           |      | [<]  Anna Smith        |
|      |                               |      |      Results: Greetings|
|      |  Results: Greetings    (h1)   |      +------------------------+
|      |                               |      | Cats              (h2) |
|      |  Cats                  (h2)   |      | x Not correct          |
|      |  x Not correct                |      |   1 kitty              |
|      |    Gap 1  kitty        (right)|      |   2 dog                |
|      |    Gap 2  dog   Right answer: |      |     Right answer: ...  |
|      |                               |      |                        |
|      |  Describe your room    (h2)   |      | Describe your room     |
|      |  ? Waiting for the teacher    |      | ? Waiting for the ...  |
+--------------------------------------+      +--[tab bar]-------------+
```

Student's lessons page row, wide:

```
| 1  Greetings  [lock Closed]      [Results] [Open]   |
| 2  At the market                 [Results] [Close]  |
```

### States per screen (empty, error, loading, disabled, success)

- Student's lessons page: all states of R3-S4 to R3-S11 are unchanged. The link has no busy, empty or error state and is never `aria-disabled`; while a row's `PUT` or `DELETE` runs it stays live.
- Results page, loading: the `h1` (the title from the state, else "Results"), the back link, and the muted text "Loading…" in the body; no list, no spinner or skeleton.
- Load error: `ErrorWithRetry` (danger alert "The results could not be loaded." and the secondary "Try again", `--space-block` apart); a pending retry is `aria-disabled` and keeps focus; success focuses the `h1`.
- Not found: a danger `StatusMessage` (alert) and the `TextLink` "Go to the course"; the `h1` reads "Results"; no list.
- Empty (`[]`): the plain text "No answers yet." in the reading column under the `h1`, no role, no action, no icon, no image.
- Success: the list. An item of an unregistered type, or of an entry without `AnswerResult`, or with an `AnswerResult` that throws or returns nothing, shows the `h2` and the result line only.
- Disabled: none besides the pending retry. 401: the session-ended flow of web-auth R6.

### Copy (i18n keys and text)

New keys in `en` and `ru`; neutral tone, sentence case, no apologies, Russian without «пожалуйста», with «ё» and `…`. Reused unchanged: `studentLesson.result.correct|wrong|unchecked` (the result words), `items.types.<key>.full` and `items.types.other.full` (the untitled heading), `items.gapFill.*` (the gap rows, from the entry), `lessonAccess.toCourse`, `ui.loading`, `ui.tryAgain`, `titleBar.back`.

| Key | en | ru |
|---|---|---|
| `lessonResults.title` | Results: {{lesson}} | Результаты: {{lesson}} |
| `lessonResults.titleFallback` | Results | Результаты |
| `lessonResults.back` | Back: {{name}} | Назад: {{name}} |
| `lessonResults.backFallback` | Back: Lessons | Назад: Уроки |
| `lessonResults.action` | Results | Результаты |
| `lessonResults.actionFor` | Results: {{title}} | Результаты: {{title}} |
| `lessonResults.empty` | No answers yet. | Ответов пока нет. |
| `lessonResults.loadFailed` | The results could not be loaded. | Не удалось загрузить результаты. |
| `lessonResults.notFound` | These results are not available. The student may have been unassigned or the lesson removed. | Эти результаты недоступны. Возможно, ученик откреплён или урок удалён. |

The accessible name of the link starts with the visible word (WCAG 2.5.3) and ends with the object, as "Open lesson: ..." does. A name stays in the base case after the colon.

### A11y (focus order, keyboard, aria-*)

- Student's lessons page: Tab order per row is "Results", then "Open"/"Close" (R4-S3 as modified); the link is an `a` with `href` (Enter follows it; Cmd, Ctrl and middle click open a tab); no `aria-disabled` on it. A link move focuses the destination `h1` (`tabIndex={-1}`); a first load and a reload move no focus.
- Results page: the back link (wide) or the back button (narrow) is the first stop; the content has no controls of its own (`AnswerResult` of gap-fill is read-only). Heading levels `h1`, `h2` (items); no level is skipped; items are `Section`s.
- Result lines are icon + word; the icons are `aria-hidden`; the per-gap rows carry the entry's visually hidden "Correct" or "Not correct" word. Error banners are `role="alert"`; the empty text has no role.
- After a successful retry the pressed button is gone: focus goes to the `h1`, never `<body>`. A retry that fails keeps focus on "Try again".
- Content blocks carry the course `lang`; the page's text carries the UI language.

### Components and tokens (reused or new)

- Reused: `ButtonLink` (with a new additive `muted` variant, D24: it reuses the existing `Button.module.css` `muted` classes; the quiet look and its other users, the lesson page's Preview link among them, do not change), `ButtonRow`, `DataTableRow` (the row), `Page layout="lesson"`, `BackLink`, `TitleBar`, `PageIntro`, `Section`, `ResultLine`, `ItemBoundary`, `ErrorWithRetry`, `StatusMessage`, `Text`, `TextLink`, `registry.entryFor`, `ItemTypesContext`, `catalogue`.
- New: the answered-item component in `src/ui` (D6), the page `StudentResultsPage` and its loader hook `useStudentResults`; the keys `lessonResults.*`.
- New tokens, radii, shadows and dependencies: none. Tokens in play: `--control-height`, `--space-button-gap`, `--space-group`, `--space-section`, `--space-block`, `--reading-width`, `--text-reading`, `--line-height-reading`, `--text-title`, `--text-large`, `--text-base`, `--text-small`, `--color-surface-sunken`, `--color-text`, `--color-success-text`, `--color-danger-text`, `--color-neutral-text`, `--color-rail`, `--topbar-height`, `--icon-size`.

### Visual plan per screen and state

Student's lessons page (changed: one link per row)
- Hierarchy: primary = the lesson title (row title, `--text-base`, text colour); secondary = the row actions "Results" (muted link, muted text colour) and "Open"/"Close" (muted word button); tertiary = the position number and the "Closed" badge. One element per kind; no primary button on the page.
- Layout wide: the link is the first control of the existing `ButtonRow flush` in the Actions cell (fit track), `--space-button-gap` before Open/Close, controls `--control-height`, hover `--color-surface-sunken` under `@media (hover: hover)`, the focus ring as `design-code.md#States`; the toggle keeps its x position in every row.
- Layout 360: each row stays a block; link and button share the actions line and wrap only if the language needs it; no horizontal scroll; the last row clear of the tab bar. Density: row height unchanged on desktop.
- States: during a PUT/DELETE the link stays active; the link has no busy, empty or error state.

Results page, ready
- Hierarchy: primary = the `h1` "Results: <lesson>" (`--text-title`, 600; phone title bar `--text-large`); secondary = each item's `h2` (snapshot title, `--text-large` 600) and its result line (icon + word, `--text-base` 600, `--color-success-text` / `--color-danger-text` / `--color-neutral-text`); tertiary = the per-gap rows from the entry (`--text-base`, right answers muted). The back link above the `h1` on wide (`TextLink`); on phones the title-bar back button with the student's name as the parent line (`--text-small`, muted; "Lessons" without a router state).
- Layout: `Page layout="lesson"`; items are `Section`s `--space-section` apart; inside an item `--space-group` between the result line and the rows; no card, no shadow, no divider; flat list. Density: one block per answered item only; the same density as the student lesson page. Long titles and Cyrillic answers wrap (`overflow-wrap: anywhere` where the components set it), never truncated. Phone: one column, the title bar (`--color-rail`, minimum `--topbar-height`) grows with the wrapped title; the last item clear of the tab bar.

Results page, unregistered type, entry without `AnswerResult`, or untitled item
- The `h2` is the title, else the type's catalogue full name, else "Other item"; under it only the result line. No "cannot be shown" line. Same spacing.

Results page, loading
- The `h1` with the fallback or the state title, `Text` "Loading…" under the back link; no list; the space of the first section is not reserved.

Results page, load error
- `ErrorWithRetry` in `PageIntro`; a busy retry keeps focus (`aria-disabled`); success focuses the `h1`.

Results page, not found
- A danger `StatusMessage` (alert) and the `TextLink` "Go to the course"; the `h1` "Results"; no list.

Results page, empty
- `Text` "No answers yet." in the reading column under the `h1`, no role, no action, no icon, no image.

### Live-check items

Each item names route, account and state; none is a shot (phone, `ru` and browser behaviour are not shot). They feed the PR block "Live check".

| Route and account | State | Why not a shot |
|---|---|---|
| `/teacher/courses/{c}/students/{s}` teacher, `en` and `ru`, 360 px | rows with the link, a 60-letter lesson title, a closed and an open lesson | phone and ru are not shot; the phone Playwright assertions check no side scroll, the live check checks the look |
| same, 200% zoom | link + button wrap, no clipping | zoom is not a shot |
| `/teacher/courses/{c}/students/{s}/lessons/{l}` teacher, `en`, 200% zoom | back link, `h1`, items and per-gap rows wrap, no side scroll, no clipping (R5-S14) | zoom is not a shot |
| same, 360 px, a 60-letter student name and lesson title, reached from the link | title bar: back button, parent line and `h1` wrap with no ellipsis | phone width; the title bar state is not in the shot list |
| same, keyboard | Tab: title row has no stop, then Results, then Open/Close, next row; Enter on Results; Back returns with focus on the student page h1 | order is asserted in tests; a manual pass confirms |
| `/teacher/courses/{c}/students/{s}/lessons/{l}` teacher, `ru`, 1280 and 360 | answers in Cyrillic, wrong gap with right answers, h1 «Результаты: …», back «Назад: …» | other locale and phone width |
| same, 360, 25 gaps all wrong | long right answers wrap, no side scroll | phone width |
| same, pasted address (no router state) | h1 "Results", back "Back: Lessons" | needs a fresh tab, not a shot |
| same, reload of the page opened from the link | names kept or not (state survives a reload: inference) | behaviour, not a look |
| same, student unassigned in another tab, then Try again | not-found state; focus not on `<body>` | two-tab timing |
| same, as admin, as student, signed out | `/admin`, `/student`, login | role routing, no shot |
| same, 401 mid-session (session ended in another tab) | session-ended flow | needs a real expiry |
| same, Safari (iPhone) | link press, focus ring, no stuck hover | browser difference |

(The "same, reload" row is also scenario R5-S4; the live check confirms the names are kept on a reload in Safari and Chrome. The "pasted address" row is the engineer's D4 check: the page shows no student name and no lesson title.)

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins. Quotes are shortened; `file#Heading` as `.agents/design/index.md` names them.

- `design-code.md#Direction`: "Status is never colour alone: success, neutral and danger always carry an icon and a word." "One accent ... used rarely, for actions and place, never for status."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Quiet: transparent, text colour, hover fill." "Edit actions on part and item heads ... are words only, in muted text colour." "Do not append arrows to button text."
- `design-code.md#Components/Data table` (Narrow): "each row is a block ... the actions below"; "the table edge to edge"; row actions of the lesson list are word buttons; Russian actions drop under the title at 72rem or less.
- `design-code.md#Components/Lesson and homework (student)`: "The text column is `--reading-width`, centred in a white reading area, `--text-reading` ...; headings `--text-large`." "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)."
- `design-code.md#Components/Rail and phone tab bar`: the narrow title bar shows "a small muted parent line above [the title] when there is one, and a back icon button when the page has a parent"; the title wraps, "never an ellipsis".
- `design-code.md#States`: Focus ring `--border-width-strong` in `--color-focus-ring` at `--focus-offset`; hover only under `@media (hover: hover)`; "Page loading is the text 'Loading…' in the page body ... no spinner or skeleton"; "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets"; a pending retry is `aria-disabled` and keeps focus.
- `design-code.md#Tokens/Space (named by role)` and `#Space and shape`: "`--space-adjacent` inside a thing, `--space-inline` between siblings on a line, `--space-group` inside a group ..., `--space-block` between blocks ..., `--space-section` between sections"; "Parents lay children out with `gap`"; "One radius ... a card is not wrapped around everything"; "Buttons never touch fields, cards or each other (`--space-button-gap`)".
- `design-code.md#Accessibility`: "Use native keyboard behavior first"; "a view change focuses the new view's heading unless a rule names another target"; "When the pressed control disappears, focus moves to a named target, never to `<body>`"; icons that carry no information are `aria-hidden`; error banners `role="alert"`, success and neutral `role="status"`.
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ..., not by truncating."
- `design-code.md#Copy and languages`: neutral, sentence case, second person, no apologies; Russian: formal tone, no «пожалуйста», «ё», «» quotes, `…`; a name stays in the base case through a colon form («Результаты: {{title}}»); an accessible name starts with the visible word.
- `project-rules.md`: "pages in `frontend/src/pages/` import no CSS and set no `className`: they use `src/ui/` components"; C3 tokens only (list each new token: none here); C7 native elements first; C9/C18 touch floor 24 px, controls `--control-height`; C10 "A message says what happened and how to fix it"; C14 "Empty states are text plus a `src/ui/` action. No image assets."
- `accessibility-wcag22.md`: 2.4.4 link purpose (a link's purpose is clear from its text or its context), 2.5.3 label in name, 2.4.11 focus not obscured, 2.5.8 target 24 px, 1.4.4 resize 200%, 1.4.10 reflow, 1.4.1 not colour alone.
- `checklist.md#Navigation & State`: "Links use `<a>`/`<Link>` (Cmd/Ctrl+click, middle-click support)"; `#Content Handling`: "Text containers handle long content ... `overflow-wrap: anywhere`"; "Handle empty states".
- `visual-layout.md#Apply`: "Let hierarchy follow product priority"; "Keep distinct content visually distinct without turning every group into an isolated component"; "Make responsive behavior structural"; DOM and focus order agree with the visual order.
- `refactoring-ui.md#7`: left-align by default; one primary per view; `critique-rubric.md` working-memory rule: up to 4 actions per decision point (the row has two).

### Shot list

Desktop 1280x800, `en`, teacher; only these shots, with the final set's two later crops C8 and C9 (no phone, no `ru`), each with its reason; saved in `frontend/screenshots/ui-student-progress/` by `.agents/zshots.md`.

Full screens (4):

1. F1 `student-page-results-links`: the student's lessons page with 3 lessons (one closed, one open), the "Results" link and Open/Close in each row. Reason: the one change to the existing page.
2. F2 `results-mixed`: the results page with a wrong gap-fill item (rows, right answer), a correct one, an untitled gap-fill item (shows "Gap fill") and an item of an unregistered type (result only; C5 covers that look). Reason: the main screen of the change.
3. F3 `results-empty`: the same route for a lesson with no answers, "No answers yet.". Reason: the issue names it.
4. F4 `results-not-found`: the not-found state with its link. Reason: an error state of the main screen; one 404 for four causes.

Element crops (states of the changed components):

- C1 `row-before` (from `main`) and C2 `row-after`: the actions cell of one row, before and after. Reason: the look changes.
- C3 `link-focus`: the "Results" link with the focus ring. Reason: a new interactive element.
- C4 `link-hover`: the link's hover, muted text to text colour (no fill), next to the muted button. Reason: the hover state seen, not only read.
- C5 `result-unregistered`: one item block of an unregistered type, heading and result line only. Reason: the fallback look.
- C6 `results-loading`: the loading state (held request). Reason: a state of the page.
- C7 `results-load-error`: the alert with "Try again". Reason: a state of the page.
- C8 `row-pending-put`: a lesson row while its Open/Close PUT is pending, "Open" dimmed, "Results" not. Reason: the pending row state shows the link stays usable.
- C9 `results-retry-pending`: the results page load error while "Try again" is pending. Reason: the pending look of the retry button.

## Risks / Trade-offs

- A pasted or bookmarked results address has no names (D4): a teacher with many students cannot tell whose answers they see except through the back link. Accepted by the engineer's delegation; undo is the two R3-S3 lookups.
- Gap-fill's `AnswerResult` shows "Gap n", the sent answer and "Right answer: ..." but not the sentence: for a long text the teacher sees answers without context. The issue says `AnswerResult` only; not changed here.
- "Waiting for the teacher" read by the teacher is slightly odd (it is the teacher's own to-do); the standing decision reuses these words and the verdict UI (#481) will change it.
- The list shows answered items only: the page cannot say "3 of 5 answered" (D8).
- The link is live during a press: leaving the page mid-request is already safe (the `mounted` guard of the page).
- The row link opens on a lesson the student may have never opened: the page answers "No answers yet." (D14).

## Migration Plan

None: no data, no backend, no Flyway migration.

## Workflow follow-up

- Run the code review gate with the `code-gate-reviewer` and the `visual-reviewer` together, with the review range, the screenshot folder and the live-check plan.
- List in the PR block "Decisions to check" the "Engineer must look" items (D1, D4, D8, D15, D24), the routine ones of the proposal's decision log, and the stale design-source lines of "Stale design-source lines" with what each would need; nothing under `.agents/design/` is edited.
- Post the PR block "Live check" from the live-check items.
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-course-students` R5 and R6; MODIFIED R3 and R4) and verify scenario coverage.
