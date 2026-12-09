# Delete a course and read how many students it affects

## Clarifications

Source: issue #131. Items 1-5 were decided by the main agent on the engineer's delegation (unattended run); the earlier engineer decision from #128 is that this change does not wait for the backups (#11, #234).

1. The course's affected students are the number of distinct students with at least one lesson of the course open (the `lesson_access` rows of the course). Students only assigned (no lesson open) are not counted: the same meaning as content-delete-impact R1. Answers and progress do not change the number.
2. `DELETE /api/teacher/courses/{courseId}` deletes the caller's course and returns 204 with no body (courses R6). `GET /api/teacher/courses/{courseId}/delete-impact` returns 200 `{ "affectedStudents": n }` with exactly that property (courses R7), implemented in the existing package `com.teachdash.deleteimpact`. For both, a foreign, unknown or malformed course id gives 404 `NOT_FOUND` naming no resource. Order of checks: role and CSRF 403 (DELETE needs CSRF, GET does not), no or deactivated session 401, then 404: the same as lessons R5 and content-delete-impact R1. A second delete gives 404. Reading the impact changes nothing.
3. Stored files are not deleted by the course delete: the `item_media` and `answer_media` links go by cascade, and the media-cleanup job removes the unreferenced files later (media-cleanup R1), as for the lesson, part and item deletes.
4. The cascade uses the existing foreign keys; no migration. The delete locks the active teacher row, then the course row (as `LessonService.delete` does through `lockForWrite`).
5. lesson-access R3-S5 (its note "there is no course delete endpoint yet") is not modified in this change; R6 scenarios prove the cascade through the endpoint.

Issue decisions: teacher scoping at every level, and the change tests another teacher's access; scenarios cover `en` and `ru` content; no migration expected (if one is needed, the Flyway version is assigned at merge); requirement IDs only in the reserved range `courses` R6-R7. Issue #131 depends on #130 (content-delete-impact, merged).

## Research

- **Code (researcher).** Every table cascades from `courses`: lessons (V15), parts (V16), items (V17), `course_assignments` (V18, composite FK), `lesson_access` (V21), `item_media` (V22), answers (V23, from items and assignments), `answer_media` (V24). `media_files` has no course column and stays. Specs that already expect a course delete: lesson-access R3 ("deleting the course SHALL delete the matching access"), answers R1 and R1-S5, media-cleanup R1-S3, item-image R1-S6. An assigned student with no open lesson still sees the course title in the student course list (`StudentContentRepository.findAssignedCourses`); after the delete the course is gone from that list and its student content is 404. The teacher course list and `COURSE_LIMIT_REACHED` are live counts, so a delete frees a slot at once, and the unique title index frees the title. `CourseRepository.lockCourse` exists. `CourseController` has POST, GET list, GET `{id}` and PATCH `{id}`. Teachers, students and `teacher_students` stay untouched.
- **Known limit.** The count is a snapshot and is not atomic with the delete (design, Risks).

## Why

A teacher cannot delete a course today, and the UI cannot warn how many students lose access to it. This change adds the delete with its cascade and the count the confirm dialog needs.

## What Changes

- `DELETE /api/teacher/courses/{courseId}` deletes the caller's course with its lessons, parts, items, assignments, lesson access, answers and file links (courses R6).
- `GET /api/teacher/courses/{courseId}/delete-impact` returns `{ "affectedStudents": n }` (courses R7).
- No schema change, no frontend.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `courses`: adds R6 (delete a course) and R7 (read the affected-students count of a course delete).

## Impact

- Backend: `CourseController`, `CourseService` and `CourseRepository` (delete with locks) in the courses package; one new GET mapping, service and count query in `com.teachdash.deleteimpact`. No migration, no new dependency.
- Specs referenced, not changed: lesson-access R1 and R3, answers R1, media-cleanup R1, item-image R1, content-delete-impact R1, lessons R5, api-errors R3.

## Out of scope

- Any frontend or confirm dialog (a later issue).
- Deleting stored files in the same request (the cleanup job does it).
- Counting answers, progress or assigned-only students; student names or ids in the response.
- Making the count atomic with the delete; backups before the delete (#11, #234).
- Changing lesson-access R3-S5.
