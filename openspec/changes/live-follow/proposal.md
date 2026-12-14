# Proposal

This change is stacked on #445 `live-events` (PR #671, not merged yet) and #444 `live-session` (PR #668, not merged yet): the branch `live-follow` starts at 4175f8fd (the archive commit of `live-events`). The PR targets `main` and shows the commits of #444 and #445 until #668 and #671 are merged. The phase range of this change starts at 4175f8fd.

## Clarifications

Issue #446 (`live-follow`). Questions asked and the answers, in the order given. Answer 1 is the issue's own text; answers 2 to 11 (D1 to D10) are marked "decided by the main agent on the engineer's delegation" (unattended run, the option easiest to undo).

1. Q: What is the scope, the decisions and the reserved R range? A: Backend only. `PUT /api/teacher/live-sessions/{id}/state` `{partId, itemId}` replaces the shared state and returns 204; `partId` null means nobody is brought anywhere; `itemId` only with a `partId` and an item of that part, else 400 `VALIDATION_FAILED` with `errors` on `itemId`; a part or item not in the session's lesson, or of another teacher, is 404 `NOT_FOUND`; the same state again is 204 and sends no event. `GET /api/teacher/live-sessions/{id}/state` and `GET /api/student/live-session/state` return 200 `{partId, itemId, updatedAt}` (nulls when never set), `no-store`; the student call needs the caller to be a participant, else 404. Every participant stream and the teacher's streams get `state-changed {partId, itemId}` (ids only) after commit; the `state` first event of #445 includes `partId` and `itemId`. The state columns on `live_sessions` reference `parts` and `items` ON DELETE SET NULL; the delete paths of `PartService` and `ItemService` publish an application event with the lesson id and an AFTER_COMMIT listener in the live package re-reads the state of the active sessions on that lesson and sends `state-changed` where it changed (one scenario per delete). A write to an ended session is 409 `LIVE_SESSION_ENDED`. Only the owning teacher writes; a student `PUT` is 403; students are never told who else is present or what others answered. Role and session checks as `course-assignment` R1 (admin and student 403 `FORBIDDEN`, deactivated teacher or no session 401 `UNAUTHENTICATED`, missing CSRF token on a write 403 `CSRF_INVALID`, the role check before id validation; another teacher's, unknown and malformed ids one identical 404 with no `errors`, as `course-assignment` R1-S5). Migration: nullable `follow_part_id`, `focus_item_id`, `state_updated_at` on `live_sessions`; the Flyway number is assigned at merge. Whether a student may stop following is a UI choice (#507); the backend always publishes one shared state. Use only the reserved R range (R7 and R8). Size target: at most 3 requirements, about 20 scenarios, about 1000 added lines. [engineer, via the issue]
2. Q: In what order does the PUT check, and what about ids in the body (D1)? A: Role 403, 401 and CSRF as `course-assignment` R1; then the session id (malformed, unknown or another teacher's) 404; then an ended or expired session 409 `LIVE_SESSION_ENDED`; then `itemId` without `partId` 400 on `itemId`; then a `partId` that is not a part of the session's lesson (also malformed, unknown, another teacher's) 404; then an `itemId` that is not an item of the lesson 404; then an item of the lesson in another part 400 on `itemId`. A malformed id in the body is a 404 like an unknown one. Undo: other order or 400 for a malformed body id. [decided by the main agent on the engineer's delegation, D1]
3. Q: How does the PUT race the end of the session (D2)? A: The PUT locks the session row (`FOR UPDATE`), so a PUT racing `end` gives either 204 before the end or 409 after it; an expired but unmarked session is 409 too. Undo: no lock and tolerate a write just after the end. [decided by the main agent on the engineer's delegation, D2]
4. Q: When does `updatedAt` change (D3)? A: Only when a PUT changes the state; a same-state PUT leaves it; a delete-triggered clear does not change it, so it is the time of the teacher's last change; null when never set. Undo: also set it on a delete or on every PUT. [decided by the main agent on the engineer's delegation, D3]
5. Q: How does a delete reach the streams (D4)? A: `PartService.delete` and `ItemService.delete` publish an application event with the lesson id and the deleted id; an AFTER_COMMIT listener in the live package re-reads the state of the active sessions on that lesson and sends `state-changed` to a session only when its state differs from the last state the hub sent to that session's streams (no stream open: nothing to send). A delete of another item sends nothing; a lesson with no active session, nothing. Undo: send on every delete of the lesson. [decided by the main agent on the engineer's delegation, D4]
6. Q: Who receives `state-changed` (D5)? A: Every stream of the session (all teacher and participant streams), including the tab of the teacher who wrote; there is no notion of a writing tab. The issue's "the teacher's other streams" is read as all teacher streams. Undo: skip the streams of the writing request. [decided by the main agent on the engineer's delegation, D5]
7. Q: What do the teacher GET and the student GET do for sessions that are not active (D6)? A: The teacher GET of an ended or expired session is the 404 `NOT_FOUND` of an unknown session, as the stream (R4-S6); the student GET is 404 when the caller is not a participant of an active session. Undo: 200 for an ended session. [decided by the main agent on the engineer's delegation, D6]
8. Q: How is the first `state` event read (D7)? A: From the database after the stream is registered, so a change that commits between the read and the registration is not lost; a `state-changed` with the same value may follow. Undo: read before registering. [decided by the main agent on the engineer's delegation, D7]
9. Q: Does the heartbeat send `state-changed` (D8)? A: No. The tick sends only `:keepalive` and closes; `state-changed` is sent by a PUT or a delete, and a scenario that waits for it says which path it proves. Undo: resend the state at each tick. [decided by the main agent on the engineer's delegation, D8]
10. Q: Which existing tests change (D9)? A: R4-S1 and R4-S2 (`LiveEventStreamApiTest`, `STATE_KEYS`) and R6-S8 (`LiveEventClosingApiTest`) get `partId` and `itemId` assertions; this is a change to existing tests, adds assertions only, and is a run decision. Undo: not applicable. [decided by the main agent on the engineer's delegation, D9]
11. Q: How is R4 changed (D10)? A: R4 is a MODIFIED requirement: the `state` payload is `{sessionId, lessonId, endedAt, partId, itemId}`; R4-S1 to R4-S7 keep their IDs (S1 and S2 name the five fields), and the new scenario is R4-S8. R6 is unchanged. Undo: a separate requirement for the new fields. [decided by the main agent on the engineer's delegation, D10]

Research: one `researcher` angle, done before the proposal (`.agents/reports/live-follow/clarify.md`): `InProcessLiveEventHub.open()` sends `LiveState(sessionId, lessonId, null)` with no database read; `publish(sessionId, Audience, type, payload)` exists; the AFTER_COMMIT pattern exists in `LiveEventListener`; the tick sends only keepalives and closes; `PartService.delete` and `ItemService.delete` are the only ways a part or item leaves a lesson (the part delete cascades its items in the database, a lesson or course delete cascades the session itself, R6-S6); no endpoint moves an item to another part or a part to another lesson; `LIVE_SESSION_ENDED` does not exist yet; the next migration is V32.

## Why

Following is the core of a live lesson: the teacher brings the class to a part and points at an item, and a student who joins late or reconnects must land in the same place. This change adds the one shared state of a session, the call that sets it, the events that announce it and the reads that recover it. The frontend (#507) builds on it.

## What Changes

- `PUT /api/teacher/live-sessions/{id}/state` sets or clears the shared state (`live-lesson` R7).
- `state-changed` after commit to every stream of the session, also when a delete of the focused item or the followed part clears the state (R7).
- `GET /api/teacher/live-sessions/{id}/state` and `GET /api/student/live-session/state`; the `state` first event carries `partId` and `itemId` (`live-lesson` R8 and the MODIFIED R4).
- Migration V32 (three columns on `live_sessions`), a new `LIVE_SESSION_ENDED` 409, an application event from `PartService.delete` and `ItemService.delete`, a listener in the live package.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `live-lesson`: ADDED R7 (set and clear the state) and R8 (read on join and after reconnect); MODIFIED R4 (the `state` payload). R1 to R3, R5 and R6 are unchanged.

## Impact

- Backend only: `com.teachdash.live` (api, domain, persistence), `PartService`, `ItemService`, `ApiException` use, migration V32, existing tests `LiveEventStreamApiTest` and `LiveEventClosingApiTest`. No frontend, no new dependency.
