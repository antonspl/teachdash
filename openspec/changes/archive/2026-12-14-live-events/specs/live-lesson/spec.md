## ADDED Requirements

### Requirement: R4 A teacher and a participant open the event stream of a live session
`GET /api/teacher/live-sessions/{id}/events` (owner) and `GET /api/student/live-session/events` (participant) SHALL answer 200 `text/event-stream` with `Cache-Control: no-store`, send `state` `{sessionId, lessonId, endedAt}` first, `:keepalive` every `teachdash.live.heartbeat` (20 s), and `ended` `{sessionId, endedAt}` then close; `Last-Event-ID` is ignored. Others get the 404 `NOT_FOUND` of an unknown session; roles and 401 as `course-assignment` R1. Errors are JSON.

#### Scenario: live-lesson/R4-S1 The teacher opens the stream and gets the state first
- **GIVEN** a logged-in teacher A with the course "English B1", its lesson "Past simple" and an active session with the students "Anna" and "Boris"
- **WHEN** teacher A opens `/api/teacher/live-sessions/{id}/events` with `Accept: text/event-stream`
- **THEN** the response is 200 with `Content-Type` starting with `text/event-stream` and `Cache-Control` containing `no-store`, and the first event is `state` whose data is exactly `sessionId`, `lessonId` and `endedAt` null, with the ids of the session and the lesson

#### Scenario: live-lesson/R4-S2 A participant opens the student stream, with a Cyrillic session
- **GIVEN** the teacher "Мария Петрова" with the course "Литература 9 класс", the lesson "Падежи и склонения" and an active session with the students "Анна Иванова" and "Ёлка", and the student "Вера" of the same teacher who is not in the session
- **WHEN** "Анна Иванова" opens `/api/student/live-session/events` with `Accept: text/event-stream`, then "Вера" does
- **THEN** "Анна Иванова"'s response is 200 `text/event-stream` with `no-store` and a first event `state` with the session id, the lesson id and `endedAt` null, containing no name, and "Вера"'s response is 404 with code `NOT_FOUND`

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

### Requirement: R5 A saved answer is announced to the teacher's streams after commit
`AnswerService.submit` SHALL, after its transaction commits, send `answer-saved` `{studentId, itemId}` to every open stream of the owning teacher on the session, only when the student takes part in an active session on that lesson. A student's stream never gets it, a rejected or rolled-back submit sends nothing, and the event holds ids only, no answer text, name or result.

#### Scenario: live-lesson/R5-S1 A participant's saved answer reaches the teacher after commit
- **GIVEN** an active session of teacher A on the lesson "Past simple" with the students "Anna" and "Boris", open streams of teacher A, "Anna" and "Boris", and a gap-fill item "I ___ to school yesterday."
- **WHEN** "Anna" submits the answer "went" to the item
- **THEN** the teacher's stream receives `answer-saved` whose data is exactly `studentId` of "Anna" and `itemId`; when it arrives the stored answer is already readable by teacher A through `answers` R9; the streams of "Anna" and "Boris" receive nothing

#### Scenario: live-lesson/R5-S2 Every tab of the owning teacher gets it and no other teacher does
- **GIVEN** an active session of teacher A with the student "Anna" and two open teacher streams of teacher A, and teacher B with an active session on another course with an open stream
- **WHEN** "Anna" submits an answer to an item of the lesson
- **THEN** both streams of teacher A receive one `answer-saved` with the ids of "Anna" and the item, and teacher B's stream receives nothing

#### Scenario: live-lesson/R5-S3 A rejected submit sends nothing
- **GIVEN** an active session of teacher A with the student "Анна", an open teacher stream, an item of the lesson of type text in a Russian course, an item locked by homework (`HOMEWORK_LOCKED`) and an unknown item id
- **WHEN** "Анна" submits an invalid body to the text item, an answer to the locked item and an answer to the unknown item
- **THEN** the responses are 400 `VALIDATION_FAILED`, 409 `HOMEWORK_LOCKED` and 404 `NOT_FOUND`, and the teacher's stream receives no `answer-saved` for any of them, only keepalive comments

