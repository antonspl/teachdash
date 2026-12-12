# Proposal

## Clarifications

Unattended run. Every question was delegated to the main agent; there was no engineer dialogue. Decisions marked **[MA]** were decided by the main agent on the engineer's delegation. Research notes and the questions asked: `.agents/reports/repo-hygiene/clarify.md`.

1. **D1. Scope.** The 7 items of the issue, one PR, text and test edits only, no behaviour change, no spec delta. The PR edits `openspec/specs/` text directly (items 1, 2, 4, and 6 per D4), `.agents/design/design-code.md` (item 3, required by the task), `README.md` (item 5), three backend test files (item 6) and `SessionFailureTest` (item 7). Nothing else: no workflow file, role file, flow script or permission file. (From the issue.)
2. **D2. Approved tests.** Items 6 and 7 change approved tests (constitution §2, "Approved tests"); the issue's decision is that the owner approves them in code review. Listed in the PR block "Decisions to check". (From the issue.)
3. **D3. Research angle.** [MA] One researcher confirmed against main (98aaf2b7) that every quoted old text, path and scenario ID exists as written; items 1, 2, 3, 4 and 7 are OK as written. Decided by the main agent on the engineer's delegation.
4. **D4. Item 6 spec text.** [MA] Item 6 gets four one-token spec edits beyond the issue's quoted text, so tests and specs agree: `openspec/specs/item-voice-recording/spec.md:66` (R2-S3) "abc" becomes "not-a-uuid"; `openspec/specs/item-audio/spec.md:71` (R2-S4) and `:81` (R2-S6) 20001 "a" becomes 20001 "z"; `openspec/specs/item-image/spec.md:86` (R2-S6) 301 "a" becomes 301 "z". Nothing else in those scenarios changes. Options: A these edits (chosen), B tests only plus a follow-up issue, C neutral rewording. Reason: otherwise approved scenarios and their tests disagree. Undo: revert four lines. Decided by the main agent on the engineer's delegation.
5. **D5. Item 5 README text.** [MA] The README text of the issue is kept verbatim. Stop-list decision (a conflict between two written decisions): the issue's text says "live lessons", while constitution §3 says a lesson is content inside a course, a class is a scheduled call, and "Lesson" never means a class; homework and classes are also not built. Options: A keep the issue's text (chosen: the engineer's own wording, and one README sentence is the easiest to undo), B "...exercises, homework and classes.", C drop the unbuilt parts. The owner checks it at the final review; the alternative wording is B. Decided by the main agent on the engineer's delegation.
6. **D6. Out of scope, follow-up issues instead.** [MA] (a) follow-up issue #627 (filed; same root cause as the closed #180 and #294) for the dynamic echo checks with the hex-only value "12345" in the `bad[]` arrays of `ImagePayloadTest` and `AudioPayloadTest` (`ImagePayloadTest:100/119`, `AudioPayloadTest:99/118`), which the item 6 proof grep cannot see; (b) the `web-client/R41-S1` GIVEN ("a text and a button") against `DataTable.test.tsx` (a button only): no new issue, because the open #566 (ui-datatable-pageheader-polish) already edits the R39 to R42 scenarios; the point is named for a comment on #566 in the gate return. Decided by the main agent on the engineer's delegation.
7. **D7. Spec edits are content, not bookkeeping.** [MA] `scripts/flow/lib.sh` (`only_bookkeeping`, :269-277) treats commits touching only `openspec/specs/**` as bookkeeping (the spec sync). The `openspec/specs/**` text edits of this change are content: they are committed in the code phase, inside the code-gate review range, before the code gate request, never with the archive commit, and the code-gate-reviewer reviews them. Archive merges nothing into `openspec/specs/`. Decided by the main agent on the engineer's delegation.
8. **D8. PR #621.** PR #621 (`workflow-rules`, issue #574) touches none of the files this change edits; it changes `scripts/check-scenario-coverage.sh`, which this change only runs as a proof. A rebase after #621 merges is expected to be clean. The rule that a requirement over 500 characters must be shortened belongs to #574, not here (issue decision).

## Research summary

- **Angle 1 (researcher, main at 98aaf2b7): do the quoted texts, paths and IDs exist as written.** Items 1, 2, 3, 4 and 7: yes. Item 1: R4-S11 (`openspec/specs/accounts/spec.md:186-188`) is the only scenario of 2092 with no THEN. Item 2: fragments at `web-client/spec.md:1479` and `:1482`; `frontend/src/ui/DataTable.test.tsx:99-100` asserts 4. Item 3: sentences at `.agents/design/design-code.md:315` and `:318`; `check-design-index` needs no index edit. Item 4: each new clause has a test (`JoinPage.test.tsx:490-496, 525-537, 639-644, 979-983`; `StudentsJoinLink.test.tsx:528-553`). Item 7: the 5-argument `createUser` (`ApiTest.java:137-144`), `jdbc` (`:94`), `users.name` varchar(200), the flush at `LastResortErrorFilter.java:39`. Item 5: README.md:3-4 as expected; "live lessons" conflicts with constitution §3 (D5). Item 6: literals as listed; the same values are quoted in four approved scenarios the issue does not list (D4). Outside the items: the "12345" echo checks and the R41-S1 GIVEN (D6).

## Why

Small text and test defects collected from earlier reviews: a scenario with no THEN line, spec and design text that disagree with the tests and the UI, a README that describes features that are not built, echo checks that fail about 2-3% of backend CI runs, and an R4-S11 test that does not prove what it names. [Issue #610](https://github.com/antonspl/teachdash/issues/610)

## What Changes

- Item 1: `accounts/R4-S11` gets its THEN line.
- Item 2: `web-client/R41-S1` no longer fixes the column count at three.
- Item 3: `design-code.md` "Data table" names the course students rows (Unassign) beside the lesson list.
- Item 4: five focus clauses (AND lines) in `web-auth` R7-S10, R7-S11, R7-S15, R8-S5 and `web-teacher-students` R4-S10, each already asserted by a test.
- Item 5: the README description follows constitution §9 and drops the whiteboard and video calls.
- Item 6: the flaky hex-only echo values in three backend tests become values that cannot occur in a UUID, with the four matching one-token spec edits (D4).
- Item 7: `SessionFailureTest` `[accounts/R4-S11]` uses 200-character names, so the page is well over the 16 KB buffer, and asserts that the session save really failed.
- **Explicitly:** items 6 and 7 change approved tests of earlier changes (D2); no assertion is weakened, and the owner approves them in code review.

Out of scope: any behaviour change; any workflow, role, flow-script or permission file; the "12345" echo checks and the R41-S1 GIVEN (D6: #627 and #566); the 500-character requirement rule (#574).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a tooling change with `skip_specs: true` (`openspec/workflow.md`, tooling changes); there are no spec deltas. The text edits in `openspec/specs/` (accounts, web-client, web-auth, web-teacher-students, item-voice-recording, item-audio, item-image) change no behaviour and are made directly in the code phase (D7).

## Impact

- `openspec/specs/accounts/spec.md`, `web-client/spec.md`, `web-auth/spec.md`, `web-teacher-students/spec.md`, `item-voice-recording/spec.md`, `item-audio/spec.md`, `item-image/spec.md` (text only).
- `.agents/design/design-code.md` (section "Data table", text only); `README.md`.
- `backend/src/test/java/com/teachdash/answers/api/VoiceRecordingAnswerTest.java`, `items/api/ImagePayloadTest.java`, `items/api/AudioPayloadTest.java`, `accounts/api/SessionFailureTest.java`.
- No production code, no frontend, no migration, no dependency, no CI change.
