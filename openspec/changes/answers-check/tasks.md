# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of `answers` R10 (R10-S1 to R10-S17) in the new class `AnswerVerdictApiTest` and of R11 (R11-S1 to R11-S4) in the new class `AnswerCheckedAtReadApiTest`, both in `com.teachdash.answers.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set data up directly (answers, verdicts and snapshots through the repository or SQL, never through the new endpoint, except where the scenario WHEN is the endpoint); reuse the helpers of `AnswersReadApiTest`; the race scenarios R10-S13 and R10-S14 hold the answer row `FOR UPDATE` and wait with `pg_blocking_pids` (no sleep), as R6, and expect the one outcome (verdict first); the tests fail at their THEN step; stubs only for the new endpoint, service method and `checkedAt` component, marked `STUB`.
- [x] 1.2 Add `checkedAt` to `STUDENT_ENTRY` and `TEACHER_ENTRY` in `AnswersReadApiTest` and to the copies in `ChoiceAnswersApiTest` (R8-S1, R9-S1 change); add the Flyway V27 migration file as a pass-1 stub so the tests run; run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [ ] 3.1 Migration `V27__answers_checked_at.sql` (nullable `checked_at timestamptz`), `checked_at = null` in the upsert, `checkedAt` in `StudentAnswerResponse`, `TeacherAnswerResponse` and the read repository (design decisions 1 and 6). Done when R11 and R8-S1, R9-S1 pass.
- [ ] 3.2 `AnswerVerdictController` and the service: body read as text and parsed after the lookup, order of the refusals, the conditional `update ... where submitted_at = ?`, `DELETE`, locks in the order of the submit (design decisions 2 to 5). Done when the scenarios of R10 pass, the races included.
- [ ] 3.3 Full backend test suite is green; `./gradlew spotlessApply` has been run.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the Purpose of `answers` gets a line on the verdict).
- Mark the PR ready for the final code owner review.
