# Tasks

## 1. Failing tests

- [x] 1.1 Stubs, marked `STUB`, returning 501: the teacher endpoints `PUT .../items/{itemId}/state`, `POST .../return`, `POST .../complete` and `GET /api/teacher/homework/waiting`; `answer` added to the item of the teacher homework read as null. Verify the build compiles.
- [x] 1.2 Write one backend test per scenario of `homework` R7 (R7-S1 to R7-S7), R8 (R8-S1 to R8-S10) and R9 (R9-S1 to R9-S3) in new classes in `com.teachdash.homework.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set homework, states, answers, verdicts and comments up directly through the repository or SQL, never through unimplemented endpoints. Verify each fails at its THEN step.
- [x] 1.3 Write the test of the modified requirement: R3-S9 in the class of the limits of R3. Run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step.

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 The count predicate `status <> 'completed'` in `HomeworkRepository.countHomework` (design decision 6). Done when R3-S9 and the existing R3 tests pass.
- [x] 3.2 `AnswerReadService.teacherEntriesForItems`, `TeacherAnswerResponse.from` and the `answer` per item in the teacher read (design decision 2). Done when R7-S1, R7-S2, R7-S5, R7-S6 and R7-S7 (read part) pass.
- [x] 3.3 The state `PUT` (design decisions 3 and 5). Done when R7-S3, R7-S4 and the `PUT` parts of R7-S5 to R7-S7 pass.
- [x] 3.4 Return and complete with the comment, `CommentText` and the new 409 codes (design decisions 4, 5 and 8). Done when R8-S1 to R8-S10 pass.
- [ ] 3.5 The waiting count (design decision 7). Done when R9-S1 to R9-S3 pass.
- [ ] 3.6 Full backend test suite is green; `./gradlew spotlessApply` has been run.

## Workflow follow-up

- Code review gate.
- Archive in the same PR.
- Mark the PR ready for the final code owner review.
