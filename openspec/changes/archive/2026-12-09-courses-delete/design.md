## Context

See proposal.md (Why, Clarifications). lesson-access R3 is modified only in the R3-S5 wording (Clarification 5). `CourseController` has no delete today. Every table below the course cascades by foreign key (V15 to V24), so deleting the course's assignments (with their access and answers) and then the course removes the course's content, assignments, access, answers and file links (the order is in Risks); `media_files` stays and the media-cleanup job removes unreferenced files (media-cleanup R1). `LessonService.delete` takes the locks through `lockForWrite` (active teacher, then the rows below). `content-delete-impact` already has `com.teachdash.deleteimpact` with three count GETs for lessons, parts and items.

## Goals / Non-Goals

- Goals: delete a course with its cascade (R6); a read-only count of students with at least one lesson of the course open (R7); the same not-found and check-order rules as lessons R5 and content-delete-impact R1.
- Non-goals: any frontend, deleting files, backups, atomicity of count and delete, counting answers or assigned-only students.

## Decisions

1. **Delete in the courses package** (constitution section 3): `CourseController` gets a `DELETE /{courseId}` mapping returning 204; `CourseService.delete` is `@Transactional`; the repository deletes the course's assignments first, then the row (lock order: see Risks). The service locks the active teacher row first, then the course row (`CourseRepository.lockCourse`, as `LessonService.delete` does through `lockForWrite`), so a delete serialises with creates, renames and lesson work of the same teacher. A missing or foreign course throws `ApiException.notFound()`; no resource is named.
2. **Cascade by the existing foreign keys, no migration.** Verified in V15 to V24: every table along the chain has `on delete cascade` (`item_media` and `answer_media` keep restrict keys only to `media_files`, which is not deleted). No migration. Teachers, students and `teacher_students` are not touched; another course of the same teacher and other teachers' data are not touched.
3. **Files stay.** Only the `item_media` and `answer_media` links go; `media_files` rows and stored files stay until the cleanup job removes the unreferenced ones (media-cleanup R1). The delete does no file I/O.
4. **Count in `com.teachdash.deleteimpact`.** A new GET mapping `/api/teacher/courses/{courseId}/delete-impact` on `DeleteImpactController`, with a service method (`@Transactional(readOnly = true)`, no locks) and a repository method (JdbcClient) reusing `DeleteImpactResponse`. Ownership is in the query: `courses` with `id = :courseId and teacher_id = :teacherId` returns no row when the course is foreign or unknown (`Optional.empty` becomes `ApiException.notFound()`), and the count is a scalar subquery `count(distinct student_id)` over `lesson_access` of the course, so "not found" differs from "found, zero". `DISTINCT` is needed here because one student may have several lessons open (unlike the lesson count). `lesson_access` has `course_id` (V21, composite FK `(course_id, student_id)`). Option B (`course_assignments`) is not chosen: same meaning as content-delete-impact R1, and an assigned-only student loses only a course title with no content (Clarification 6); switching the query or adding `assignedStudents` later is possible. This endpoint is specified in `courses` R7 and cross-refers to content-delete-impact R1 (same response and 404 rules); the code stays in `com.teachdash.deleteimpact`.
5. **Active teacher and order of checks.** Role and CSRF (403, DELETE only for CSRF) and the 401 for no or deactivated session come from the existing security layer; a malformed path id is a 404 through the existing handler (api-errors R3), after those checks.
6. **Observability (constitution section 5).** Nothing is logged beyond the request log; no student or content text goes to logs, traces or metrics.
7. **Multiple teachers (constitution section 8).** Both queries are scoped by the teacher; R6-S4 and R7-S4 test another teacher's course, and R6-S1 and R7-S3 prove other teachers' data is untouched and not counted.
8. **Languages (constitution section 9).** Scenarios use `en` and `ru` courses and Cyrillic titles (R6-S1, R7-S1).
9. **Access from Russia and the EU (constitution section 10).** Not affected: same origin, no third-party service.

## Risks / Trade-offs

- [A student's submit racing the delete] -> the FK cascade alone would lock lessons before course_assignments, the opposite of the submit's order (assignment -> lesson_access -> item), and could deadlock. The delete therefore first deletes the course's assignments (cascading to access and answers), in the submit's order, then the course (answers R6); R6-S7 tests the race.
- [The count is a snapshot, not atomic with the delete: access may be given between the read and the confirm] -> Accepted for a warning; the DELETE does not take the count.
- [Files of a deleted course stay until the cleanup job runs] -> Decision 3; the links are gone at once, so no student or teacher can reach them.
- [No backup before the delete] -> Engineer decision (#128): this change does not wait for #11 and #234.

## Migration Plan

None (cascade verified, Decision 2). Rollback is removing the two endpoints (deleted data is not restored).
