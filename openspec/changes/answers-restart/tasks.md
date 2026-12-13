# Tasks

## 1. Failing tests

- [ ] 1.1 Write one backend test per scenario of `answers` R15 (R15-S1 to R15-S11) in the new class `AnswerRestartApiTest`, in `com.teachdash.answers.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set answers, verdicts, comments and files up directly through the repository, SQL or the media helpers, never through the new endpoints, except where the scenario WHEN is the endpoint; the race scenarios R15-S9 and R15-S10 hold their own transactions and wait with `pg_blocking_pids` (no sleep); stubs only for the new endpoints, marked `STUB`.
- [ ] 1.2 Write one backend test per scenario of `answers` R16 (R16-S1 to R16-S10) in the new class `AnswerResetApiTest`, in `com.teachdash.answers.api`, with the same rules as 1.1; R16-S6 tests teacher B's own request; the race scenarios R16-S8 and R16-S9 hold their own transactions and wait with `pg_blocking_pids`; stubs only for the new endpoints, marked `STUB`. Run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [ ] 3.1 `AnswerRepository` delete methods (one item, one lesson) and the `AnswerMediaService` delete of a lesson's links and files, reusing the replace rule (design decisions 5 and 6). Done when R15-S5 and R16-S4 pass (rows now, bytes after commit, quota freed, other lessons' files stay).
- [ ] 3.2 Student restart: `AnswerRestartController` and `AnswerRestartService` with the item and lesson endpoints, the lock order of the submit and the uniform 404 (design decisions 1 and 2). Done when the scenarios of R15 pass, the races included.
- [ ] 3.3 Teacher reset: `AnswerResetController` and `AnswerResetService` with the new lookup that needs no answer row, the lock order of `AnswerLookup` and the uniform 404 of R9-S6 (design decisions 3 and 4). Done when the scenarios of R16 pass, the races included.
- [ ] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the Purpose of `answers` gets a line on the restart and the reset).
- Mark the PR ready for the final code owner review.
