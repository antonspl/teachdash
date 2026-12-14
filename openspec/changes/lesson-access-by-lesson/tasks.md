# Tasks

## 1. Failing tests

- [ ] 1.1 Add stubs so the tests compile and fail at their THEN step: the `GET` in `LessonAccessController` returning 501 (STUB), and empty `listStudents` stubs in `LessonAccessService` and `LessonAccessRepository` (STUB). Verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description
- [ ] 1.2 Add a `TestClient` call for the endpoint and test setup of students and access rows (not through the endpoint under test)
- [ ] 1.3 Write tests for lesson-access R4-S1 to R4-S6, one per scenario, with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [ ] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 `LessonAccessRepository` list query and `LessonAccessService.listStudents` (D1, D2); verify R4-S1, R4-S3, R4-S4 and R4-S5 pass
- [ ] 3.2 `LessonAccessController` `GET` with the response record and `Cache-Control: no-store` (D3); verify R4-S2 and R4-S6 pass; run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final review by a code owner other than the engineer.
