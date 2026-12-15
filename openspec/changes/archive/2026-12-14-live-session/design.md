# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 15, D1 to D14). Lessons, course assignment and lesson access exist on `main`: `lessons` has unique `(id, course_id)` (V21), `courses` unique `(id, teacher_id)` (V18), `lesson_access` primary key `(course_id, student_id, lesson_id)` (V21). Constitution: section 3 (package by feature, role inside it), section 5 (no student text in logs), section 8 (teacher scoping at every level, another teacher's data tested; a student has at most one teacher, so at most one active session), section 9 (`en` and `ru` names and titles), section 2 (a test per scenario).

## Goals / Non-Goals

Goals: a teacher starts, reads and ends one live session on a lesson with their own students who have it open; a student finds the session they take part in; participants follow their access; one active session per teacher even under parallel starts.

Non-goals: events, the stream, follow, presence, answer changes, drafts (#445 to #447, #588, #589), a background job, a join call, groups, video.

## Decisions

1. Migration `V31__live_sessions.sql` (the number is assigned at merge; rebase and renumber, #98):
   - `live_sessions`: `id uuid primary key`, `teacher_id uuid not null`, `course_id uuid not null`, `lesson_id uuid not null`, `started_at timestamptz not null`, `ended_at timestamptz` null; `foreign key (course_id, teacher_id) references courses (id, teacher_id) on delete cascade` (the pair as `course_assignments`), `foreign key (lesson_id, course_id) references lessons (id, course_id) on delete cascade` (it also cascades from the teacher through `courses`, so no own key to `users`, D13); a partial unique index `create unique index live_sessions_one_active on live_sessions (teacher_id) where ended_at is null`; an index on `(course_id, lesson_id)` for the cascades.
   - `live_session_participants`: `session_id uuid not null references live_sessions (id) on delete cascade`, `course_id uuid not null`, `student_id uuid not null`, `lesson_id uuid not null`, `primary key (session_id, student_id)`, `foreign key (student_id, course_id, lesson_id) references lesson_access (student_id, course_id, lesson_id) on delete cascade`, and an index on `(student_id, course_id, lesson_id)` for that cascade and for the student read. The session's own course and lesson equal the participant's; the service writes them from the session row.
   - No migration-only test is written; the constraints and cascades are tested through the scenarios (R1-S8, R3-S3 to R3-S6).
2. Package `com.teachdash.live`: `api` (teacher controller `/api/teacher/live-sessions`, student controller `/api/student/live-session`, request and response records), `domain` (`LiveSessionService`, `LiveSessionProperties` for `teachdash.live.max-participants` and `teachdash.live.max-duration`), `persistence` (`LiveSessionRepository`, JDBC as the other features). The teacher controller uses the teacher role guard and the student controller the student role guard of the existing features; the CSRF filter and the error mapping are the existing ones. The 409 `LIVE_SESSION_ACTIVE` is `ApiException` with no `errors`.
3. Start transaction, in this order (D1, D3):
   1. Lock the caller's `users` row `FOR UPDATE` (`UserRepository.findActiveByIdForUpdate`; empty for a deactivated teacher, which the role check has already refused with 401).
   2. Validate the body (400); parse the ids; a malformed id is a 404 here (D2).
   3. Check ownership and assignment with one scoped read: the course is the caller's, the lesson is in it, every student is the caller's and assigned to the course, otherwise 404 with no detail.
   4. Set `ended_at = started_at + max-duration` on the caller's sessions that have no `ended_at` and are older than the maximum duration (the expiry is also computed on read, this write only frees the unique index).
   5. If an active session of the caller exists, 409 `LIVE_SESSION_ACTIVE`.
   6. Lock each named `lesson_access` row `FOR SHARE` (as `AnswerRepository.lockOpenLesson`), in `student_id` order; a student without a row gives 409 `LESSON_NOT_OPEN` and nothing is inserted. The locks hold until commit, so a parallel close of the lesson waits and the participant insert cannot fail on the foreign key.
   7. Insert the session and the participants, and return the stored shape.
   The partial unique index is the last line of defence; a unique violation is mapped to 409 `LIVE_SESSION_ACTIVE` as a defensive mapping backed by the `users` row lock; no scenario reaches it.
4. Expiry is computed on read, with no job: a session is active when `ended_at` is null and `started_at > now - max-duration`; the response of an expired session shows `endedAt` = `startedAt` + max-duration (in SQL, `coalesce(ended_at, started_at + max-duration)` when the session is old, in the read mapper). `now` is the injected `Clock`; tests advance the `MutableClock`. The student read joins on the same active condition.
5. Reads: the teacher `current` reads the caller's row where active; `/{id}` reads by id and `teacher_id` of the caller, otherwise 404; the end sets `ended_at = coalesce(ended_at, least(now, started_at + max-duration))` where the id and teacher match, 204 (the first end time is kept; an expired session is ended at `startedAt` + max-duration, the same value the reads showed; a second end changes nothing; R2-S3, R2-S6). Participants are read with names from `users`, ordered `collate "und-x-icu"` by name, then `student_id`. The student read joins the participant row to the session, the lesson title and the teacher's name; it exposes no participant list. `Cache-Control: no-store` is set on the 200 and 204 of the teacher `current`, the 200 of the teacher `/{id}` and the 200 and 204 of the student read (D8, D14); the 404 and 4xx are not asserted.
6. Properties in `application.properties`: `teachdash.live.max-participants=30` and `teachdash.live.max-duration=12h`; tests override them with `@TestPropertySource` where a scenario needs another value.
7. Logs carry ids, counts and outcomes only; no student name, answer or text (constitution section 5).
8. No new dependency: JDBC, Flyway, Spring MVC and the injected `Clock` are already in use.

## Known consequence

A session does not end when its teacher is deactivated (D11, the issue's Scope): the participants go by the cascade, the session row stays active. After `reactivateTeacher` the teacher finds it with `GET /current` and ends it, or it expires after 12 h; a start meanwhile is 409 `LIVE_SESSION_ACTIVE`. A teacher whose participants all left holds an empty session the same way. Deleting a teacher would delete the session through `courses` (main has no such path).

## Flyway migrations

- `V31__live_sessions.sql` (renumbered at merge, #98): tables `live_sessions` and `live_session_participants`, their constraints and indexes.

## Risks

- The `FOR SHARE` locks take a row per student, at most 30 per start; they are held for one short transaction.
- An expired session whose `ended_at` is still null stays a row until the teacher's next start rewrites it; reads treat it as ended, so nothing depends on the stale row.
