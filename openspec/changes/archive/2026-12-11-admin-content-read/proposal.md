# Admin reads any teacher's courses, lessons and media (read-only)

## Clarifications

Source: issue #375, the engineer's decisions and the run decisions, as given.

Engineer decisions:

1. 2026-12-11, engineer at run start (answer to an AskUserQuestion about #376): "don't do this task, take this instead https://github.com/antonspl/teachdash/issues/375". The engineer's wording of the need: "admin also should be able to read the courses". The admin reads any teacher's courses, lessons, parts and items (the full teacher payload) and their media, read-only.
2. 2026-12-11, engineer: all "Decisions" bullets of issue #375 apply: constitution section 8 (the admin reads all data except what students produce); the routes sit under `/api/admin/**`; teacher routes stay teacher-only; `admin-content` R1-R3 is a new capability; `media-files` R3 changes only if the admin media read goes there; `en` and `ru` content in scenarios; the Flyway number is assigned at merge (no migration is expected).

Decisions D1-D6, decided by the main agent on the engineer's delegation (unattended run, 2026-12-11; each is the easiest to undo):

3. D1 Paths: `/api/admin/teachers/{teacherId}/courses` (paged, `q`), `.../courses/{courseId}`, `.../courses/{courseId}/lessons`, `.../courses/{courseId}/lessons/{lessonId}` (the lesson with parts and items). The teacher services are reused with the path `teacherId`, after `requireRole(teacherId, TEACHER)`. Alternative rejected: `/api/admin/courses/{id}` (new owner lookups, more leak surface). Undo: delete the admin controllers.
4. D2 The lesson read is one aggregate response (lesson, ordered parts, ordered items with the full `ItemResponse`), as the issue says "a lesson with its parts and items". Alternative: three GETs mirroring the teacher routes. Undo: replace the endpoint.
5. D3 The admin media read goes into the existing `GET /api/media/{id}` (modifies `media-files` R3, the reserved slot). The admin may read only library files (`student_id` is null) that an item uses (`item_media`); answer files and unused uploads stay 404. Alternative: `/api/admin/media/{id}` (needs a 4th `admin-content` requirement, outside the reserved range). Undo: remove the admin branch and the R3 delta.
6. D4 Deactivated teachers: the admin still reads their content and the item media of it (constitution section 8; reads ignore `active` today). Undo: add an active check.
7. D5 An unknown, non-teacher or malformed `teacherId` gives 404 `NOT_FOUND`, as `/api/admin/teachers/{id}/students`.
8. D6 (decided by the main agent on the engineer's delegation, unattended run): the approved `MediaReadTest.nonOwnersGet404` (`media-files` R3-S7) changes in pass 1 of this change: the admin line uses a separate unreferenced library file F0; the changed test is reviewed and approved at this change's tests gate ("approved tests must not change" binds pass 2). Alternative: drop the admin from R3-S7 and rely on R3-S27. Undo: revert the test line.

## Research

Two angles, agreed by the main agent under the delegation:

- **Backend read paths.** `CourseService.listPage/get`, `LessonService.list`, `PartService.list` and `ItemService.list` take a `teacherId` and check the owner in SQL; a foreign, unknown or malformed id is 404. There is no teacher endpoint for a lesson with parts and items. `/api/admin/**` is `hasRole ADMIN`; `/api/admin/teachers/{id}/students` already does `requireRole(teacherId, TEACHER)` and answers 404 otherwise. The item payload is the teacher-authored JSON (accepted answers included) and holds no student data.
- **Media read.** `GET /api/media/{id}` is open to any signed-in role; `MediaFileRepository.findReadable` gives the admin 404 because the admin owns nothing. Library files have `student_id` null; answer files share the table. Item payloads carry a `mediaId` that the client loads from this endpoint. PR #390 also touches `MediaFileRepository` (merge-conflict risk only).

## Why

The admin manages accounts and, by constitution section 8, can read all data except what students produce. Today the admin cannot see a teacher's courses, lessons, items or their images and audio, so support and checks need the teacher's own login.

## What Changes

- Four admin read routes under `/api/admin/teachers/{teacherId}/...`: the course list and one course (`admin-content` R1), the lessons of a course (R2), one lesson with parts and items in the teacher payload (R3).
- The admin reads the library files that an item uses, with Range and `ETag` (`media-files` R3 modified).
- No Flyway migration, no frontend, no new dependency.

## Capabilities

### New Capabilities

- `admin-content`: R1 courses (list, one), R2 lessons of a course, R3 one lesson with parts and items; the common rules (roles, 404 cases, deactivated teacher, read-only, no student data) are in R1.

### Modified Capabilities

- `media-files`: R3 modified: an admin reads a library file that an item of the file's own teacher uses; answer files and unused files stay 404.

## Impact

- Backend: a new package `com.teachdash.admincontent` (controller, service, DTOs) reusing `CourseService`, `LessonService`, `PartService` and `ItemService`; a new query in `MediaFileRepository` and an admin branch in `MediaService.findReadable` and `MediaController.read`.
- Specs referenced, not changed: courses R3 and R4, lessons R2, parts R2, items R1 and R3, list-paging R1, api-errors, accounts R4, constitution section 8.

## Out of scope

- Any frontend, any admin write, editing or copying.
- Student products: answers, answer files, results; assignments and lesson access.
- A separate admin media endpoint, a Flyway migration.
