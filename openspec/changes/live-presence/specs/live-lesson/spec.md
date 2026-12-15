## ADDED Requirements

### Requirement: R9 Presence is read per role
`GET /api/teacher/live-sessions/{id}/presence` (owner) SHALL answer 200 `{participants: [{studentId, name, connected}], teacherConnected}` ordered as R1; `GET /api/student/live-session/presence` (participant) answers 200 `{teacherConnected}` only. A user is connected while a stream of theirs is open or the last one closed less than `teachdash.live.presence-grace` ago. Both send `no-store`. Others, ended or expired sessions and removed students get the 404 `NOT_FOUND`; roles and 401 as in R4.

#### Scenario: live-lesson/R9-S1 The teacher reads who is connected, ordered by name
- **GIVEN** an active session of teacher A with the students "Boris", "anna" and "Вера", an open stream of "Boris" and "Вера", an open stream of teacher A, and no stream of "anna"
- **WHEN** teacher A reads `/api/teacher/live-sessions/{id}/presence`
- **THEN** the response is 200 with `Cache-Control` containing `no-store` and a body of exactly `participants` and `teacherConnected` true, the participants "anna" (false), "Boris" (true) and "Вера" (true) in that order, each with exactly `studentId`, `name` and `connected`

#### Scenario: live-lesson/R9-S2 A student reads only whether the teacher is connected
- **GIVEN** an active session of the teacher "Мария Петрова" with the students "Анна Иванова" and "Ёлка", an open stream of "Ёлка" and no stream of the teacher
- **WHEN** "Анна Иванова" reads `/api/student/live-session/presence`, then the teacher opens her stream and "Анна Иванова" reads it again
- **THEN** both responses are 200 with `no-store` and a body of exactly `teacherConnected`, false then true, containing no `studentId`, no name and no `participants`

#### Scenario: live-lesson/R9-S3 Others, ended and expired sessions and malformed ids give the same 404
- **GIVEN** teacher A with an active session and the student "Anna", teacher B with an active session and the student "Борис", an ended session of teacher A, a teacher E whose only session is older than `teachdash.live.max-duration` and unmarked, a student "Вера" of teacher A who is in no session and a student "Глеб" whose session was ended
- **WHEN** teacher A reads the presence of teacher B's session, an unknown id, the ended session and "not-a-uuid", teacher E reads the presence of her expired session, and "Вера" and "Глеб" read the student presence
- **THEN** the seven responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Борис", and teacher A's own presence read still answers 200

#### Scenario: live-lesson/R9-S4 Roles and sessions are checked before the id on both reads
- **GIVEN** a live session of teacher A, a logged-in admin, a logged-in student, a logged-in teacher, a teacher C who is then deactivated, and a client with no session
- **WHEN** the admin and the student read the teacher presence, the teacher and the admin read the student presence, teacher C and the client read both, and the admin reads the teacher presence of "not-a-uuid"
- **THEN** the admin's and the student's responses on the teacher read, and the teacher's and the admin's on the student read, are 403 with code `FORBIDDEN`, teacher C's and the client's four are 401 with code `UNAUTHENTICATED`, the one for "not-a-uuid" is 403, none is a 404

#### Scenario: live-lesson/R9-S5 A removed participant leaves the list at once and the student read is 404
- **GIVEN** an active session of teacher A with the students "Anna" and "Борис", both with an open stream, and the participant row of "Борис" removed (setup, directly in the database)
- **WHEN** teacher A reads the teacher presence and "Борис" and "Anna" read the student presence
- **THEN** the teacher's body lists only "Anna" (true), "Борис"'s response is 404 with code `NOT_FOUND` and no `errors` property, and "Anna"'s is 200 with exactly `teacherConnected`

### Requirement: R10 Presence changes are announced after a grace period and never stored
A user's first stream (none open, no grace pending) SHALL send `presence-changed` at once: `{studentId, connected: true}` to teacher streams, `{teacherConnected: true}` to student streams. The `false` event follows only `teachdash.live.presence-grace` (10 s) after a user's last stream is seen closed, if none opened since. Tabs are one presence; students never see another student's; removed participants and ended sessions cause none. The "nothing" statements of R4 to R8 concern their own events.

