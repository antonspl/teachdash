## MODIFIED Requirements

### Requirement: R8 The state is read on join and after a reconnect
`GET /api/teacher/live-sessions/{id}/state` (owner, active session) and `GET /api/student/live-session/state` (participant) SHALL answer 200 `{partId, itemId, updatedAt}` (nulls when never set) with `no-store`; others, ended or expired sessions and removed students get the 404 `NOT_FOUND` of an unknown session. A stream's `state` event, first and also after a reconnect, holds the current state, before any `state-changed`. Roles and 401 as `course-assignment` R1.

#### Scenario: live-lesson/R8-S1 A session with no state returns nulls to the teacher and to a participant
- **GIVEN** an active session of teacher A with the student "Anna" and no state ever set
- **WHEN** teacher A reads `/api/teacher/live-sessions/{id}/state` and "Anna" reads `/api/student/live-session/state`
- **THEN** both responses are 200 with `Cache-Control` containing `no-store` and a body of exactly `partId`, `itemId` and `updatedAt`, all null

#### Scenario: live-lesson/R8-S2 The state is returned as set, with Cyrillic data and no names
- **GIVEN** the teacher "Мария Петрова" with an active session on the lesson "Падежи и склонения" with the student "Анна Иванова", and the state stored directly in the database (setup, not the PUT) as the part "Родительный падеж" and its item "Задание 1" with `state_updated_at` at a fixed known time
- **WHEN** the teacher reads the teacher state and "Анна Иванова" reads the student state
- **THEN** both responses are 200 with `no-store` and a body of exactly `partId`, `itemId` and `updatedAt` with the two ids and the stored `state_updated_at`, containing no name and no title

#### Scenario: live-lesson/R8-S3 Others, ended and expired sessions and malformed ids give the same 404
- **GIVEN** teacher A with an active session and the student "Anna", teacher B with an active session and the student "Борис", an ended session of teacher A, a teacher E whose only session was started longer ago than `teachdash.live.max-duration` and left unmarked (inserted directly; teacher A cannot also have one, as the one-active-session index forbids two unended sessions of a teacher), a student "Вера" of teacher A who is in no session, and a student "Глеб" whose session was ended
- **WHEN** teacher A reads the state of teacher B's session, an unknown id, the ended session and "not-a-uuid", teacher E reads the state of her expired session, and "Вера" and "Глеб" read the student state
- **THEN** the seven responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Борис", and teacher A's own state read still answers 200

#### Scenario: live-lesson/R8-S4 Roles and sessions are checked before the id on both reads
- **GIVEN** a live session of teacher A, a logged-in admin, a logged-in student, a logged-in teacher, a teacher C who is then deactivated, and a client with no session
- **WHEN** the admin and the student read the teacher state, the teacher and the admin read the student state, teacher C and the client read both, and the admin reads the teacher state of "not-a-uuid"
- **THEN** the admin's and the student's responses on the teacher state, and the teacher's and the admin's on the student state, are 403 with code `FORBIDDEN`, teacher C's and the client's four are 401 with code `UNAUTHENTICATED`, the one for "not-a-uuid" is 403, none is a 404

#### Scenario: live-lesson/R8-S5 A reconnect starts with the current state and replays nothing
- **GIVEN** an active session of teacher A with the student "Anna" and the lesson "Past simple" with the parts "Reading" and "Writing" and the items "Exercise 2" in "Reading" and "Exercise 5" in "Writing", a state stored as "Reading" and "Exercise 2", an open stream of "Anna" and a teacher stream that are then closed by the client, after which the stored state is replaced directly in the database by "Writing" and "Exercise 5" (setup)
- **WHEN** "Anna" opens the student stream and teacher A opens the teacher stream, each is then closed and opened a second time, and both state reads are made
- **THEN** on every connection the first event is `state` whose `partId` and `itemId` are the ids of "Writing" and "Exercise 5", the earlier state is not sent, each connection is read until the second keepalive after its response and holds exactly one `state` event and no `state-changed`, and both state reads return the same two ids

#### Scenario: live-lesson/R8-S6 A delete-cleared state is read as cleared and keeps updatedAt
- **GIVEN** an active session of teacher A with the state set to the part "Reading" and its item "Exercise 2" stored directly in the database with `state_updated_at` at a known time (setup), and the clock advanced by one hour
- **WHEN** teacher A deletes the part "Reading" and then reads the state
- **THEN** the read is 200 with `partId` null, `itemId` null and `updatedAt` equal to the stored time, not of the delete

#### Scenario: live-lesson/R8-S7 A student removed from the session gets 404 on the student read
- **GIVEN** an active session of teacher A with the students "Anna" and "Борис", a stored state, and the participant row of "Борис" removed from the session (setup, directly in the database)
- **WHEN** "Борис" reads `/api/student/live-session/state` and "Anna" reads it
- **THEN** "Борис"'s response is 404 with code `NOT_FOUND`, no `errors` property and no state, and "Anna"'s is 200 with the stored `partId`, `itemId` and `updatedAt`

#### Scenario: live-lesson/R8-S8 A stream opened while a state change is being sent ends on the latest state
- **GIVEN** an active session of teacher A whose only stream has just closed, a stored state A, and a state change to B that is being sent: the sender is inside the session's state step, waiting to read the stored state, and the new stream's first state is held after it read the stored state
- **WHEN** a new stream of the session opens, reads the stored state and is held before it sends its first state, and the sender then continues and finishes
- **THEN** the new stream receives `state` with the older value A and then `state-changed` with B, or `state` with B directly, and the last state the stream receives is the latest stored state B and never A
