# Proposal

## Clarifications

Issue #550. The engineer's decisions are only what the issue says; the main agent took no decisions. As given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Capability and size? | `lesson-access` (existing; R1-R3 on main), one ADDED requirement R4 "A teacher reads the students of a course with one lesson's access". No MODIFIED requirement, no migration; reads only over the existing `lesson_access` and `course_assignments` tables. About 6 scenarios. |
| 2 | Endpoint? | `GET /api/teacher/courses/{courseId}/lessons/{lessonId}/students` returns 200, an unpaginated array of `{id, name, open, openedAt}` and no other property, one item per student assigned to the caller's course, ordered by name as `course-assignment` R2 (as student-enrolment R2), then by id. `openedAt` is null when closed. No assigned students gives an empty array. |
| 3 | Errors and checks? | 404 `NOT_FOUND` with no `errors` property and no leaked names or titles for a foreign, unknown or malformed course or lesson id, and for a lesson of another course (also another course of the same teacher). Order as `lesson-access` R2 and `course-assignment` R2: role 403 `FORBIDDEN`, deactivated or no session 401 `UNAUTHENTICATED`, malformed id 404, course and lesson 404. No CSRF check on a GET. Responses carry a `Cache-Control` containing `no-store`. |
| 4 | Used by? | #504 (start dialog) and #606 ui-live-group-shortcut. |
| 5 | D5: the approved test `ListLessonStudentsTest` fails `spotlessCheck` (CI backend job) at `} else {`. Change it? | Yes, a whitespace-only spotless wrap (`}` and `else {` on separate lines); no assertion or THEN changes. Tests gate re-requested with a fresh reviewer (reapproval). Decided by the main agent on the engineer's delegation (unattended run). |

## Research angles

One angle, answered from the specs on main: the ordering, shape and checks of `lesson-access` R2 and `course-assignment` R2. Conclusion: R4 reuses both, with the lesson id in the path instead of the student id.

## Why

The start dialog (#504) and the group shortcut (#606) need to show, for one lesson, which students of the course have it open.

## What Changes

- New `GET /api/teacher/courses/{courseId}/lessons/{lessonId}/students` (reads only).
- No migration, no new dependency.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `lesson-access`: ADDED R4 (R1-R3 unchanged).

## Impact

- Backend: one endpoint in `LessonAccessController`, one method each in `LessonAccessService` and `LessonAccessRepository`, one response record.
- Tests: new API tests for R4 using `ApiTest`.
- Frontend: none.

## Out of scope

- Any UI (#504, #606), bulk open or close, pagination, new limits.
