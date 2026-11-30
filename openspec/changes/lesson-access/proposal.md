# Proposal

## Clarifications

Issue #123. The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Requirements and size? | Reserved range R1-R3: R1 a teacher opens and closes a lesson for a student; R2 a teacher reads the access list; R3 access rows are removed with the data they depend on (cleanup, ADDED here; student-enrolment R4 and R7 and course-assignment R3 are not MODIFIED). The read endpoint stays in this change. About 20 scenarios: all bad-id cases of one endpoint go into one scenario (as course-assignment R1-S5 and R3-S3). |
| 2 | Open and close endpoints? | Open: `PUT /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/access` returns 204 with no body. A repeat is a no-op that keeps the original `openedAt`. Close: `DELETE` on the same path returns 204; closing an already closed lesson is also 204 (closed is the default state, not a missing resource). Both are idempotent. |
| 3 | Read endpoint? | `GET /api/teacher/courses/{courseId}/students/{studentId}/lessons` returns 200, an unpaginated array of ALL lessons of the course in `position` order, each exactly `{id, title, position, open, openedAt}`; `openedAt` is null when closed. A scenario checks the exact property set. Bounded by the existing 100-lessons-per-course limit; no new limits. |
| 4 | Errors and check order? | 404 `NOT_FOUND` with no `errors` property for a foreign, unknown or malformed course, student or lesson, a student not assigned to the course, and a lesson of another course of the same teacher; the body never contains the other teacher's names. Check order as course-assignment: CSRF and role 403 (admin and student get 403, a missing CSRF token gives 403 `CSRF_INVALID` on PUT and DELETE; a GET has no CSRF check), deactivated teacher and no session 401, malformed ids 404, then course, student (assigned to this course), lesson. Another teacher's access is tested at each level the change touches: course, student, lesson. |
| 5 | Storage? | Table `lesson_access(course_id, student_id, lesson_id, opened_at)`; a row means open; primary key (course_id, student_id, lesson_id). Foreign key (course_id, student_id) to `course_assignments` ON DELETE CASCADE; foreign key (lesson_id, course_id) to `lessons(id, course_id)` ON DELETE CASCADE, which needs a new unique (id, course_id) on `lessons` in the same migration; an index on `lesson_id`. Migration V21 (the number is assigned at merge; renumber after a rebase if needed). `lesson_courses` was dropped in V15: a lesson belongs to exactly one course. |
| 6 | Cleanup? | R3 relies on the foreign key cascades. Scenarios prove the rows are gone after: unassign (course-assignment R3), student removal (student-enrolment R4), teacher deactivation (student-enrolment R7, through `AssignmentEnding.endAll`), lesson delete and course delete; and that re-assigning a student after unassign starts with all lessons closed. Other students' and other courses' access rows stay. No tests that only prove the migration ran (project rule); these are behaviour tests through endpoints and services. |
| 7 | Concurrency? | Lock order: teacher row, then course row; then check the assignment exists and the lesson belongs to the course; then insert `on conflict do nothing` or delete. An open racing with an unassign or a student removal ends in 204 or 404, never 500, and leaves no orphan row (mirrors course-assignment R1-S8). |
| 8 | Languages (constitution section 9)? | The lesson title is one free-text string. Scenarios use an English course and lesson and a Russian course with a Cyrillic lesson title. Code does not hard-code languages. |
| 9 | Answers? | The issue says answers are deleted with access, but answers do not exist yet; #126 answers-submit adds its own cleanup. Stated in Out of scope. |
| 10 | Context for later? | #125 student-lesson-view will use this table to decide what a student may read. |
| 11 | (spec critique) "Not assigned"? | Вера is explicitly teacher A's own student with no assignment to the course; a second case is teacher A's own student assigned to another course of teacher A but not this one (404, nothing stored). Design D3 and D4 state that a new query `assignedToCourse(courseId, studentId)` on `course_assignments` is needed, because `studentOfTeacherExists` is not enough. |
| 12 | (spec critique) FK-violation safety net? | Dropped from the design: it is unreachable, since the teacher and course locks serialise all writers and a teacher deactivation waits on the user row lock. R1-S9 claims only what it shows: an open racing with an unassign or a student removal gives 204 or 404, never 500, and leaves no orphan row. |
| 13 | (spec critique) Check order? | The spec states only the observable order: CSRF and role 403, then 401, then 404. The order among course, student and lesson is not claimed. R1-S8 is reduced to "403 or 401 before a malformed-id 404", as R2-S5. |
| 14 | (spec critique) Deactivation scenario? | R3-S3 drops the reactivation and password part and keeps only "after deactivation the access rows are gone" (other teacher's stay). |
| 15 | (spec critique) Scenario count? | At most 20: R1-S2 merged into R1-S1 and R2-S3 into R2-S2 (19 scenarios). Decision 1 stands: the read endpoint stays in this change. |
| 16 | (spec critique) Repeat and R3 wording? | R1-S2 also covers close then open giving a new `openedAt`. "In the same transaction, for good" is dropped from R3. |
| 17 | (spec critique) Cross-reference notes? | No notes are added to the course-assignment or student-enrolment specs. |

## Research angles

One researcher run on the codebase, agreed with the engineer. Conclusions: the conventions are in `CourseAssignmentController` and `CourseAssignmentService` (PUT, GET and DELETE, `lockTeacherCourseAndStudent`, `studentOfTeacherExists`) and the `LessonService` lock order comments (user row, then course row). Student removal and teacher deactivation are in `enrolment/domain` (`StudentRemovalService`, `AssignmentEnding`, `TeacherDeactivationListener`); a teacher deactivation is soft and deletes the `teacher_students` rows, which cascade to `course_assignments`. `courses_id_teacher_uq` in V18 is the precedent for a composite unique used by a composite foreign key. An insert racing a removal may hit a foreign key violation, which must map to 404.

## Why

A teacher must decide which lessons of an assigned course each student may see; lessons are closed by default. This change stores that decision and lets the teacher change and read it. Student-side reading (#125 student-lesson-view) will use this table to decide what a student may read.

## What Changes

- `PUT` and `DELETE /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/access` open and close one lesson for one student (204, idempotent).
- `GET /api/teacher/courses/{courseId}/students/{studentId}/lessons` lists all lessons of the course with `open` and `openedAt` for the student.
- New table `lesson_access` and a new unique (id, course_id) on `lessons` (Flyway migration V21, number assigned at merge). Access rows are removed by foreign key cascade with the assignment or the lesson, which covers unassign, student removal, teacher deactivation, lesson delete and course delete.
- No new dependency.

## Capabilities

### New Capabilities
- `lesson-access`: R1 (a teacher opens and closes a lesson for a student), R2 (a teacher reads the lessons of a course with the student's access), R3 (access rows are removed with the data they depend on). R1-R3 are reserved by the issue.

### Modified Capabilities
None. The cleanup after unassign, student removal and teacher deactivation is stated as R3 here; student-enrolment R4 and R7 and course-assignment R3 are not modified.

## Impact

- Backend: new feature package `com.teachdash.lessonaccess` (`api`, `api/dto`, `domain`, `persistence`) next to `courseassignment`, one Flyway migration.
- Tests: new API tests for the three requirements, using the existing `ApiTest` base and `support/Parallel`.
- Frontend: none.

## Out of scope

- Answers: the issue says answers are deleted with access, but answers do not exist yet. #126 answers-submit adds its own cleanup.
- The student side: reading a lesson as a student and the rule that uses this table (#125 student-lesson-view).
- Any frontend or UI to open and close lessons.
- Opening or closing many lessons or all lessons in one request; pagination; new limits.
- Parts, items and files of a lesson (access is per lesson only).
