## Context

See proposal.md (Why, Clarifications). Deleting a lesson, part or item is checked in `LessonService.delete`, `PartService.delete` and `ItemService.delete` through `lockForWrite` (active teacher, then course, lesson, part). `lesson_access` has one row per (course, student, lesson) and lesson-access R3 already removes rows when the student is unassigned or removed, the teacher is deactivated, or the lesson or course is deleted. The affected students of a lesson are therefore exactly the rows of that lesson.

## Goals / Non-Goals

- Goals: three read-only endpoints that give the count of the lesson's open-for students, with the same not-found rules as the deletes.
- Non-goals: any frontend, any delete change, a course level, counting answers, student names, atomicity with the delete.

## Decisions

1. **New package `com.teachdash.deleteimpact`** (constitution section 3, feature then role): `api/DeleteImpactController`, `api/dto/DeleteImpactResponse` (a record with `int affectedStudents`), `domain/DeleteImpactService`, `persistence/DeleteImpactRepository` (JdbcClient). Why a new feature and not a method in each of the lesson, part and item packages: one capability, one place for the shared count, and no new dependency between those three packages and `lessonaccess`.
2. **Ownership in the query, no locks.** The service is `@Transactional(readOnly = true)` and does not lock (a read needs no `lockForWrite`; the same as `LessonAccessService.list`). The repository has one count method per level; each is a single statement that joins the owning chain and returns no row when any link is missing: lesson: `lessons` joined to `courses` with `course.teacher_id = :teacherId`, `lesson.course_id = :courseId`, `lesson.id = :lessonId`; part: the same plus `parts.id = :partId and parts.lesson_id = :lessonId`; item: plus `items.id = :itemId and items.part_id = :partId`. The count is a scalar subquery `select count(*) from lesson_access where lesson_id = :lessonId` on the found lesson, so "not found" (no row, `Optional.empty`) is distinct from "found, zero". A miss throws `ApiException.notFound()`. Exact table and column names are read from the migrations by the implementer. No `DISTINCT` and no student join: the primary key and the cascades of lesson-access R3 make the row count the student count.
3. **Active teacher.** The 401 for a deactivated teacher comes from the existing security layer (as for every `/api/teacher/**` GET); the service does not re-check it. The implementer confirms that the existing read endpoints reach 401 the same way; if a GET needs an explicit check, it uses `users.findActiveById` before the query (no lock).
4. **Mapping.** Three GET mappings on one controller, `Principal` to the teacher id as in `LessonAccessController`. A malformed path id is a 404 through the existing handler (api-errors R3), after the role and session checks.
5. **No migration, no new dependency.** `lesson_access_lesson_idx` on `lesson_id` already serves the count. Flyway migrations added: none (if one turns out to be needed, the version is assigned at merge).
6. **Observability (constitution section 5).** Nothing is logged beyond the request log; no student or content text goes to logs, traces or metrics.
7. **Multiple teachers (constitution section 8).** Every query is scoped by the teacher through the course; R1-S4, R2-S3 and R2-S4 test another teacher's lesson, part and item, and the other teacher's rows never enter a count (R1-S3).
8. **Languages (constitution section 9).** The count does not depend on the language; scenarios use `en` and `ru` courses and Cyrillic titles (R1-S1, R2-S1, R2-S3, R2-S4).
9. **Access from Russia and the EU (constitution section 10).** Not affected: same origin, no third-party service.

## Risks / Trade-offs

- [The count is a snapshot, not atomic with the delete: a lesson may be opened for another student between the read and the confirm] -> Accepted for a warning; the DELETE endpoints do not take the count.
- [A part or item count equals its lesson's count, so it says "students who can see the lesson", not "students who saw the part"] -> Decision 2 of the proposal; the UI wording is a later change.

## Migration Plan

None. Rollback is removing the three endpoints.
