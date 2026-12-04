# Tasks

## 1. Failing tests

- [x] 1.1 Add the test helpers (hold a row lock in a second connection, wait on `pg_blocking_pids`, no sleep), reusing those of `MediaCleanupAnswerRaceTest` where they fit; no stubs and no migration are needed. Verify the tests compile
- [x] 1.2 Write tests for answers R6-S1 to R6-S4 in `answers/api`, with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`. Verify each of S1 to S3 fails at its THEN step because of the deadlock (one request is a 500), not in setup; verify S4 is red too (it deadlocks without the fix; which request gets the 500 depends on timing, so assert both statuses and the final state: no answer, no `lesson_access` row, no assignment; red relies on the default `deadlock_timeout` of 1 s, the holder releases after both requests wait, no sleep). A race test that cannot be made red is reported at the tests gate and not presented as proof of the fix
- [x] 1.3 Write the test for answers R6-S5. Verify it is green in pass 1 (the cascades and the cleanup exist); this is stated openly at the tests gate
- [x] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Add the `FOR KEY SHARE` lock of the student's `course_assignments` row in its own statement to `AnswerRepository`, and call it in `AnswerService.submit` before `lockOpenLesson` (after the teacher and student rows for file types); no row is `ApiException.notFound()`. Verify R6-S1 to R6-S4 pass
- [ ] 3.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green (in particular answers R2-S12 and `MediaCleanupAnswerRaceTest`) and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
