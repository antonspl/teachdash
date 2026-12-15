# Proposal

## Clarifications

Issue #678 (live-events: no ERROR log for an answer committed during shutdown). The run is unattended. Decisions, each decided by the main agent on the engineer's delegation (the option easiest to undo):

1. **D1.** Guard: one private `dispatch(Runnable)` in `InProcessLiveEventHub`, used by `answerSaved`, `stateChanged` and `lessonContentDeleted`. It reads the scheduler into a local, returns early when the hub is stopped, otherwise executes inside a catch of `RejectedExecutionException` (covers `TaskRejectedException`); it logs at DEBUG one fixed line with no ids, names or payloads. One file; revert is one commit.
2. **D2.** Spec: MODIFIED live-lesson R6 (it owns shutdown and R6-S10), copied whole from main, plus the new scenario R6-S11. Not R5 (answer-saved only; follow-state change and content deletion are other requirements), not R8 (PR #720 modifies it).
3. **D3.** The event is dropped: `stop()` already completed all streams, and clients reconnect and read the stored state.
4. **D4.** Test: hub-level with a hand-built hub, start then stop, then call the three methods; assert no exception and no WARN or ERROR from the hub through `LogCapture`; no sleeps.
5. **D5.** PR #715's `answerUpdated` (and any later publish method) must go through `dispatch`; whichever PR lands second adapts it; the engineer checks it at merge.

## Why

On `main`, `stop()` sets the stopped flag and then calls `scheduler.shutdown()`. The three methods above run from `@TransactionalEventListener(AFTER_COMMIT)` and call `scheduler.execute` bare. A commit during shutdown gets a `RejectedExecutionException`, which Spring logs at ERROR although the answer is stored and nothing is wrong.

## What Changes

- The hub drops an event announced after shutdown began, without an error. The commit result is unchanged.
- Spec: live-lesson R6 gains the scenario R6-S11.

## Capabilities

### Modified Capabilities
- `live-lesson`: R6 (shutdown) gets R6-S11.

## Impact

Backend only: `InProcessLiveEventHub.java` and one hub test. No API, schema or frontend change.
