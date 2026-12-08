# Tasks

This is a frontend-only change. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Scenario IDs refer to the delta unless a regression is named explicitly. Targeted Playwright runs use `--project=desktop-chromium --grep-invert zshots`; the test-runner role runs the full suite on all 3 projects after the last slice.

## 1. Shared parts and data access

- [x] 1.1 Add `api/lessons.ts` (list, create, rename, move, delete) and a course read (`getCourse`) next to `api/courses.ts`; ids stay strings. Lift the submit hook of `CourseDialogs` into a shared module used by the course and lesson dialogs. Add `errors.LESSON_LIMIT_REACHED` and every `lessons.*` key from design.md in `en` and `ru`, and keep the parity and copy checks green. Cover the API client at the unit level.
- [x] 1.2 Add a data table preset for Title (with a muted position number slot, tabular figures) and Actions (one `presets` entry and its grid template from existing tokens; no new token); block rows below 64rem with the buttons on their own line. Keep web-client/R37-R41 green.

## 2. Navigation and the Courses list

- [x] 2.1 Route `/teacher/courses/:courseId` under `RequireRole TEACHER`. Make each course title on `/teacher` a link to it, passing the title in the link state. Drop `end` from the rail's role item. Update `CoursesPage.test.tsx`, `courses.spec.ts` and any rail test that assumed a plain-text title or an exact-match current item. Cover web-content-structure/R1-S1 and R4-S3 (modified) and R5-S1 and R5-S8.

## 3. Course page

- [x] 3.1 The course page: header with the `h1` (state title, else "Course", then the real title) and "Add lesson", the back button and parent line below 64rem, loading text, empty text, `ErrorWithRetry`, the not-found state, the table with position numbers and the four word buttons, and the 401 session-ended flow. Cover web-content-structure/R5-S1 to R5-S9, with the one-sided 404 runs of R5-S6 and the two runs of R5-S5.
- [x] 3.2 Create and rename dialogs ("Add lesson" only once the list has loaded, a created lesson placed by the 201 `position`, a 404 on rename with the one 404 focus rule): Title only, backend field errors through `useFieldErrors`, the limit banner, the generic banner, the gone message on rename, busy and locked states, success status, the appended row, in-place rename, focus return. Cover web-content-structure/R6-S1 to R6-S15; R6-S5 as a Playwright spec against the real backend.
- [x] 3.3 Move and delete: Up and Down with edge disabling, ignored repeats, the list reload, the status and focus rules; the confirmation dialog with safe choice first, its body text in its own key, the focus target after delete, the one 404 rule, the rows kept on screen while the reload runs or fails with the alert and "Try again" (R7-S11), row actions and "Add lesson" ignored from the move press until its reload answers (also when the reload fails), the deleted row removed locally at once with the status before the reload, and a create answered with 404 giving the course not-found state (R6-S13). Cover web-content-structure/R7-S1 to R7-S11.

## 4. Russian, phone and keyboard

- [x] 4.1 Check the Russian copy and 360 px layout of the page and the three dialogs, keyboard order, Escape and focus return, 200% zoom. Cover web-content-structure/R8-S1 to R8-S4 (Vitest for strings, Playwright for widths and focus, on the phone projects too) and add the course page and its dialogs to the Russian fit spec (web-client/R15-S6 clause).

## 5. Verification and evidence

- [x] 5.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`courses`, the new lessons specs, `rail`, `dataTable`, `russianFit`, `fieldErrors`). Have the test-runner role run the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` after the last slice and record the result.
  Result (test-runner, head 4cf6cf87, fresh stack): admin, busy-button, select-arrow, Russian-fit and field specs failing on a reused database all pass on empty volumes except web-admin-teachers/R1-S9 on desktop-chromium, which fails on `main` the same way (pre-existing, tracked in #309); no failure in the course page or lessons specs. CI on PR #312 green.
- [x] 5.2 Capture the shot list of design.md (four full screens and six crops) in `frontend/screenshots/ui-lessons/` and carry out the live-check items; record each state exercised, each not exercised and why.

## 6. Design code

- [x] 6.1 Update `.agents/design/design-code.md` "Data table" with the third table shape (position slot, Title and Actions with four word buttons, narrow block rows) and the title link on the Courses table, and the course screen text in the Builder bullet; check the Rail "current on sub-routes" rule against `end` being dropped. Proof: the diff of the file and a line in the PR description (D21).

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan.
- Archive the change in the same PR after code approval; sync the deltas (modified R1 and R4, new R5-R8) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