#### Scenario: live-lesson/R5-S4 Only a participant of an active session on that lesson is announced
- **GIVEN** teacher A with the students "Anna" (in the active session), "Вера" (not in the session) and "Boris" (in the session, a second lesson of the course is open for him), and an open teacher stream
- **WHEN** "Вера" submits an answer to an item of the session's lesson, "Boris" submits an answer to an item of the second lesson, the session is ended and "Anna" submits an answer, and a new session is started in which the clock then passes the maximum duration and "Anna" submits again
- **THEN** all four submits are 200 and stored, and the teacher's streams receive no `answer-saved` for them

#### Scenario: live-lesson/R5-S5 The event of a Russian answer holds ids only
- **GIVEN** an active session of teacher "Мария Петрова" on the lesson "Падежи и склонения" with the student "Анна Иванова" and an open teacher stream
- **WHEN** "Анна Иванова" submits the answer "родительный" to a text item
- **THEN** the stream receives `answer-saved` with exactly `studentId` and `itemId` and the whole event text contains neither "Анна Иванова" nor "родительный"

#### Scenario: live-lesson/R5-S6 A new session after an ended one is announced
- **GIVEN** teacher A with the student "Anna", an ended session of teacher A on the lesson in which "Anna" took part, a new active session on the same lesson with "Anna" and an open teacher stream of the new session
- **WHEN** "Anna" submits an answer to an item of the lesson
- **THEN** the new session's teacher stream receives exactly one `answer-saved` with the ids of "Anna" and the item

#### Scenario: live-lesson/R5-S7 A rolled-back submit sends nothing
- **GIVEN** an active session of teacher A with the student "Anna", an open teacher stream and a gap-fill item of the lesson
- **WHEN** "Anna"'s submit runs inside a transaction that is rolled back after the submit returned, and then "Anna" submits again normally
- **THEN** no answer of the rolled-back submit is stored, the teacher's stream receives no `answer-saved` for it, and it receives exactly one `answer-saved` for the committed submit

### Requirement: R6 Streams close when access ends, are capped per user and start from the current state
Each tick SHALL send `ended` then close a stream whose session is deleted, ended or expired (checked after user, version and HTTP session, before participant), and just close one whose user is deactivated, version changed, HTTP session gone or participant removed. Max 5 streams per user, checked after access; a sixth is 429 `RATE_LIMITED`. A slot frees within two heartbeats of a client close. Reconnects start with `state`. Shutdown SHALL close all streams, no `ended`, before the graceful wait.

#### Scenario: live-lesson/R6-S1 A deactivated user's streams close at the next tick
- **GIVEN** a teacher A with an open stream on an active session with the students "Anna" and "Boris", each with an open student stream
- **WHEN** the admin deactivates teacher A
- **THEN** within one heartbeat teacher A's stream is closed with no further event, and the streams of "Anna" and "Boris" are closed too because their participant rows are gone, with no `ended` event on any of them

#### Scenario: live-lesson/R6-S2 A password change elsewhere closes the stream
- **GIVEN** a logged-in teacher A with an open stream on an active session, and a second login of teacher A
- **WHEN** the password of teacher A is changed from the second login, so that `session_version` increases
- **THEN** within one heartbeat the stream opened with the first login is closed with no further event, and a new stream opened with the first login's session is 401 `UNAUTHENTICATED`

#### Scenario: live-lesson/R6-S3 Logging out closes the stream without a late error body
- **GIVEN** a logged-in teacher A with an open stream on an active session
- **WHEN** teacher A logs out
- **THEN** within one heartbeat the stream is closed by the server, the bytes read from it after the first `state` hold only keepalive comments and no JSON, no `UNAUTHENTICATED` and no error body

