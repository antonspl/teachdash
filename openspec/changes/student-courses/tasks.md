# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step: `StudentCourseController` with `GET /api/student/courses` and `GET /api/student/courses/{courseId}/lessons` returning 501 (STUB), `StudentCourseService` as an empty stub (STUB), the two methods of `StudentContentRepository` as stubs (STUB) and the two response records; verify the project compiles
- [x] 1.2 Add the migration `V25__course_assignments_student_idx.sql` (`create index course_assignments_student_idx on course_assignments (student_id)`, D6) as permanent production code, not a stub, with no migration test; list it in the PR's "Pass 1 production code" block; verify the project builds and Flyway applies it
- [x] 1.3 Add test helpers in `studentcontent/support`: direct setup (`ApiTest` helpers or SQL, not the endpoints under test) of courses, lessons, parts and items, assigned students with a given assignment time, `lesson_access` rows, a student set inactive directly in the database, and a `TestClient` call for each endpoint
- [x] 1.4 Write tests for student-content R1-S1 to R1-S3 (order and exact properties with `en` and `ru` courses and null `targetLanguage`; equal times ordered by id; only own assignments, teacher B's course) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.5 Write tests for student-content R1-S4 to R1-S6 (empty list, removed student and deactivated teacher; list follows assign and unassign; roles, session and inactive student); verify each fails at its THEN step
- [x] 1.6 Write tests for student-content R2-S1 to R2-S4 (position order, exact properties and own `open` mark, closed titles visible and no content; Cyrillic lessons; closed by default and follows open and close; course without lessons); verify each fails at its THEN step
- [x] 1.7 Write tests for student-content R2-S5 to R2-S7 (unassigned, teacher B's course, unknown and malformed ids; removed student and deactivated teacher; roles, session, inactive student and check order); verify each fails at its THEN step
- [x] 1.8 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 The two `StudentContentRepository` statements (D4, D5), `StudentCourseService` (course list; lesson list with 404 on no row, `[]` on a null lesson, `open` from the access column) with no transaction, and `StudentCourseController` with both `GET`s, the response records in `api/dto`, path parameters typed `UUID`, no `Cache-Control` of its own (D1, D7); verify all R1 and R2 scenarios pass
- [ ] 3.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, update the Purpose in `openspec/specs/student-content/spec.md`: it now says "Requirements R1-R2 are reserved for #124 and come with it"; rewrite it to cover both the lists (courses and lessons) and the lesson read, and say that the lesson list shows the titles of all lessons of an assigned course, closed ones included, and only the lesson read is limited to open lessons. R4 stays unchanged.
- Mark the PR ready for the final review by a code owner other than the engineer.
