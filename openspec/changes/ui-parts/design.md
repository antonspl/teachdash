# Design

## Context

The parts API is complete (`openspec/specs/parts` R1-R5). The frontend has no lesson page, no route `/teacher/courses/:courseId/lessons/:lessonId`, no parts API client and no tree component. The course page (#116, `CoursePage.tsx`) shows the lesson title as plain text, so nothing links to a lesson. `api/lessons.ts` has no get-one function (the backend has no such endpoint); `LessonDialogs.tsx` holds the title and delete dialogs with `lessons.*` strings. The decisions D1-D16 and the engineer's decisions 1-6 are in the proposal's Clarifications.

## Goals / Non-Goals

- Goals: the lesson page with the lesson tree (in place, drawer, none), the part outline, create, rename, Up and Down, delete with confirmation, the title link on the course page, strings in `en` and `ru`.
- Non-goals: items, the editor pane, the current-part bar, the reveal rule beyond "every part is empty" (#118 and #386), the tree's "Add lesson", the outline's lesson "Rename" and "Preview", part item counts, the affected-student count in the delete dialog (#137), drag and drop, client-side title rules.

## Decisions

1. **Route and page (D1, D2).** `/teacher/courses/:courseId/lessons/:lessonId` under `RequireRole TEACHER`. A new `Page` layout variant for the builder holds two panes: the tree (`--tree-width`, `--color-rail`) and the outline (rest of the width, `--color-background`, content capped at `--content-width`). The tree sits outside `container: main`, so a builder variant of `Page` is needed or the `cqi` tokens and the skip link would read the wrong container.
2. **Data (D1).** The page requests `getCourse` (course name), `listLessons` (the lesson title and the tree's lessons) and `listParts`, in parallel. The lesson is found by id in the list; a missing id, a 404 on any request, or a malformed id gives one not-found state, the same for foreign, unknown and malformed ids; the same holds when the list reload after an action answers 404. Any failure of the lessons or the parts request gives the one `ErrorWithRetry` alert with "Try again" in the outline, never a half-loaded page: for the lessons request the `h1` is the link state title, else "Lesson", and the tree cannot be built without the lesson list, so it shows only the course name and "Hide". A failure of the course request alone shows the page with the lesson title, the parent line and the tree's course name falling back to `tree.course`. A 401 goes through the session-ended flow, also on the list reload after an action. A late answer is dropped when a newer request started.
3. **API client.** `api/parts.ts` next to `api/lessons.ts`: list, create, rename, move, delete; ids stay strings; a part is `{id, title, position, createdAt, updatedAt}`.
4. **Link and title while loading (D1).** The course page's lesson title becomes a `TextLink` with `state={{title, courseTitle}}`, so the lesson page `h1` exists at navigation time and `AppFrame`'s view-change focus lands on it (web-client R36). Deep link: "Lesson" until the lesson list answers.
5. **Tree (D3, D4).** A nested list of buttons and links, not an ARIA tree role (native elements first). Each lesson has a chevron button (`aria-expanded`, `aria-controls`, accessible name "Show parts: {title}") and a link; the current lesson is expanded and has `aria-current="page"`. The current lesson's parts come from the page's own parts state; another lesson's parts are requested on expand with their own loading, error and empty rows (never disabled as a whole). Part rows of the current lesson scroll the outline to the part and focus its head (D5); part rows of another lesson link to that lesson with router state `{partId}`, and the new page scrolls to and focuses that part once loaded; a `partId` that is not in the loaded list focuses the `h1` with no message, and the state is cleared after use so Back or a reload does not scroll again. No lesson-row count, no "Add lesson" (D12).
6. **Width bands (D4).** At 80rem and wider the tree is in place with "Hide" (icon `sidebar` and the word) on its own line above the course name; "Hide" collapses it and a "Show lessons" button replaces it, focus moving there; "Show lessons" restores it with focus on the current lesson's link. The Hide state is state of the page, so it resets per page (D20): another lesson or a fresh visit shows the tree. From 64rem to 79.999rem the tree is a modal native `<dialog>` opened with `showModal()` by "Show lessons", with a close icon button, closing on Escape, backdrop, close button and picking a part, with focus back on "Show lessons"; opening focuses the current lesson's link. Below 64rem there is no tree and the title-bar back button leads to the course page. The hook `useIsWide` and the `64rem` breakpoint are reused.
7. **Outline (D6, D7).** A list named "Parts". Each part is a head: the name as an `h2` with `tabindex="-1"` (the focus target after a delete and after picking a part), "Delete" at the right on the first line, and "Rename", "Up", "Down" on a second line, as muted word buttons at every width. In this change no items exist, so every part is empty and every head shows its actions at every width. Parts are `--space-section` apart; after the last part comes the quiet "Add part" button (icon `plus`). The three-action-line limit, the keyboard-focus trigger, the mouse-down rule and the scroll compensation are not built; they arrive with #118 when items exist (follow-up #386). A later change that hides actions must keep hidden buttons out of the tab order, not just transparent.
8. **Dialogs (D8, D9).** Create and rename reuse the title dialog pattern of `LessonDialogs.tsx` (generalised to take its copy keys, or a `PartDialogs.tsx` that shares the submit hook; the implementer's choice with the same result). The delete dialog is plain: "Keep part" (secondary, first focus) then the danger "Delete part"; the body has its own key for #137. No client-side title rules; field codes come through `useFieldErrors`; `PART_LIMIT_REACHED` has no `errors` so it is a banner and the button stays enabled.
9. **Request model (D14).** "Add part" shows once the parts have loaded. After a create the 201 part is placed by its `position`; after a rename the row is replaced by id; after a move the list is requested again with the rows staying on screen (the response holds only the moved part); after a delete the part is removed locally at once with its status and the list is then requested again. A failed reload keeps the rows and shows an alert with "Try again" above the list. An in-flight ref ignores every part action and "Add part" from a move press until its reload answers, so no dialog opens mid-move. The move target is the part's current index in the shown list plus or minus one, never the stored `position`. While the reload after a delete runs, "Up" and "Down" are ignored.
10. **Focus (D10).** Create success, cancel and Escape: "Add part". Rename save, cancel and Escape: that part's "Rename". Up and Down: the pressed button, else the other move button when the move disabled it. Delete confirm: the next part's head (name heading), else the previous part's head, else "Add part"; cancel and Escape: that part's "Delete". A 404 on a part action: the gone message, a reload, then the same target as a delete. A 404 on the lesson (create or load): the not-found state and focus on its `h1`. A drawer pick returns focus to "Show lessons"; "Hide" moves it to "Show lessons". Never `<body>`.
11. **Rail.** The rail's role item is already current on `/teacher/courses/*` (web-client R36); no rail change.
12. **Specs (D13).** New `web-content-structure` R9-R12; MODIFIED R5 (R5-S2: the title is a link) and R8 (R8-S3: the title link comes first in each row's tab order). The delta copies each full requirement block.
13. **Design code (D15).** Task 7.1 updates `.agents/design/design-code.md`: it closes the item "Open, decided in builder issue #116/#117" with the empty lesson and empty course in the tree and the tree's loading and disabled states as built, and adds the builder decisions of this change (two panes before #118, the head with every action shown while parts have no items, the delete focus target, the tree states) as `.agents/design/index.md` requires.

## Risks / Trade-offs

- **Focus after a move, a delete and a drawer pick.** Keyed parts can be recreated and a newly disabled button drops focus to `<body>`; focus is set explicitly (decision 10), the rows stay mounted while a reload runs or fails, and the live check covers it because unit tests cannot confirm browser behaviour.
- **Page and tree containers.** A tree inside `main` would read the wrong `container` and the skip link would target it; decision 1 uses a builder `Page` variant.
- **Tab stops.** A course of 100 lessons gives about 200 tab stops in the tree before the outline; the skip link goes to `main`. Accepted, as for the lesson table.
- **No lesson get-one endpoint.** The lesson page loads the whole lesson list to find its title; at most 100 lessons. Accepted.
- **N+1 parts requests.** Other lessons' parts load only when expanded; no tree endpoint exists. Accepted.
- **Existing scenarios and tests change.** R5-S2 and R8-S3 and their tests assume a plain-text title; the tasks name the files.
- **Hidden-action rules arrive later.** The reveal rule beyond "every part is empty" cannot be exercised end to end until #118; #386 tracks it.
- The wording of the not-found and gone messages and the Russian word «часть» are the researcher's; the engineer may reword.

## Migration Plan

No Flyway migrations, new dependencies, external services or deployment steps. No new design token and no new icon beyond those that exist (`plus`, `sidebar`, `chevLeft`, the chevron and the close icon).

## UI design

### Screens touched

- `/teacher/courses/:courseId/lessons/:lessonId` (teacher): the lesson page with the tree and the outline, the "Add a part", "Rename part" and "Delete part" dialogs, the tree drawer, and the loading, empty, error and not-found states.
- `/teacher/courses/:courseId`: each lesson title becomes a link (R5-S2, R8-S3); nothing else changes.
- The rail's "Courses" item (current on the lesson page) and the phone title bar (back button and parent line).
- Admin and student screens: unchanged.
- `.agents/design/design-code.md` is updated by task 7.1 (D15).

### Layout (desktop and 360 px)

At 80rem and wider: two panes, the tree (`--tree-width`, `--color-rail`) and the outline (rest, `--color-background`, content capped at `--content-width`, padding `--space-block`). The outline holds the `h1` (the lesson title), a status line, the parts and "Add part". Between 64rem and 79.999rem the tree is not in place: "Show lessons" (icon `sidebar`, quiet) sits above the title, the course name is a small muted line over the `h1`, and the drawer is a modal `<dialog>` of `--tree-width`. Below 64rem: the title bar (`--color-rail`, `--text-large`) holds the back icon button, the muted parent line (the course name) and the `h1`, which wraps; no tree, no drawer; the outline is full width with `--space-group` gutters.

```text
1280 /teacher/courses/c1/lessons/l1                 360
+----+--------------+-------------------------+   +--------------------------+
|rail| [Hide]       | Greetings               |   | < English B1             |
|    | Course       | (status line)           |   | Greetings                |
|    | English B1   | Vocabulary      Delete  |   +--------------------------+
|    | > At market  | Rename Up Down          |   | Vocabulary        Delete |
|    | v Greetings  | Dialogues       Delete  |   | Rename Up Down           |
|    |   Vocabulary | Rename Up Down          |   | Dialogues         Delete |
|    |   Dialogues  | [+ Add part]            |   | Rename Up Down           |
|    | > Past simple|                         |   | [+ Add part]             |
+----+--------------+-------------------------+   +=====+====================+
                                                   |Courses|Profile| (tab bar)
```

### States per screen (empty, error, loading, disabled, success)

| Surface | States |
| --- | --- |
| Lesson page | Loading: the `h1` (link state title, else "Lesson") and the text "Loading…" in the outline, the tree shows muted "Loading…" at its fixed width, no skeleton, no "Add part". Empty: text "No parts yet. Use the button below to add the first one." then "Add part"; the tree shows one muted row "No parts yet." under the current lesson. Error: `ErrorWithRetry` in the outline; the tree keeps the course name and controls and shows a compact one for its own parts. Not found (lesson, course, foreign, malformed): `h1` "Lesson", one danger message and a `TextLink` to the course page; no tree, no "Add part". Data: the parts. Success: a `StatusMessage` (success) above the parts after create, rename, move and delete, replaced by the next action. Failure of a move or a stale part: a danger `StatusMessage` above the parts (alert). A failed reload: the old rows stay, a danger alert with "Try again". |
| Part actions | "Up" disabled on the first part and "Down" on the last (`--opacity-disabled`, native `disabled`). Every part shows its four buttons (D7). While a move runs the buttons are not disabled but ignored. |
| Tree | Per lesson: collapsed, expanded, loading (`aria-busy="true"`), error (compact, "Try again"), empty ("No parts yet."). Never disabled as a whole. |
| Dialogs | Create and rename: field error under Title, limit banner (create), generic banner, busy label with the button width kept and the dialog locked. Delete: the same busy and error behaviour with no field. |

### Copy (i18n keys and text)

| Key | en | ru |
| --- | --- | --- |
| `parts.pageTitleFallback` | Lesson | Урок |
| `parts.add` | Add part | Добавить часть |
| `parts.listLabel` | Parts | Части |
| `parts.empty` | No parts yet. Use the button below to add the first one. | Частей пока нет. Добавьте первую часть кнопкой ниже. |
| `parts.loadFailed` | The parts could not be loaded. | Не удалось загрузить части. |
| `parts.lessonNotFound` / `.toCourse` | This lesson could not be found. Go back to the course and pick another lesson. / Go to the course | Урок не найден. Вернитесь к курсу и выберите другой урок. / К курсу |
| `parts.create.title` / `.titleLabel` | Add a part / Title | Новая часть / Название |
| `parts.create.submit` / `.submitting` / `.cancel` | Create part / Creating… / Cancel | Создать часть / Создание… / Отмена |
| `parts.rename.title` / `.action` / `.actionFor` | Rename part / Rename / Rename: {{title}} | Переименовать часть / Переименовать / Переименовать: {{title}} |
| `parts.rename.submit` / `.submitting` | Rename / Renaming… | Переименовать / Переименование… |
| `parts.move.up` / `.upFor` | Up / Up: {{title}} | Вверх / Вверх: {{title}} |
| `parts.move.down` / `.downFor` | Down / Down: {{title}} | Вниз / Вниз: {{title}} |
| `parts.delete.action` / `.actionFor` | Delete / Delete: {{title}} | Удалить / Удалить: {{title}} |
| `parts.delete.title` | Delete “{{title}}”? | Удалить «{{title}}»? |
| `parts.delete.body` | The part and everything in it are deleted. This cannot be undone. | Часть и всё её содержимое будут удалены. Это действие нельзя отменить. |
| `parts.delete.confirm` / `.confirming` / `.cancel` | Delete part / Deleting… / Keep part | Удалить часть / Удаление… / Оставить часть |
| `parts.created` | Part “{{title}}” added. | Часть «{{title}}» добавлена. |
| `parts.renamed` | Part renamed to “{{title}}”. | Часть переименована: «{{title}}». |
| `parts.deleted` | Part “{{title}}” deleted. | Часть «{{title}}» удалена. |
| `parts.moved` (variables `position` and `total`) | “{{title}}” moved to position {{position}} of {{total}}. | Часть «{{title}}» перемещена на позицию {{position}} из {{total}}. |
| `parts.errors.gone` | This part no longer exists. The list has been updated. | Этой части больше нет. Список обновлён. |
| `errors.PART_LIMIT_REACHED` | You have reached the part limit. | Достигнут предел числа частей. |
| `tree.label` / `tree.course` | Lessons / Course | Уроки / Курс |
| `tree.toggleFor` | Show parts: {{title}} | Показать части: {{title}} |
| `tree.hide` / `tree.show` / `tree.close` | Hide / Show lessons / Close the lessons | Скрыть / Показать уроки / Закрыть список уроков |
| `tree.noParts` / `tree.loading` / `tree.loadFailed` | No parts yet. / Loading… / The parts could not be loaded. | Частей пока нет. / Загрузка… / Не удалось загрузить части. |

The drawer `<dialog>` is named by `tree.label` ("Lessons" / «Уроки»); each chevron is named by `tree.toggleFor`. The back parent line reuses the course name (fallback `tree.course`) and the back button reuses `titleBar.back`. Title field errors reuse `fieldErrors.*`. The delete body is its own key so #137 can add the student-count sentence. Russian follows `design-code.md` "Copy and languages": infinitives on buttons (the exception «Вверх» and «Вниз», as for lessons), nouns for busy labels, «» quotes, no «пожалуйста». The Russian word «часть» is not named by any source.

### A11y (focus order, keyboard, aria-*)

- Order: skip link, rail (64rem and wider) or back button (below 64rem), the tree ("Hide", then each lesson's chevron and link and the part links of an expanded lesson), then the outline: each part's Delete, Rename, Up, Down, the visual order (D18; a disabled button is skipped), then "Add part", then the tab bar below 64rem. At 64rem to 79.999rem "Show lessons" comes before the outline instead of the tree.
- The part head is a heading of level 2 with `tabindex="-1"` (a programmatic focus target only, not a tab stop; D18); the list is named "Parts"; every action has the visible word and the accessible name "Word: {title}" (starts with the visible label, WCAG 2.5.3). The tree's course name is not a heading.
- `aria-expanded` and `aria-controls` on each chevron (named "Show parts: {title}"), "Hide" and "Show lessons"; the drawer `<dialog>` is named "Lessons"; `aria-current="page"` on the current lesson; no `aria-current` on parts in this change.
- Dialogs are native `<dialog>`; first focus is Title, or "Keep part" in the delete dialog; Escape closes unless busy; focus returns to the opener except where the action removed it (decision 10). The drawer is a modal `<dialog>` with an inert page behind it.
- Statuses are `role="status"` and take no focus; error banners are `role="alert"`. On a view change the `h1` takes focus.
- Up and Down buttons are the single-pointer alternative to dragging (WCAG 2.5.7); no drag and drop.

### Components and tokens (reused or new)

- Reused: `Page`, `PageHeader`, `TitleBar`, `Dialog`, `TextInput`, `Button` (primary, secondary, quiet, muted, danger), `ButtonRow`, `IconButton`, `StatusMessage`, `ErrorWithRetry`, `Text`, `TextLink`, `useFieldErrors`, `useSubmit`, `useRefocusAfterError`, `useIsWide`, icons `plus`, `sidebar` and `chevLeft`, the lesson dialogs as a model.
- New: the lesson page, the tree, the part outline and head, the drawer, the part dialogs, `api/parts.ts`, a builder `Page` layout variant.
- Tokens: no new token. Existing: `--tree-width`, `--tree-indent`, `--color-tree-guide`, `--color-rail`, `--color-accent-subtle`, `--selection-bar-width`, `--row-action-size`, `--color-surface`, `--color-background`, `--color-backdrop`, `--content-width`, `--dialog-width`, `--space-block`, `--space-section`, `--space-group`, `--space-adjacent`, `--text-small`, `--text-base`, `--text-large`, `--text-title`, `--weight-strong`, `--icon-size-small`, `--opacity-disabled`, `--radius`, `--shadow-overlay`. No new dependency, no new icon.

### Visual plan per screen and state

- **Lesson page, data, 1280x800.** Primary: the `h1` (`--text-title`, 600). Secondary: part names (600, `--text-base`). Tertiary: part actions (muted words, `--text-base`, `--space-adjacent` between them) and the tree text. Parts `--space-section` apart; each head has the name line (name, "Delete" at the right) and a second line "Rename", "Up", "Down"; no divider between parts (spacing carries the grouping). "Add part": quiet, icon `plus`, `--space-block` below the last head. Tree: the muted `--text-small` "Course" label over the course name (`--text-large`, 600), "Hide" (sidebar icon and word) on its own line above; lessons with a chevron (`--icon-size-small`, turning 90 degrees when expanded), the current lesson a white tab (`--color-surface`, `--radius`, 600); its parts indented by `--tree-indent` with a `--color-tree-guide` guide line, rows `--row-action-size` high, `--text-small`, muted. No current-part bar (D5).
- **64rem to 79.999rem.** As above; the drawer is a modal `<dialog>`, `--tree-width`, `--color-backdrop`, `--shadow-overlay`, the close icon button at the top.
- **360.** Title bar with the back icon button, the muted parent line and the wrapping `h1` (`--text-large`, no ellipsis); the outline full width with `--space-group` gutters; the head's name wraps with "Delete" at the right, "Rename", "Up", "Down" on the next line (two lines in Russian when needed); "Add part" quiet at full row height; the last element clears the tab bar.
- **Loading.** The `h1` and the text "Loading…" in the outline; the tree shows muted "Loading…" at its fixed width; no skeleton; the header keeps its height.
- **Empty lesson.** `Text` "No parts yet. Use the button below to add the first one." then the quiet "Add part"; the tree shows one muted row "No parts yet.".
- **Error.** `ErrorWithRetry` (danger banner, alert icon, secondary "Try again") in the outline; a compact one in the tree.
- **Not found.** `h1` "Lesson", one danger message, a `TextLink` to the course page; no tree, no "Add part".
- **After a move.** Success status above the parts (`role="status"`); the first part's "Up" and the last part's "Down" disabled; a failed move shows a danger alert above the parts.
- **Long title.** Wraps (`overflow-wrap: anywhere`), no truncation; "Delete" stays at the right of the first line (`min-width: 0` on the name).
- **Dialogs.** Create and rename as the lesson dialogs; delete "Keep part" then "Delete part" (danger fill); `--dialog-width`, `--shadow-overlay`, stacked buttons on phones.
- **Course page change.** The lesson title cell becomes a `TextLink` (accent, underline offset); the rest is unchanged.
- Density matches the course page rows; no card, no shadow outside overlays; no accent use on this page beyond links and the primary-free header.
- Departures from the design code, stated: no editor pane and no current-part bar (D2, D5), no "Add lesson" in the tree and no outline "Rename" or "Preview" (D12), no item count or badge, the reveal rule shown as "every part empty" (D7); all in #386. `--outline-width` is not used: the outline is the rest of the width capped at `--content-width` (D2), and the token returns with #118's third pane.

### Live-check items

Teacher account, English unless stated; routes `/teacher/courses/<id>/lessons/<id>`.

- 360x800, en and ru: a part head with a 200-letter Cyrillic title and the four Russian words (Переименовать, Вверх, Вниз, Удалить): wrap, no overflow, no truncation; the last element clears the tab bar. Phone and ru are not shot.
- 360x800: the title-bar back goes to the course page and focuses its `h1`; the parent line shows the course name.
- 1024x800 (drawer band): "Show lessons" opens the drawer; Escape, backdrop, the close button and picking a part close it; focus returns to "Show lessons"; picking another lesson navigates and focuses the new `h1`; the page behind is inert.
- 1280x800 against 1440x900, the 80rem edge: "Hide" appears; collapsing leaves "Show lessons" and focus goes there; "Show lessons" expands and focus goes to the current lesson's link.
- Keyboard, 1280: the Tab order (skip link, rail, tree, outline); the focus after create, rename save and cancel, Up and Down at first and last position, delete confirm and cancel, delete of the last part and of the only part, all as decision 10; never `<body>`.
- Throttled: a move or a delete while the list reload is slow or fails (offline after the click): the rows stay, an alert with "Try again", focus on a named control.
- A held and a failing parts request: the loading and the error look in the outline and in the tree separately.
- 20 parts, then "Add part": the `PART_LIMIT_REACHED` banner in the dialog (needs data).
- Another teacher's lesson id and a malformed id: the same not-found state.
- 200% zoom and reduced motion with the drawer open: no horizontal scroll, the state still visible.
- A tree with about 100 lessons: scroll inside the pane, the tab stops reachable, the current lesson visible on open.

### Shot list

Desktop 1280x800 (the drawer shot 1024x800), English, teacher account (final set; covers every state named in this UI design that the desktop projects can show):

1. `lesson-parts.png`: the lesson page with four parts, one long title, the tree beside it (main screen, all actions visible).
2. `lesson-empty.png`: a lesson with no parts (empty states in the outline and the tree).
3. `lesson-after-move.png`: after a move, the success status, the first part's "Up" and the last part's "Down" disabled.
4. `course-lesson-link.png`: the course page with lesson titles as links (with a "before" crop of one row from `main`).
5. `lesson-drawer.png`: the drawer open at a 1024x800 viewport (the shot test calls `setViewportSize`, as `adminTeacher.spec.ts` does for other widths).

Crops: `lesson-tree-collapsed.png` (the tree hidden and "Show lessons" shown), `part-create-dialog.png` (field error), `part-create-busy.png` ("Creating…", Title read-only, Cancel and close disabled), `part-rename-dialog.png`, `part-rename-busy.png`, `part-rename-error.png` (generic banner), `part-delete-dialog.png` (safe choice and danger button), `part-delete-busy.png`, `part-delete-error.png` (generic banner), `lesson-loading.png`, `lesson-load-error.png`, `lesson-lessons-failed.png` (the lessons request failed: the tree keeps only the course name and "Hide") and `lesson-not-found.png` (each with the tree pane, or its absence, beside the outline), `part-action-row.png` (the whole first part head, both lines), `tree-focus.png` (a keyboard-focused chevron or link on the current lesson), `part-head-focus.png` ("Delete" focused), `tree-states.png` (one lesson loading, one failed with "Try again", one empty), `move-failed.png` (the failed-move alert), `reload-failed.png` (the failed-reload alert with the rows kept) and `part-limit-banner.png` (the limit banner in the create dialog). Phone and Russian are not shot (D19); the live check and the phone Playwright assertions cover them.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- Tokens only; pages import no CSS and set no `className`; no raw colours or lengths; custom properties only in `tokens.css` (`project-rules.md#Base rules`, C3). One `--radius`, `--shadow-overlay` on overlays only (C5, C21). Inline SVG icons only (C16). Sentence case, neutral second person, no apologies (C1, C10); «» in ru (C11).
- "Edit actions on part and item heads (Rename, Up, Down, Delete) are words only, in muted text colour (hover: text colour). Move actions are words ("Up", "Down") at every width, 360 included." (`design-code.md#Buttons, icons and tooltips/Button roles`)
- "Create and page-level quiet actions are icon + word in text colour, including repeated "Add item", "Add lesson", "Add part" ... Their icon is `plus`." (same)
- "the builder's Delete is a muted, non-red word button. Both always open a confirmation dialog (#116-#118 ship a plain confirmation dialog for Delete; #137 adds the affected-student count ...)" (same)
- "A part head: the part name (600) with its item count ... "Delete" (muted word) on the name line at the right; "Rename", "Up", "Down" (muted words) on a second line. On desktop several parts can show their actions at once (up to three): the part holding the selected item, the part with keyboard focus and the part of the last action; an empty part always shows its actions ... The focus trigger is keyboard focus only, so a mouse down never adds an action line; on phones every part head shows them. When a selection removes the action line above the row the person clicked, the outline pane's scroll is adjusted so the clicked row stays under the pointer." (`design-code.md#Components/Builder`). In this change no part has items, so every part shows its actions (D7); the rest is #386.
- "Parts are `--space-section` apart." "After the rows: ... after the last part, "Add part"." (same)
- Tree: "Rail-coloured pane, `--tree-width`, padding `--space-group`. Top: a "Course" label ... a "Hide" button (icon `sidebar` + word) on its own line above the name ... The current lesson is an expanded white tab ... Parts: a list indented by `--tree-indent` with a `--border-width` guide line in `--color-tree-guide` ...; part rows are `--row-action-size` high, muted `--text-small` ... The current part is text colour, 600, with a 3px accent bar over the guide line (`aria-current`)." (`design-code.md#Components/Tree (lesson tree)`). The current-part bar is not built (D5).
- Builder widths: "At `80rem` and wider the tree sits in place. "Hide" ... collapses it in place and a "Show lessons" button replaces it ... Between `64rem` and `79.999rem` the lesson tree is a modal drawer ... native `<dialog>` opened with `showModal()` ... its own close icon button ... Below `64rem` there is no drawer ... the back button in the title bar leads to a course screen." (`design-code.md#Components/Builder`)
- "Focus: opening the drawer focuses the current lesson or part in the tree. The drawer closes on Escape, ... on its close icon button and on picking a part; focus then returns to "Show lessons" ... Collapsing the tree with "Hide" ... moves focus to the "Show lessons" button" (same)
- Dialog: "The safe choice comes first ... First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields." (`design-code.md#Components/Dialog`)
- "a part delete moves focus to the next part's head (its name heading, `tabindex="-1"`), else the previous part's head, else "Add part" ... A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element ... When the pressed control disappears, focus moves to a named target, never to `<body>`; a view change focuses the new view's heading" (`design-code.md#Accessibility`)
- "`aria-current="true"` on the current part and the selected item; `aria-expanded` and `aria-controls` on every disclosure" (same). Error banners `role="alert"`, success `role="status"` (same).
- States: "Empty: text that says what is missing and ... a `src/ui/` action" (`#States`, C14); page loading is the text "Loading…" with the layout space kept, no spinner or skeleton; disabled is `--opacity-disabled` and native `disabled`; an error is the alert icon and text, never colour alone.
- Phone: title bar text `--text-large` 600, wrapping, never an ellipsis; muted parent line; back icon button (`design-code.md#Components/Rail and phone tab bar`). "the tree's part names wrap within the fixed `14rem` tree width without overlapping the next row" (`#Redesign plan`, small review items); "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping" (`#Layout and screens`).
- Reorder: up and down buttons are the single-pointer alternative to dragging (WCAG 2.5.7; `accessibility-patterns.md#Dragging movements`); no drag and drop.
