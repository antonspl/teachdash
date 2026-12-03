# Tasks

## 1. Failing tests

- [ ] 1.1 Add stubs so the tests compile and fail at their THEN step: `StudentCourseController` with `GET /api/student/courses` and `GET /api/student/courses/{courseId}/lessons` returning 501 (STUB), `StudentCourseService` as an empty stub (STUB), the two methods of `StudentContentRepository` as stubs (STUB) and the two response records; verify the project compiles
- [ ] 1.2 Add test helpers in `studentcontent/support`: direct setup (`ApiTest` helpers or SQL, not the endpoints under test) of courses, lessons, parts and items, assigned students with a given assignment time, `lesson_access` rows, a student set inactive directly in the database, and a `TestClient` call for each endpoint
- [ ] 1.3 Write tests for student-content R1-S1 to R1-S3 (order and exact properties with `en` and `ru` courses and null `targetLanguage`; equal times ordered by id; only own assignments, teacher B's course) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [ ] 1.4 Write tests for student-content R1-S4 to R1-S6 (empty list, removed student and deactivated teacher; list follows assign and unassign; roles, session and inactive student); verify each fails at its THEN step
- [ ] 1.5 Write tests for student-content R2-S1 to R2-S4 (position order, exact properties and own `open` mark, closed titles visible and no content; Cyrillic lessons; closed by default and follows open and close; course without lessons); verify each fails at its THEN step
- [ ] 1.6 Write tests for student-content R2-S5 to R2-S7 (unassigned, teacher B's course, unknown and malformed ids; removed student and deactivated teacher; roles, session, inactive student and check order); verify each fails at its THEN step
- [ ] 1.7 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 The two `StudentContentRepository` statements (D4, D5) and `StudentCourseService` (course list; lesson list with 404 on no row, `[]` on a null lesson, `open` from the access column) with no transaction; verify R1-S1 to R1-S5 and R2-S1 to R2-S6 pass
- [ ] 3.2 `StudentCourseController` with both `GET`s, the response records in `api/dto`, path parameters typed `UUID`, no `Cache-Control` of its own (D1, D7); verify R1-S6, R2-S5 and R2-S7 pass and the others stay green
- [ ] 3.3 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, update the Purpose in `openspec/specs/student-content/spec.md`: it now says "Requirements R1-R2 are reserved for #124 and come with it"; rewrite it to cover both the lists (courses and lessons) and the lesson read.
- Mark the PR ready for the final review by a code owner other than the engineer.
