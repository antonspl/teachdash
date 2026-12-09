# Affected-students count before deleting a lesson, part or item

## Clarifications

Source: issue #130 and the engineer's decisions, as given:

1. "Affected students" means the students the lesson is open for, that is the rows in `lesson_access` for that lesson (lesson-access R1, R3). It is not the students merely assigned to the course, and it is not based on answers. Example: 10 students assigned to the course, the lesson open for 2: the count is 2.
2. For a part or an item, the count is the open-for count of the parent lesson: the same number for every part and every item of that lesson.
3. The response body is only `{ "affectedStudents": n }`.
4. Three nested read-only GET endpoints mirror the delete paths: `GET /api/teacher/courses/{courseId}/lessons/{lessonId}/delete-impact`, `GET /api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/delete-impact` and `GET /api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items/{itemId}/delete-impact`. Each uses the same ownership chain as its DELETE. A foreign or missing course, lesson, part or item gives 404 `NOT_FOUND` (never 403), and the body does not name the resource. There is no course level.
5. One backend research angle; no frontend researcher (the issue has no frontend).

Issue decisions: teacher scoping at every level, and the change tests another teacher's access at each level it touches; scenarios cover `en` and `ru` content; no migration expected (if one is needed, the Flyway version is assigned at merge).

## Research

- **Code (researcher).** `lesson_access` (`V21__lesson_access.sql`, primary key course, student, lesson) cascades from `course_assignments` and `lessons`. lesson-access R3 deletes rows on unassign, student removal, teacher deactivation, lesson delete and course delete, so a plain count of the rows of the lesson already leaves out removed, unassigned and deactivated-teacher students: no extra join and no DISTINCT. The delete endpoints (`LessonController`, `PartController`, `ItemController`) check ownership in `LessonService.delete`, `PartService.delete` and `ItemService.delete` through `lockForWrite` (active teacher, then course, lesson, part); a miss is `ApiException.notFound()` (lessons R5, parts R5, items R7). Read endpoints use `@Transactional(readOnly = true)` and non-locking existence checks (`LessonAccessService.list`, `PartService.list`). A malformed path id gives 404 (api-errors R3).
- **Known limit.** The count is a snapshot and is not atomic with the delete; that is acceptable for a warning (design, Risks).

## Why

Deleting a lesson, part or item removes content students may already see. Before the teacher confirms, the UI needs to say how many students are affected. The backend has no way to tell.

## What Changes

- Three read-only GET endpoints return `{ "affectedStudents": n }` for a lesson, a part and an item of the caller's course (content-delete-impact R1, R2).
- The count is the number of students the parent lesson is open for; for a part or an item it is the lesson's count.
- No delete endpoint, no data and no schema changes. No frontend.

## Capabilities

### New Capabilities

- `content-delete-impact`: the affected-students count before deleting a lesson (R1), a part or an item (R2).

### Modified Capabilities

None.

## Impact

- Backend: a new package `com.teachdash.deleteimpact` (controller, service, repository, one response record). No migration, no new dependency.
- Specs referenced, not changed: lesson-access R1 and R3, lessons R5, parts R5, items R7, api-errors R3.

## Out of scope

- Any frontend or confirm dialog (a later issue).
- A course-level count (there is no course delete endpoint).
- Counting answers, progress or assigned-only students; student names or ids in the response.
- Making the count atomic with the delete; changing any DELETE endpoint.
