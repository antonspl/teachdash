# Proposal

## Clarifications

Issue #557. As given:

| # | Question | Answer |
|---|---|---|
| 1 | Scope? | Issue #557 as written. `PUT` and `DELETE /api/teacher/courses/{courseId}/students/{studentId}/lessons/access` (`lesson-access` R5) and `PUT` and `DELETE /api/teacher/courses/{courseId}/lessons/{lessonId}/access` (R6) return 204. Lessons already in the wanted state keep `openedAt`. Closing keeps answers (`answers` R1-S8: reopening shows them again). A foreign, unknown or malformed id, an unassigned student (R5) or a lesson not in the course (R6) gives 404 `NOT_FOUND`. No lessons, or no assigned students, gives 204 and changes nothing. Role and session checks as R1 (CSRF and role 403, deactivated or no session 401, before 404). One transaction, all or nothing (design constraint, no scenario; row 9). Locks as `LessonAccessService.lockAndCheck` (teacher row, then course row), so a parallel single open or close, unassign or lesson delete gives 204 or 404, never 500, and leaves no orphan access (as R1-S9). One statement per kind, no per-row loop; the largest call is 100 lessons (`teachdash.lessons.max-per-course`) (design constraint, no scenario; row 9). A live session's participant whose lesson is closed this way leaves through the composite foreign key of #444, as for a single close. Teacher scoping is tested at each level (course, lesson, student). |
| 2 | Students and teachers? | One teacher per student (decided 2026-11-05); teachers manage students, students never choose teachers. |
| 3 | D1 `openedAt`? | One `openedAt` per request (the clock instant truncated to milliseconds) for every row the call creates; existing rows keep theirs. Decided by the main agent on the engineer's delegation. |
| 4 | D2 "All"? | "All lessons" and "all students" mean the course's lessons and assigned students at call time. Decided by the main agent on the engineer's delegation. |
| 5 | D3 Bulk close? | One `DELETE`; live participants cascade as for a single close; the live session goes on (`live-lesson` R6-S5); nothing extra. Decided by the main agent on the engineer's delegation. |
| 6 | D4 Locks? | The same lock order through a shared teacher-then-course helper split out of `lockAndCheck`; R5 then checks the assignment and R6 checks the lesson is in the course (this check gives the 404; the bulk statement alone would match no rows and give 204). Decided by the main agent on the engineer's delegation. |
| 7 | D5 Tests and limits? | New test classes reusing `LessonAccessApiTest`; no new limit on students per course (out of scope; follow-up issue #762). Decided by the main agent on the engineer's delegation. |
| 8 | F1 Race scenarios? | R5-S8 and R6-S8 also run a bulk close and a single close in parallel with the bulk open, single open, unassign, lesson delete and student removal; the result is 204 or 404, never 500, no orphan access. Decided by the main agent on the engineer's delegation (spec-critic F1). |
| 9 | F2 Unprovable claims? | "One transaction, all or nothing" and "one statement per kind" are not in the requirement text; they stay in design.md as implementation constraints with the 100-lesson largest call. Decided by the main agent on the engineer's delegation (spec-critic F2). |
| 10 | F3 Check order? | R5 and R6 spell out the check order as R1 and R4 do: CSRF and role 403, deactivated or no session 401, then 404. Decided by the main agent on the engineer's delegation (spec-critic F3). |

## Research angles

One angle, answered from the code and specs. No route clash: the new routes have 5 and 6 segments and the literal `access` is not captured by `{lessonId}` (precedent `lessons/copy`). A malformed UUID is already 404 through `ApiExceptionHandler.handleTypeMismatch`, and the `/api/teacher/**` role check comes before id checks. A single open is `insert ... on conflict do nothing` and a close is a delete (0 rows still 204), through `JdbcClient` in `LessonAccessRepository`; there are no events, mails, jobs, caches or audit. Close side effects are database only: `live_session_participants` has a composite foreign key `(student_id, course_id, lesson_id)` to `lesson_access` on delete cascade (V31); homework rows stay and the student sees `available` false (`homework` R4); answers stay.

## Why

A teacher who starts a course or a group needs to open all lessons for one student, or one lesson for the whole group, in one call instead of up to 100 single calls.

## What Changes

- Four new routes in `LessonAccessController` (`PUT` and `DELETE` for each pair), 204 with an empty body.
- `LessonAccessService`: four methods; the teacher-then-course locking of `lockAndCheck` is split into a shared helper.
- `LessonAccessRepository`: bulk `insert ... select ... on conflict do nothing` from `lessons` or `course_assignments`, and a bulk `delete`, one statement each.
- No migration, no new dependency.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `lesson-access`: ADDED R5 and R6 (R1-R4 unchanged, no MODIFIED requirement).

## Impact

- Backend: the controller, service and repository of `lessonaccess`.
- Tests: new API test classes for R5 and R6 using `LessonAccessApiTest`.
- Frontend: none.

## Out of scope

- Any UI, a limit on students per course (follow-up issue #762), pagination, notifications.
