# Tasks

This is a frontend-only change. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Scenario IDs refer to the delta unless a regression is named explicitly. Targeted Playwright runs use `--project=desktop-chromium --grep-invert zshots`; the test-runner role runs the full suite on all 3 projects after the last slice.

Test files. New: `frontend/src/api/parts.test.ts`, `frontend/src/pages/LessonPage.test.tsx`, `frontend/e2e/parts.spec.ts` (and, if the code is split that way, `frontend/src/pages/LessonTree.test.tsx` and `frontend/src/pages/PartDialogs.test.tsx`). Existing files that may get lines (named here at the spec stage, engineer decision 5; no other existing test file is edited without a new decision):

- `frontend/src/pages/CoursePage.test.tsx`: R5-S2 and R8-S3 assert the lesson title as plain text and the row's tab order without a link; they change to the link (modified R5-S2, R8-S3).
- `frontend/e2e/lessons.spec.ts`: the same R5-S2 and R8-S3 checks against the browser, plus a click on the title link opening the lesson page.
- `frontend/src/frame.test.tsx`: maps routes to rail items (web-client R36-S3); one line for the lesson route keeping "Courses" current.
- `frontend/e2e/rail.spec.ts`: the rail's current item on sub-routes; one line for the lesson page.
- `frontend/e2e/russianFit.spec.ts`: the Russian fit list of pages and dialogs (web-client R15-S6); the lesson page and its dialogs are added.
- `frontend/src/ruPages.test.tsx`: renders the pages in Russian and checks no English text; the lesson page is added.
- `frontend/e2e/courseStudentsFit.spec.ts`: R2-S3 lists the course page's keyboard order; the two lesson title links are added to `lessonRows` and the Tab loop is raised to reach them (modified R8-S3). Added on the engineer's decision of 2026-12-11, after the spec gate.
- `frontend/src/i18n/busyLabels.test.ts`: asserts an exact `BUSY_KEYS` count; the new busy labels (`parts.*.submitting`, `parts.delete.confirming`) raise it.
- `frontend/src/App.test.tsx`: the route table and the role guard; one line for the new teacher route.
- `frontend/src/auth/sessionEnded.test.tsx`: the 401 flow per request (R9-S7); the parts requests are added.
- `frontend/e2e/dataTable.spec.ts`: asserts the course table's cells (title as text); the title link changes it.
- `frontend/e2e/focusRing.spec.ts`: the list of controls checked for a visible focus ring; the tree buttons, the part word buttons and "Show lessons" are added.
- `frontend/src/pages/pages.test.tsx`: the shared page checks (one `h1`, landmarks, the skip target); the lesson page and its builder layout are added.
- `frontend/src/i18n/parity.test.ts`: `en` and `ru` key parity; the new keys must pass it (a line only if it lists key groups).
- `frontend/src/i18n/copyRules.test.ts`: neutral tone and quote rules over the bundles; the new `parts.*`, `tree.*` and `errors.PART_LIMIT_REACHED` keys are checked, a line only if it lists groups.

## 1. Parts API client and shared parts

- [x] 1.1 Add `api/parts.ts` (list, create, rename, move, delete) next to `api/lessons.ts`; ids stay strings. Add `errors.PART_LIMIT_REACHED` and every `parts.*` and `tree.*` key from design.md in `en` and `ru`, keep the parity, copy and busy-label checks green (`busyLabels.test.ts`, `parity.test.ts`, `copyRules.test.ts`). Generalise the lesson title and delete dialogs to take their copy keys, or add `PartDialogs.tsx` sharing the submit hook. Cover the client at the unit level (`parts.test.ts`).

## 2. Lesson page and tree

- [ ] 2.1 Route `/teacher/courses/:courseId/lessons/:lessonId` under `RequireRole TEACHER` and a builder `Page` layout variant (two panes, tree outside `container: main`). Lesson page data: course, lessons and parts requests, the not-found and failed-load states, the `h1` from the link state, the 401 flow. A failure of the lessons or the parts request gives the one outline alert; a failure of the course request alone falls back to "Course" (R9-S5). Cover web-content-structure/R9-S1, R9-S3, R9-S5, R9-S6, R9-S7 (`App.test.tsx`, `sessionEnded.test.tsx`, `frame.test.tsx`, `rail.spec.ts`).
- [ ] 2.2 The lesson tree: chevrons with `aria-expanded` and `aria-controls`, the current lesson expanded, per-lesson loading, error and empty rows, "Hide" and "Show lessons" at 80rem and wider, the modal drawer from 64rem to 79.999rem, no tree below 64rem with the title-bar back button and the parent line, picking a part (scroll and focus, with `partId` router state for another lesson, cleared after use), the chevron and drawer accessible names, the Hide state resetting per page; the drawer Playwright test in `parts.spec.ts` asserts that the picked part's head is in the viewport after the drawer closes. Cover web-content-structure/R9-S8 to R9-S13.

