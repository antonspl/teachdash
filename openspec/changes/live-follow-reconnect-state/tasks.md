# Tasks

## 1. Failing tests

- [x] 1.1 Write the hub-level test of `live-lesson` R8-S8 in `com.teachdash.live.domain`, next to `InProcessLiveEventHubStateTest`, JUnit 5 and Mockito, `@DisplayName("[live-lesson/R8-S8] ...")`, with `// given`, `// when`, `// then`; force the interleaving with the existing stubs and latches: the publisher is inside the monitor of the old `LastSent` (the `findState` stub, call 2 after the old stream's call 1, blocks and then returns B), the old stream is released, the new stream's `findState` (call 3) returns A and the new stream is held in `findParticipants` after reading and before `firstStateRead` (a teacher stream); then the publisher is let go. The before-the-monitor variant and the two-publisher case are argued in the design, not tested. Assert the events: `state` A then `state-changed` B (or `state` B), and the last state is B. Run `./gradlew spotlessApply`, then `scripts/check-scenario-coverage.sh`, and confirm the test fails at its THEN step because the new stream stays on the old state. No stubs, no migration.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [ ] 3.1 In `InProcessLiveEventHub.stateChanged`, after the `synchronized (last)` block (also on the early return when the state is equal), go round again with the current `LastSent` when `lastSent.get(sessionId)` (never `lastSentOfOpen`) is not the one used, as a retry pass that publishes what it reads to the streams whose first state is read without the equality skip, and return when it is null (design decisions 2 to 4). Correct the javadoc of `publishStateChanged` (design decision 6). Done when R8-S8 passes.
- [ ] 3.2 Full backend test suite is green; `./gradlew spotlessApply` has been run; no new log call.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the delta is merged into `openspec/specs/live-lesson/spec.md`).
- Mark the PR ready for the final code owner review.
