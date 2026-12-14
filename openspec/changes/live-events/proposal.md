# Proposal

This change is stacked on #444 `live-session` (PR #668, not merged yet): the branch `live-events` starts at 261f6943 and the PR to `main` shows the #444 commits until #668 is merged. The phase range of this change starts at 261f6943.

## Clarifications

Issue #445 (`live-events`). Questions asked and the answers, in the order given. Answer 1 is the issue's own text; answers 2 to 13 (D1 to D12) and 14 to 18 (D13 to D17, the critic's findings F1 to F7 and its Q1) are marked "decided by the main agent on the engineer's delegation" (unattended run, the option easiest to undo).

1. Q: What is the scope and the reserved R range? A: Backend only, one layer. Two stream endpoints, both `GET`, `Content-Type: text/event-stream`, `Cache-Control: no-store`: `/api/teacher/live-sessions/{id}/events` for the owning teacher and `/api/student/live-session/events` for a participant of the caller's active session; anyone else gets the same 404 `NOT_FOUND` as an unknown session (an ended session counts as unknown). Events are small JSON hints with ids only (constitution sections 5 and 8): `state` first, `answer-saved {studentId, itemId}` (teacher streams only), `ended`; a `:keepalive` comment every 20 s. The first event on every connect is `state {sessionId, lessonId, endedAt}`, there is no replay and `Last-Event-ID` is ignored. `answer-saved` is published by `AnswerService.submit` through `ApplicationEventPublisher` and delivered by a `@TransactionalEventListener(AFTER_COMMIT)`. Streams close at each heartbeat tick on deactivation, a changed `session_version`, a gone HTTP session, a removed participant or an ended or expired session; at most 5 streams per user, the sixth 429 `RATE_LIMITED`. `live-lesson` ADDED R4 (who may open, headers, `state`, keepalive, `ended`), R5 (`answer-saved`), R6 (closing, cap, reconnect). A `LiveEventHub` interface with an in-process implementation, `SseEmitter` with a timeout above the session length, `SecurityConfig` permitting `DispatcherType.ASYNC`. Out of scope in the issue: the Caddy route (#551), follow (#446), presence (#447), a LISTEN/NOTIFY hub for several instances. [engineer, via the issue]
2. Q: Which base does the branch have (D1)? A: Stacked on `live-session` at 261f6943, following the engineer's "from main where possible, stack otherwise"; rebase on `main` once #668 is merged. Undo: wait for #668 and branch from `main`. [decided by the main agent on the engineer's delegation, D1]
3. Q: What exactly does the ASYNC permit allow (D2)? A: The first rule of `SecurityConfig` is `dispatcherTypeMatchers(DispatcherType.ASYNC).permitAll()`, as the issue says. It permits only the container's ASYNC dispatch of a request that was already authorised when it started; a REQUEST dispatch keeps every role and permit rule. R4-S7 shows that a request with no session and one from a deactivated teacher, both with `Accept: text/event-stream` while another stream is open, still get 401 `UNAUTHENTICATED` on both endpoints, and another shows that logging out with a stream open closes the stream at the next tick with no late error body. Undo: no ASYNC rule and tolerate the late error on the dispatch. [decided by the main agent on the engineer's delegation, D2]
4. Q: Where do the access, cap and not-found checks run (D3)? A: Before the `SseEmitter` is created, throwing `ApiException`, so the answer is a normal problem body; the mappings have no `produces`, so `Accept: text/event-stream` still gets `application/problem+json` for 404, 429 and 401. Undo: create the emitter first and complete it with an error event. [decided by the main agent on the engineer's delegation, D3]
5. Q: What does the error handler do on a started stream (D4)? A: `ApiExceptionHandler.handleUnexpected` returns no body when the response is committed or the client disconnected (`DisconnectedClientHelper`); logged at debug, ids only, no stack. `LastResortErrorFilter` already rethrows when committed. Undo: let the handler write the body. [decided by the main agent on the engineer's delegation, D4]
6. Q: What happens to the emitter when a write fails (D5)? A: The hub drops the emitter and calls `complete()`, catching every exception. Undo: `completeWithError`. [decided by the main agent on the engineer's delegation, D5]
7. Q: Who sends `ended` (D6)? A: `LiveSessionService.end` publishes it after commit; the tick sends it for an expired, deleted or ended session (D13, D14); an authorised stream gets `ended` then closes. A revoked user or a removed participant is closed with nothing more. Deactivating a teacher does not end the session (#444 D11), so there the tick closes the teacher's stream and, because the participants are gone, the students' streams, without `ended`. Undo: send `ended` to every closed stream. [decided by the main agent on the engineer's delegation, D6]
8. Q: Which `Retry-After` has the 429 (D7)? A: The heartbeat in whole seconds (20). Undo: a fixed 60. [decided by the main agent on the engineer's delegation, D7]
9. Q: Which properties (D8)? A: `teachdash.live.heartbeat` (20s; keepalive and checks) and `teachdash.live.max-streams-per-user` (5) in `application.properties`; a short heartbeat in `application-test.properties`. Undo: constants. [decided by the main agent on the engineer's delegation, D8]
10. Q: Which emitter timeout (D9)? A: `teachdash.live.max-duration` plus one heartbeat, with `onTimeout` completing the emitter. Undo: no timeout. [decided by the main agent on the engineer's delegation, D9]
11. Q: What does the cap count (D10)? A: Open streams of one user across both endpoints; the slot is reserved atomically in the hub before the emitter is created and freed on completion, timeout or error. Undo: count in the controller. [decided by the main agent on the engineer's delegation, D10]
12. Q: Which hub and executor (D11)? A: An in-process `LiveEventHub` in `live/domain` with a dedicated Spring `ThreadPoolTaskScheduler` (no new dependency) for the writes and the tick; the AFTER_COMMIT listener only hands the event over, and the participant lookup for `answer-saved` runs on the hub executor with a new query (the active session where the student is a participant on the lesson). Undo: write on the committing thread. [decided by the main agent on the engineer's delegation, D11]
13. Q: When is `state` sent (D12)? A: Before the controller returns, on the request thread, so the stream never opens without its first event. Undo: send it from the hub executor. [decided by the main agent on the engineer's delegation, D12]
14. Q: In what order does the tick check, and what about a student of a deleted session (F1, D13)? A: The tick checks the live session before the participant row: a deleted, ended or expired session gives `ended` then close on teacher and student streams, because a deleted session also removes the participant rows by cascade. A deactivation removes the participants but keeps the session, so there the streams close with no `ended`. R6-S6 gets a student stream on a deleted session. Undo: no order between the checks. [decided by the main agent on the engineer's delegation, D13]
15. Q: Does the tick treat an explicitly ended session like an expired one (F2 and the critic's Q1, D14)? A: Yes: a session with `ended_at` set gets `ended` then close, so a stream that connected while `end` committed (and missed the published event) still gets `ended`. New scenario R6-S9. Undo: accept the loss until the emitter timeout. [decided by the main agent on the engineer's delegation, D14]
16. Q: What is the payload of `ended` (F3, D15)? A: `{sessionId, endedAt}`, ids and the timestamp only, asserted in the Thens of R4-S4, R6-S6 and R6-S9. Undo: no data. [decided by the main agent on the engineer's delegation, D15]
17. Q: When is a stream slot freed (F4, D16)? A: When the server sees the stream end (completion, error or timeout callback); a close by the client is seen at a keepalive write, at most two heartbeats later (the first write to a closed socket can succeed). R6 says "within two heartbeats" and R6-S7 polls until 200 within three heartbeats. Undo: promise an immediate release. [decided by the main agent on the engineer's delegation, D16]
18. Q: Who publishes `ended`, and what do the scenarios and tasks say (F5 to F7, D17)? A: `ended` is published only by the `end` call that set `ended_at` (R2 `end` stays idempotent), so a second end sends nothing; R4-S4 no longer asserts that, R4-S8 is removed and R4-S7 is the one 401 scenario (with teacher A's open stream unaffected) (the ASYNC permit stays in R4's design text and design 8), the check order is role, id, access (404), then the cap (429), and R6-S7 shows an at-cap user opening an unknown session gets 404; tasks 1.1 says R5-S4 also advances the clock. Undo: not applicable (spec wording). [decided by the main agent on the engineer's delegation, D17]
19. Q: In R4-S7, is "a logged-in teacher A who is then deactivated" the same teacher whose open stream must stay open (pass 1, D18)? A: No: the test uses a separate teacher who is deactivated, and teacher A stays active with the open stream, because deactivating teacher A would close that stream at the next tick (R6-S1). The scenario's checks are unchanged. Undo: reword R4-S7 to name a second teacher, or drop the open-stream THEN. [decided by the main agent on the engineer's delegation, D18]

Research: two `researcher` angles, done before the proposal (`.agents/reports/live-events/clarify.md`).

- Codebase map: no live publishing exists; `TeacherDeactivated` is the only `ApplicationEventPublisher` use; no `SseEmitter`, `TransactionalEventListener` or task executor yet; `@EnableScheduling` exists; expiry is computed on read (`ended_at is null and started_at > now - max-duration`); `SessionRevocationFilter` invalidates for an inactive user but a version mismatch only clears the context, so the tick checks the version, the store and the active flag; `ApiExceptionHandler` has no committed guard; `ApiException.rateLimited(seconds)` exists; properties are `teachdash.<area>.<key>` by `@Value`.
- Spring SSE: `dispatcherTypeMatchers(ASYNC)` matches only container ASYNC dispatches; `ResponseEntity<ProblemDetail>` falls back to problem+json when `Accept` does not match; an `SseEmitter` send is lock-serialised and an early send is written on the request thread; there is no closed-client detection without a write, so the keepalive is the detector; `SessionRepository.findById` does not touch the last access time, so an open stream does not keep the HTTP session alive; `@TransactionalEventListener` without `fallbackExecution` runs only after a real commit.

## Why

The live-lesson features (follow #446, presence #447, answer changes #588, drafts #589) need the server to tell the teacher and the students that something changed, without polling. This change adds the one channel they all share and its first events: the session state, a saved answer and the end of the session.

## What Changes

- Two SSE endpoints, `GET /api/teacher/live-sessions/{id}/events` and `GET /api/student/live-session/events` (`live-lesson` R4).
- `answer-saved` events after an answer is committed, to the owning teacher's streams (`live-lesson` R5).
- Closing on revocation and removal at each heartbeat tick, a cap of 5 streams per user, reconnect from the current `state` (`live-lesson` R6).
- New `LiveEventHub` with an in-process implementation, a hub scheduler, `SecurityConfig` permitting ASYNC dispatches, a guard in `ApiExceptionHandler`, a publish call in `AnswerService.submit` and in `LiveSessionService.end`, a query for the active session of a participant on a lesson.
- New properties `teachdash.live.heartbeat` and `teachdash.live.max-streams-per-user`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `live-lesson`: ADDED R4 (open the stream), R5 (`answer-saved`), R6 (closing, cap, reconnect). R1 to R3 are unchanged.

## Impact

- Backend only: `com.teachdash.live` (api, domain, persistence), `SecurityConfig`, `ApiExceptionHandler`, `AnswerService`, `application.properties` and `application-test.properties`. No migration, no frontend, no new dependency. A restart or deploy drops the open streams; clients reconnect (#587).

## Out of scope

- The Caddy route for event streams (#551), follow state (#446), presence (#447), live answer changes (#588), drafts (#589), the frontend client (#587).
- A Postgres LISTEN/NOTIFY or Redis hub for several backend instances: one instance runs and `LiveEventHub` is the only seam.
- WebSocket (constitution section 3 names it only for the whiteboard relay), event replay, `Last-Event-ID`.
