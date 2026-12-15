# Proposal

## Clarifications

Issue #589 (`live-drafts`). Questions asked and the answers, in the order given. Answers 1 to 6 (E1 to E6) are the issue's own text, the engineer's decisions. Answers 7 to 16 (D1 to D10) are marked "decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research".

1. Q: What does a student send and what does the server keep (E1)? A: `PUT /api/student/live-session/drafts/{itemId}` answers 204; the body is the same JSON as the `answers` R2 body and is not checked against the item type. The draft lives in memory only (`LiveDraftStore` next to `LiveEventHub`), never in the database, logs, traces or metrics; a restart loses drafts. 404 `NOT_FOUND`, identical for no session, ended session, not a participant, item not in the session's lesson or not answerable. 413 `FILE_TOO_LARGE` over 8 KiB (`teachdash.live.max-draft-bytes`), read as `answers` R2 (at most one byte over is buffered). Not JSON: 400 `VALIDATION_FAILED`. 60 drafts a minute per student (`teachdash.live.draft-rate`), the 61st is 429 `RATE_LIMITED` with `Retry-After`. At most 50 drafts per student; a new item beyond that replaces the oldest. 30 min without update drops a draft. [engineer, via the issue]
2. Q: What does the teacher get (E2)? A: Event `draft-changed {studentId, itemId}` (ids only) to the teacher's streams of that session, at most one per student and item per second; a change inside the second is sent at the end of it. `GET /api/teacher/live-sessions/{id}/drafts?studentId=` answers 200 `[{itemId, answer, updatedAt}]`, `[]` if none, `Cache-Control: no-store`; a missing `studentId` is 400 `VALIDATION_FAILED` `REQUIRED`; an unknown session, a foreign or malformed id and a `studentId` that is not a participant give one identical 404. Students never receive drafts. [engineer, via the issue]
3. Q: When is a draft dropped (E3)? A: With a `draft-changed`, on submit (`answer-saved`), restart or reset (#588), participant removal, and session end or expiry. [engineer, via the issue]
4. Q: Which auth (E4)? A: As `course-assignment` R1: admin and teacher on the student endpoint, admin and student on the teacher endpoint get 403 `FORBIDDEN`; a deactivated user or no session 401 `UNAUTHENTICATED`; a PUT without the CSRF token 403 `CSRF_INVALID`; the role check comes before the id validation. [engineer, via the issue]
5. Q: Who may receive a draft (E5)? A: Only the teacher of the session; a student of another teacher, a teacher who does not own the session and an admin get nothing. A draft is never shared by link. [engineer, via the issue]
6. Q: Which scenarios and data (E6)? A: Cyrillic text in one scenario of R13 and one of R14; one scenario reads the captured log and finds no draft text; no migration. About 16 scenarios. [engineer, via the issue]
7. Q: Do a verdict or a comment change drop the draft (D1)? A: No. A teacher's reset and a student's restart drop it, a verdict or comment does not (the issue lists only submit, restart and reset). A verdict and a comment also publish `AnswerUpdated`, as a reset does, so the reset path publishes one more after-commit event, `AnswerReset`, that the draft store listens to; submit and the student's restart come through `AnswerSaved`. R14-S6 has a scenario that a verdict keeps the draft. Undo: listen to `AnswerUpdated` and drop on every teacher change. [decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research]
8. Q: How are participant removal and session expiry dropped (D2)? A: Neither has an event (removal is an FK cascade from `lesson_access`, expiry is time). Drafts of a session that ended or expired, or of a student who is no longer a participant, are dropped by a sweep on the hub's heartbeat tick, with `draft-changed`, so by the next tick. The teacher's GET answers 404 for a non-participant at once. A session end through `LiveSessionEnded` drops at once, after commit. Undo: hook the lesson-access writers. [decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research]
9. Q: How does the throttle work (D3)? A: The first change of a student and item is sent at once; a later change within one second of the last send is sent once at the end of that second, by a short fixed-delay drain task on the hub's scheduler driven by the injected `Clock` (tests advance the `MutableClock` and call the drain; no fixed sleeps). A drop sends `draft-changed` at once, outside the throttle, and clears a pending change, so no late event follows a drop. The 30 min idle drop runs in the same drain or tick. [decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research]
10. Q: Where are drafts kept and what does the hub change (D4)? A: Keyed by session, then student, then item. Only ids in any log line. A new hub publish method sends `draft-changed`; see design.md for the open PR #723 and #720. [decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research]
11. Q: What is the body (D5)? A: `{"answer": <any JSON>}`; the `answer` value is stored as sent (a missing property is stored as null) and read back as `answer`. A body that is not JSON (broken JSON, trailing tokens, empty body) or JSON that is not an object is 400 `VALIDATION_FAILED` with `errors` `[{field: "answer", code: "INVALID_FORMAT"}]`, as the issue says; `answers` R2 uses `MALFORMED_REQUEST` for broken JSON, the issue chose `VALIDATION_FAILED` and this change follows the issue. `AnswerRequestBody` gets an overload with a max byte count. Undo: use `MALFORMED_REQUEST`. [decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research]
12. Q: In which order are the PUT checks run (D6)? A: Role and CSRF (filter chain), 413, 404, 429, 400. The rate check comes after the 404 so a 429 never reveals session membership; every request that passes the 404 counts. [decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research]
13. Q: A malformed `studentId` on the GET (D7)? A: The same identical 404; it is read as a string. [decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research]
14. Q: How is the rate limit counted (D8)? A: A fixed window of one minute per student, `teachdash.live.draft-rate` = 60; `Retry-After` is the whole seconds to the window end, 1 to 60. An in-house limiter with the injected `Clock` and a bounded map; no new dependency. Undo: a sliding window. [decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research]
15. Q: What does the cap of 50 do (D9)? A: A new item beyond 50 replaces the draft with the oldest `updatedAt` and sends `draft-changed` for the dropped item. [decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research]
16. Q: In which order does the GET list the drafts (D10)? A: By `updatedAt` descending, ties by `itemId`, so tests have a stable order. [decided by the main agent on the engineer's delegation (unattended run), option easiest to undo, after research]

Research: two angles, run in the clarify step (`.agents/reports/live-drafts/clarify.md`). (1) Hub, events, drop hooks, throttle and clock: the hub publishes through `publish(sessionId, Audience.TEACHERS, type, payload)` with ids-only records and an after-commit `LiveEventListener`; the clock is injected and presence is checked lazily on the heartbeat tick, which tests drive with a `MutableClock`; `AnswerSaved` comes from submit and the student's restart, a teacher's reset publishes `AnswerUpdated` like a verdict and a comment (so it cannot be told apart), `LiveSessionEnded` comes at session end, removal and expiry have no event. (2) HTTP: `AnswerRequestBody.read` has a hard-coded 64 KiB and reads one byte more; no rate limiter fits a per-student limit (`LoginEmailLimiter` is closest), `ApiException.rateLimited(seconds)` sets `Retry-After`; the item check is `findItemInLesson` with `ItemType::answerable`; a missing `@RequestParam` gives 400 `REQUIRED` by itself; `LogCapture` and `AnswersLogTest` are the precedent for the log scenario.

## Why

A teacher who follows a live lesson (#587) sees what a student has submitted, but not what the student is typing. The student's client sends the unsent draft, and the teacher's client reads it when `draft-changed` arrives, so the teacher can help before the answer is sent. Drafts are not answers: they are kept in memory only and are dropped on submit, restart, reset, removal, end, expiry and after 30 min.

## What Changes

- `PUT /api/student/live-session/drafts/{itemId}` keeps a student's draft in memory (`live-lesson` R13): 204, 413, 404, 429, 400, at most 50 drafts per student.
- `GET /api/teacher/live-sessions/{id}/drafts?studentId=` returns the drafts of one participant; `draft-changed {studentId, itemId}` goes to the session teacher's streams at most once a second per student and item; drop rules (`live-lesson` R14).
- New `LiveDraftStore`, a draft rate limiter, a `draft-changed` publish method on the hub, a sweep and drain on the hub's tick, an `AnswerReset` after-commit event, new properties `teachdash.live.max-draft-bytes` (8192) and `teachdash.live.draft-rate` (60).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `live-lesson`: ADDED R13 (a student sends a draft) and R14 (the teacher reads drafts, `draft-changed`, dropping rules). R1 to R12 are unchanged, in particular R6 and R8 (open PRs #720 and #723 change them).

## Impact

- Backend only: `com.teachdash.live` (store, limiter, two endpoints, hub method, listener methods, properties), `com.teachdash.answers.domain` (`AnswerReset` published by the reset service), `AnswerRequestBody` (an overload). No migration, no frontend, no new dependency.

## Out of scope

- The frontend (the student client that sends drafts, the teacher's view): a separate issue.
- Drafts in a database, a draft of a student with no session, a draft shown to a student or shared by link.
- The merge fixes of open PRs #720 and #723 and the stopped-scheduler guard (see design.md).
- A hook in the lesson-access writers for removal (D2).
