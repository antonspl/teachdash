# Design

## Context

See proposal.md (Clarifications, decisions 1-10). The backend is package-by-feature with JdbcClient repositories and no JPA; teacher-owned data is scoped by the current teacher (constitution section 8). `CourseAssignmentService` already holds the pattern for a write on an assignment: lock the teacher row (`users.findActiveByIdForUpdate`, inactive gives 401), lock the course row (`courses.lockCourse`), check `studentOfTeacherExists`, then write. `LessonService` documents the same lock order (user row, then course row). Student removal, teacher deactivation and unassign already delete `teacher_students` or `course_assignments` rows; the access rows follow by foreign key cascade.

## Goals / Non-Goals

**Goals:** store which lessons are open for which student; let the teacher open, close and read that; remove access with the data it depends on, with no cleanup code.

**Non-Goals:** the student-side read (#125), answers and their cleanup (#126), bulk open or close, any UI (see proposal Out of scope).

## Decisions

**D1. Package.** `com.teachdash.lessonaccess` next to `courseassignment`: `api` (`LessonAccessController`, `api/dto` record for the list item), `domain` (`LessonAccessService`), `persistence` (`LessonAccessRepository`). Cross-package classes are public. The controller returns the API record, not a domain record (constitution section 3).

**D2. Data.** Flyway migration V21 (the number is assigned at merge; rebase on `main` first and renumber if needed; the latest today is V20):

```
alter table lessons add constraint lessons_id_course_uq unique (id, course_id);

create table lesson_access (
  course_id  uuid not null,
  student_id uuid not null,
  lesson_id  uuid not null,
  opened_at  timestamptz not null,
  primary key (course_id, student_id, lesson_id),
  foreign key (course_id, student_id)
    references course_assignments (course_id, student_id) on delete cascade,
  foreign key (lesson_id, course_id)
    references lessons (id, course_id) on delete cascade
);
create index lesson_access_lesson_idx on lesson_access (lesson_id);
```

A row means open; no row means closed. The new unique on `lessons` (id, course_id) is what the composite foreign key needs, as `courses_id_teacher_uq` (V18) is for `course_assignments`; it also makes the database refuse a lesson from another course. The primary key serves the lookups by course and student; the index on `lesson_id` serves the cascade from a lesson delete. `lesson_courses` was dropped in V15, so a lesson belongs to exactly one course. The cascades cover every cleanup of R3: unassign deletes the `course_assignments` row; student removal and teacher deactivation delete `teacher_students` (through `AssignmentEnding`), which cascades to `course_assignments`; a lesson delete and a course delete cascade through `lessons`. No Java cleanup code is added and the existing services are not changed.

**D3. Open and close.** `LessonAccessService.open(teacherId, courseId, studentId, lessonId)` in one transaction: lock the teacher row (`findActiveByIdForUpdate`; inactive gives 401 `UNAUTHENTICATED`) and the course row (`lockCourse`, else 404), check the student is assigned to this course with a new query `assignedToCourse(courseId, studentId)` on `course_assignments` (404; the existing `studentOfTeacherExists` only tells that the student is the teacher's and is not enough), check the lesson belongs to the course (404), then `insert ... on conflict do nothing` with `opened_at` from the clock truncated to milliseconds, so a repeat keeps the first time and a close then open gives a new time. `close` does the same checks and a plain `delete`; zero rows deleted is still 204. The course row lock serialises access writes with unassign and the lesson edits; student removal and teacher deactivation lock the teacher row first, so they are serialised against the open at the teacher lock. Every writer takes the teacher and course locks, so no foreign key violation is expected and none is mapped. An open racing with an unassign or a student removal ends in 204 or 404, never 500, and no orphan row remains (R1-S9).

**D4. Read.** `LessonAccessService.list(teacherId, courseId, studentId)`: the course is checked with `courses.findByIdAndTeacher` (404), the student assignment with `assignedToCourse` (404), then one query: `lessons l left join lesson_access a on (a.course_id, a.student_id, a.lesson_id) = (l.course_id, :studentId, l.id)` ordered by `l.position`, returning `l.id, l.title, l.position, a.opened_at`; `open` is `opened_at is not null`. The result is an unpaginated array bounded by `teachdash.lessons.max-per-course` (100); no new limit and no new property. The response record has exactly `id`, `title`, `position`, `open`, `openedAt` (null when closed, serialised as an explicit null).

**D5. Errors and checks.** All not-found cases are `ApiException.notFound()` (404 `NOT_FOUND`, no `errors`, no names in the body). Malformed ids are 404 through the existing path-variable handling used by `CourseAssignmentController`. CSRF, role and deactivated-teacher behaviour come from the existing security configuration and the `findActiveByIdForUpdate` check; the GET reads with `courses.findByIdAndTeacher` and no lock.

**D6. Languages (constitution section 9).** The lesson title is one free-text string returned as stored; nothing depends on the language. Scenarios use an English course and lesson and a Russian course with a Cyrillic lesson title; the code does not hard-code languages.

**D7. Logs and privacy.** No new logging; student access data is private to the teacher (section 8). Ids only if logged.

## Risks / Trade-offs

- [The migration adds a unique constraint to `lessons` and a table; a mistake would block startup] -> Forward-only, small; the constraint is on columns that are already unique together (id is the primary key); tests run the migration on a fresh database.
- [Answers are not deleted with access, though the issue says so] -> They do not exist yet; #126 adds its own cleanup (proposal Out of scope).
- [Access depends on foreign key cascades, so a new code path that deletes assignments with raw SQL is covered only while the cascade stays] -> R3 scenarios go through the real endpoints and services, so a changed path that breaks the cascade fails a test.
- [Listing reads all lessons with a left join per student] -> Bounded by 100 lessons per course; the primary key covers the join.

## Migration Plan

One Flyway migration (forward-only; version assigned at merge, renumber after a rebase if needed): adds `lessons_id_course_uq` and `lesson_access`. Deploy: no data to backfill, so every lesson starts closed for every student. Rollback: the previous version ignores the table; the extra unique constraint is harmless.

## Flyway migrations

- `V21__lesson_access.sql` (number assigned at merge): the unique `lessons_id_course_uq` on `lessons (id, course_id)`, the table `lesson_access` and its index on `lesson_id`.

## Open Questions

None.
