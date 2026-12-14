## MODIFIED Requirements

### Requirement: R4 A teacher and a participant open the event stream of a live session
`GET /api/teacher/live-sessions/{id}/events` (owner) and `GET /api/student/live-session/events` (participant) SHALL answer 200 `text/event-stream` with `Cache-Control: no-store`, send `state` `{sessionId, lessonId, endedAt, partId, itemId}` first, `:keepalive` every `teachdash.live.heartbeat` (20 s), and `ended` `{sessionId, endedAt}` then close; `Last-Event-ID` is ignored. Others get the 404 `NOT_FOUND` of an unknown session; roles and 401 as `course-assignment` R1. Errors are JSON.

#### Scenario: live-lesson/R4-S1 The teacher opens the stream and gets the state first
- **GIVEN** a logged-in teacher A with the course "English B1", its lesson "Past simple" and an active session with the students "Anna" and "Boris"
- **WHEN** teacher A opens `/api/teacher/live-sessions/{id}/events` with `Accept: text/event-stream`
- **THEN** the response is 200 with `Content-Type` starting with `text/event-stream` and `Cache-Control` containing `no-store`, and the first event is `state` whose data is exactly `sessionId`, `lessonId`, `endedAt` null, `partId` null and `itemId` null, with the ids of the session and the lesson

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
- **GIVEN** an active session of the teacher "Мария Петрова" on the lesson "Падежи и склонения" with the student "Анна Иванова", whose part "Именительный падеж" and item "Задание 2" the teacher has set as the shared state through the `PUT` of R7
- **WHEN** the teacher opens her stream and then "Анна Иванова" opens the student stream, both with `Accept: text/event-stream`
- **THEN** on each stream the first event is `state` whose data is exactly `sessionId`, `lessonId`, `endedAt` null, `partId` of that part and `itemId` of that item, containing no name, and no `state-changed` is sent before the next keepalive

## ADDED Requirements

### Requirement: R7 The teacher sets and clears the shared follow state
`PUT /api/teacher/live-sessions/{id}/state` `{partId, itemId}` (owner) SHALL set the state and answer 204; `partId` null clears it; `itemId` needs an item of that part (else 400 on `itemId`); a part or item outside the lesson is 404; an ended session is 409 `LIVE_SESSION_ENDED`. A changed state, and a delete of the focused item or followed part, sends `state-changed` `{partId, itemId}` to every stream of the session after commit; the same state sends none. Roles as `course-assignment` R1.

#### Scenario: live-lesson/R7-S1 The teacher sets a part and an item and every stream of the session is told
- **GIVEN** a logged-in teacher A with the course "English B1", its lesson "Past simple" with the part "Reading" and its item "Exercise 2", an active session with the student "Anna", two open teacher streams of teacher A (two tabs) and one open stream of "Anna", the clock fixed, and a teacher B with an active session and an open stream
- **WHEN** teacher A sends `PUT /api/teacher/live-sessions/{id}/state` with the ids of "Reading" and "Exercise 2"
- **THEN** the response is 204 with no body, each of the three streams receives `state-changed` whose data is exactly `partId` and `itemId` with those ids, sent by the PUT and not by a heartbeat (the tick sends only `:keepalive`), teacher B's stream is read until its next keepalive and holds no `state-changed`, and the stored state is that part and item with `updatedAt` equal to the fixed clock value

#### Scenario: live-lesson/R7-S2 The teacher sets a part without an item, replaces it and clears it, with Cyrillic data
- **GIVEN** the teacher "Мария Петрова" with the course "Литература 9 класс", the lesson "Падежи и склонения" with the parts "Именительный падеж" and "Родительный падеж", the item "Задание 1" in the second part, an active session with the student "Анна Иванова", and an open stream of "Анна Иванова"
- **WHEN** the teacher sends `PUT` state with the first part and `itemId` null, then with the second part and "Задание 1", then with `partId` null and `itemId` null
- **THEN** all three responses are 204 and "Анна Иванова"'s stream receives three `state-changed` events in that order, sent by the PUTs, with data exactly `partId` and `itemId`: the first part and null, the second part and the item, then null and null, none containing a name or a title, and the stored state is then empty

#### Scenario: live-lesson/R7-S3 An item without a part, or in another part, is a 400 on itemId
- **GIVEN** an active session of teacher A on the lesson "Past simple" with the parts "Reading" and "Writing", the item "Exercise 2" in "Reading", an open teacher stream of teacher A and the state already set to "Writing" with no item
- **WHEN** teacher A sends `PUT` state with `partId` null and the id of "Exercise 2", and then with the id of "Writing" and the id of "Exercise 2"
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and an `errors` entry on `itemId`, the stored state is still "Writing" with no item, and the stream is read until its next keepalive and holds no `state-changed`

