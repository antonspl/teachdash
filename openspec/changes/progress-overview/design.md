# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 10). The answer rows are stored by answers R1 and R2 (`AnswerService`, `AnswerRepository`) with `result` never null (correct, wrong or unchecked; a verdict overwrites it, R10); reads live in `AnswerReadController`, `AnswerReadService` and `AnswerReadRepository` (`com.teachdash.answers`), the open flag is a `lesson_access` row per student, an assignment is a `course_assignments` row. `ItemTypeRegistry` (`com.teachdash.items.domain`) has only `find(code)`. Constitution: section 3 (package by feature), section 5 (no title or answer content in logs), section 7 (simplicity), section 8 (teacher scoping at every level), section 9 (both languages; the read handles titles only), section 10 (nothing new for Russia or the EU).

## Goals / Non-Goals

Goals: one read per course and student that gives the counts per lesson and in total, scoped by teacher; a count that grows as item types become answerable, with no code change.

Non-goals: points and scores, a history, progress across courses or students, a screen, caching.

## Decisions

1. Endpoints (`answers` R17, R18): `GET /api/teacher/courses/{courseId}/students/{studentId}/progress` and `GET /api/student/courses/{courseId}/progress`, in a new `ProgressController` in `com.teachdash.answers.api` next to `AnswerReadController`, with response records in `api/dto`. The role check stays in `SecurityConfig` under the existing teacher and student rules (403, 401 before the lookup). Both responses set `Cache-Control: no-store` explicitly (D5); the 404 has it too, as R9-S6.
2. Service and query: a new `ProgressService` in `answers/domain` (or methods of `AnswerReadService`, whichever is shorter) and one count method in `AnswerReadRepository`, `countByLesson(studentId, courseId, answerableCodes)`: lessons of the course left join parts and items filtered by `type in (:codes)`, left join the student's answers, grouped by lesson, ordered by `position`, giving `answerable` (count of items), `correct`, `wrong`, `unchecked` (filtered counts of the stored `result`) and the open flag from a left join to `lesson_access` for the student. `unanswered` is `answerable` minus the sum of the three, never negative (D4). One query per course and student, no per-lesson query. Only items that are in the lesson now and answerable by their current type are counted; a deleted item takes its answer with it (cascade); a stored result is not re-checked after an item edit (R4-S20, R17-S6).
3. Answerable codes (D7): a new `ItemTypeRegistry.answerableCodes()` returns the codes of the types whose `answerable()` is true. The query takes them as a parameter, so a type counts as soon as it is answerable and no rule per type exists.
4. Teacher side: the 404 check is `AnswerReadRepository.teacherSeesStudent(teacherId, courseId, studentId)` (own course and assigned student), the one identical `ApiException.notFound()` for another teacher's course or student, an unassigned student and every unknown or malformed id (D6, as R9-S6); then the count query with the student id. All lessons are returned, open or closed, and `total` sums every lesson (D2). A course with no lessons is 200 with `lessons` [] and zero totals (D3).
5. Student side: the 404 check is the assignment of the logged-in student to the course (the check the student content read uses; `StudentContentRepository` or `LessonAccessRepository.findLessonsWithAccess` may be reused for it), else the same 404 for an unknown, foreign or unassigned course and a malformed id. For a lesson that is not open the response record has `lessonId`, `title`, `position` and `open` false and the count properties are absent: the DTO carries the counts as nullable and the JSON omits null (`@JsonInclude(NON_NULL)` on this record only) (D1). `total` sums the open lessons only.
6. Data of another student is never read: every count joins the answers by the student id of the path (teacher) or of the session (student). No share endpoint is touched; student data is not reachable through a share link (constitution section 8).
7. Observability (section 5): no log line is added; no title, answer or count is logged.
8. No migration (the indexes of `answers` on the student and item and of `lesson_access` cover the join); no dependency.
9. Tests: a new class `ProgressApiTest` in `com.teachdash.answers.api` (`@DisplayName` starting with the scenario ID), data set up directly through the repository, SQL or the existing helpers (`AnswersReadApiTest` helpers: courses with "en" and "ru", lessons, items, answers), never through the new endpoints. Stubs for pass 1: `ProgressController` with the two endpoints returning 501, marked `STUB`, and `ItemTypeRegistry.answerableCodes()` is not needed in pass 1.

## Risks / Trade-offs

- A free-text item with a verdict counts as correct or wrong, so `unchecked` is the number waiting for the teacher; accepted (D4).
- A type changed to a non-answerable one leaves its answer uncounted; accepted, items do not change type.
- One grouped query joins lessons, parts, items and answers; it reads tens of lessons and hundreds of items per course, no paging.

## Migration Plan

None: no Flyway migration, no data change on deploy. Rollback: revert the code.
