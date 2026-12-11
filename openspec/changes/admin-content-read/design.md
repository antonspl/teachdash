## Context

See proposal.md (Clarifications D1-D5). The teacher services `CourseService`, `LessonService`, `PartService` and `ItemService` take a `teacherId` and scope every query by it in SQL; a foreign, unknown or malformed id is 404. `/api/admin/**` already requires the admin role (teacher and student 403, no session 401). `EnrolmentQueryService.studentsOfTeacherForAdmin` shows the pattern: `requireRole(teacherId, TEACHER)` first, then the teacher-scoped query. `GET /api/media/{id}` is open to any signed-in role and `MediaService.findReadable` decides by the user.

## Goals / Non-Goals

- Goals: read-only admin access to a teacher's courses, lessons, parts, items and their library media, with the least new code and no new leak surface.
- Non-goals: any write, any student data, a frontend, a Flyway migration.

## Decisions

1. **Paths (D1).** `AdminContentController` (package `com.teachdash.admincontent.api`, package-private, as `AdminEnrolmentController`): `GET /api/admin/teachers/{teacherId}/courses` (`page`, `size`, `q`, validated as in `CourseController`), `.../courses/{courseId}`, `.../courses/{courseId}/lessons`, `.../courses/{courseId}/lessons/{lessonId}`. `teacherId` and the other ids are `UUID` path variables, so a malformed id is a parse failure that the existing handler already maps to 404 for path ids (as on the teacher routes); the scenarios pin it.
2. **Reuse and the owner check (D1, D5).** `AdminContentService` (package `admincontent.domain`) first checks `users.existsByIdAndRole(teacherId, TEACHER)` (404 otherwise, as `EnrolmentQueryService.requireRole`; the check is repeated there, not made public, to avoid a cross-package change) and then calls `CourseService.listPage/get`, `LessonService.list`, `PartService.list` and `ItemService.list` with the path `teacherId`. The pair `teacherId` and `courseId` is checked only by the existing teacher-scoped SQL (`where teacher_id = :teacherId and id = :courseId`), never by a new query, so a course of another teacher under the given `teacherId` is the same 404 as an unknown one. Reads ignore `active`, so a deactivated teacher is readable (D4). No service gets a changed signature. Order: request parameter validation (`page`, `size`, `q` -> 400) runs before the teacher check (404), as the existing code does, so a bad `q` under an unknown `teacherId` is 400.
3. **The aggregate lesson (D2).** `AdminLessonResponse` `{id, title, position, createdAt, updatedAt, parts}` with `AdminPartResponse` `{id, title, position, createdAt, updatedAt, items}` and the existing `ItemResponse`. The service takes the lesson from `LessonService.list(teacherId, courseId)` by id (not in the list is 404), then `PartService.list(teacherId, courseId, lessonId)` and `ItemService.list(teacherId, courseId, lessonId, partId)` per part. One query per part is accepted: the lessons are small and the call is rare. `ItemResponse` is reused, so the admin payload is the teacher payload by construction and carries no student data (the services never read answers, results or lesson access).
4. **Media (D3, D4).** `MediaFileRepository.findForAdmin(id)`: a library file (`m.student_id is null`) for which an `item_media` row exists whose item belongs to a lesson with `l.teacher_id = m.teacher_id` (same rule as the student branch, `c.teacher_id = m.teacher_id`), with no join to `users`, so a deactivated owner does not block. `MediaController.read` already reads the role from the `Authentication`; it passes an `admin` flag (the `ROLE_ADMIN` authority) to `MediaService.findReadable`, which for an admin asks only `findForAdmin` and otherwise keeps the existing path unchanged. The access check still runs before `If-None-Match`, `If-Match` and Range, so the 304, 206 and header behaviour of R3-S1 to R3-S11 is shared. An answer file never matches (`student_id is null`), and an unused upload never matches (`exists item_media`). `media-files` R3-S7 keeps the admin line for an unreferenced file (still 404): in the approved `MediaReadTest.nonOwnersGet404` the file F is referenced by items of teacher A's own lessons, so the admin leaves the shared `clients` loop and requests a new unreferenced library file F0 of teacher A (with its own `ETag` for the `If-None-Match` call); F and the other callers stay as they are, and the 404 bodies stay equal apart from `instance`. R3-S26 to R3-S28 cover the admin and a referenced file. The R3 heading stays as on main (MODIFIED must match it); its body names the admin.
5. **Errors and logging.** All denials are `ApiException.notFound()` with the fixed message; no id of another teacher is echoed. Nothing new is logged (constitution section 5).
6. **Flyway.** None. No new dependency.

## Risks / Trade-offs

- An answer file reaching the admin would break constitution section 8 → the query requires `student_id is null`; R3-S27 tests an answer file linked to an item.
- A course or lesson of teacher B read under teacher A's id → only the existing teacher-scoped SQL decides; R1-S5, R2-S2, R3-S3 and R3-S27 (a file of A used only by B's lesson) test it.
- One request per part for the lesson aggregate (N+1) → accepted; a lesson has few parts.
- The media read is shared with students and teachers; a new branch touches a security-critical path → the branch is taken only for `ROLE_ADMIN` and the existing scenarios R3-S1 to R3-S25 stay as they are (only R3-S7 changes: the admin requests a separate unreferenced file F0).
- PR #390 touches `MediaFileRepository` (adds methods) → a textual merge conflict at most; rebase on `main` before the code gate.

## Migration Plan

No migration and no data change; the endpoints are new and the media change only widens the read for the admin. Rollback: remove the admin controller and the admin branch.