#### Scenario: live-lesson/R10-S1 A connect is announced at once to the teacher
- **GIVEN** an active session of teacher A with the students "Anna" and "Борис", an open stream of teacher A and no stream of either student
- **WHEN** "Anna" opens the student stream
- **THEN** teacher A's stream receives `presence-changed` whose data is exactly `studentId` of "Anna" and `connected` true, without waiting for the grace, and no event for "Борис"

#### Scenario: live-lesson/R10-S2 The teacher's connect is announced to the students and not to other teachers
- **GIVEN** an active session of the teacher "Мария Петрова" with the students "Анна Иванова" and "Ёлка" with open streams, and a teacher B with an active session and an open stream
- **WHEN** the teacher opens her stream
- **THEN** both students' streams receive `presence-changed` whose data is exactly `teacherConnected` true, teacher B's stream receives nothing, and the teacher's own stream receives no `presence-changed`

#### Scenario: live-lesson/R10-S3 A disconnect is announced only after the grace period
- **GIVEN** an active session of teacher A with the student "Anna", an open stream of teacher A and one of "Anna", the clock fixed, and the grace of 10 s
- **WHEN** "Anna"'s stream is closed by the client and the test waits until the hub has seen the close (Anna's open-stream count in the hub is 0), then the clock is advanced by 9 s and a heartbeat tick passes, then advanced by 2 s more and a heartbeat tick passes again
- **THEN** after the first tick teacher A's stream has received no `presence-changed` and the teacher presence read shows "Anna" connected, after the second it receives `presence-changed` with exactly `studentId` of "Anna" and `connected` false, once, and the read shows her false

#### Scenario: live-lesson/R10-S4 A reconnect within the grace period sends nothing
- **GIVEN** an active session of teacher A with the student "Anna", an open stream of teacher A and one of "Anna", and the grace of 10 s
- **WHEN** "Anna"'s stream is closed by the client and the test waits until the hub has seen the close, the clock is advanced by 5 s, "Anna" opens the stream again, and the clock is advanced by 20 s with a heartbeat tick passing after each step
- **THEN** teacher A's stream receives no `presence-changed` after the first one for "Anna"'s connect, and the teacher presence read shows "Anna" connected

#### Scenario: live-lesson/R10-S5 Several tabs count as one presence
- **GIVEN** an active session of teacher A with the student "Anna" with two open streams (two tabs), an open stream of teacher A, and the grace of 10 s
- **WHEN** "Anna" closes the first tab and the test waits until the hub has seen the close, the clock is advanced by 30 s with a heartbeat tick passing, then she closes the second tab, the test waits until the hub has seen that close, and the clock is advanced by 11 s with a heartbeat tick passing
- **THEN** teacher A's stream receives no `presence-changed` for "Anna" after her first connect until the second close, and then exactly one with `connected` false

#### Scenario: live-lesson/R10-S6 Students never receive another student's presence
- **GIVEN** an active session of teacher A with the students "Anna", "Boris" and "Вера", with an open stream of "Anna" and of "Boris", and an open stream of teacher A
- **WHEN** "Вера" opens a stream and closes it and the test waits until the hub has seen the close, the clock is advanced by 11 s with a heartbeat tick passing, and teacher A opens a second tab and closes it, the test waits until the hub has seen that close, and the clock is advanced by 11 s with a heartbeat tick passing
- **THEN** the streams of "Anna" and "Boris" receive no `presence-changed` carrying a `studentId` and no `connected`, only `teacherConnected` events, none for the second tab of teacher A, and teacher A's stream receives the events of "Вера" with her `studentId`

#### Scenario: live-lesson/R10-S7 A removed participant sends no event when their stream ends
- **GIVEN** an active session of teacher A with the students "Anna" and "Борис", an open stream of teacher A and one of "Борис", and the participant row of "Борис" removed (setup, directly in the database)
- **WHEN** "Борис"'s stream is closed and the test waits until the hub has seen the close, then the clock is advanced by 11 s and a heartbeat tick passes
- **THEN** teacher A's stream receives no `presence-changed` for "Борис" and the teacher presence read lists only "Anna"

