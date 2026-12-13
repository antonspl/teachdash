# Tasks

## 1. Failing tests

- [x] 1.1 Migration `V30__answers_previous_review.sql` (five nullable columns, the four constraints of design decision 1) and a stub of `PreviousReview` with `previous` added to both response records, returning null (marked `STUB`). Verify the build compiles and the migration applies on a clean database.
- [x] 1.2 Write one backend test per scenario of `answers` R21 (R21-S1 to R21-S12) and R22 (R22-S1 to R22-S3) in the new class `AnswerPreviousReviewApiTest` in `com.teachdash.answers.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set reviews up directly through the repository or SQL, never through the endpoints, except where the scenario WHEN is the endpoint (R21-S9); the races hold their own transactions and wait with `pg_blocking_pids`; R21-S12 in `AnswerTableTest`. Verify each fails at its THEN step.
- [x] 1.3 Write the tests of the modified requirements: R1-S11 in `StoredAnswerTest`, R2-S15 in `SubmitAnswerTest`, R8-S15 in `AnswersReadApiTest`, R9-S10 in `TeacherAnswersTest`, and change R8-S1 and R9-S1 to the exact properties with `previous`. Run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [ ] 3.1 `AnswerRepository.upsert`: the `previous_*` assignment with the `case` per column on the old row (design decision 2). Done when R21-S1 to R21-S8, R1-S11 and R2-S15 pass.
- [ ] 3.2 Reads: `PreviousReview` built from the five columns, `previous` in `StudentAnswerResponse` and `TeacherAnswerResponse`, the read queries select the columns (design decision 5). Done when R22-S1 to R22-S3, R8-S1, R8-S15, R9-S1 and R9-S10 pass.
- [ ] 3.3 R21-S9 to R21-S12 pass with no further code (endpoints, restart, reset, item edit, constraints); fix any that does not.
- [ ] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run.

## Workflow follow-up

- Code review gate.
- Archive in the same PR.
- Mark the PR ready for the final code owner review.
