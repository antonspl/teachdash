# Design

## Context

See proposal.md. `LessonAccessService.list` and `CourseAssignmentRepository` already hold the patterns: a read checks the course with `courses.findByIdAndTeacher` (404 if foreign), and the student order is `order by u.name collate "und-x-icu", u.id`. R4 swaps the roles of lesson and student.

## Decisions

**D1. No data change.** Migrations: none. The query joins `course_assignments` (students of the course) to `users` and left-joins `lesson_access` on (course_id, student_id, lesson_id); `open` is whether the access row exists and `openedAt` its `opened_at`.

**D2. Checks.** `LessonAccessService.listStudents(teacherId, courseId, lessonId)` (read-only transaction, no locks): `courses.findByIdAndTeacher` then `access.lessonInCourse(courseId, lessonId)`, either failing gives `ApiException.notFound()`. Role, session and malformed id are handled by the existing security config and path-variable handling, as in R2.

**D3. API.** `GET` in `LessonAccessController` returns a new record in `api/dto` (`id`, `name`, `open`, `openedAt`), mapped from a domain record (constitution section 3). `Cache-Control: no-store` is set as the `answers` read does.

**D4. Languages.** Names are free text sorted by the ICU collation; nothing is hard-coded to a language.