#### Scenario: live-lesson/R7-S4 A part or item outside the lesson, other teachers' and unknown ids are not found
- **GIVEN** teacher A with an active session on the lesson "Past simple", another lesson "Present perfect" of the same course with a part "Grammar" and an item "Quiz 1", teacher B's course "Грамматика" with a lesson, a part "Склонение" and an item "Тест", a lesson part "Reading" of "Past simple", and an open teacher stream of teacher A
- **WHEN** teacher A sends `PUT` state with the part "Grammar", with the part "Склонение", with an unknown part id, with the part id "not-a-uuid", with "Reading" and the item "Quiz 1", with "Reading" and the item "Тест", and with "Reading" and an unknown item id, and sends `PUT` state to the session ids of teacher B's session, an unknown session and "not-a-uuid"
- **THEN** all ten responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Grammar", "Quiz 1", "Склонение" or "Тест", the stored state is unchanged, and the stream is read until its next keepalive and holds no `state-changed`

#### Scenario: live-lesson/R7-S5 Setting the same state again is a 204 with no event and the same updatedAt
- **GIVEN** an active session of teacher A with a state already set by a PUT at a known time, an open teacher stream and an open stream of the student "Anna", and the clock advanced by one minute
- **WHEN** teacher A sends `PUT` state with the same part and item, then clears the state, then clears it again
- **THEN** every response is 204, the first clearing sends one `state-changed` with both ids null (sent by the PUT, not by a heartbeat), the same-state set and the second clearing send none (each stream is read until its next keepalive after them), and `updatedAt` is the time of the PUT that cleared first, not of the repeated ones

#### Scenario: live-lesson/R7-S6 An ended session and an expired one refuse a write with 409
- **GIVEN** teacher A with a session that teacher A ended, a student "Anna" of teacher A with a second session on the same lesson, started and left unmarked, then the clock advanced past `teachdash.live.max-duration`, and a state set on each before it ended
- **WHEN** teacher A sends `PUT` state with a valid part to the ended session and to the expired session
- **THEN** both responses are 409 with code `LIVE_SESSION_ENDED`, the stored states are unchanged, and no `state-changed` is sent

#### Scenario: live-lesson/R7-S7 A write racing the end gives 204 before it or 409 after it
- **GIVEN** an active session of teacher A with an open teacher stream, and a valid part of the lesson
- **WHEN** teacher A sends `PUT` state and ends the session at the same time from two threads, many times over with fresh sessions
- **THEN** in each round either the PUT is 204, its `state-changed` is received before `ended` and the state is stored, or the PUT is 409 with code `LIVE_SESSION_ENDED`, no `state-changed` is received and the stored state is unchanged; no round gives 204 with the state not stored, or 409 after a `state-changed` was sent

#### Scenario: live-lesson/R7-S8 Only active teachers write, a student is refused and a write needs the CSRF token
- **GIVEN** an active session of teacher A with the student "Anna" and an open stream of "Anna", a logged-in admin, a logged-in teacher C who is then deactivated, a client with a CSRF cookie and no session, and teacher A without a CSRF token
- **WHEN** "Anna" sends `PUT` state to the session, the admin does, teacher C does, the client does, and teacher A sends it with no CSRF token
- **THEN** "Anna"'s and the admin's responses are 403 with code `FORBIDDEN`, teacher C's and the client's are 401 with code `UNAUTHENTICATED`, teacher A's is 403 with code `CSRF_INVALID`, the stored state is unchanged, and "Anna"'s stream receives no `state-changed` within its next keepalive

#### Scenario: live-lesson/R7-S9 Checks run in a fixed order
- **GIVEN** an admin, a teacher C who is then deactivated, teacher A with an active session on a lesson with the parts "Reading" and "Writing" and the item "Exercise 2" in "Writing", an ended session of teacher A, and teacher B logged in
- **WHEN** the admin and teacher C send `PUT` state to the session id "not-a-uuid" with `itemId` and no `partId`, teacher B sends that body to teacher A's session, teacher A sends it to the ended session, then to the active session `itemId` without `partId`, then an unknown part with an item, then "Reading" with an unknown item, then "Reading" with "Exercise 2"
- **THEN** the admin's response is 403, teacher C's is 401, teacher B's is 404 `NOT_FOUND`, the ended session gives 409 `LIVE_SESSION_ENDED`, and on the active session the four responses are, in order, 400 on `itemId`, 404, 404 and 400 on `itemId`, so no check hides one that runs after it

#### Scenario: live-lesson/R7-S10 Deleting the focused item clears the item and tells the streams
- **GIVEN** an active session of teacher A on the lesson "Past simple" whose state is the part "Reading" and the item "Exercise 2", an open teacher stream and an open stream of the student "Anna", and teacher B with an active session and an open stream
- **WHEN** teacher A deletes the item "Exercise 2" through the item delete endpoint
- **THEN** the delete is 204, the streams of teacher A and "Anna" each receive `state-changed` with `partId` of "Reading" and `itemId` null, sent by the delete and not by a heartbeat, teacher B's stream holds no `state-changed` until its next keepalive, and the stored state is "Reading" with no item and the same `updatedAt` as before

