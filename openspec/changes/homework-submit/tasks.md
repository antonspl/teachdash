# Tasks

## 1. Failing tests

- [x] 1.1 Stubs, marked `STUB`, returning 501: the student homework controller (`GET /api/student/homework`, `GET /api/student/homework/{homeworkId}`, `POST .../send`), and `locked` added to the R8 entry record as a constant false. Verify the build compiles.
- [x] 1.2 Write one backend test per scenario of `homework` R4 (R4-S1 to R4-S5), R5 (R5-S1 to R5-S5) and R6 (R6-S1 to R6-S3) in new classes in `com.teachdash.homework.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set homework, states and answers up directly through the repository or SQL, never through the endpoints; the races (R5-S5: submit, item restart, lesson restart, two sends) hold their own transactions and wait with `pg_blocking_pids`. Verify each fails at its THEN step.
- [x] 1.3 Write the tests of the modified requirements: R2-S16 in `SubmitAnswerTest`, R8-S16 in the R8 test class, R15-S12 in the restart test class; change R8-S1 and the other tests that assert the exact entry properties (`STUDENT_CHOICE_ENTRY` in `ChoiceAnswersApiTest`) to include `locked`, with no assertion removed. Run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step.

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 Lock component in `com.teachdash.homework` (design decision 5) and `locked` in the R8 entry, built by the same code. Done when R6-S1 and R8-S16 pass.
- [x] 3.2 Lock in `AnswerService.submit` and the two restarts, the lesson restart keeping locked answers with their files (design decisions 6 and 7). Done when R2-S16, R15-S12, R6-S2 and R6-S3 pass.
- [ ] 3.3 Public per-item projection in `StudentLessonService` and public entries-for-items method in `AnswerReadService` (design decision 4), then the student list and read in `com.teachdash.homework` (design decisions 2 to 4). Done when R4-S1 to R4-S4 pass.
- [ ] 3.4 The send with its lock order (design decision 8). Done when R5-S1 to R5-S5 and R4-S5 pass.
- [ ] 3.5 Full backend test suite is green; `./gradlew spotlessApply` has been run.

## Workflow follow-up

- Code review gate.
- Archive in the same PR.
- Mark the PR ready for the final code owner review.
