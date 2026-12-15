## MODIFIED Requirements

### Requirement: R6 Streams close when access ends, are capped per user and start from the current state
Each tick SHALL send `ended` then close a stream whose session is deleted, ended or expired (checked after user, version and HTTP session, before participant), and just close one whose user is deactivated, version changed, HTTP session gone or participant removed. Max 5 streams per user, checked after access; a sixth is 429 `RATE_LIMITED`. A slot frees within two heartbeats of a client close. Reconnects start with `state`. Shutdown SHALL close all streams, no `ended`, before the graceful wait. An event announced after the hub stopped SHALL be dropped without an error.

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

#### Scenario: live-lesson/R6-S11 An event committed after shutdown began is dropped without an error log
- **GIVEN** the application is shutting down and the hub has stopped, its streams already completed as in R6-S10, and, as a second case, a hub whose scheduler is shut down while the stopped flag is still false (the window inside `stop()`)
- **WHEN** a submit, a follow-state change or a lesson content deletion commits and `LiveEventListener` announces its event
- **THEN** the announcing call completes normally, so nothing reaches Spring's after-commit error handling, and nothing is logged at WARN or ERROR anywhere
