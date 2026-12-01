# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step: `StudentLessonController` with the endpoint returning 501 (STUB), `StudentLessonService` and `StudentContentRepository` as empty stubs (STUB), and the three response records; verify the project compiles
- [x] 1.2 Add test helpers: direct setup (repositories or SQL, not the endpoints under test) of courses, lessons, parts, items of all 14 types with distinctive answer strings, a log-output capture, assigned students and `lesson_access` rows, a corrupt item written directly, and a `TestClient` call for the endpoint
- [x] 1.3 Write tests for student-content R3-S1 to R3-S3 (English lesson with exact properties, order and `no-store` in `Cache-Control`; Cyrillic lesson; empty lesson and empty part) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.4 Write tests for student-content R3-S4 and R3-S5 (all 14 types with no stored answer in the body; corrupt item gives 500 with no stored value in the body or the log); verify each fails at its THEN step
- [x] 1.5 Write tests for student-content R4-S1 to R4-S3 (closed by default, close then read, not assigned and another course); verify each fails at its THEN step
- [x] 1.6 Write tests for student-content R4-S4 to R4-S7 (teacher B's data at course, lesson, part and item level; unknown and malformed ids; removed student and deactivated teacher; roles, session, a second student whose account is set inactive directly in the database and check order); verify each fails at its THEN step
- [x] 1.7 Write the test for student-content R4-S8 (reads in parallel with a close, using `support/Parallel`); verify it fails at its THEN step
- [x] 1.8 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 `StudentContentRepository` (JdbcClient: one statement over `lesson_access` joined to `lessons`, left joined to `parts` and `items`, ordered by part and item position, payload read as text) and `StudentLessonService.read` with no transaction, grouping the flat rows into lesson, parts and items, deserialising the payload string once to the type's payload class, and with the projection through `ItemTypeRegistry` and the `Corrupt item <id> of type <code>` rethrow without a cause (D3 to D5); verify R3-S3, R3-S4, R3-S5 and R4-S1 to R4-S6 pass
- [x] 3.2 `StudentLessonController` with the `GET`, the response records in `api/dto`, and path parameters typed `UUID`, with no `Cache-Control` of its own (D1, D6); verify R3-S1, R3-S2, R4-S2, R4-S7 and R4-S8 pass
- [x] 3.3 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `student-content` main spec.
- Mark the PR ready for the final review by a code owner other than the engineer.