#### Scenario: live-lesson/R7-S11 Deleting the followed part clears the part and the item, with Cyrillic data
- **GIVEN** the teacher "Мария Петрова" with an active session on the lesson "Падежи и склонения" whose state is the part "Родительный падеж" and its item "Задание 1", an open teacher stream, an open stream of "Анна Иванова", and a second part "Именительный падеж" of the lesson
- **WHEN** the teacher deletes the part "Родительный падеж" through the part delete endpoint
- **THEN** the delete succeeds, both streams receive `state-changed` with `partId` null and `itemId` null, sent by the delete and not by a heartbeat, containing no title, and the stored state is empty

#### Scenario: live-lesson/R7-S12 Deleting another item or part sends nothing
- **GIVEN** an active session of teacher A on the lesson "Past simple" whose state is the part "Reading" and the item "Exercise 2", the item "Exercise 3" in "Reading", the part "Writing", an open teacher stream and an open stream of "Anna", and a lesson "Present perfect" of teacher A with an item "Quiz 1" and no session
- **WHEN** teacher A deletes "Exercise 3", then the part "Writing", then "Quiz 1"
- **THEN** each delete succeeds, each stream is read until its next keepalive and holds no `state-changed`, and the stored state is still "Reading" and "Exercise 2"

### Requirement: R8 The state is read on join and after a reconnect
`GET /api/teacher/live-sessions/{id}/state` (owner, active session) and `GET /api/student/live-session/state` (participant) SHALL answer 200 `{partId, itemId, updatedAt}` with nulls when never set and `Cache-Control: no-store`; others get the 404 `NOT_FOUND` of an unknown session. A stream starts with the current state in its `state` event, also after a reconnect, and nothing is replayed. Roles and 401 as `course-assignment` R1.

#### Scenario: live-lesson/R8-S1 A session with no state returns nulls to the teacher and to a participant
- **GIVEN** an active session of teacher A with the student "Anna" and no state ever set
- **WHEN** teacher A reads `/api/teacher/live-sessions/{id}/state` and "Anna" reads `/api/student/live-session/state`
- **THEN** both responses are 200 with `Cache-Control` containing `no-store` and a body of exactly `partId`, `itemId` and `updatedAt`, all null

#### Scenario: live-lesson/R8-S2 The state is returned as set, with Cyrillic data and no names
- **GIVEN** the teacher "Мария Петрова" with an active session on the lesson "Падежи и склонения" with the student "Анна Иванова", the clock fixed, and the state set by a PUT to the part "Родительный падеж" and its item "Задание 1"
- **WHEN** the teacher reads the teacher state and "Анна Иванова" reads the student state
- **THEN** both responses are 200 with `no-store` and a body of exactly `partId`, `itemId` and `updatedAt` with the two ids and the fixed clock value of the PUT, containing no name and no title

#### Scenario: live-lesson/R8-S3 Others, ended and expired sessions and malformed ids give the same 404
- **GIVEN** teacher A with an active session and the student "Anna", teacher B with an active session and the student "Борис", an ended session of teacher A, an expired unmarked session, a student "Вера" of teacher A who is in no session, and a student "Глеб" whose session was ended
- **WHEN** teacher A reads the state of teacher B's session, an unknown id, the ended session, the expired session and "not-a-uuid", and "Вера" and "Глеб" read the student state
- **THEN** the seven responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Борис", and teacher A's own state read still answers 200

#### Scenario: live-lesson/R8-S4 Roles and sessions are checked before the id on both reads
- **GIVEN** a live session of teacher A, a logged-in admin, a logged-in student, a logged-in teacher, a teacher C who is then deactivated, and a client with no session
- **WHEN** the admin and the student read the teacher state, the teacher and the admin read the student state, teacher C and the client read both, and the admin reads the teacher state of "not-a-uuid"
- **THEN** the admin's and the student's responses on the teacher state, and the teacher's and the admin's on the student state, are 403 with code `FORBIDDEN`, teacher C's and the client's four are 401 with code `UNAUTHENTICATED`, the one for "not-a-uuid" is 403, none is a 404

#### Scenario: live-lesson/R8-S5 A reconnect starts with the current state and replays nothing
- **GIVEN** an active session of teacher A with the student "Anna", a state set to a part and an item, and an open stream of "Anna" and a teacher stream that are then closed by the client, after which teacher A sets another part, and then clears the state
- **WHEN** "Anna" opens the student stream and teacher A opens the teacher stream, and each is then closed and opened a second time
- **THEN** on every connection the first event is `state` whose `partId` and `itemId` are null (the current state), the earlier `state-changed` events are not sent, each connection is read until its next keepalive and holds exactly one `state` event and no `state-changed`, and the state reads of R8-S1 give the same nulls

#### Scenario: live-lesson/R8-S6 A delete-cleared state is read as cleared and keeps updatedAt
- **GIVEN** an active session of teacher A with the state set to the part "Reading" and its item "Exercise 2" by a PUT at a known time, and the clock advanced by one hour
- **WHEN** teacher A deletes the part "Reading" and then reads the state
- **THEN** the read is 200 with `partId` null, `itemId` null and `updatedAt` equal to the time of the PUT, not of the delete
