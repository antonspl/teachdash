## ADDED Requirements

### Requirement: R13 A student sends the draft of an unsent answer
`PUT /api/student/live-session/drafts/{itemId}` with `{"answer": <any JSON>}` SHALL keep the draft of an answerable item of the lesson of the caller's active session in memory only (never in the database, logs, traces or metrics; a restart loses it) and return 204. Checks in order: body over 8 KiB 413, session, participant or item 404 (one identical), more than 60 requests a minute 429, not a JSON object 400. At most 50 drafts per student; a new item beyond that replaces the oldest.

#### Scenario: live-lesson/R13-S1 A draft is kept as sent, with Cyrillic text, and a newer one replaces it
- **GIVEN** an active session of the teacher "Мария Петрова" on the lesson "Падежи и склонения" with the student "Анна Иванова", a text item and a gap-fill item of the lesson, and the clock fixed
- **WHEN** "Анна Иванова" sends `{"answer": "родительный падеж"}` for the text item, then `{"answer": ["в", "на"]}` for the gap-fill item (a body that does not match the item type), then `{}` for a third send to the text item, and after each send the teacher reads her drafts through `live-lesson` R14
- **THEN** each send answers 204 with an empty body; after the first the teacher reads one draft with `answer` exactly "родительный падеж", after the second two drafts, the gap-fill one with `answer` exactly `["в", "на"]`, and after the third the text item's draft has `answer` null, no draft is doubled, and `updatedAt` is the fixed clock value

#### Scenario: live-lesson/R13-S2 A draft is never stored and never logged
- **GIVEN** an active session of teacher A with the student "Анна Иванова" and a text item, and the application log captured
- **WHEN** "Анна Иванова" sends the draft `{"answer": "секретный черновик"}`, then a refused one with that text (an oversized body, an unknown item and a body that is not an object)
- **THEN** the sends answer 204, 413, 404 and 400, no row of any table (including `answers`) and no column holds "секретный черновик", and the captured log contains neither "секретный черновик" nor the student's name

#### Scenario: live-lesson/R13-S3 Every miss is one identical 404
- **GIVEN** a student "Boris" with an active session on the lesson "Past simple" holding a gap-fill item, a theory item, and a second lesson of the same teacher with a gap-fill item; a student "Anna" with a session of another teacher; a student "Вера" in no session; and a student "Глеб" with a session on a lesson holding the item "Ended", which session is then ended
- **WHEN** "Глеб" sends a draft for the item of his ended session, "Вера" sends one for an item of her lesson, "Anna" sends one for the item of the session of "Boris", "Boris" sends one (in a running session) for the theory item, for the item of the second lesson, for an unknown item and for the item "not-a-uuid"
- **THEN** all seven responses are 404 with code `NOT_FOUND`, no `errors` property and equal bodies, and no draft is kept for any of them

#### Scenario: live-lesson/R13-S4 The size limit is 8 KiB and is checked first
- **GIVEN** an active session of teacher A with the student "Anna", a text item and a gap-fill item
- **WHEN** "Anna" sends a body of exactly 8192 bytes whose `answer` is a string, a body of 8193 bytes, a body of 20000 bytes to an unknown item and a body of 20000 bytes in a broken JSON to the text item
- **THEN** the first answers 204 and the draft is read back whole, the other three answer 413 with code `FILE_TOO_LARGE` (the unknown item and the broken JSON do not change that), the 8193-byte body is not kept, and the first draft is unchanged

