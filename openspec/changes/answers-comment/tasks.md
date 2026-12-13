# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of `answers` R12 (R12-S1 to R12-S13) in the new class `AnswerCommentApiTest`, of R13 (R13-S1 to R13-S3) in `AnswerCommentReadApiTest` and of R14 (R14-S1 to R14-S6) in `UncheckedAnswersApiTest`, all in `com.teachdash.answers.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set data up directly (answers, verdicts, comments and snapshots through the repository or SQL, never through the new endpoints, except where the scenario WHEN is the endpoint); reuse the helpers of `AnswersReadApiTest` and `AnswerVerdictApiTest`; the race scenarios R12-S10 and R12-S11 hold the answer row `FOR UPDATE` and wait with `pg_blocking_pids` (no sleep), as R10-S13; the tests fail at their THEN step; stubs only for the new endpoints, service methods and response components, marked `STUB`.
- [x] 1.2 Add `comment` and `commentedAt` to `STUDENT_ENTRY` and `TEACHER_ENTRY` in `AnswersReadApiTest` and to the copies in `ChoiceAnswersApiTest` (R8-S1, R9-S1 change); add the Flyway V28 migration file as a pass-1 stub so the tests run; run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step.

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 Migration `V28__answers_comment.sql` (nullable `comment_text text`, `commented_at timestamptz`), the two columns cleared in the upsert, `comment` and `commentedAt` in `StudentAnswerResponse`, `TeacherAnswerResponse` and the read repository (design decisions 1 and 6). Done when R13 and R8-S1, R9-S1 pass.
- [x] 3.2 `AnswerCommentController`, `AnswerCommentService` and `AnswerCommentRepository`: body read as text and parsed after the lookup, order of the refusals, the conditional `update ... where submitted_at = ?`, `DELETE`, locks in the order of the submit (design decisions 2 to 5). Done when the scenarios of R12 pass, the races included.
- [x] 3.3 The list: `GET .../answers/unchecked` in `AnswerReadController`, `AnswerReadService` and `AnswerReadRepository`, `UncheckedAnswerResponse`, the existence check, the query with order and limit 200 (design decision 7). Done when the scenarios of R14 pass.
- [x] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the Purpose of `answers` gets a line on the comment and the list).
- Mark the PR ready for the final code owner review.
