# Lesson page: create, rename, reorder and delete parts

## Clarifications

Unattended run: the engineer delegated every open question to the main agent, which decided each one after the researchers gave their options. Source: `.agents/reports/ui-parts/clarify.md`.

### Engineer's decisions (issue #117 and the start brief)

1. Everything in the issue body is in scope, including its "Design code (#171)" section.
2. The capability is `web-content-structure`, requirements R9 to R12, at most 4 new requirements.
3. The dependencies #109, #116, #103, #196, #197, #199, #201 and #202 are closed and on main. PR #366 (#133) built the course lessons as a flat table without #117; this change checks how the course page links to a lesson page (it does not: the title is plain text).
4. Standing UI rules: neutral copy tone in `en` and `ru`; buttons never touch fields, cards or each other; controls sit exactly where the design code says; the frontend-researcher briefs demand the role sources in full, ui-ux-pro-max queries and a "Sources used" list; the final screenshot set covers every state in "UI design"; a reviewer's proposed fix is quoted verbatim; focus and keyboard rules are walked per case, never bundled.
5. This spec names, in `tasks.md`, every existing test file that needs fixture or route lines (auto mode denies edits to unnamed existing test files).
6. Follow-up issues may be created and logged. No new dependency without parking.

### Decisions delegated to the main agent (unattended run)

Each is "decided by the main agent on the engineer's delegation". The reason follows each one; the easiest undo is stated where it is not obvious.

