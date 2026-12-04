# Proposal

## Clarifications

Issue #124. Backend only; the consumer is the frontend change #134 (out of scope). The decisions, with their source:

| # | Question | Decision |
|---|---|---|
| 1 | (decided by the main agent on the engineer's delegation) Course list? | `GET /api/student/courses` returns 200 with the courses assigned to the logged-in student, an unpaginated array. Each item is exactly `{id, title, instructionLanguage, targetLanguage}`; `targetLanguage` is present and null when the course has none. |
| 2 | (decided by the main agent on the engineer's delegation) Course order? | Most recently assigned first (`course_assignments.created_at` descending), then course `id` ascending. |
| 3 | (decided by the main agent on the engineer's delegation) Lesson list? | `GET /api/student/courses/{courseId}/lessons` returns 200 with all lessons of the assigned course, a bare unpaginated array in position order. Each item is exactly `{id, title, open}`; no `position`, no `openedAt`. |
| 4 | (decided by the main agent on the engineer's delegation) Errors? | An unassigned, foreign, unknown or malformed course id gives 404 `NOT_FOUND` with no `errors` property and no title in the body. No assignments gives 200 `[]`; an assigned course without lessons gives 200 `[]`. A removed student and a student of a deactivated teacher get `[]` for courses and 404 for lessons. Teacher and admin get 403 `FORBIDDEN`; no session, and an inactive student account with an old session, get 401 `UNAUTHENTICATED`; both come before the 404. `Cache-Control` contains `no-store`, from Spring Security's default headers; the endpoints set none of their own. |
| 5 | (issue #124) Scope and size? | Capability `student-content`, requirements R1 (course list) and R2 (lesson list), at most 2 requirements and about 20 scenarios at most. Titles of closed lessons are visible in the R2 list, and the spec says so. Only the title: the content of a closed lesson stays hidden by R4. |
| 6 | (engineer, 2026-11-05) One teacher per student? | A student has exactly one teacher, so all the courses assigned to a student come from one teacher. |
| 7 | (existing rules: constitution section 8, `lesson-access`) Student id and scoping? | The student id comes only from the session principal. Another teacher's data is tested at each level the change touches (course, lesson). Lessons are closed by default; the `open` mark is this student's own access (another student's access does not show), and it follows the teacher's open and close on the next read. |
| 8 | (constitution section 9) Languages? | Scenarios cover `en` and `ru` (Cyrillic) content. |
| 9 | (decided by the main agent on the engineer's delegation) Research? | No research angle: a small backend-only change; the facts were read in the code (`SecurityConfig`, V18, V21, `LessonAccessRepository.findLessonsWithAccess`, package `studentcontent`). |
| 10 | (decided by the main agent on the engineer's delegation) Index for the course list? | A migration with a plain index `course_assignments (student_id)`, no `created_at` in it, because a student has at most 20 rows. It is added in pass 1 as permanent production code (not a stub), has no migration test, and is listed in the PR's "Pass 1 production code" block. It takes the next free Flyway number on `main` (V25 today); the final number is assigned at merge, renumber after a rebase if needed. |

## Why

A student can read an open lesson (#125) but cannot find it: there is no way to list the courses assigned to them or the lessons of a course. The student UI (#134) needs both lists.

## What Changes

- `GET /api/student/courses` returns the student's assigned courses, most recently assigned first.
- `GET /api/student/courses/{courseId}/lessons` returns the lessons of an assigned course in position order, each with this student's `open` mark; closed lessons show their title only.
- Both responses have `no-store` in `Cache-Control`, from Spring Security's default headers.
- Both live in the existing package `com.teachdash.studentcontent`. One database migration (an index on `course_assignments (student_id)`), no new dependency, no security change (`/api/student/**` already requires STUDENT).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `student-content`: adds R1 (a student lists their courses) and R2 (a student lists the lessons of a course). R3 and R4 are unchanged.

## Impact

- Backend: `StudentCourseController`, `StudentCourseService` and new methods of `StudentContentRepository`, with response records in `studentcontent/api/dto`.
- Database: migration `V25__course_assignments_student_idx.sql` adding `create index course_assignments_student_idx on course_assignments (student_id)`; no data change.
- Tests: new API tests for R1 and R2 using the existing `ApiTest` base.
- Frontend: none.

## Out of scope

- Any frontend or UI (#134).
- Reading lesson content (already `student-content` R3 and R4), answers (#126).
- Progress, counts, `position`, `openedAt`, course teacher or any other field in the lists.
- Pagination and new limits.
