# Design

## Context

See proposal.md. Single open and close are in `LessonAccessService.open` and `close`, over `JdbcClient` in `LessonAccessRepository`; `lockAndCheck` locks the teacher row, then the course row, then checks the student and the lesson.

## Decisions

**D1. One `openedAt` per request.** The service reads `clock.instant().truncatedTo(MILLIS)` once and passes it to the bulk insert; every created row gets it. Existing rows are untouched by `on conflict do nothing`.

**D2. "All" is at call time.** The insert selects the course's lessons (R5) or assigned students (R6) inside the locked transaction; a lesson added later is not opened.

**D3. Close is one delete.** `delete from lesson_access where course_id = ? and student_id = ?` (R5) or `... and lesson_id = ?` (R6). Live participants go through the composite foreign key of #444 as for a single close, and the live session goes on (`live-lesson` R6-S5). Answers and homework rows are not touched.

**D4. Locks and checks.** `lockAndCheck` is split: a shared helper takes the teacher row (`findActiveByIdForUpdate`, 401 if gone) and then the course row (`lockCourse`, 404 if foreign or unknown). The single methods call it and then their own checks. R5 then checks `assignedToCourse`; R6 checks `lessonInCourse`, which gives the 404 for a lesson not in the course (the bulk statement alone would match no rows and give 204). Concurrent unassign or lesson delete take the same locks, so the result is 204 or 404 and no orphan row remains (as R1-S9).

**D5. One transaction, one statement per kind.** Each call is one transaction, all or nothing; no scenario can prove this, it is an implementation constraint. `insert into lesson_access (...) select ... from lessons where course_id = ? on conflict do nothing`, and the same from `course_assignments`. The largest call is 100 lessons (`teachdash.lessons.max-per-course`); students per course have no limit and none is added.

**D6. API.** Four methods in `LessonAccessController`, 204 with an empty body, CSRF on `PUT` and `DELETE`. Route clash: none (see proposal). The role check of `/api/teacher/**` and the malformed-id handling are the existing ones, as in R1.

**D7. Languages.** Nothing in this change depends on a language; the scenarios use English and Cyrillic names.

**D8. Tests.** New classes in `backend/src/test/java/com/teachdash/lessonaccess/` reusing `LessonAccessApiTest`, with `Parallel.run` for the concurrency scenarios as in `OpenCloseLessonAccessTest`. Teacher scoping is checked at course, lesson and student level in the 404 scenarios.