#### Scenario: live-lesson/R13-S5 A body that is not a JSON object is a validation error
- **GIVEN** an active session of teacher A with the student "Anna", a text item, a draft already kept for it, and an unknown item id
- **WHEN** "Anna" sends the broken JSON `{"answer":`, the JSON with trailing tokens `{"answer":"a"} xyz`, an empty body, the JSON `null`, the JSON `["a"]` and the JSON `"a"` to the text item, and the broken JSON to the unknown item
- **THEN** the first six answer 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "answer", code: "INVALID_FORMAT"}]`, the seventh answers 404 `NOT_FOUND`, and the kept draft is unchanged

#### Scenario: live-lesson/R13-S6 The 61st request in a minute is refused with Retry-After
- **GIVEN** an active session of teacher A with the students "Anna" and "Boris" and a text item, the clock fixed, and the limit of 60 a minute
- **WHEN** "Anna" sends 60 drafts, then a 61st, then an unknown item, then the clock is advanced by 20 s and she sends another, then the clock is advanced to 60 s after the first send and she sends again, while "Boris" sends one after the 61st
- **THEN** the first 60 answer 204, the 61st answers 429 with code `RATE_LIMITED` and a `Retry-After` of whole seconds between 1 and 60 (here 60), the unknown item still answers 404 (not 429), the send after 20 s answers 429 with `Retry-After` 40, the send after the window answers 204, "Boris"'s send answers 204, and the refused sends changed no draft

#### Scenario: live-lesson/R13-S7 A student keeps at most 50 drafts and the oldest is replaced
- **GIVEN** an active session of teacher A with the student "Anna" and 51 text items in the lesson, an open stream of teacher A, and the clock advanced by 1 s after each send
- **WHEN** "Anna" sends one draft for each of the 51 items in order, the teacher reads her drafts, and "Anna" then sends a new draft for the second item
- **THEN** all sends answer 204, the teacher's read holds 50 drafts and not the one of the first item, the teacher's stream received `draft-changed` for the first item when the 51st draft was kept, the second item's draft is replaced in place (still 50 drafts) and no draft of another student changed

#### Scenario: live-lesson/R13-S8 Only an active student sends, and the CSRF token is required
- **GIVEN** an active session of teacher A with the student "Anna" and a text item, a logged-in admin, a logged-in teacher A, a logged-in student "Anna" who is then deactivated, a client with a CSRF cookie and no session, and a logged-in student "Boris" of the session
- **WHEN** the admin, teacher A, the deactivated "Anna" and the client each send a draft with an id that is "not-a-uuid", and "Boris" sends a valid draft without a CSRF token
- **THEN** the admin's and the teacher's responses are 403 with code `FORBIDDEN` (the role is checked before the id), the deactivated student's and the client's are 401 with code `UNAUTHENTICATED`, "Boris"'s is 403 with code `CSRF_INVALID`, and no draft is kept

### Requirement: R14 The teacher reads drafts, and a change is announced, throttled and dropped by rule
`GET /api/teacher/live-sessions/{id}/drafts?studentId=` SHALL return 200 `[{itemId, answer, updatedAt}]` for a participant of the teacher's session. A change sends `draft-changed {studentId, itemId}` to the teacher's streams at most once per student and item per second, a drop at once. A draft is dropped, with `draft-changed`, on submit, a restart or reset that deleted an answer, the delete of its item or part, removal and 30 min idle; silently at end or expiry. Students never get drafts.

#### Scenario: live-lesson/R14-S1 The teacher reads the drafts of one student, newest first, and an empty list
- **GIVEN** an active session of the teacher "Мария Петрова" with the students "Анна Иванова" and "Boris", three text items, drafts of "Анна Иванова" for the first item (sent at 10:00:00), the second and the third (both sent at 10:00:05) with the text "дательный падеж" in the third, and no draft of "Boris"
- **WHEN** the teacher reads the drafts of "Анна Иванова" and of "Boris"
- **THEN** both are 200 with `Cache-Control: no-store`; the first is a list of three entries with exactly `itemId`, `answer` and `updatedAt`, ordered by `updatedAt` descending and, for equal times, by `itemId`, with the third item's `answer` exactly "дательный падеж", and the second is `[]`

#### Scenario: live-lesson/R14-S2 Every miss on the read is one identical 404
- **GIVEN** teacher A with an active session with the student "Anna" and a draft of hers, a student "Борис" of teacher A who is not in the session, a teacher B with a session and a student "Вера", an ended session of teacher A and one past the maximum duration
- **WHEN** teacher A reads the drafts of the session of teacher B, of an unknown session id, of the id "not-a-uuid", of the ended session, of the expired session, and of the own session with the `studentId` of "Борис", of "Вера", of an unknown student id and of "not-a-uuid"
- **THEN** all nine responses are 404 with code `NOT_FOUND`, no `errors` property and equal bodies, none contains "Борис", "Вера" or the draft text

#### Scenario: live-lesson/R14-S3 A missing studentId, the roles and the session are checked in order
- **GIVEN** a logged-in admin, a logged-in student "Anna" of the session, a logged-in teacher A who owns an active session, a teacher A2 deactivated afterwards, and a client with no session
- **WHEN** the admin and the student read the drafts of the id "not-a-uuid", the deactivated teacher and the client read the drafts of the session, and teacher A reads them without `studentId`, with a blank `studentId` (`?studentId=`), and with the id of "Anna"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, the two reads without a usable `studentId` (missing, blank) are 400 with code `VALIDATION_FAILED` and `errors` with code `REQUIRED` at `studentId`, and the last is 200

#### Scenario: live-lesson/R14-S4 A change reaches only the streams of the session's teacher, as ids
- **GIVEN** an active session of teacher "Мария Петрова" with the students "Анна Иванова" and "Boris", open streams of the teacher (two tabs), "Анна Иванова" and "Boris", a teacher B with an active session and a stream, a student "Вера" of teacher B with a stream, and an admin whose stream request is refused
- **WHEN** "Анна Иванова" sends the draft "дательный падеж" for a text item
- **THEN** both streams of the teacher receive one `draft-changed` whose data is exactly `studentId` of "Анна Иванова" and `itemId`, the whole event text contains neither the draft text nor the name, and the streams of "Анна Иванова", "Boris", teacher B and "Вера" receive nothing, only keepalive comments

#### Scenario: live-lesson/R14-S5 Changes inside one second are sent once, at the end of it
- **GIVEN** an active session of teacher A with the students "Anna" and "Boris" and two text items, an open stream of teacher A, the clock fixed, and the first send of "Anna" for the first item already announced
- **WHEN** "Anna" sends three more drafts for the first item within the same second and one for the second item, the drain runs while the clock is still inside the second, then the clock is advanced to the end of that second and the drain runs again, and "Boris" sends a draft for the first item in the same second
- **THEN** at the first run the stream has received only the `draft-changed` for the second item of "Anna" and the one of "Boris" (each first change is sent at once), after the second run it has received exactly one more `draft-changed` for the first item of "Anna", the read shows the last of the four texts, and no further event arrives for them

#### Scenario: live-lesson/R14-S6 A submit, a restart and a reset drop the draft, a verdict does not
- **GIVEN** an active session of teacher A on a lesson with the student "Anna", four text items each with a draft of "Anna", stored answers of "Anna" to the second, third and fourth items, the clock fixed, a second change sent for the first item within the same second (pending), and an open stream of teacher A opened after these sends
- **WHEN** "Anna" submits the first item through `answers` R2, restarts the second through `answers` R15, teacher A resets the third through `answers` R16, and sets a verdict and a comment on the answer of the fourth item, then the clock is advanced by 5 s and the drain runs
- **THEN** the stream receives one `draft-changed` for each of the first three items at once, outside the throttle, and no other event after the drain (the pending change of the first never arrives, the verdict and the comment send none), the teacher's read holds only the fourth draft with its text unchanged

#### Scenario: live-lesson/R14-S7 The end of the session drops the drafts without events
- **GIVEN** an active session of teacher A with the students "Anna" and "Boris", drafts of both for a text item, an open stream of teacher A, and a second teacher B with a session, a draft and a stream
- **WHEN** teacher A ends the session
- **THEN** the stream of teacher A receives `ended` and no `draft-changed` and is closed, a read of the ended session is 404, the `LiveDraftStore` holds no draft of that session, and teacher B's draft and stream are unaffected

#### Scenario: live-lesson/R14-S8 A removed participant is dropped by the next tick, an expired session silently
- **GIVEN** an active session of teacher A with the students "Anna" and "Boris" with drafts for a text item, and an open stream of teacher A
- **WHEN** "Boris" is removed from the session by closing his lesson access, a heartbeat tick passes, then the clock is advanced past `teachdash.live.max-duration` and a heartbeat tick passes again
- **THEN** the read of "Boris" is 404 already before the first tick; after it teacher A's stream has received one `draft-changed` with the ids of "Boris" and the item, and "Anna"'s draft remains; after the second tick the stream has received `ended` and no `draft-changed` for "Anna", the `LiveDraftStore` holds no draft of the session, and a new draft of "Anna" is refused with 404

#### Scenario: live-lesson/R14-S9 A draft unchanged for 30 minutes is dropped
- **GIVEN** an active session of teacher A with the student "Anna", drafts for the first and the second item sent at the same time, an open stream of teacher A and the clock fixed
- **WHEN** the clock is advanced by 20 min, "Anna" sends a new draft for the second item, the clock is advanced by 11 min and a heartbeat tick passes, then the clock is advanced by 20 min and a heartbeat tick passes again
- **THEN** after the first tick the stream has received one `draft-changed` for the first item and the read holds only the second draft with the new text; after the second tick the stream has received one more `draft-changed`, for the second item, and the read is `[]`

#### Scenario: live-lesson/R14-S10 A restart or a reset that deletes no answer keeps the draft
- **GIVEN** an active session of teacher A with the student "Anna", two text items each with a draft of "Anna" and no stored answer, and an open stream of teacher A opened after the sends
- **WHEN** "Anna" restarts the first item through `answers` R15 and the lesson through R15, and teacher A resets the second item and the lesson through `answers` R16
- **THEN** all four responses are 204, the teacher's read holds both drafts unchanged, and the stream has received no `draft-changed`

#### Scenario: live-lesson/R14-S11 The delete of an item, alone or with its part, drops its draft
- **GIVEN** an active session of teacher A with the student "Anna" and a lesson of three text items, the first the only item of its part and the second and the third in another part, drafts of "Anna" for all three items, and an open stream of teacher A opened after the sends
- **WHEN** teacher A deletes the second item through `items` R7, and then the part of the first item through `parts` R5
- **THEN** both deletes are 204; the stream has received exactly one `draft-changed` with the ids of "Anna" and the second item and exactly one with the ids of "Anna" and the first item, at once and in that order, and no other `draft-changed`; the teacher's read of the drafts of "Anna" holds only the third item's draft, with its text unchanged
