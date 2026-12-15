# Proposal

## Clarifications

Issue #447 (`live-presence`). Questions asked and the answers, in the order given. Answer 1 is the issue's own text; answers 2 to 7 (D1 to D6) are marked "decided by the main agent on the engineer's delegation", answers 8 to 14 (D7 to D13) "decided by the orchestrator in the unattended run (option easiest to undo or as the issue says)".

1. Q: What is the scope and the reserved R range? A: Backend only, capability `live-lesson`, R9 and R10. A participant is connected while at least one stream of theirs (#445) is open for the session; the hub counts open streams per user and shows a participant as disconnected only after `teachdash.live.presence-grace` (default 10 s) without any open stream, so a reload does not flicker. The backend learns that a stream is gone when a write fails (the next keepalive) or the container signals completion, so a closed tab shows as disconnected after up to about two heartbeats plus the grace; scenarios use a short heartbeat in the test profile and close the client explicitly. `GET /api/teacher/live-sessions/{id}/presence` returns 200 `[{studentId, name, connected}]` for all participants (ordered by name, then id) and `teacherConnected`; `GET /api/student/live-session/presence` returns only `{teacherConnected}`; `no-store`; same 404/403 rules as #445. Events: `presence-changed {studentId, connected}` to the teacher's streams when a participant connects or the grace period expires; `presence-changed {teacherConnected}` to students; the `state` first event includes the current presence for the caller's role. A removed participant disappears from the list and from events at once. Presence never leaves the hub: nothing is stored in the database. Role and session checks as `course-assignment` R1; scenarios use a fake clock for the grace period; students never see each other; no migration. R9: reading presence per role; R10: events, grace period, several tabs of one user, restart. [engineer, via the issue]
2. Q: Do the dependencies count as done (D1)? A: Yes: #445 (PR #671), #444 (PR #668) and #446 (PR #674) count as done; `live-lesson` R1 to R8 are on `main`. [decided by the main agent on the engineer's delegation, D1]
3. Q: Which issue decisions stand (D2)? A: Capability `live-lesson` with only R9 and R10; presence only in the hub, nothing in the database, no migration; students never see each other; a fake clock for the grace period. [decided by the main agent on the engineer's delegation, D2]
4. Q: Is there a frontend part (D3)? A: No: backend only, no frontend scenario, nothing under `frontend/`. [decided by the main agent on the engineer's delegation, D3]
5. Q: What if presence in the `state` first event modifies R5 to R8 (D4)? A: Copy the requirement from `main` and continue the scenario numbers after the last one on `main`; a MODIFIED requirement does not count against the limit. [decided by the main agent on the engineer's delegation, D4]
6. Q: Which lessons from earlier changes apply (D5)? A: The implementer runs `./gradlew spotlessApply` before the pass-1 commit; the findings block has exactly one of head or range; the follow-ups #672, #673, #676 and #678 are out of scope unless the spec needs one fixed first (then it is logged). [decided by the main agent on the engineer's delegation, D5]
7. Q: What if a point stays unanswered (D6)? A: The researcher gives options and the option easiest to undo is taken and logged. [decided by the main agent on the engineer's delegation, D6]
8. Q: Does the `state` first event change, and how (D7)? A: The issue requires presence in it, so `state` gains a role-specific `presence` field; this is a MODIFIED R4 (copied from `main`, new scenario R4-S9 after R4-S8). R4-S1 and R4-S8, which say "exactly" about the fields, add `presence` to the list; the existing tests change in phase b by added assertions and weaken nothing, so the engineer must look at them at the test review. R4-S2 names no exact field list and is unchanged. The shape of `presence` is the read of R9 without names: for a teacher `{participants: [{studentId, connected}], teacherConnected}`, for a student `{teacherConnected}`. Undo: a separate first event `presence`. [decided by the orchestrator in the unattended run (option easiest to undo or as the issue says), D7]
9. Q: How is the grace timer built (D8)? A: Tick-based: the hub stores `offlineSince` when a user's last stream is released and compares it with the injected `Clock` at each tick, which fits the fake clock of the issue and `MutableClock`; the granularity is one heartbeat. The alternative, a `scheduler.schedule` per user, is recorded in design.md. Undo: the per-user scheduled task. [decided by the orchestrator in the unattended run (option easiest to undo or as the issue says), D8]
10. Q: When is a user connected or disconnected (D9)? A: Connected is immediate on the first stream (the event is sent at once); only disconnected waits for the grace; a user going from 0 to 1 stream within the grace sends no event; presence is counted per user, any number of tabs. Undo: delay the connect event too. [decided by the orchestrator in the unattended run (option easiest to undo or as the issue says), D9]
11. Q: Where is the hook (D10)? A: In `release()` after `removeEntry`, under a presence lock separate from `LastSent` (#676), skipped when the hub is stopping (`HUB_STOPPED`), so no grace timer or event runs at shutdown (#678 is not repeated). Undo: a hook in each close path. [decided by the orchestrator in the unattended run (option easiest to undo or as the issue says), D10]
12. Q: What happens at a restart (D11)? A: Presence is empty after a restart and fills as streams reconnect; nothing is replayed or stored. Undo: not applicable (the issue forbids storage). [decided by the orchestrator in the unattended run (option easiest to undo or as the issue says), D11]
13. Q: What about a removed participant (D12)? A: The list comes from the database participants (`findParticipants`), so a removed student disappears from the read at once; the hub sends no `presence-changed` for a student who is no longer a participant (checked before the grace-expiry event). Undo: send the event and let the client ignore it. [decided by the orchestrator in the unattended run (option easiest to undo or as the issue says), D12]
14. Q: How do students receive the teacher's presence (D13)? A: A new `STUDENTS` audience in `publish` for `presence-changed {teacherConnected}`; teacher streams get `{studentId, connected}`. The teacher's own connection is reported as `teacherConnected` in the teacher read and the teacher's `state` too. Undo: send `teacherConnected` to `ALL` and let the teacher ignore it. [decided by the orchestrator in the unattended run (option easiest to undo or as the issue says), D13]

Research: one `researcher` angle, done before the proposal (`.agents/reports/live-presence/clarify.md`).

- Hub and stream ends: `InProcessLiveEventHub` holds slots (user to count), streams (session to list) and the last sent state; every stream end goes through the idempotent `release(stream, reason)` (emitter completion, timeout or error, failed keepalive write, tick revoke, session end, queue overflow, hub stop `HUB_STOPPED`). The `state` first event is `LiveState(sessionId, lessonId, endedAt, partId, itemId)` for both roles; `publish` has the audiences `TEACHERS` and `ALL`. The reads copy `LiveStateController` and `LiveSessionService.readState` and `readStudentState` (`no-store`, a malformed id is 404); `findParticipants` orders by name, then id. The hub ticks at the heartbeat (20 s, 1 s in tests) on its own scheduler, which uses real time, not `MutableClock`. After a restart the hub maps are empty. Follow-ups #678 and #676 shape the hook (D10).

## Why

The live-lesson frontend needs to show the teacher which students are in the lesson and the students whether the teacher is there, without polling. The hub already knows which streams are open, so this change turns that into a read and an event, with a grace period so a reload does not flicker.

## What Changes

- `GET /api/teacher/live-sessions/{id}/presence` and `GET /api/student/live-session/presence` (`live-lesson` R9).
- `presence-changed` events with a grace period for disconnects, one presence for several tabs, no storage (`live-lesson` R10).
- The `state` first event carries `presence` for the caller's role (MODIFIED R4, new scenario R4-S9).
- New property `teachdash.live.presence-grace` (10 s), a `STUDENTS` audience, a presence hook in the hub.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `live-lesson`: ADDED R9 (read presence) and R10 (events, grace, tabs, restart); MODIFIED R4 (the `state` payload). R1 to R3 and R5 to R8 are unchanged.

## Impact

- Backend only: `com.teachdash.live` (api, domain, the hub), `application.properties` and `application-test.properties`, the tests `LiveEventStreamApiTest` (R4-S1, R4-S8). No migration, no frontend, no new dependency.

## Out of scope

- The frontend (a separate issue), a presence history or "last seen", presence outside a live session, several backend instances.
- The follow-ups #672, #673, #676 and #678; the hook only avoids repeating #676 and #678.