#### Scenario: live-lesson/R10-S8 The hub stopping sends no presence event and a restart starts empty
- **GIVEN** an active session of teacher A with the student "Anna", an open stream of teacher A and one of "Anna"
- **WHEN** the hub is stopped, the clock is advanced by 11 s with a heartbeat tick passing, the hub is started again, and teacher A reads the teacher presence and "Anna" reads the student presence before any stream is reopened
- **THEN** at the stop the per-user counts are cleared and no offline entry and no `presence-changed` event is created, the teacher read shows "Anna" false and `teacherConnected` false, the student read shows `teacherConnected` false, and when "Anna" opens a stream again the teacher read shows her true

#### Scenario: live-lesson/R10-S9 The teacher's disconnect is announced to the students only after the grace period
- **GIVEN** an active session of the teacher "Мария Петрова" with the students "Анна Иванова" and "Ёлка" with open streams, an open stream of the teacher, a teacher B with an open stream in her own session, the clock fixed, and the grace of 10 s
- **WHEN** the teacher's stream is closed by the client and the test waits until the hub has seen the close, the clock is advanced by 9 s and a heartbeat tick passes, "Анна Иванова" reads the student presence, the clock is advanced by 2 s and a heartbeat tick passes, then the teacher opens her stream again, closes it, the test waits until the hub has seen that close, and a read follows after the clock is advanced by 5 s with a tick
- **THEN** after the first tick the students' streams have received no `presence-changed` and "Анна Иванова"'s read shows `teacherConnected` true, after the second both students' streams receive `presence-changed` with exactly `teacherConnected` false, once, teacher B's stream and the teacher's own receive none, the teacher's reopen sends `teacherConnected` true, the 5 s after her second close send nothing, and the teacher read and the student read show the same `teacherConnected`

#### Scenario: live-lesson/R10-S10 An ended session sends no presence event and keeps no entry
- **GIVEN** an active session of teacher A with the students "Anna" and "Борис", an open stream of teacher A, of "Anna" and of "Борис", the clock fixed, and the grace of 10 s
- **WHEN** "Anna"'s stream is closed by the client and the test waits until the hub has seen the close, teacher A ends the session, and the clock is advanced by 11 s with a heartbeat tick passing
- **THEN** each remaining stream received `ended` and then closed, no stream received `presence-changed` after the end, the teacher presence read and the student presence read are 404 `NOT_FOUND`, and a new session of teacher A opened afterwards with the same students shows "Anna" false and receives no `presence-changed` for her

## MODIFIED Requirements

### Requirement: R4 A teacher and a participant open the event stream of a live session
`GET /api/teacher/live-sessions/{id}/events` (owner) and `GET /api/student/live-session/events` (participant) SHALL answer 200 `text/event-stream` with `Cache-Control: no-store`, send `state` `{sessionId, lessonId, endedAt, partId, itemId, presence}` first (`presence` as R9, no names), `:keepalive` every `teachdash.live.heartbeat` (20 s), and `ended` `{sessionId, endedAt}` then close; `Last-Event-ID` is ignored. Others get the 404 `NOT_FOUND` of an unknown session; roles and 401 as `course-assignment` R1. Errors are JSON.

#### Scenario: live-lesson/R4-S1 The teacher opens the stream and gets the state first
- **GIVEN** a logged-in teacher A with the course "English B1", its lesson "Past simple" and an active session with the students "Anna" and "Boris"
- **WHEN** teacher A opens `/api/teacher/live-sessions/{id}/events` with `Accept: text/event-stream`
- **THEN** the response is 200 with `Content-Type` starting with `text/event-stream` and `Cache-Control` containing `no-store`, and the first event is `state` whose data is exactly `sessionId`, `lessonId`, `endedAt` null, `partId` null, `itemId` null and `presence`, with the ids of the session and the lesson and `presence` holding `teacherConnected` true and `participants` with "Anna" and "Boris", each `connected` false

#### Scenario: live-lesson/R4-S2 A participant opens the student stream, with a Cyrillic session
- **GIVEN** the teacher "Мария Петрова" with the course "Литература 9 класс", the lesson "Падежи и склонения" and an active session with the students "Анна Иванова" and "Ёлка", and the student "Вера" of the same teacher who is not in the session
- **WHEN** "Анна Иванова" opens `/api/student/live-session/events` with `Accept: text/event-stream`, then "Вера" does
- **THEN** "Анна Иванова"'s response is 200 `text/event-stream` with `no-store` and a first event `state` with the session id, the lesson id, `endedAt` null, `partId` null and `itemId` null, containing no name, and "Вера"'s response is 404 with code `NOT_FOUND`

