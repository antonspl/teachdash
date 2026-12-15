# Proposal

## Clarifications

Issue #676 (`live-follow-reconnect-state`). Run mode: unattended. Every answer is "decided by the main agent on the engineer's delegation (unattended run)", taking the option easiest to undo after the research in `.agents/reports/live-follow-reconnect-state/clarify.md`.

1. Q: Does the race still exist on `main` after #447 (`live-presence`)? A: Yes. #447 (the generation check in `open()`, the released skip in `sendFirstState`, the separate presence lock) does not touch it: a publisher holds the session's `LastSent` before it takes its monitor; when the session's only stream closes in that window, `removeEntry` drops that `LastSent`, the reconnecting stream gets a new one, and the publisher, which reads the new state under the old one, skips the new stream (its first state is not read yet). The new stream then sends the older state and its `LastSent` holds it. [decided by the main agent on the engineer's delegation (unattended run), D1 premise]
2. Q: Fix the code or only the text (D1)? A: Fix the code: after its read, compare and publish, `stateChanged` checks that the session still has the same `LastSent` and, if it was replaced, goes round again with the current one, publishing what it reads even when it equals the new `LastSent` state; no retry cap. Undo: revert one method. [decided by the main agent on the engineer's delegation (unattended run), D1]
3. Q: How is it specified (D2)? A: A MODIFIED `live-lesson` R8, copied whole from `main` with S1 to S7 unchanged, and one new scenario R8-S8: a stream that opens while a state change is being sent ends on the latest state (the last state it receives is the latest stored state). Its test is a hub-level test, because the interleaving cannot be forced over HTTP. `openspec validate` refuses a change with no delta, `skip_specs` is not allowed for `backend/src/main`, and a MODIFIED requirement does not count toward the size limit. Undo: drop the scenario from the delta. [decided by the main agent on the engineer's delegation (unattended run), D2]
4. Q: What happens to the text that claims the window is closed (D3)? A: A short correction note under decision 7 of the archived `live-follow` design naming this change (the decision is not rewritten), and the javadoc of `publishStateChanged` in the code task. Undo: revert the note. [decided by the main agent on the engineer's delegation (unattended run), D3]
5. Q: A second publisher on the new `LastSent` can publish Y before a stale first publisher publishes the older X (spec-critic F1). A: The retry pass publishes the state it reads to the streams whose first state is read without the equality skip, so the forced retry under the new monitor sends the latest after X. Duplicates are tolerated. The two-publisher case is argued in the design, not tested. Undo: restore the equality check on retries. [decided by the main agent on the engineer's delegation (unattended run), D4]
6. Q: Does R8-S8 also claim that a later return to the older state is sent (F3)? A: No. On `main` the stream shows the older state and the new `LastSent` holds it, so a return to it sends nothing and nothing is hidden; the clause is dropped from R8-S8 and from the goals. Undo: add the clause back. [decided by the main agent on the engineer's delegation (unattended run), D5]
7. Q: How is the R8-S8 test placed, and are its fixed sleeps acceptable (tests-gate `reviewer-1.md` F1, F2)? A: A new class `InProcessLiveEventHubReconnectStateTest` that copies two small helpers, so no existing test changes and the diff does not touch the files of #678, #710 and PR #715. Two steps with no observable signal use short fixed sleeps (200 ms, 300 ms) instead of a production hook; the flake risk is low and filed as #721. The read numbers in task 1.1 and design decision 5 were corrected to the test's order (F2). Undo: move the test into `InProcessLiveEventHubStateTest`, or add a hook and drop the sleeps. [decided by the orchestrator in the unattended run, D6]

Research: two `researcher` angles (the race on today's `main`; how to specify it), in `.agents/reports/live-follow-reconnect-state/clarify.md`.

## Why

A teacher or a student whose only stream drops and reconnects while a state change is being sent can end on the older state and miss the newer one until the next change. The state is the thing the live follow shows, so a wrong first state means a student looking at the wrong item.

## What Changes

- `InProcessLiveEventHub.stateChanged` re-checks, after its read and publish, that the session's `LastSent` is the one it used, and goes round again with the current one when it was replaced; the retry pass publishes what it reads without the equality skip.
- R8 gains scenario R8-S8: a stream opened while a state change is sent ends on the latest state.
- The javadoc of `publishStateChanged` and decision 7 of the archived `live-follow` design stop claiming the window is closed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `live-lesson`: MODIFIED R8 (text copied from `main`, new scenario R8-S8). No other requirement changes.

## Impact

- Backend only: `InProcessLiveEventHub` and one new hub-level test in `com.teachdash.live.domain`. No migration, no API change, no frontend, no new dependency.

## Out of scope

- #678 and #710, and PR #715 (adds R11 and R12 and touches the hub, no R8 change; a merge conflict in the hub file is the only contact).
