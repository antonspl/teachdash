# Tasks

## 1. Failing tests

Backend tests, one per scenario, JUnit 5, Testcontainers, RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`. Create data and sessions directly in SQL or through the session repository (not through the endpoints under test); use Cyrillic data, teacher B for the foreign cases and a direct database write for a file that the API refuses to link.

- [x] 1.1 `admin-content/R1-S1` to `R1-S8` in `AdminCourseReadTest`, `AdminContentErrorTest` (R1-S4 to R1-S6) and `AdminContentReadOnlyTest` (R1-S8), package `com.teachdash.admincontent.api`; verify each fails at its THEN step (the 401/403 parts of R1-S6 may already pass, keep them as guards and say so in the PR).
- [x] 1.2 `admin-content/R2-S1` and `R2-S2` in `AdminLessonListTest`; verify each fails at its THEN step.
- [x] 1.3 `admin-content/R3-S1` to `R3-S4` in `AdminLessonReadTest`; verify each fails at its THEN step.
- [x] 1.4 `media-files/R3-S26` to `R3-S28` in `AdminMediaReadTest` (package `com.teachdash.media.api`); the approved `MediaReadTest.nonOwnersGet404` (R3-S7) changes in this pass: the admin leaves the shared `clients` loop and requests a new unreferenced library file F0 of teacher A (own `ETag`, `If-None-Match` call, 404 body equal apart from `instance`); F and the other callers stay as they are; verify each fails at its THEN step.
- [x] 1.5 Add only what the tests need to compile (stub `AdminContentController` returning 501, each marked `STUB`); run the backend tests and `scripts/check-scenario-coverage.sh`; list the stubs in the PR description (no migration). The push and the test review stop belong to the main agent.

## 2. Engineer approves tests in the PR

- [x] 2.1 Engineer approves tests in the PR (hard stop). Approved tests of this change must not be changed in pass 2 (the R3-S7 test changes in pass 1, task 1.4).

## 3. Backend implementation

- [x] 3.1 Admin course reads: `AdminContentController`, `AdminContentService` with the teacher-role check, the course list and one course (design 1, 2); verify `admin-content` R1-S1 to R1-S8 pass.
- [x] 3.2 Admin lessons: the lesson list and the aggregate lesson with parts and items, `AdminLessonResponse`, `AdminPartResponse` (design 3); verify R2-S1, R2-S2 and R3-S1 to R3-S4 pass.
- [ ] 3.3 Admin media: `MediaFileRepository.findForAdmin`, the admin branch in `MediaService.findReadable` and `MediaController.read` (design 4); verify `media-files` R3-S26 to R3-S28 and all existing media R3 tests pass.
- [ ] 3.4 Run the full backend test suite and `scripts/check-scenario-coverage.sh`; confirm the answer-file case R3-S27 and the foreign-teacher cases are green.

## Workflow follow-up

- Run the code review gate.
- Rebase on `main` first (PR #390 also touches `MediaFileRepository`; no migration here, nothing to renumber).
- Archive the change in the same PR after code approval; sync the deltas (`admin-content` R1-R3 added, `media-files` R3 modified) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