1. D1 Route and link. `/teacher/courses/:courseId/lessons/:lessonId`; the lesson title in the course table becomes a `TextLink` with router state `{title, courseTitle}`. The lesson title and the tree come from the lessons list (there is no get-one-lesson endpoint); a lesson id missing from the list is the not-found state; no backend change. Reason: the researchers' option A, the easiest to undo (a route rename).
2. D2 Layout. Two panes now, tree and outline; the outline content is capped at `--content-width`; #118 adds the editor pane. Reason: the third pane has nothing to show before items exist, and no placeholder text is needed (easiest to undo).
3. D3 Tree. Full behaviour per the design code: a chevron on every lesson, the current lesson expanded, the parts of another lesson load when it is expanded, with per-lesson loading and error states; no count on the lesson row. Reason: follows `design-code.md`, which decision 1 adopts. Undo: show parts of the current lesson only (additive later).
4. D4 Tree bands per the design code: 80rem and wider in place with "Hide" and "Show lessons"; 64rem to 79.999rem a modal drawer; below 64rem no tree and the title-bar back button leads to the course page. Reason: decided by the sources; without the drawer, 64-80rem has no way to reach other lessons.
5. D5 No "current part" bar yet (the researchers' option B). Picking a part row scrolls the outline to it and focuses its head; in the drawer the drawer closes and focus goes to "Show lessons"; a lesson link is a view change and focus goes to the `h1`. Reason: no item selection exists before #118, so the bar has no meaning (easiest to undo). Left to #386.
6. D6 Part head per the design code: the name as a heading (`h2`, `tabindex="-1"`) with "Delete" at the right on line 1; "Rename", "Up" and "Down" on line 2; muted word buttons at every width, 360 px included; accessible names "Word: {title}". No item count and no homework badge (no data).
7. D7 Reveal rule. The outline shows no items in this change, so every part is empty and, by the design code's rule "an empty part always shows its actions", every part head shows its actions at every width. The limit of three action lines, the keyboard-focus trigger, the mouse-down rule and the scroll compensation are built with #118, when items exist; they are a note in `design.md`, not a scenario. Reason: dead code no UI can reach (constitution §7; easiest to undo). Left to #386.
8. D8 Create and rename are dialogs reusing the lesson dialog pattern; "Add part" is a quiet button (icon `plus` and the word) after the last part; `PART_LIMIT_REACHED` is a banner in the dialog; no client-side title rules.
9. D9 Delete is a plain confirmation dialog: "Keep part" first (initial focus), then the danger "Delete part"; the body text has its own key for #137's affected-student count.
10. D10 Focus walk per case (see R9 to R12 scenarios), including delete confirm: the next part's head, else the previous part's head, else "Add part" (this differs from the lesson list's "next row's Rename" on purpose, by the design code's "Accessibility" section). Focus never falls to `<body>`.
11. D11 Copy keys as in `design.md`; the Russian word for a part is «часть». Neutral tone.
12. D12 Left out against the design code: the tree's "Add lesson", the outline's lesson "Rename" and "Preview", the part item count and the "Students send it" badge, the count on the lesson row. Reason: lessons are created and renamed on the course page (#116), there is no data for counts, and Preview comes later. Left to #386.
13. D13 Requirements. Four new (R9 lesson page and tree, R10 create a part, R11 rename and move a part, R12 delete a part; the Russian, phone and keyboard scenarios sit inside each) plus MODIFIED R5 (only R5-S2: the lesson title becomes a link) and R8 (only R8-S3: the keyboard order of the course page now includes the title link), forced by the title becoming a link. Six touched requirements in total, within the workflow cap; the "at most 4" of decision 2 counts the new ones, as in `ui-lessons` D18.
14. D14 Request model as for lessons: after a move the list is requested again with the rows staying on screen; after a rename the row is replaced by id and after a delete the part is removed at once and the list is requested again; a create needs no reload (the 201 part is placed by its position).
15. D15 The same PR closes the item "Open, decided in builder issue #116/#117" in `.agents/design/design-code.md` (the empty lesson and empty course in the tree, the tree's loading and disabled states) and records the builder decisions as `.agents/design/index.md` requires.
16. D16 The existing test files that may get lines are named in `tasks.md` (engineer decision 5).
17. D17 Picking a part row of another lesson in the tree navigates to that lesson with router state `{partId}`; the new page scrolls to and focuses that part head (R9-S12). Derived by spec-writer-1 from D5 and accepted by the main agent on the engineer's delegation. Reason: consistent with the first research answer on part picking. Undo: drop the state and land on the `h1`.
18. D18 Part-head tab order follows the visual order: Delete, Rename, Up, Down; the name heading is a programmatic focus target only. Decided by the main agent on the engineer's delegation. Reason: Delete stays where the design code places it (line 1, right); a DOM order that matches the visual reading order is what WCAG 2.4.3 asks; the undo cost equals the alternative of keeping the mismatch (a DOM order swap), so the source-backed option wins. Undo: swap the DOM order.
19. D19 Phone and Russian are not shot; the live check and the phone Playwright assertions cover them. The other states named in "UI design" are added to the shot list: the drawer at 1024 px, the tree's per-lesson states, the failed-move and failed-reload alerts and the limit banner. Decided by the main agent on the engineer's delegation. Reason: matches the frontend-researcher rule "Phone width and other locales are not shot", and the engineer's standing rule needs a shot of every other named state. Undo: add shots.
20. D20 The tree's Hide state resets per page (R9-S10). Decided by the main agent on the engineer's delegation. Reason: the simplest option and the easiest to undo. Undo: remember it for the session.
21. D21 The alert after a failed reload of a delete or a move offers "Try again", which reloads the list (R12-S8, R11-S12; R11-S14 run 2 repeats the delete case); spec only, no code change. Decided by the main agent on the engineer's delegation. Reason: after a failed reload the rows keep the old order, and "Try again" is the way out of the stale rows. Undo: move it to a Risks note.
22. D22 `lesson-tree-collapsed.png` becomes a crop so five full screens remain. Decided by the main agent on the engineer's delegation. Reason: keeps the 3-5 full screens rule without a written exception. Undo: make it a full screen with a reason line.
23. D23 (code phase) The tree scrolls its own container so the current lesson's link is in view when the lessons load, when the current lesson changes and when the drawer opens (`block: 'nearest'`, no smooth scroll, the window and the focus untouched); found by the final run's live check ("the current lesson visible on open"), tested under R9-S8. Decided by the main agent on the engineer's delegation. Reason: the live-check item asks for it and no scenario covered it. Undo: drop `ui/scrollToCurrent.ts` and its two calls.
24. D24 (code phase) R10-S7's read-only Title while the request runs is built as an optional `readOnly` prop on the shared `TextInput`, set by the shared `TitleDialog` while it submits, so the lesson create and rename dialogs are read-only while busy too. Decided by the main agent on the engineer's delegation. Reason: one dialog component for lessons and parts (D8). Undo: set the prop only from the part dialogs.
25. D25 (code phase, code-gate-reviewer-1 F4) When the width leaves the drawer band (64rem to 79.999rem) the open drawer closes, does not reopen on return, and focus goes to the `h1`. Decided by the main agent on the engineer's delegation. Reason: "Show lessons" is not shown at every width outside the band, the `h1` always is. Undo: focus "Show lessons" where it is shown.
26. D26 (code phase, visual-reviewer-1 F3) The tree's failed message is compact by tree-local CSS in `LessonTree` (`--text-small`, `--space-inline` padding); the shared `StatusMessage` is unchanged. Decided by the main agent on the engineer's delegation. Reason: keeps the shared component and its other pages unchanged. Undo: a `compact` option on `StatusMessage`.

Follow-up issue #386 holds the builder points left out here (D2, D5, D7, D12).

## Research

- **researcher-1 (contract and code).** The parts API is complete (`openspec/specs/parts` R1-R5): `POST` `{title}` gives 201; the list is an array in position order; `PATCH` renames; `PATCH .../position` is clamped and returns only the moved part; `DELETE` gives 204. Title 1-200, a letter or digit, field codes `REQUIRED`, `TOO_LONG`, `INVALID_FORMAT`; 409 `PART_LIMIT_REACHED` at the 21st part with no `errors`; 404 `NOT_FOUND` for gone and foreign. No teacher get-one-lesson endpoint. The frontend has no lesson page, route, parts client or tree component; the course page shows the lesson title as plain text (R5-S2); `errors.PART_LIMIT_REACHED` is missing. Reusable: `api/lessons.ts` as the template, `LessonDialogs.tsx`, the course page's action lock and focus pattern, `Dialog`, `Button`, `ButtonRow`, `StatusMessage`, `PageHeader`, `TitleBar`, `TextLink`.
- **frontend-researcher-1 (screens and design).** The visual plan, the shot list, the live-check items and the "Design rules in play" are in `design.md` "UI design". Source: `.agents/reports/ui-parts/frontend-researcher-1.md`.

## Why

Issue #117 gives the teacher the lesson page: open a lesson from the course page, see its parts in the lesson tree and create, rename, reorder and delete them. The backend for parts is done, and the teacher can list lessons (#116) but cannot reach what is inside one.

## What Changes

- Each lesson title on the course page becomes a link to the new page `/teacher/courses/:courseId/lessons/:lessonId`.
- The lesson page shows the lesson tree (in place, as a drawer or not at all by width) and the part outline with loading, empty, error and not-found states, an "Add part" dialog, a rename dialog, Up and Down buttons and a delete confirmation dialog.
- The rail's "Courses" item stays current on the lesson page; below 64rem the title bar has a back button to the course page.
- New strings in `en` and `ru`, including the part-limit error.
- `.agents/design/design-code.md` is updated (D15).

## Capabilities

### New Capabilities

- `web-content-structure` R9-R12: the lesson page and tree, create a part, rename and move a part, delete a part, with the Russian, phone and keyboard behaviour inside each.

### Modified Capabilities

- `web-content-structure` R5 (the lesson title is a link) and R8 (the keyboard order includes the title link).

## Impact

Frontend only: a parts API client, the lesson page with the tree and the outline, the part dialogs, the route, the course page's title link, `en` and `ru` bundles and tests. No backend, API, migration, dependency or design token change (the tree and outline tokens already exist in `tokens.css`).

## Out of scope

- Items, the editor pane and the current-part bar (#118 and later), and the builder points in #386.
- The affected-student count in the delete dialog (#137).
- Drag and drop, client-side title rules, a get-one-lesson endpoint.
