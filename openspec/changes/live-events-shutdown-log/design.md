# Design

## Context

See proposal.md for the decisions D1-D5. `InProcessLiveEventHub.stop()` sets `generation.stopped`, completes all streams, then calls `scheduler.shutdown()`. `answerSaved`, `stateChanged` and `lessonContentDeleted` are called from `LiveEventListener` after commit and call `scheduler.execute` bare.

## Decisions

1. **One guard (D1).** A private `dispatch(Runnable)` in the hub: read `scheduler` into a local; if the generation is stopped, return; otherwise `execute` inside a catch of `RejectedExecutionException` and log one fixed DEBUG line (no names, ids or payloads, constitution section 5). The three methods call only `dispatch`. A new publish path has one place to use.
2. **Why check and catch.** `stop()` sets the flag before `scheduler.shutdown()`, so a call can pass the check and still be rejected. The check keeps the normal path quiet; the catch covers the window.
3. **Paths already safe.** `sessionEnded` and `publish` (submit and drain catch `RuntimeException`), presence (through `publish`; `startPresenceCheck` catches) and `tick()` (on the scheduler thread) need no change.
4. **Dropped event (D3).** `stop()` already completed all streams; clients reconnect and read the stored state (R6-S8). No retry, no buffer.
5. **Test (D4).** A hub-level test with a hand-built hub, as `InProcessLiveEventHubStateTest`: start, stop, call the three methods, assert no exception and no WARN or ERROR from the hub through `LogCapture` (`backend/src/test/java/com/teachdash/media/support/LogCapture.java`). No fixed sleeps. The race window is not tested; the catch is covered by the same assertions when the scheduler is shut down without the flag, if the hub allows it.

## Merge with open PRs

PR #715 (#588) adds `answerUpdated` with a bare `scheduler.execute`, and PR #720 also edits `InProcessLiveEventHub.java`. Every publish path, including the new ones of #715, must go through the same `dispatch`. Whichever lands second adapts it; the engineer checks it at merge (D5). #715 adds R11 and R12 and #720 modifies R8; this change touches only R6.
