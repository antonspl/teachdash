# Tasks

## 1. Failing tests

- [ ] 1.1 Add the migration `V23__answers.sql` (design D1) and stubs so the tests compile and fail at their THEN step: the `answers` package with the controller for the submit endpoint returning 501 (marked STUB) and the answer hook on `ItemType` with its default, and a test hook that pauses a submit after the lock (R2-S12)
- [ ] 1.2 Add the test helpers: an answer builder, a direct `answers` reader and writer for test data, and a gap-fill item helper with accepted answers
- [ ] 1.3 Write tests for answers R1-S1 to R1-S10 in `answers/persistence` and `answers/api` (data created directly; the teacher, student and admin endpoints that already exist are used for edit, delete, unassign, removal and deactivation), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step (R1-S5 to R1-S10 may pass in Red: the cascades come with the migration)
- [ ] 1.4 Write tests for answers R2-S1 to R2-S13 in `answers/api/SubmitAnswerTest`; verify each fails at its THEN step (R2-S5 may pass in Red: the security config already refuses a teacher and an admin)
- [ ] 1.5 Write tests for answers R3-S1 to R3-S4 in `answers/api/GapFillCheckTest`; verify each fails at its THEN step
- [ ] 1.6 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every test whose behaviour is missing fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Answer hook on `ItemType` (answer class, `check`), implemented by `GapFillItemType` (design D3, D6); verify R3-S1 to R3-S4 pass
- [ ] 3.2 `answers` package: request and response records, repository (upsert, `FOR SHARE` on the `lesson_access` row, item in the lesson), service and `PUT` controller (design D4, D5); verify R2-S1 to R2-S12 and R1-S1 to R1-S4, R1-S8 and R1-S9 pass
- [ ] 3.3 Check the deletion rules and the table constraints; verify R1-S5 to R1-S7 and R1-S10 pass
- [ ] 3.4 Check that no answer text, accepted answer or snapshot is logged or put in an error `rejectedValue` (constitution section 5), and that every query starts from the student's own assignment; verify R2-S9 and R2-S13 pass
- [ ] 3.5 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `answers` main spec, noting that answers are deleted by the cascades of student-enrolment R4 and R7, lesson-access and course-assignment unassign.
- Mark the PR ready for the final code owner review.
