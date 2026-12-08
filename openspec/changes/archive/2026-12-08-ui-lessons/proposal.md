# Course page: list, create, rename, move and delete lessons

## Clarifications

Unattended run: the engineer delegated every open question to the main agent, which decided each with the option easiest to undo, after a researcher gave the options. Each decision says why and how to undo it. Source: `.agents/reports/ui-lessons/clarify.md`.

### Engineer's decisions (issue #116)

- E1. Lessons are reordered with Up and Down buttons; there is no drag and drop.
- E2. The tone is neutral in both UI languages; strings are in `en` and `ru`.
- E3. The builder follows the design code on phones too (design-code sections Tree, Builder, Button roles, Accessibility).
- E4. Delete opens a plain confirmation dialog; #137 later adds the affected-student count.
- E5. Phone: the title-bar back button leads to the course screen with the lesson list; the tree is a drawer ("Show lessons") at 64-80rem and "Hide" collapses it in place at 80rem and wider; tree part names wrap within the fixed 14rem width and "Hide" sits on its own line above the course name.
- E6. Open in the design code, decided here: the empty lesson and the empty course in the tree, and the tree's disabled and loading states.

### Decisions delegated to the main agent (unattended run)

Each is "decided by the main agent on the engineer's delegation (unattended run)".

1. D1 Scope. A course page with the lesson list only. The lesson tree, the drawer ("Show lessons" and "Hide") and the three-pane builder go to #117, which adds the lesson page the tree links to. Reason: the tree's lesson links have no target until #117, and the issue says the tree is built "with #116/#117". Undo: #117 builds the tree; nothing here to remove. The phone back button from a lesson to this course screen is #117's.
2. D2 Route. `/teacher/courses/:courseId`; course titles on `/teacher` become links to it. Reason: ui-courses D2 and D5 reserved it. Undo: a route change only.
3. D3 List. The shared data table with a new Title and Actions preset and a muted position slot. Reason: reuse of the row grammar and narrow layout. Undo: UI only.
4. D4 Row actions. Word buttons in muted style, in the order Rename, Up, Down, Delete (design code, Button roles for builder heads). Reason: the design code names them. Undo: style only.
5. D5 Position number. Shown, muted, with tabular figures. Reason: the lessons are a real sequence and the move status says "position n of N". Undo: remove the slot.
6. D6 "Add lesson". The page header's accent primary. Create and rename use dialogs like the course ones, with the submit hook lifted out of `CourseDialogs` so both share it. Reason: one primary per view, same pattern as #115. Undo: UI only.
7. D7 Russian Up and Down. «Вверх» and «Вниз». Reason: short, no wrap at 360 px; a verb form wraps. Undo: copy edit.
8. D8 The `h1` while loading. The course title is passed in the link's state from the Courses list; on a deep link the `h1` reads "Course" until `GET /api/teacher/courses/{id}` answers. Reason: the destination `h1` must exist at navigation time for focus (web-client R36). Undo: UI only.
9. D9 Move. "Up" is disabled on the first row and "Down" on the last; repeated clicks are ignored while a move runs; after a move focus stays on the same button, or on the other move button when that one is now disabled; a `role="status"` message says "moved to position n of N"; the list is reloaded after the move, and the current rows stay on screen until the reload answers (D19); while a move runs every row action and "Add lesson" is ignored (D25). Reason: the simplest answer the backend's clamping and single-lesson response allow; focus never falls to `<body>`. Undo: UI only.
10. D10 Delete. A plain confirmation dialog, safe choice first, with its body text in its own key for #137. After the delete the list reloads and focus goes to the next lesson's first control (its "Rename" button), else the previous lesson's, else "Add lesson". A 404 on any lesson action follows one rule (D23). Reason: design code "Focus after actions" by analogy. Undo: UI only.
11. D11 Course 404. An in-frame not-found state: the `h1` "Course", a message and a link to `/teacher`. Reason: no data leak and no dead page. Undo: UI only.
12. D12 No lesson count beside the title. Reason: needs four Russian plural forms; position numbers show the size. Undo: add it.
13. D13 Rail. The rail's role item is current on `/teacher` and its sub-routes: `end` is dropped. Reason: the current-place rule of the design code. Undo: one attribute.
14. D14 Tree states. Not built here; proposed in `design.md` for #117. Reason: follows D1. Undo: #117 decides otherwise.
15. D15 Errors. Title `REQUIRED`, `TOO_LONG` and `INVALID_FORMAT` show under Title; 409 `LESSON_LIMIT_REACHED` is a dialog banner (new `errors` key in `en` and `ru`, no number); a 404 on a lesson shows the lesson-gone message (this change applies it to rename, move and delete alike); no client-side title rules. Reason: one validation rule per field, owned by the backend. Undo: add client rules later.
16. D16 Specs. New `web-content-structure` R5 (open the course page and list its lessons), R6 (create and rename), R7 (move and delete) and R8 (Russian, phone and keyboard); MODIFIED R1 and R4, because R1-S1 says a title is "not a link" and R4-S3 fixes the keyboard order without a title link. Reason: a modified requirement is needed, and the total of six stays within the workflow limit. `web-client` R36 is not modified: its text does not conflict with D13. Undo: spec edit.
17. D17 No `content-visibility`. Reason: at most 100 lessons. Undo: add it.
18. D18 Six requirements stay (finding F5). R1 and R4 change by a few words each, forced by titles becoming links; the workflow limit is 6; the issue's "at most 4" counts the new R5-R8. Undo: split the R1 and R4 changes into a follow-up change.
19. D19 Reload keeps the rows (F1). After a move or a delete the current rows stay in place until the reload answers; if the reload fails the rows stay, an error status with a "Try again" button is shown and focus stays on, or goes to, the control the rules name, never `<body>`. Reason: the focus target must stay in the document. Undo: UI only.
20. D20 "Add lesson" only after a load (F2). "Add lesson" is shown only once the lesson list has loaded, not while loading or after a load failure; a created lesson is placed by the `position` the 201 response returns, and move buttons use the row's `position`. Reason: a create into a list that never loaded would show one row as the whole course. Undo: show the button and reload after a create.
21. D21 Design code task (F3). A task updates `.agents/design/design-code.md` "Data table" with the third table shape (position slot, title link) as `.agents/design/index.md` requires. Undo: drop the task.
22. D22 More shots and live checks (F4). The shot list and live-check items add the loading state, the course not-found state, the rename dialog and the phone title bar on the course page. Undo: drop the items.
23. D23 One 404 rule (F6). A 404 on rename, move or delete shows the lesson-gone message, reloads the list and moves focus to the next lesson's "Rename" button, else the previous lesson's, else "Add lesson". Reason: the pressed row is gone in all three cases. Undo: UI only.
24. D24 Course and lesson requests (F7). When the course request fails with a server error the `h1` still reads the state title or "Course"; a 404 on only one of the two requests gives the not-found state. Undo: UI only.
25. D25 Nothing opens mid-move (F8). While a move runs, activating any row action or "Add lesson" is ignored, as repeated move presses are, so no dialog opens mid-move. Undo: UI only.
26. D26 Ignore window covers the reload (F9). The ignore window of a move covers the move request and its follow-up reload and ends when the reload answers, success or failure. Reason: a dialog opened during the reload would meet the focus step. Undo: end the window at the move answer and skip the focus step when a dialog is open.
27. D27 Create 404 (F10). The lesson-gone 404 rule applies to rename, move and delete only (as D23). A create answered with 404 means the course is gone: the dialog closes and the page shows the course not-found state (R5-S6). Undo: show the generic banner in the dialog.
28. D28 Local removal after delete (F11). After a successful delete the row is removed locally at once and the "deleted" status shows; then the list reloads; if the reload fails the remaining rows stay and the error status with "Try again" shows. Focus follows the delete focus rule on the local list. Reason: the deleted lesson must not stay on screen with a live Delete. Undo: keep the row until the reload answers.
29. D29 Focus after a create 404 (F12, decided by the main agent on the engineer's delegation). When a create is answered with 404 and the not-found state shows, focus moves to its h1, as on any view change. Reason: the "Add lesson" opener is gone, so focus would fall to body. Undo: point focus at the back link instead.
30. D30 Row word button size (code-gate-reviewer-1 F11, visual-reviewer-1 F1; decided by the main agent on the engineer's delegation). The four row word buttons use `--text-base` as the visual plan says: `rowAction` is dropped on them. Reason: follows the approved design; no design text changes. Undo: pass `rowAction` again and record `--text-small` in design.md and design-code.md.
31. D31 Position slot width (code-gate-reviewer-1 F12; decided by the main agent on the engineer's delegation). The raw `3ch` width of the position slot is replaced by existing tokens or a CSS keyword (no new token, C5 stop list). Reason: C3 forbids raw lengths and a new token is a stop-list item. Undo: restore `3ch` with an engineer decision.

## Research

- **researcher-1 (contract and code).** The backend is complete and unchanged: `GET/POST /api/teacher/courses/{courseId}/lessons`, `PATCH /{lessonId}` (title), `PATCH /{lessonId}/position` (an integer, clamped to 1..count, returns only the moved lesson) and `DELETE /{lessonId}` (204; later lessons shift up). A lesson is `{id, title, position, createdAt, updatedAt}`, positions 1-based and dense, no paging. Title: trimmed, 1-200, a letter or digit, not unique (no `TITLE_TAKEN`); field codes `REQUIRED`, `TOO_LONG`, `INVALID_FORMAT`, `INVALID_TYPE`. 409 `LESSON_LIMIT_REACHED` (100) has no `errors`; 404 `NOT_FOUND` covers foreign and unknown courses and lessons. `GET /api/teacher/courses/{id}` exists but has no frontend function. Frontend: `/teacher` is `CoursesPage` and there is no `/teacher/courses/:id`; `errors.LESSON_LIMIT_REACHED` is missing; the rail's role link uses `end`; no confirmation dialog component exists.
- **frontend-researcher-1 (screens and design).** One full-width page at every width (the design code's "course screen"), no tree pane; word actions; visual plan, copy table, shot list and live-check items are in `design.md`.

## Why

Issue #116 gives the teacher the course page: open a course from the Courses list, see its lessons and create, rename, reorder and delete them. The backend for lessons is done; the teacher can create courses (#115) but cannot reach what is inside one.

## What Changes

- Course titles on `/teacher` become links to the new page `/teacher/courses/:courseId`.
- The course page lists the lessons with loading, empty, error and not-found states, a create dialog, a rename dialog, Up and Down buttons and a delete confirmation dialog.
- The rail's "Courses" item stays current on the course page; on phones the title bar has a back button to `/teacher`.
- New strings in `en` and `ru`, including the lesson-limit error.

## Capabilities

### New Capabilities

- `web-content-structure` R5-R8: the course page and its lesson list, create and rename, move and delete, and the Russian, phone and keyboard behaviour of the page.

### Modified Capabilities

- `web-content-structure` R1 (course titles are links) and R4 (the keyboard order includes the title link).

## Impact

Frontend only: a lessons API client and a course read, the course page and its dialogs, a data table preset, the Courses list link, the rail's role item match, the shared submit hook, `en` and `ru` bundles and tests. No backend, API, migration, dependency or design token change. `FRONTEND_CAPABILITIES` already lists `web-content-structure`.

## Out of scope

- The lesson tree, the "Show lessons" drawer and "Hide", the three-pane builder, the lesson page and parts (#117).
- The affected-student count in the delete dialog (#137).
- Drag and drop, a lesson count beside the title, the course's languages under the title, deleting or renaming a course, and the backend.