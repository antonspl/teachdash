# Tasks

## 1. Failing tests

- [x] 1.1 Add the schema migration (V21, next free version at the time, renumbered at merge: the unique on `lessons (id, course_id)` and the table `lesson_access` with its foreign keys and the index) and stubs so the tests compile and fail at their THEN step: `LessonAccessController` with the three endpoints returning 501 (STUB), `LessonAccessService` and `LessonAccessRepository` as empty stubs (STUB). Verify with `./gradlew compileTestJava`. List the stubs (temporary) and the migration (permanent) in the PR description
- [x] 1.2 Add test helpers: direct setup of courses, lessons, assigned students and access rows (through repositories or SQL, not the endpoints under test), and a `TestClient` call for each of the three endpoints (with and without CSRF)
- [x] 1.3 Write tests for lesson-access R1-S1 to R1-S4 (open in English and Russian, repeat and new time after close, close, independence) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.4 Write tests for lesson-access R1-S5 to R1-S8 (the not-found cases on open and on close, including an unassigned student and a student of another course, roles and CSRF, a role or session error before a malformed id, another teacher's access at course, student and lesson level); verify each fails at its THEN step
- [x] 1.5 Write the test for lesson-access R1-S9 (open in parallel with unassign and with student removal, using `support/Parallel`); verify it fails at its THEN step
- [x] 1.6 Write tests for lesson-access R2-S1 to R2-S5 (order, the exact five properties and the empty list, one student and one course only, not-found cases, roles and a role or session error before a malformed id); verify each fails at its THEN step
- [x] 1.7 Write tests for lesson-access R3-S1 to R3-S5 through the real endpoints and services (unassign and assign again, student removal, teacher deactivation, lesson delete, course delete); no test that only proves the migration ran; verify each fails at its THEN step (R3-S5 deletes the course row directly: no course delete endpoint or service exists yet)
- [x] 1.8 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 `LessonAccessRepository` (JdbcClient: insert on conflict do nothing, delete, the new `assignedToCourse(courseId, studentId)` query on `course_assignments`, lesson-in-course check, the list query with the left join) and `LessonAccessService` (`open`, `close`, `list`; lock order teacher row, course row, then the checks, D3 and D4); verify R1-S1 to R1-S9 pass
- [x] 3.2 `LessonAccessController` with `PUT`, `DELETE` and `GET`, and the list item record in `api/dto`; verify R2-S1 to R2-S5 pass
- [x] 3.3 Verify R3-S1 to R3-S5 pass through the cascades (no cleanup code is expected); run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `lesson-access` main spec.
- Mark the PR ready for the final review by a code owner other than the engineer.
