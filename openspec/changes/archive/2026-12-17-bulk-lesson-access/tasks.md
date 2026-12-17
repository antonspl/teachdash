# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step: four routes in `LessonAccessController` returning 501 (STUB) and empty bulk methods in `LessonAccessService` and `LessonAccessRepository` (STUB). Verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description
- [x] 1.2 Add `TestClient` calls for the four routes and test setup of lessons, students, access rows, answers and live participants (not through the endpoints under test)
- [x] 1.3 Write tests for lesson-access R5-S1 to R5-S8 and R6-S1 to R6-S8, one per scenario, with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 Split the teacher-then-course locking out of `LessonAccessService.lockAndCheck` into a shared helper (D4); verify the existing R1 tests stay green
- [x] 3.2 `LessonAccessRepository` bulk insert and delete (D1, D3, D5) and the four `LessonAccessService` methods; verify it compiles and no new scenario turns green yet (the controller is still the 501 stub)
- [x] 3.3 `LessonAccessController` routes (D6); verify all scenarios R5-S1 to R5-S8 and R6-S1 to R6-S8 turn green; run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test.
- At archive, extend the Purpose of `openspec/specs/lesson-access/spec.md` with a clause for opening and closing all lessons of a course for one student, and one lesson for all students.
- Mark the PR ready for the final review by a code owner other than the engineer.
