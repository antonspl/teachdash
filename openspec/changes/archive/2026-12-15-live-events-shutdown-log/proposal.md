# Proposal

## Clarifications

Issue #678 (live-events: no ERROR log for an answer committed during shutdown). The run is unattended. Decisions, each decided by the main agent on the engineer's delegation (the option easiest to undo):

1. **D1.** Guard: one private `dispatch(Runnable)` in `InProcessLiveEventHub`, used by `answerSaved`, `stateChanged` and `lessonContentDeleted`. It reads the scheduler into a local, returns early when the hub is stopped, otherwise executes inside a catch of `RejectedExecutionException` (covers `TaskRejectedException`); it logs at DEBUG one fixed line with no ids, names or payloads. One file; revert is one commit.
2. **D2.** Spec: MODIFIED live-lesson R6 (it owns shutdown and R6-S10), copied whole from main, plus the new scenario R6-S11. Not R5 (answer-saved only; follow-state change and content deletion are other requirements), not R8 (PR #720 modifies it).
3. **D3.** The event is dropped: `stop()` already completed all streams, and clients reconnect and read the stored state.
4. **D4.** Test: hub-level with a hand-built hub, start then stop, then call the three methods; assert no exception and no WARN or ERROR from the hub through `LogCapture`; no sleeps.
6. **D6.** (Spec-critic round 1, decided by the main agent on the engineer's delegation.) The test goes through `LiveEventListener` (a hand-built listener over a hand-built hub, started then stopped) and captures the whole log (`LogCapture` on the root logger). R6-S11 THEN: the announcing call completes normally, so nothing reaches Spring's after-commit handling, and nothing is logged at WARN or ERROR.
7. **D7.** "No event is sent" and any check of the DEBUG line are dropped from R6-S11 (streams are completed at stop, nothing is observable). The rule that the DEBUG line holds no ids, names or payloads stays in design.md; code review checks it.
8. **D8.** A second test case for the catch branch: shut down the package-private scheduler without `stop()` (flag still false), then announce; same assertions.
9. **D9.** One sentence is added to the R6 body: an event announced after the hub stopped is dropped without an error.
10. **D10.** `dispatch` also returns early when the scheduler was never started (null). No test (not reachable under Spring).
11. **D11.** (Tests phase.) The R6-S11 test is a new class `LiveEventListenerShutdownTest` instead of a case in `InProcessLiveEventHubStateTest`, which starts the hub in `@BeforeEach`; no existing test or helper changed (`LogCapture` reused as is).
12. **D12.** (Tests phase.) reviewer-1 F1 (low, marked issue: the WARN/ERROR asserts are unreached on today's code) is not filed: nothing to change, the asserts can fail once the exception is gone.

5. **D5.** PR #715's `answerUpdated` (and any later publish method) must go through `dispatch`; whichever PR lands second adapts it; the engineer checks it at merge.

## Why

On `main`, `stop()` sets the stopped flag and then calls `scheduler.shutdown()`. The three methods above run from `@TransactionalEventListener(AFTER_COMMIT)` and call `scheduler.execute` bare. A commit during shutdown gets a `RejectedExecutionException`, which Spring logs at ERROR although the answer is stored and nothing is wrong.

## What Changes

- The hub drops an event announced after shutdown began, without an error. The commit result is unchanged.
- Spec: live-lesson R6 gains one sentence (the drop rule) and the scenario R6-S11.

## Capabilities

### Modified Capabilities
- `live-lesson`: R6 (shutdown) gets R6-S11.

## Impact

Backend only: `InProcessLiveEventHub.java` and one hub test. No API, schema or frontend change.
