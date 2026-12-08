# Design

## Context

`/teacher` is the Courses page (#115). There is no course page: no route `/teacher/courses/:id`, no lessons API client and no frontend function for `GET /api/teacher/courses/{id}`. `CourseDialogs.tsx` holds a non-exported submit hook and the rename dialog; there is no confirmation dialog component (the admin teachers page has the closest pattern). The rail's role link uses `end`. The lessons API is complete (`openspec/specs/lessons`). The decisions D1-D17 and E1-E6 are in the proposal's Clarifications.

## Goals / Non-Goals

- Goals: the course page with the lesson list, create, rename, Up and Down, delete with confirmation, the link from the Courses list, strings in `en` and `ru`.
- Non-goals: the lesson tree, drawer, builder and lesson page (#117), the student count in the delete dialog (#137), drag and drop, client-side title rules.

## Decisions

1. **One page, no tree (D1).** `Page layout="full"` with the header (the `h1`, and "Add lesson" once the list has loaded, D20), a status line, then the table. It is the design code's "course screen" at every width. The tree's lesson links need a lesson page that #117 adds.
2. **API client.** `api/lessons.ts` next to `api/courses.ts`: list, create, rename, move, delete and a course read (`getCourse`) for the `h1`. Ids stay strings. Lesson `{id, title, position, createdAt, updatedAt}`.
3. **Title while loading (D8).** The Courses list links with `state={{ title }}`; the page shows that title, else "Course", until `GET /api/teacher/courses/{id}` answers. The `h1` exists at navigation time, so `AppFrame`'s view-change focus lands on it.
4. **Two loads, one error.** The course and the lessons load in parallel. A 404 from either one alone or both gives the not-found state (D11, D24), the same for foreign, unknown and malformed ids. Any other failure gives `ErrorWithRetry` ("The lessons could not be loaded."); the `h1` shows the course title when the course loaded, else the link state title, else "Course". A 401 goes through the session-ended flow.
5. **No client validation (D15).** The dialogs send what was typed and show the backend's codes through `useFieldErrors`. `LESSON_LIMIT_REACHED` has no `errors`, so it is a dialog banner; the button stays enabled because the frontend does not know the limit.
6. **Shared submit hook (D6).** The submit hook of `CourseDialogs` is lifted into a shared module and used by the course and lesson dialogs. The confirmation dialog for Delete uses the same busy and error behaviour with no field.
7. **List state (D9, D10).** The list is loaded on mount. "Add lesson" is shown only once the list has loaded (D20), so a create never lands in a list that was not loaded. After a create the 201 lesson is placed by the `position` the response returns, and the move buttons and their disabling use each row's `position`; after a rename the row is replaced by id; after a move or a delete the list is requested again (the move response holds only the moved lesson, a delete shifts later positions). After a successful delete the row is removed from the local list at once and the "deleted" status shows, then the list reloads (D28); after a move the current rows stay until the reload answers. If the reload fails the remaining rows stay, a danger `StatusMessage` with a "Try again" button is shown above the table and focus keeps its target (D19). A load answered late is dropped when a newer one was started, as in the Courses page.
8. **Move.** "Up" and "Down" send `{position: current - 1}` and `{position: current + 1}`. An in-flight ref ignores presses of every row action and of "Add lesson" from the move press until its reload answers, success or failure (D25, D26), so no dialog opens mid-move and the focus step never meets an open dialog; the buttons are not disabled meanwhile, because disabling would drop focus. After the answer focus is set explicitly to the same button on the moved row, or to the other move button when that one is disabled.
9. **Delete focus and one 404 rule (D10, D23).** The target is chosen before the dialog unmounts: the next lesson's "Rename" button, else the previous lesson's, else "Add lesson"; the dialog's `fallbackFocus` points at it, because the opener leaves the document. After a successful delete the target is chosen on the local list after the row was removed (D28). A 404 on rename, move or delete uses the same target, the lesson-gone message and a list reload; a create answered with 404 means the course is gone, so the dialog closes, the not-found state of R5-S6 shows and focus moves to its h1 (D27, D29). The target lives in the kept rows while a reload runs or fails (D19).
10. **Title bar back (phone).** Below 64rem the title bar has the back button named "Back: Courses" and the muted parent line "Courses" (as `ProfilePage` does with `TitleBar back`); `PageHeader` gets an optional back extension or the page composes `TitleBar` itself, the implementer's choice with the same result.
11. **Rail (D13).** The role item drops `end` so it stays current on `/teacher/courses/:id`; `/profile` is unaffected.
12. **Data table preset (D3).** A new preset (Title, Actions) in `DataTable.tsx` with a grid template from existing tokens; the title cell holds the muted position number and the title text. Narrow: block rows with the buttons on their own line.
13. **Specs (D16).** New `web-content-structure` R5-R8; MODIFIED R1 and R4. `web-client` R36 is not modified: its scenarios say the role item is current on `/teacher`, which still holds; the sub-route is covered by R5-S1 and R5-S8.
14. **Tree states for #117 (D14, E6).** Proposed here, built in #117. Empty course: under the course name a muted `--text-small` line "No lessons yet." and a quiet "Add lesson" below it. Empty lesson: when expanded, one muted `--text-small` row "No parts yet."; the lesson row stays a link. Loading: the pane keeps its fixed `--tree-width` and shows muted "Loading…" in place of the list with `aria-busy="true"`, no skeleton. Error: a compact `ErrorWithRetry` in the pane; the course name and the Hide and Show lessons controls stay. Disabled: the tree is never disabled as a whole; a control that cannot act uses native `disabled` at `--opacity-disabled`; while a lesson move runs the rows stay focusable.

## Risks / Trade-offs

- **Focus after a move or a delete.** React may move or recreate the keyed rows and a newly disabled button drops focus to `<body>`; focus is set explicitly (decisions 8 and 9), the rows stay mounted while the reload runs or fails (D19) and the live check covers it, because the unit tests cannot confirm browser behaviour.
- **400 tab stops.** 100 lessons with four buttons each; `content-visibility` is not used (D17), accepted.
- **Existing scenarios and tests change.** R1-S1 and R4-S3 and `courses.spec.ts` and `CoursesPage.test.tsx` assume a plain-text title; task 2.1 updates them.
- **Russian wrap.** Four Russian row words may wrap to two lines at 360 px; the live check covers it.
- **Table semantics.** The table loses "ordered list" semantics; the position number and the move status make up for it.
- The wording of the not-found message, the lesson-gone message and «Вверх» and «Вниз» is the researcher's and the spec writer's; the engineer may reword.

## Migration Plan

No Flyway migrations, new dependencies, external services or deployment steps. No new design token, no new icon.

## UI design

### Screens touched

- `/teacher/courses/:courseId` (teacher): the course page with the lesson list, the "Add a lesson" dialog, the "Rename lesson" dialog, the "Delete lesson" confirmation dialog, and the loading, empty, error and not-found states.
- `/teacher`: each course title becomes a link; nothing else changes.
- The rail's "Courses" item (current on the course page) and the phone title bar (back button and parent line).
- Admin and student screens: unchanged.
- `.agents/design/design-code.md` "Data table" and the course screen text are updated by task 6.1 (D21).

### Layout (desktop and 360 px)

At 64rem and wider: `Page layout="full"`; the header is one row, the `h1` (the course title) on the left and the accent primary "Add lesson" (icon `plus`, shown once the list has loaded) on the right, capped to `--list-width`, `--space-block` below. The status message sits under it, then the lessons table: Title (muted position number, then the title) and Actions (muted word buttons Rename, Up, Down, Delete). No outer box, dividers between rows, rows on `--color-surface`, hover `--color-surface-sunken`, edge to edge with `--list-gutter`. The tree is not built here.

Below 64rem: the title bar (`--color-rail`, `--text-large`) holds the back icon button (`chevLeft`, label "Back: Courses"), the muted parent line "Courses" and the `h1`, which wraps. "Add lesson" sits under the bar once the list has loaded. Rows are blocks: number beside the first line of the title and the title wrapping under the title, not under the number (`overflow-wrap: anywhere`), the four word buttons on their own line (two lines in Russian if needed), dividers edge to edge, tab bar clearance at the end.

```text
1280 /teacher/courses/c1                          360 /teacher/courses/c1
+------+----------------------------------+      +--------------------------+
| rail | English B1        [+ Add lesson] |      | < Courses                |
|      | (status: moved to position 2...) |      | English B1               |
|Courses| Title           Actions         |      +--------------------------+
|Profile| ---------------------------------|      | [+ Add lesson]           |
|      | 1  Greetings    Rename Up Down Del|      | 1  Greetings             |
|      | 2  At the market Rename Up Down.. |      | Rename Up Down Delete    |
|      | 3  Past simple  Rename Up Down Del|      | ------------------------ |
+------+----------------------------------+      +=====+====================+
                                                 |Courses|Profile|  (tab bar)
```

### States per screen (empty, error, loading, disabled, success)

| Surface | States |
| --- | --- |
| Course page | Loading: the `h1` (link state title, else "Course") shown with no "Add lesson", body text "Loading…", no skeleton, no table. Empty: the `h1`, "Add lesson" and the text pointing to it, no table, no second button. Error: `ErrorWithRetry` under the header ("The lessons could not be loaded." and "Try again"), no "Add lesson" and no table. Not found: `h1` "Course", danger message, link "Go to courses", no "Add lesson". Data: the table. Success: a `StatusMessage` (success) above the table after create, rename, move and delete, replaced by the next action. Failure of a move or a stale lesson: danger `StatusMessage` above the table (alert). A failed reload after a move or delete: the old rows stay, a danger alert with "Try again" above the table (D19). |
| Row buttons | "Up" disabled on the first row and "Down" on the last (native `disabled`, `--opacity-disabled`, `cursor: not-allowed`); during a move presses of any row action and of "Add lesson" are ignored and the buttons stay enabled. |
| Create and rename dialogs | Busy: submit disabled, "Creating…" or "Renaming…", `aria-busy`, Cancel and close disabled, Escape ignored. Title error under the field with focus on it. Limit, gone and generic failures: danger banner in the dialog (the gone message on rename closes the dialog and shows above the table). Values kept on every failure. |
| Delete dialog | No field. Busy: "Delete lesson" disabled, "Deleting…", `aria-busy`, "Keep lesson" and close disabled, Escape ignored. Failure: danger banner in the dialog. |

### Copy (i18n keys and text)

| Key | en | ru |
| --- | --- | --- |
| `lessons.pageTitleFallback` | Course | Курс |
| `lessons.add` | Add lesson | Добавить урок |
| `lessons.tableLabel` | Lessons | Уроки |
| `lessons.columns.title` / `.actions` | Title / Actions | Название / Действия |
| `lessons.empty` | No lessons yet. Use the button above to add the first one. | Уроков пока нет. Добавьте первый урок кнопкой выше. |
| `lessons.loadFailed` | The lessons could not be loaded. | Не удалось загрузить уроки. |
| `lessons.courseNotFound` / `.toCourses` | This course could not be found. Go back to your courses and pick another one. / Go to courses | Курс не найден. Вернитесь к списку курсов и выберите другой. / К списку курсов |
| `lessons.create.title` / `.titleLabel` | Add a lesson / Title | Новый урок / Название |
| `lessons.create.submit` / `.submitting` / `.cancel` | Create lesson / Creating… / Cancel | Создать урок / Создание… / Отмена |
| `lessons.rename.title` / `.action` / `.actionFor` | Rename lesson / Rename / Rename: {{title}} | Переименовать урок / Переименовать / Переименовать: {{title}} |
| `lessons.rename.submit` / `.submitting` | Rename / Renaming… | Переименовать / Переименование… |
| `lessons.move.up` / `.upFor` | Up / Up: {{title}} | Вверх / Вверх: {{title}} |
| `lessons.move.down` / `.downFor` | Down / Down: {{title}} | Вниз / Вниз: {{title}} |
| `lessons.delete.action` / `.actionFor` | Delete / Delete: {{title}} | Удалить / Удалить: {{title}} |
| `lessons.delete.title` | Delete “{{title}}”? | Удалить «{{title}}»? |
| `lessons.delete.body` | The lesson and everything in it are deleted. This cannot be undone. | Урок и всё его содержимое будут удалены. Это действие нельзя отменить. |
| `lessons.delete.confirm` / `.confirming` / `.cancel` | Delete lesson / Deleting… / Keep lesson | Удалить урок / Удаление… / Оставить урок |
| `lessons.created` | Lesson “{{title}}” added. | Урок «{{title}}» добавлен. |
| `lessons.renamed` | Lesson renamed to “{{title}}”. | Урок переименован: «{{title}}». |
| `lessons.deleted` | Lesson “{{title}}” deleted. | Урок «{{title}}» удалён. |
| `lessons.moved` (variables `position` and `total`, not `count`) | “{{title}}” moved to position {{position}} of {{total}}. | Урок «{{title}}» перемещён на позицию {{position}} из {{total}}. |
| `lessons.errors.gone` | This lesson no longer exists. The list has been updated. | Этого урока больше нет. Список обновлён. |
| `errors.LESSON_LIMIT_REACHED` | You have reached the lesson limit. | Достигнут предел числа уроков. |

The back parent line reuses `rail.courses` ("Courses" / «Курсы») and the back button reuses `titleBar.back`. Title field errors reuse the `fieldErrors.*` codes. The delete body is its own key so #137 can add the student-count sentence. Russian follows `design-code.md` "Copy and languages": infinitives on buttons (the exception «Вверх» and «Вниз», D7), nouns for busy labels, «» quotes, no «пожалуйста», ё. The wording of the not-found and gone messages is the researcher's; the engineer may reword.

### A11y (focus order, keyboard, aria-*)

- Order: skip link, rail (64rem and wider) or back button (below 64rem), "Add lesson", each row's Rename, Up, Down, Delete (a disabled button is skipped), then the tab bar below 64rem.
- The table has role `table` named "Lessons" (web-client R37); every row button has the visible word and the accessible name "Word: {title}" (starts with the visible label, WCAG 2.5.3). The position number is visual only.
- Dialogs are native `<dialog>`; first focus is Title, or "Keep lesson" in the delete dialog; Escape closes unless busy; focus returns to the opener except where the action removed it (D10).
- After a move: focus on the same button, else the other move button; after a delete, and after a 404 on rename, move or delete: the next lesson's "Rename" button, else the previous, else "Add lesson"; never `<body>`, also when the reload fails (the rows stay). Statuses are `role="status"` and take no focus; error banners are `role="alert"`.
- On a view change the `h1` takes focus (web-client R36). "Courses" in the rail has `aria-current="page"` on the sub-route.
- Errors: `aria-invalid` and `aria-describedby` on Title, focus on it (web-client R17-S3).
- Up and down buttons are the single-pointer alternative to dragging (WCAG 2.5.7); no drag and drop.

### Components and tokens (reused or new)

- Reused: `Page`, `PageHeader`, `TitleBar`, `DataTable`, `Dialog`, `TextInput`, `Button` (primary, secondary, muted, danger), `StatusMessage`, `ErrorWithRetry`, `Text`, `TextLink`, `useFieldErrors`, icons `plus` and `chevLeft`, `Rail`.
- Extended: `DataTable` gets a Title and Actions preset with a position slot; `Rail` drops `end`; `PageHeader` may take a back extension; the course title in `CoursesPage` becomes a `TextLink`.
- New: the course page, the lesson dialogs, `api/lessons.ts` and the course read.
- Tokens: no new token. Existing: `--color-surface`, `--color-divider`, `--color-surface-sunken`, `--color-text-muted`, `--list-gutter`, `--list-width`, `--dialog-width`, `--space-block`, `--space-group`, `--space-adjacent`, `--space-button-gap`, `--text-small`, `--text-title`, `--weight-strong`, `--control-height`, `--tabbar-height`, `--opacity-disabled`, `--underline-offset`, `--shadow-overlay` (overlays only).
- No new dependency, no new icon (arrow-up, arrow-down, trash and pencil exist but the row actions are words only).

### Visual plan per screen and state

- **Course page, data, 1280x800.** Primary: the `h1` (`--text-title`, 600) and the one accent primary "Add lesson". Secondary: lesson titles (400). Tertiary: position numbers (muted, tabular figures) and the word buttons (muted, `--text-base`, `--space-button-gap`). Rows `--color-surface`, `--color-divider` between rows, hover `--color-surface-sunken` only where hover is supported, no box, no shadow. Density as the Courses table (row height from `--control-height` buttons).
- **Course page, 360.** As described in the layout; the back button, parent line and wrapped `h1` in the title bar; word buttons wrap to a second line in Russian.
- **Loading.** The `h1` visible, no "Add lesson" yet; the body is only "Loading…" (`Text`); no skeleton, no table; the header keeps its height so "Add lesson" appearing moves nothing below it.
- **Empty.** The header and one paragraph (`Text`) in a column of `--content-width`; no table, no second button.
- **Error.** `ErrorWithRetry` (danger banner, alert icon, secondary "Try again") under the header; no "Add lesson".
- **Not found.** `h1` "Course", danger message, `TextLink` to `/teacher`; no "Add lesson".
- **After a move.** Success status above the table; the first row's "Up" and the last row's "Down" disabled (`--opacity-disabled`); a failed move shows a danger banner above the table.
- **Dialogs.** `Dialog`, `--dialog-width`, `--shadow-overlay`, padding `--space-block`. Create and rename: title `--text-large`, one Title field, Cancel (secondary) and the primary, right-aligned and stacked on phones with Cancel above. Delete: the title is the question, one paragraph (`Text`), then "Keep lesson" (secondary, first focus) and "Delete lesson" (danger fill), stacked on phones with "Keep lesson" first. Field error: danger text and border plus alert icon, never colour alone.
- **Courses list change.** The title cell becomes a `TextLink` (accent, underline offset `--underline-offset`); the rest is unchanged.

### Live-check items

Teacher account unless stated.

| Route, locale, width | State and reason |
| --- | --- |
| `/teacher/courses/<id>`, en and ru, 360x800 | Rows with a long Cyrillic title and four ru word buttons: wrap, no overflow, no truncation (phone width and ru are not shot). |
| same, 1024x800 | Page header and table at 64-80rem; no layout change expected. |
| same, en, 360x800 | Back button focus and the parent line "Courses"; back returns to `/teacher` and focuses its `h1`. |
| course with 1 and with 2 lessons, keyboard | "Up" and "Down" disabling at the edges and focus after each move; the status is announced. |
| delete the last remaining lesson, the middle lesson, the last row | Focus goes to "Add lesson", the next lesson's "Rename", the previous lesson's "Rename". |
| a course with 100 lessons, press "Add lesson" | `LESSON_LIMIT_REACHED` danger banner in the dialog, the title kept (needs 100 lessons of data). |
| `/teacher/courses/not-a-uuid` and another teacher's course id | The not-found state, no data leak; look: the `h1` "Course", one danger message and the link, no "Add lesson", the layout steady and the same for both ids. |
| the course page with the lesson request held (throttled) | The loading look: the `h1` and "Loading…" with no "Add lesson", no skeleton, no jump of the layout when the list arrives. |
| the rename dialog on a lesson, en, 1280x800 and 360x800 | One Title field with the current title, Cancel secondary and "Rename" primary; stacked on the phone with Cancel above; first focus on Title. |
| `/teacher/courses/<id>` from `/teacher` at 360x800, en and ru | The phone title bar on the course page: back icon button, the muted parent line "Courses", the wrapped `h1`, `--text-large` 600, no ellipsis; the look, not only the focus. |
| a move or a delete with the reload request failing (offline after the click) | The old rows stay, the alert with "Try again" appears above the table, and focus stays on the named control, never `<body>`. |
| press a row action and "Add lesson" while a move runs (throttled) | Nothing opens until the move answers; no dialog; focus lands on the move button after. |
| the course page with the backend failing (offline) | `ErrorWithRetry` and "Try again". |
| `/teacher`, ru, 360x800 | A course title as a link wraps, "Переименовать" below it. |
| the course page at 200% zoom, reduced motion | No horizontal scroll, no clipped control. |

### Shot list

Desktop 1280x800, English, teacher account. Full screens:

1. `courses-list-links.png`: `/teacher` with title links (the look changes); a before crop of one row from `main` and the after as a full screen.
2. `course-lessons.png`: the course page with five lessons, one long title (the main screen).
3. `course-empty.png`: the empty course.
4. `course-after-move.png`: the page after a move, with the success status and the first row's disabled "Up".

Crops:

5. `delete-dialog.png`: the delete confirmation (new dialog, safe choice and danger button).
6. `create-error.png`: the create dialog with a field error (error state).
7. `course-load-error.png`: the page load error with "Try again", only if cheap.
8. `course-not-found.png`: the not-found state (the `h1`, the message, the link).
9. `course-loading.png`: the loading state with the request held.
10. `rename-dialog.png`: the rename dialog with the current title.

Phone width and Russian are not shot; they are covered by Playwright assertions and the live check, including the phone title bar look (a stated reason: the shot rule is desktop only).

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- Tokens only (`project-rules.md#Base rules`, C3): no raw colours or lengths; pages import no CSS and set no `className` (use `src/ui/`). C5: the one `--radius` and `--shadow-overlay` (overlays only); an existing token change is an engineer decision. C16: no new icon set or dependency; inline SVG icons in `src/ui/`.
- "Page loading is the text "Loading…" in the page body, with the layout space kept: no spinner or skeleton" (`design-code.md#States`).
- "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets" (`design-code.md#States`; C14).
- "Loading (a request in flight): the button is disabled, its label becomes the progressive form ("Saving…"), `aria-busy="true"`, and its minimum width is kept" (`design-code.md#States`).
- "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute" (`design-code.md#Space and shape`).
- "Primary: accent fill ...; one primary per group. Secondary ... Danger: `--color-danger-action` fill and on-accent text, only for the destructive confirmation inside a dialog" (`design-code.md#Buttons, icons and tooltips/Button roles`).
- "Edit actions on part and item heads (Rename, Up, Down, Delete) are words only, in muted text colour ... Move actions are words ("Up", "Down") at every width, 360 included" (`design-code.md#Buttons, icons and tooltips/Button roles`).
- "the builder's Delete is a muted, non-red word button. Both always open a confirmation dialog (#116-#118 ship a plain confirmation dialog for Delete; #137 adds the affected-student count ...)" (`design-code.md#Buttons, icons and tooltips/Button roles`).
- "Create and page-level quiet actions are icon + word ... Their icon is `plus`" and "The action is the accent primary ("Add teacher")" (`design-code.md#Button roles`, `#Components/Page header`).
- Dialog: "The safe choice comes first ... First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields"; foot buttons stacked when narrow (`design-code.md#Components/Dialog`).
- Data table: no outer box, divider between rows, rows `--color-surface`, hover `--color-surface-sunken`, content capped at `--list-width`; narrow: block rows, edge to edge (`design-code.md#Components/Data table`).
- Phone: "a title bar ... shows the page title (`--text-large` 600, wrapping ..., never an ellipsis), a small muted parent line above it when there is one, and a back icon button when the page has a parent" (`design-code.md#Components/Rail and phone tab bar`). "to change lesson the back button in the title bar leads to a course screen with the lesson list" (`design-code.md#Components/Builder`).
- "Below `64rem` there is no drawer"; tree is a drawer at 64-80rem and collapses with "Hide" at 80rem+ (`design-code.md#Components/Builder`) - not built in #116. Tree: "Open, decided in builder issue #116/#117: an empty lesson and an empty course in the tree ... the tree's disabled and loading states" (`design-code.md#Components/Builder`).
- "Focus after actions. An item delete moves focus to the next item row ..., else the previous item row, else that part's "Add item"; a part delete moves focus to the next part's head (name heading, `tabindex="-1"`), else the previous, else "Add part" ... A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element ... When the pressed control disappears, focus moves to a named target, never to `<body>`; a view change focuses the new view's heading" (`design-code.md#Accessibility`).
- "An icon-only button is a native `<button>` with `aria-label` ... the visible text is the start of the accessible name (WCAG 2.5.3)" (`design-code.md#Tooltips and icon-only buttons`); "Rename: <title>" pattern.
- `aria-current="page"` on the current rail item; `aria-expanded` and `aria-controls` on every disclosure; error banners `role="alert"`, success and neutral `role="status"` (`design-code.md#Accessibility`).
- Type: page title `--text-title` 600; `--text-small` is the smallest size; "Numbers in columns and counters use `font-variant-numeric: tabular-nums`"; sentence case, no all-caps (`design-code.md#Type`, C1, C2).
- Copy: "neutral, sentence case, second person, no apologies"; ru: formal «вы», infinitive buttons, nouns for busy labels, «» quotes, no «пожалуйста», `…`, ё; "text wraps and is never truncated"; "a long Russian label wraps (a button pair may sit on two lines at 360 px)" (`design-code.md#Copy and languages`; C10, C11).
- "At 360 every page fits without horizontal scroll"; Russian runs 20-40% longer, absorbed by wrapping (`design-code.md#Layout and screens`).
- Destructive actions need a confirmation in a native `<dialog>` (`checklist.md#Navigation & State`); lists over 50 rows: `content-visibility: auto` or paging, no list library (`checklist.md#Performance`).
- Drag needs a single-pointer alternative: up/down buttons are that alternative (`accessibility-patterns.md#Dragging movements`, WCAG 2.5.7); no drag and drop here.
- Visual criteria to answer yes/no: one primary per screen; space inside a group smaller than between groups; accent for actions and place only; empty, loading and error states keep the layout steady; no decoration without meaning (`visual-criteria.md#1-#7`).
- Hierarchy: combine levers, do not multiply; labels and metadata muted, never all-caps; "Semantic colour is not visual weight: a muted secondary button often beats loud red for routine destructive actions" (`refactoring-ui.md#1. Visual hierarchy`).
- Forms and dialogs: error under the field with `aria-invalid` and `aria-describedby`, focus on the topmost field with a backend error (`accessibility.md#Error handling`; web-client R17-S3, C12); safe choice first in a confirmation dialog (`refactoring-ui-patterns.md#Dialogs`).
