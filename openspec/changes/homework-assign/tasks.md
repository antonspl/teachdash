# Tasks

## 1. Failing tests

- [ ] 1.1 Write one backend test per scenario of `homework` R1 (R1-S1 to R1-S5) in `HomeworkCreateApiTest`, R2 (R2-S1 to R2-S10) in `HomeworkEditApiTest` and R3 (R3-S1 to R3-S8) and `api-errors/R2-S7` (D23) in `HomeworkRefusalsApiTest`, all in `com.teachdash.homework.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set data up directly (homework, items, `lesson_access`, answers and statuses through SQL or repositories, never through the new endpoints except where the scenario WHEN is the endpoint); helpers in `com.teachdash.homework.support`, reusing those of the answers tests; the tests fail at their THEN step; stubs only for the new controller, service and response records, each marked `STUB` and answering 501.
- [ ] 1.2 Add the Flyway migration `V29__homework.sql` (tables, constraints, indexes, the function and the trigger of design decision 1 and 2) as a pass-1 schema migration so the tests can create rows; run `scripts/check-scenario-coverage.sh` and confirm each test fails at its THEN step, not in setup; list the stubs and the migration in `.agents/reports/homework-assign/stubs.md`.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [ ] 3.1 Extract the comment-text rule of `AnswerCommentService.textCode` into one shared helper and use it from `AnswerCommentService` (design decision 4). Done when the `answers` R12 tests still pass unchanged.
- [ ] 3.2 `HomeworkRepository`, `lockAssignmentForUpdate`, `HomeworkRules` and `HomeworkService` for `POST`, `GET` (list and one): locks in the order of design decision 5, the 404 scoping, input validation with `@Title` (blank is `REQUIRED`), the shared text helper and the date and `itemIds` rules, the 409 rules with `errors` at `itemIds[i]`, positions, the list. Done when the scenarios of R1 and R3-S1 to R3-S7 for create pass.
- [ ] 3.3 `PATCH`, the item `PUT` and `DELETE`, `DELETE` of a homework, the removal of the last item with 204, `updated_at`, and `HOMEWORK_LOCKED` (design decisions 6 to 8). Done when the scenarios of R2 and R3-S2 to R3-S8 pass, the trigger and cascade scenarios R2-S6 to R2-S10 included.
- [ ] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run; no instruction, title or text of a homework is in any log call.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (a new `openspec/specs/homework/spec.md` from the delta, with a Purpose line).
- Mark the PR ready for the final code owner review.