## 3. Part outline and dialogs

- [ ] 3.1 The part outline: the list named "Parts", the head (name heading `tabindex="-1"` as a focus target only, "Delete" at the right, "Rename", "Up", "Down" on a second line, DOM and tab order Delete, Rename, Up, Down, every head showing its actions), the empty text, "Add part" shown once the parts have loaded, loading and error states, 360 px layout. Cover web-content-structure/R9-S2, R9-S4 and R9-S14.
- [ ] 3.2 Create dialog: Title only, backend field errors through `useFieldErrors`, the limit banner, the generic banner, busy and locked states, success status, the appended part, the first part replacing the empty state, 404 giving the not-found state with focus on the `h1`, focus return to "Add part". Cover web-content-structure/R10-S1 to R10-S11.
- [ ] 3.3 Rename and move: the rename dialog (current title, in-place change, cancel and Escape, errors, busy, the 404 rule), Up and Down with edge disabling, ignored repeats until the reload answers, the status and focus rules, the failed move and the failed reload keeping the rows, the move target taken from the index in the shown list and "Up" and "Down" ignored while the reload after a delete runs. Cover web-content-structure/R11-S1 to R11-S14.
- [ ] 3.4 Delete: the confirmation dialog with the safe choice first and its body in its own key, the local removal with the status before the reload, focus to the next part's head, else the previous part's head, else "Add part", the 404 rule, the failed reload keeping the rows. Cover web-content-structure/R12-S1 to R12-S9; the browser flow of R9 to R12 against the real backend in `parts.spec.ts` (including a 20-part limit run for R10-S5).

## 4. Course page link

- [x] 4.1 The lesson title on the course page becomes a `TextLink` to the lesson page with `{title, courseTitle}` in the router state; update the plain-text assumptions in `CoursePage.test.tsx` and `lessons.spec.ts` (`dataTable.spec.ts`: not needed, it mounts its own fixtures and never renders the course page). Cover web-content-structure/R5-S2 and R8-S3 (modified) and the click from the course page in R9-S1.

## 5. Russian, phone and keyboard

- [ ] 5.1 Check the Russian copy and the 360 px layout of the lesson page and its three dialogs, keyboard order (part head: Delete, Rename, Up, Down), Escape and focus return, 200% zoom, and the drawer's focus rules. Cover the Russian, phone and keyboard scenarios inside R9 to R12 (R9-S13 to R9-S15, R10-S11, R11-S13, R12-S9; Vitest for strings, Playwright for widths and focus, on the phone projects too) and add the lesson page and its dialogs to the Russian fit spec (`russianFit.spec.ts`, `ruPages.test.tsx`, `focusRing.spec.ts`, `pages.test.tsx`).

## 6. Verification and evidence

- [ ] 6.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`parts`, `lessons`, `rail`, `dataTable`, `russianFit`, `focusRing`, `fieldErrors`). Have the test-runner role run the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` after the last slice and record the result.
- [ ] 6.2 Capture the shot list of design.md (five full screens, among them the drawer at a 1024x800 viewport, and the crops, among them the collapsed tree and the tree states, the failed-move and failed-reload alerts and the limit banner) in `frontend/screenshots/ui-parts/`, covering every state named in "UI design" that the desktop shots can show, and carry out the live-check items; record each state exercised, each not exercised and why.

## 7. Design code

- [ ] 7.1 The frontend-implementer updates `.agents/design/design-code.md` in the code phase (D15): close the item "Open, decided in builder issue #116/#117" (the empty lesson and empty course in the tree, the tree's loading and disabled states) with what was built, and add the builder decisions of this change (two panes before #118, every part head showing its actions while parts have no items, the delete focus target, the part-row pick) as `.agents/design/index.md` requires; the fifth table shape and the course screen paragraph say the lesson title is a `TextLink` to the lesson page; run `scripts/check-design-index`. Proof: the diff of the file and a line in the PR description.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan.
- Archive the change in the same PR after code approval; sync the deltas (modified R5 and R8, new R9-R12) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