#### Scenario: live-lesson/R6-S4 An expired HTTP session closes the stream
- **GIVEN** a logged-in student "Анна" with an open student stream, and the HTTP session of "Анна" removed from the session store as an idle expiry does
- **WHEN** one heartbeat passes
- **THEN** the stream is closed with no further event and no error body

#### Scenario: live-lesson/R6-S5 A participant removed from the lesson loses the stream, the session goes on
- **GIVEN** an active session of teacher A with the students "Anna" and "Борис", an open stream of each and an open teacher stream
- **WHEN** teacher A closes the lesson for "Борис"
- **THEN** within one heartbeat the stream of "Борис" is closed with no further event, the streams of "Anna" and teacher A stay open and still receive keepalives, and "Борис" opening the student stream is 404 `NOT_FOUND`

#### Scenario: live-lesson/R6-S6 An expired or deleted session sends ended and closes the streams
- **GIVEN** teacher A with an active session started at T with the student "Anna" and open streams of both, `teachdash.live.max-duration` of 12 hours, and teacher B with an active session with the student "Борис", an open teacher stream and an open stream of "Борис", whose lesson is then deleted
- **WHEN** the clock reaches T plus 12 hours and a heartbeat passes, and teacher B deletes the lesson and a heartbeat passes
- **THEN** both streams of teacher A's session receive `ended` whose data is exactly `sessionId` and `endedAt` and are closed, teacher B's stream and "Борис"'s stream receive `ended` with the same two fields and are closed (the student's participant row is gone with the lesson, yet `ended` comes first), and a new stream request on each of the two sessions is 404 `NOT_FOUND`

#### Scenario: live-lesson/R6-S7 At most five streams per user, the sixth is 429
- **GIVEN** a logged-in teacher A with five open streams on an active session, a logged-in teacher B with one open stream, and the heartbeat of the test profile
- **WHEN** teacher A opens a sixth stream with `Accept: text/event-stream`, then closes one of the five, then polls opening a stream until it is 200 within three heartbeats, and teacher B opens a second stream, and teacher A, at five streams again, opens the stream of an unknown session id
- **THEN** the sixth is 429 with `Content-Type` `application/problem+json`, code `RATE_LIMITED`, no `errors` property and a `Retry-After` equal to the heartbeat in whole seconds, the next is 200 with a first `state` event, teacher B's second is 200, teacher A's request for the unknown id is 404 `NOT_FOUND`, not 429, and a student "Анна" with five streams gets 429 on the sixth in the same way

#### Scenario: live-lesson/R6-S8 A reconnect starts with the current state and replays nothing
- **GIVEN** an active session of teacher A with the student "Anna" and an open teacher stream that is then closed by the client, and "Anna" has saved an answer while no stream was open
- **WHEN** teacher A opens the stream again
- **THEN** the first event is `state` with the session id, the lesson id and `endedAt` null, the missed `answer-saved` is not sent, and a second reconnect gives the same single `state`

#### Scenario: live-lesson/R6-S9 A session that was ended while the stream connected still sends ended
- **GIVEN** an active session of teacher A with the student "Anna", an open teacher stream and an open stream of "Anna", whose `ended_at` is then set directly in the database with no event published, as when `end` commits between the access check and the registration of a stream
- **WHEN** one heartbeat passes
- **THEN** both streams receive `ended` whose data is exactly `sessionId` and `endedAt` (the stored end time) and are closed by the server

#### Scenario: live-lesson/R6-S10 A shutdown completes the open streams at once
- **GIVEN** an application context of its own with an active session of teacher A with the student "Anna", an open teacher stream and an open stream of "Anna"
- **WHEN** the application context is closed
- **THEN** both streams are closed by the server with no further event within one heartbeat of the close starting, and the close finishes in less than half of `spring.lifecycle.timeout-per-shutdown-phase`, so the graceful shutdown does not wait for the streams
