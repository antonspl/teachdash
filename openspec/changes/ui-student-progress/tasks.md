# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[web-course-students/R<n>-S<m>]" at the start of the test title; tests and code are reviewed together at the code gate. Each scenario's GIVEN names how it runs (real backend, `page.route` interception, or a Vitest test with a stub registry); a test runs that way. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice for the `frontend-implementer`, sized to stay under about 150k of agent context; each slice runs the targeted Playwright specs and the Vitest tests it touches. Strings are written in `en` and `ru` together; tokens only, no new token. `web-course-students` is already in `FRONTEND_CAPABILITIES`.

## 1. The Results link in each row and the MODIFIED R3 and R4 tests

- [ ] 1.1 `frontend/src/pages/StudentLessonsPage.tsx`: a `ButtonLink` "Results" before the Open/Close button in the actions cell's `ButtonRow flush`, `ariaLabel` `lessonResults.actionFor`, `to` `/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}`, router state `{lessonTitle, studentName}`, never `aria-disabled`; the keys `lessonResults.action` and `lessonResults.actionFor` in `en` and `ru` (design.md "Copy"). The page has no route yet to open: the link leads to the app's not-found page until slice 3. Cover web-course-students/R5-S1 (Vitest with a memory router for the state and the held `PUT`; Playwright against the real backend for the row, the address and the order) and the row part of R5-S13 (360 px, `en` and `ru`).
- [ ] 1.2 Extend the existing tests named in design.md "Existing tests this change edits" for the MODIFIED R3-S1, R3-S12, R4-S2 and R4-S3 (`StudentLessonsPage.test.tsx`, `e2e/studentLessonsFit.spec.ts`); check R4-S1, R4-S4, `courseStudentsFit.spec.ts`, `courseAssign.spec.ts` and `ruPages.test.tsx`; no assertion or THEN dropped; name every changed expectation in the slice report. Cover the link part of web-course-students/R5-S14 (the row order and the keyboard).

## 2. The answered-item component and R6

- [ ] 2.1 A new `AnswerResultItem` in `frontend/src/ui/` (design.md decision 3): the `h2` (title, else the catalogue full name, else "Other item"), `ResultLine`, `AnswerResult` inside `ItemBoundary` with `fallback={null}` over `entry.project(payload)`; no "cannot be shown" line. Vitest tests with a stub registry in `ItemTypesContext`: a throwing `project`, a throwing `AnswerResult`, an entry without `AnswerResult`, an unknown type, gap-fill with `marks` null, misaligned or an `answer` that is not a list of strings, the three result lines, an empty title and a `null` title. Cover web-course-students/R6-S2 (stub entry part), R6-S4 (heading rule at component level), R6-S7 and the component part of R6-S1.

## 3. The results page, its loader and its states

- [ ] 3.1 The loader hook `useStudentResults` (`pages/`): the answers and `getCourse` together; a 404 of either is not found, a 401 reaches the session-ended flow, a failure of the answers other than 404 is a load error with retry (a retry re-reads both), a failure of the course alone other than 404 is tolerated (UI language, no `lang`), the content language from the course. Vitest tests, among them the course-only 500. Cover the data part of web-course-students/R5-S4 to R5-S7 and R6-S8.
- [ ] 3.2 `StudentResultsPage` and the route `/teacher/courses/:courseId/students/:studentId/lessons/:lessonId` in `App.tsx` (inside `AppFrame` and `RequireRole role="TEACHER"`): `Page layout="lesson"`, the back link from 64rem and the title bar below, the `h1` and the back link from the router state with the fallbacks (non-string or empty state ignored), the flat list through `AnswerResultItem`, the loading, load-error (pending retry, `aria-disabled`, focus rules), not-found and empty states; the keys `lessonResults.title`, `.titleFallback`, `.back`, `.backFallback`, `.empty`, `.loadFailed` and `.notFound` in `en` and `ru`. Cover web-course-students/R5-S2 to R5-S14 and R6-S1 to R6-S10 page-level, in `frontend/e2e/studentResults.spec.ts` (real backend: R5-S2, R5-S3 on the Chromium projects, R5-S4, R5-S7, R5-S8, R5-S9, R5-S11, R5-S12, R5-S13, R5-S14; `page.route`: R5-S5, R5-S6, R5-S10, R6-S4, R6-S6 and the data cases of R6-S7; real backend for R6-S1, R6-S2 (a free-text item created and answered through the API), R6-S3, R6-S5, R6-S8, R6-S9, R6-S10) and Vitest for the rest.

## 4. The whole-flow scenario

- [ ] 4.1 Extend `Seeded` in `frontend/e2e/studentSetup.ts` additively with the teacher's credentials and the student's id and name (or add a new helper next to it); no existing spec reads fewer fields. Add web-course-students/R5-S15 to `frontend/e2e/studentResults.spec.ts`: the teacher builds and assigns through the API, the student answers wrongly in the UI, the teacher logs in and goes through the course page, the student link and "Results: Greetings" to the result of R6-S1; one test on the three projects.

## 5. Checks, reviews, shots and live check

- [ ] 5.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict` (every scenario of R5 and R6 and the changed ones of R3 and R4 has a test titled with its ID); run the targeted Playwright specs (`studentResults`, `studentLessonsFit`, `courseStudentsFit`, `courseAssign`, `studentLesson`) on `desktop-chromium` with `--grep-invert zshots`.
- [ ] 5.2 A fresh test-diff `reviewer` checks the diff of every changed existing test (design.md "Existing tests this change edits": `StudentLessonsPage.test.tsx`, `studentLessonsFit.spec.ts` and the `seedStudent` helper in `e2e/studentSetup.ts`) against its scenario: no assertion and no THEN dropped; its report has no open finding.
- [ ] 5.3 The `test-runner` runs the full suite on all 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`) after the last slice.
- [ ] 5.4 Capture the shot list of design.md "UI design" (the 4 full screens F1 to F4 and the crops C1 to C7, C1 from `main`) in `frontend/screenshots/ui-student-progress/` by `.agents/zshots.md`, and carry out the live-check items, recording the results for the PR block "Live check" (route, account, state and result per item).
- [ ] 5.5 A bug-hunt pass before the code gate (a local-only extra review pass, briefed by the main agent in the code phase): the retry and focus rules, the pasted-address and reload cases, a student unassigned while the page is open.

## Workflow follow-up

- Run the code review gate with the `code-gate-reviewer` and the `visual-reviewer` together, with the review range, the screenshot folder and the live-check plan.
- List in the PR block "Decisions to check" the "Engineer must look" items (D1, D4, D8, D15) and the stale design-source lines of design.md; nothing under `.agents/design/` is edited.
- Post the PR block "Live check" from the live-check items of design.md.
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-course-students` R5 and R6; MODIFIED R3 and R4) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
