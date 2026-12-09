# Tasks

## 1. Failing tests

Backend tests, one per scenario, JUnit 5, Testcontainers, RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`. Create data directly in SQL (as `ListLessonAccessTest` and its `LessonAccessApiTest` base do), not through the endpoints under test; use the Anna / Борис / teacher B pattern with Cyrillic data. Red rules of constitution section 2 apply: each test fails at its THEN step.

- [ ] 1.1 `content-delete-impact/R1-S1` to `R1-S6` in `LessonDeleteImpactTest` (package `com.teachdash.deleteimpact.api`); verify each fails at its THEN step with the scripts/check-scenario-coverage.sh passing for R1.
- [ ] 1.2 `content-delete-impact/R2-S1` to `R2-S6` in `PartItemDeleteImpactTest`, with the same helpers; verify each fails at its THEN step.
- [ ] 1.3 Add only the stubs the tests need to compile (the controller returning 501, each marked `STUB`), no migration; run the backend tests and `scripts/check-scenario-coverage.sh`; list the stubs in the PR description. Push and stop for test review.

## 2. Engineer approves tests in the PR

- [ ] 2.1 Engineer approves tests in the PR (hard stop). Approved tests must not be changed.

## 3. Backend implementation

- [ ] 3.1 Add `DeleteImpactRepository` with the three scoped count queries (design 2) and `DeleteImpactService` (`@Transactional(readOnly = true)`, `ApiException.notFound()` on a miss); verify R1-S1 to R1-S4 and R2-S1 to R2-S4 pass.
- [ ] 3.2 Replace the stub controller with the three GET mappings and `DeleteImpactResponse` (design 1, 4); verify R1-S5, R1-S6, R2-S5 and R2-S6 pass.
- [ ] 3.3 Run the full backend test suite and `scripts/check-scenario-coverage.sh`; confirm the response and logs carry no student or content text.

## Workflow follow-up

- Run the code review gate.
- Archive the change in the same PR after code approval; sync the delta (content-delete-impact R1, R2 added) and verify scenario coverage. The PR closes #130.
- Mark the PR ready for the final code owner review.