#### Scenario: live-lesson/R4-S3 A keepalive comment follows each heartbeat
- **GIVEN** a stream of an active session opened by its teacher, and the heartbeat of the test profile
- **WHEN** the stream is read for three heartbeats without any other event
- **THEN** after the `state` event the stream holds the comment line `:keepalive` at least three times, each followed by an empty line, and no other event

#### Scenario: live-lesson/R4-S4 Ending the session sends ended to every stream and closes them
- **GIVEN** an active session of teacher A with the student "Anna", two open teacher streams of teacher A (two tabs) and one open stream of "Anna", and a second teacher B with an active session and an open stream
- **WHEN** teacher A ends the session
- **THEN** each of the three streams receives `ended` whose data is exactly `sessionId` and `endedAt` (the stored end time), and is then closed by the server, and teacher B's stream receives no `ended` and stays open

#### Scenario: live-lesson/R4-S5 Last-Event-ID is ignored
- **GIVEN** an active session of teacher A with a student "Boris" who has saved an answer, and a logged-in teacher A
- **WHEN** teacher A opens the stream with `Last-Event-ID: 41` and with `Last-Event-ID: not-a-number`
- **THEN** both responses are 200 and each stream starts with exactly one `state` event and nothing replayed

#### Scenario: live-lesson/R4-S6 Other sessions, unknown, ended and malformed ids give the same 404
- **GIVEN** teacher A with an active session and the student "Anna", teacher B with an active session and the student "Борис", an ended session of teacher A, a student "Вера" of teacher A who is in no session, and a student "Глеб" of teacher A whose session was ended
- **WHEN** teacher A opens the stream of teacher B's session, of an unknown id, of the ended session and of "not-a-uuid", and "Вера" and "Глеб" open the student stream, all with `Accept: text/event-stream`
- **THEN** the six responses are 404 with `Content-Type` `application/problem+json`, code `NOT_FOUND` and no `errors` property, none contains "Борис", and no stream is opened, and teacher A's open stream is unaffected

#### Scenario: live-lesson/R4-S7 Roles and sessions are checked before the id, as in course-assignment R1
- **GIVEN** a live session of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A, a second logged-in teacher who is then deactivated, a logged-in teacher, a client with no session, and an open stream of teacher A
- **WHEN** the admin and the student open the teacher stream, the teacher and the admin open the student stream, the deactivated teacher and the client open both streams, and the admin and the student open the teacher stream of "not-a-uuid", all with `Accept: text/event-stream`
- **THEN** the admin's and the student's responses on the teacher stream, and the teacher's and the admin's on the student stream, are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's four responses are 401 with code `UNAUTHENTICATED`, the two for "not-a-uuid" are 403, none is a 404, all are JSON problem bodies and no stream is opened, and teacher A's open stream stays open and still receives its next keepalive

#### Scenario: live-lesson/R4-S8 A stream opened after the teacher set a part and an item starts with them
- **GIVEN** an active session of the teacher "Мария Петрова" on the lesson "Падежи и склонения" with the student "Анна Иванова", whose part "Именительный падеж" and item "Задание 2" are stored as the shared state, set directly in the database with `state_updated_at` at a known time (setup, not through the `PUT`)
- **WHEN** the teacher opens her stream and then "Анна Иванова" opens the student stream, both with `Accept: text/event-stream`
- **THEN** on each stream the first event is `state` whose data is exactly `sessionId`, `lessonId`, `endedAt` null, `partId` of that part, `itemId` of that item and `presence`, containing no name, and each stream is read until the second keepalive after its response and holds exactly one `state` event and no `state-changed`

#### Scenario: live-lesson/R4-S9 The first state carries the presence of the caller's role
- **GIVEN** an active session of teacher A with the students "Anna", "Boris" and "Вера", "Anna" and the teacher having no open stream, "Boris" having one open stream, and "Вера" with none
- **WHEN** "Вера" opens the student stream, then teacher A opens the teacher stream, both with `Accept: text/event-stream`
- **THEN** the first event of "Вера"'s stream is `state` whose `presence` is exactly `teacherConnected` false and holds no `studentId`, no `participants` and no name, and the first event of teacher A's stream is `state` whose `presence` has `teacherConnected` true and `participants` with "Anna" false, "Boris" true and "Вера" true, each with exactly `studentId` and `connected`
