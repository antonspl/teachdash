# Tasks

## 1. Failing tests

- [ ] 1.1 Add stubs so the tests compile and fail at their THEN step: `StudentLessonController` with the endpoint returning 501 (STUB), `StudentLessonService` and `StudentContentRepository` as empty stubs (STUB), and the three response records; verify the project compiles
- [ ] 1.2 Add test helpers: direct setup (repositories or SQL, not the endpoints under test) of courses, lessons, parts, items of the nine answer types and the theory and link types, assigned students and `lesson_access` rows, a corrupt item written directly, and a `TestClient` call for the endpoint
- [ ] 1.3 Write tests for student-content R3-S1 to R3-S3 (English lesson with exact properties, order and `no-store`; Cyrillic lesson; empty lesson and empty part) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [ ] 1.4 Write tests for student-content R3-S4 and R3-S5 (answers never sent for the nine types; corrupt item gives 500 with no stored value); verify each fails at its THEN step
- [ ] 1.5 Write tests for student-content R4-S1 to R4-S3 (closed by default, close then read, not assigned and another course); verify each fails at its THEN step
- [ ] 1.6 Write tests for student-content R4-S4 to R4-S7 (teacher B's data at course, lesson, part and item level; unknown and malformed ids; removed student and deactivated teacher; roles, session and check order); verify each fails at its THEN step
- [ ] 1.7 Write the test for student-content R4-S8 (reads in parallel with a close, using `support/Parallel`); verify it fails at its THEN step
- [ ] 1.8 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 `StudentContentRepository` (JdbcClient: the access query over `lesson_access` joined to `lessons`, parts by lesson in position order, items by parts in position order) and `StudentLessonService.read` in one `@Transactional(readOnly = true)` with the projection through `ItemTypeRegistry` (D3 to D5); verify R3-S3, R3-S4, R3-S5 and R4-S1 to R4-S6 pass
- [ ] 3.2 `StudentLessonController` with the `GET`, the response records in `api/dto`, and `Cache-Control: no-store` on 200 and 404 (D6); verify R3-S1, R3-S2, R4-S2, R4-S7 and R4-S8 pass
- [ ] 3.3 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `student-content` main spec.
- Mark the PR ready for the final review by a code owner other than the engineer.
