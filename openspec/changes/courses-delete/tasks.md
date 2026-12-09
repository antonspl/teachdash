# Tasks

## 1. Failing tests

- [ ] 1.1 Backend tests, one per scenario of courses R6 and R7, JUnit 5, Testcontainers, RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`: R6-S1 to R6-S7 in `DeleteCourseTest` (package `com.teachdash.courses.api`) and R7-S1 to R7-S6 in `CourseDeleteImpactTest` (package `com.teachdash.deleteimpact.api`). R6-S7 uses the `pg_blocking_pids` pattern of answers R6-S1. Create the data directly in SQL, not through the endpoints under test; use the Anna / Борис / teacher B pattern with Cyrillic data. Verify each test fails at its THEN step (constitution section 2) and `scripts/check-scenario-coverage.sh` passes for R6 and R7.
- [ ] 1.2 Add only the stubs the tests need to compile (the DELETE and GET mappings returning 501, each marked `STUB`), no migration; run the backend tests; list the stubs in the PR description. Push and stop for test review.

## 2. Engineer approves tests in the PR

- [ ] 2.1 Engineer approves tests in the PR (hard stop). Approved tests must not be changed.

## 3. Backend implementation

- [ ] 3.1 Add the delete: `CourseController` DELETE mapping (204), `CourseService.delete` (`@Transactional`, lock the active teacher then the course, `ApiException.notFound()` on a miss) and the repository delete (design 1, 2); verify R6-S1 to R6-S7 pass.
- [ ] 3.2 Add the count: `DeleteImpactRepository` course count query, `DeleteImpactService` method and the GET mapping replacing the stub (design 4); verify R7-S1 to R7-S6 pass.
- [ ] 3.3 Run the full backend test suite and `scripts/check-scenario-coverage.sh`; check that lesson-access R3-S5 still passes with the reworded note; confirm the responses and logs carry no student or content text.

## Workflow follow-up

- Run the code review gate.
- Archive the change in the same PR after code approval; sync the delta (courses R6, R7 added; lesson-access R3 modified) and verify scenario coverage. The PR closes #131.
- Mark the PR ready for the final code owner review.
