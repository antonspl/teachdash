# Design

## Context

See proposal.md for the decisions (Clarifications 1 to 4, D1 to D3). `InProcessLiveEventHub` keeps one `LastSent` per session that has a stream: the state the hub last sent, guarded by its own monitor. `stateChanged` takes the session's `LastSent` with `lastSentOfOpen`, then reads the stored state under `synchronized (last)`, compares, and publishes `state-changed` to the streams whose first state is read. `sendFirstState` reads the state under the same monitor. When the last stream of a session closes, `removeEntry` drops the `LastSent`. Constitution: section 2 (a test per scenario, written first), section 7 (the smallest fix), section 5 (no new log data).

## Goals / Non-Goals

Goals: a stream that opens while a state change is sent ends on the latest state; the stale `LastSent.state` that hid a later return to the older state is gone.

Non-goals: #678, #710 and PR #715 (R11 and R12), which touch the hub but not this method.

## Decisions

1. The interleaving. Publisher P holds `LastSent` L1 (from `lastSentOfOpen`) but has not yet entered `synchronized (L1)`. The session's only stream closes: `removeEntry` drops L1. A new stream S opens and gets L2; `sendFirstState` reads the old state A under L2 and `firstStateRead` is still false. P reads the new state B under L1, finds it differs from L1's, and `publishStateChanged` skips S (first state not read). S sends A, and `L2.state` is A, so a later change back to A sends nothing. Present on `main` after #447, which does not touch it.
2. The fix (D1). In `stateChanged`, after the `synchronized (last)` block, also on its early return when the state equals the last one, read `lastSent.get(sessionId)`. If it is the same object, return. Otherwise go round again with that object (`null` means no streams: return). No retry cap: a cap would leave the race open, and each extra pass needs another full reconnect and costs one read. The check is outside the monitor, so no new lock is held and no lock order changes.
3. Why a pre-check alone is not enough: a check before `synchronized (last)` still leaves the window between the check and the read, which is the window of the race. Why the post-check is enough: if the stream closes after the post-check, S opens after P has finished and its first read sees the latest state. If it closes before, P sees a new `LastSent` L2 and runs again under L2's monitor, which `sendFirstState` also takes: either S read first, so `firstStateRead` is true and P's read of the newer state differs from `L2.state` and is published to S; or P read first, so it sets `L2.state` and S's later read returns the latest. Either way S ends on the latest state and `L2.state` equals what S saw or a newer one.
4. Duplicates are tolerated: a second pass can send a `state-changed` with the value S already read, as `live-follow` decision 7 already allows; clients treat the events as idempotent. The loop cannot spin: a pass repeats only when `LastSent` was replaced during it, which needs another reconnect that closes the session's only stream.
5. The test (D2). R8-S8 is proven by a hub-level test in `com.teachdash.live.domain`, next to `InProcessLiveEventHubStateTest`, with `@DisplayName("[live-lesson/R8-S8] ...")`. The interleaving is forced with the existing Mockito stubs and latches: `findState` blocks the hub thread, a teacher stream's `findParticipants` latch holds its first state, the old stream is released and a new one opens before the publisher is let go. Live-follow decision 7 said "no scenario can race them" because over HTTP and SSE the order of a close, an open and a hub-thread step cannot be fixed; with the hub's own stubs it can, so the scenario is tested at the hub level and carries the scenario ID. The test fails on `main` for the right reason: the new stream stays on the old state.
6. Text (D3). The javadoc of `publishStateChanged` says the skipped stream's first read follows the publish under the same monitor; it is corrected to say this holds because `stateChanged` goes round again when the `LastSent` was replaced. The archived `live-follow` design gets a correction note under decision 7: the D26 skip assumed one `LastSent` per session, a reconnect during a publish broke that, and this change fixed it.

## Risks

- The loop runs on the hub executor, which is serialized per session, so the extra pass delays only that session's next event.
