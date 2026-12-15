# Design

## Context

See proposal.md for why and for the decisions (Clarifications 2 to 21, D1 to D20). `InProcessLiveEventHub` (#445) counts slots per user and every stream end goes through `release(stream, reason)`; `LiveState` is the `state` first event; `findParticipants` returns the participants ordered by name, then student id. Constitution: section 3 (package by feature), section 5 (ids and counts in logs, never names), section 7 (no new dependency), section 8 (students see only the teacher), section 9 (events carry ids, Cyrillic scenarios), section 10 (the streams run through the app's own domain).

## Goals / Non-Goals

Goals: a presence read per role and `presence-changed` events that survive a reload without flicker, in the hub only.

Non-goals: storage, history, several backend instances, the frontend, #672, #673, #676 and #678.

## Decisions

1. Presence is derived from open streams, held only in the hub. A user is connected while the hub holds at least one open stream of theirs for the session or the last one was released less than the grace ago (D15); nothing is written to the database and there is no migration. After a restart the hub maps are empty, so presence starts empty and fills as the browsers reconnect (D11).
2. Response shape of the teacher read (D20). The issue says "returns 200 `[{studentId, name, connected}]` ... and `teacherConnected`", which cannot be a bare array plus a field, so the body is an object `{participants: [{studentId, name, connected}], teacherConnected}`. The student read is `{teacherConnected}`. The `presence` in the `state` event is the same without names (D7). Undo: another envelope.
3. Participant set from the database, flags from the hub. The read takes the participants from `findParticipants` (name, then id), so a removed student leaves the list at once (D12), and sets `connected` from the hub's per-user stream count for the session. The hub exposes a read of "is this user connected" and does not store the participants.
4. The hook is in `release()` before the per-user count drops (`unreserve`, `removeEntry`; decision 12), under a presence lock separate from `LastSent` (#676), so the presence state and the last-sent state cannot block or race each other. It is skipped when the hub is stopping (`HUB_STOPPED`), so no timer or event runs at shutdown (#678) (D10); at the stop the per-user counts are cleared and no offline entry is created (D19). When a session ends, expires or is deleted, its pending offline entries are dropped with no event (D18). Several tabs are one presence because the count is per user and session: only the transition 0 to 1 and the grace expiry after 1 to 0 matter.
5. Grace is tick-based (D8). When the last stream of a user is released the hub records `offlineSince` from the injected `Clock`; each tick compares it with the clock and, when `presence-grace` has passed with no new stream, sends the `false` event and drops the entry. A stream opening for a user with an entry clears it without an event (D9). Each tick also sweeps the pending entries of sessions with no open streams, since `tick()` iterates only sessions that still have streams: an entry of an ended, expired or deleted session is dropped with no event (D18). `offlineSince` is taken from the injected `Clock` at the release, so the scenarios wait until the hub has seen the close (the user's open-stream count is 0, by a test-visible hub query or by awaiting the release) before they advance `MutableClock` and let a heartbeat tick pass (D17). Alternative: `scheduler.schedule` per user with a cancel on reconnect; not chosen because the scheduler uses real time, so a fake clock would not drive it, and a timer per user must be cancelled in every close path.
6. Events and audiences (D13). The connect transition sends `presence-changed {studentId, connected: true}` to the teacher's streams, or `{teacherConnected: true}` to the students' streams for the teacher; the hub gets a `STUDENTS` audience beside `TEACHERS` and `ALL`. A student's presence is never sent to a student, so students never see each other. Before sending the grace-expiry event of a student, the hub checks that the student is still a participant (D12); a removed participant's stream ends by the tick close and causes no event.
7. `state` first event. The presence for the caller's role is read after the stream is registered, so a connect that races with the first event is not lost; the teacher's own stream counts as connected. The R4-S1 and R4-S8 tests gain `presence` in the exact field list (D7).
8. Controllers and checks. The two reads sit in the live controller beside the state reads and copy their checks: role first, then the id (malformed is 404), then the access, `no-store`, and one identical 404 for another teacher's, unknown, ended and expired sessions and a removed or session-less student.
9. Property `teachdash.live.presence-grace` (`10s`) in `application.properties`, a short value in `application-test.properties`, read by `@Value` as the other live properties.
10. Latency. A closed tab is noticed at the next keepalive write (up to one heartbeat, two at worst, as in R6), and the `false` event follows at the first tick after the grace: up to about two heartbeats plus the grace plus one more tick (40 s + 10 s + 20 s at the production values). The 10 s grace is shorter than a heartbeat, so in production the grace adds at most one tick.
11. Logs carry ids and counts only: session id, user id, the transition and the open count; never a name.

12. Test-visible count (D21). `LiveEventHub.openStreams(userId)` reads the per-user slot count; the grace tests wait on it. In `release()` the hook records `offlineSince` before the count drops to 0 (or the count is read under the presence lock), so a test that sees 0 never advances the clock before `offlineSince` is set. A read counts a user connected while a stream is open or `offlineSince + grace` lies ahead; after that it reads false, up to one tick before the tick sends the `false` event, never the other way round (reviewer-4 F9).

## Risks / Trade-offs

- Existing live tests that read "no other event" or "the next event" now meet `presence-changed` when a second stream opens in the same test (`LiveEventAnswerApiTest`, `LiveStateApiTest.assertNoStateChanged`, `LiveStateReadApiTest`, `LiveEventClosingApiTest`, `LiveEventPublishedEndApiTest`, `LiveEventStreamApiTest`); R5 to R8 stay unmodified and R10 says their statements concern their own event types. The implementer adds a filter for `presence-changed` and removes no assertion, and the test review looks at it (D14).
- Tick granularity means a `false` event can arrive up to one heartbeat later than the grace; accepted (D8).

## Migration Plan

None: no Flyway migration, no stored data.
