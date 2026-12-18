# Proposal

## Why

Issue #754: the `item-numeric` spec is wrong in two places, and the same stale line sits in twelve more item specs. The R2 statement says a number over the digit limits (answer and tolerance: 1-15 integer digits, 1-10 fraction digits) is `TOO_LONG`. The scenarios R2-S8 and R2-S9 and `NumericQuestion.java` (only `@Pattern` on the numbers) give `INVALID_FORMAT`. The R1 statement of 13 item requirements ends with "No student endpoint yet (#125): unit scenarios only.", which is false: the student lesson endpoint serves `studentView` for every item type (`StudentLessonService.java:97-110`). Future UI specs copy from these requirements, so the wrong text spreads.

## What Changes

Spec text only, backend layer, no behaviour change, no code change. 14 MODIFIED requirements across 13 capabilities, each the whole requirement from `main` with only these edits:

- `item-numeric` R2: the statement says that too many digits in `answer` or `tolerance` is `INVALID_FORMAT` (like a bad number), and that `TOO_LONG` is for `text`, `unit` and the question count. The statement is reworded to stay under 500 characters (495): the same rules, fewer words ("1-25", "non-blank if present", "(`tolerance` "-0" fails)"). Every scenario of R2 is kept verbatim with its ID.
- 13 requirements (item-numeric R1, item-free-text R1, item-true-false R1, item-dropdown R1, item-embed R1, item-link R1, item-video R1, item-matching R1, item-sort R1, item-gap-fill R1, item-gap-fill-word-box R1, item-test R3, item-reorder R3): the sentence "No student endpoint yet (#125): unit scenarios only." is dropped from the statement, and in the one GIVEN that has it "(unit level: there is no student endpoint yet)" becomes "(unit level)" (the form `item-reorder` R3-S2 already uses). No other character changes.

No scenario ID is added, removed or renumbered, and no THEN changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

`item-numeric` (R1, R2), `item-free-text` (R1), `item-true-false` (R1), `item-dropdown` (R1), `item-embed` (R1), `item-link` (R1), `item-video` (R1), `item-matching` (R1), `item-sort` (R1), `item-gap-fill` (R1), `item-gap-fill-word-box` (R1), `item-test` (R3), `item-reorder` (R3).

Requirement count: 0 ADDED, 14 MODIFIED (MODIFIED do not count toward the limit).

## Impact

`openspec/` only. No backend, frontend, API, migration or dependency change. Existing tests already cover the scenarios (R2-S8 and R2-S9 for `INVALID_FORMAT`).

## Out of scope

Any behaviour or test change; other stale wording in the item specs; the student UI of the item types.

## Research angles

Two angles, both run on the engineer's delegation, report `.agents/reports/item-numeric-spec-wording/clarify.md`: (1) the scope of the stale sentence: it is stale in all 13 item specs, the student endpoint calls `studentView` for every type, no open issue or PR modifies these requirements; (2) how a wording-only change passes the tests and code phases (decision 5).

## Clarifications

Engineer's delegation: the engineer asked the main agent to run issues unattended (all gates, questions and the archived tick delegated; the final review stays with the engineer).

Decided by the main agent on the engineer's delegation (unattended run):

1. Spec text only, no behaviour change, backend layer. Not `skip_specs`: MODIFIED deltas only, no ADDED requirement. Reason: the issue asks for a spec wording fix, and the spec is the thing that changes. Undo: drop the delta files before archive, or revert after.
2. `item-numeric` R2: the statement says that digits over the limits in `answer` and `tolerance` give `INVALID_FORMAT`, matching R2-S8, R2-S9 and `NumericQuestion.java`; `TOO_LONG` applies only to `text`, `unit` and the question count. Every scenario of R2 is kept verbatim. Reason: the code and the scenarios are right, the statement is wrong. Undo: revert the delta.
3. Scope (option C of the research): drop the stale sentence from all 13 requirements named above, and "(unit level: there is no student endpoint yet)" becomes "(unit level)". Reason: the student lesson endpoint serves `studentView` for every type; the issue comments ask for all of them; future UI specs copy from these. Rejected: `item-numeric` only plus a follow-up issue; numeric plus free-text. Undo: drop a spec file's delta before archive, or revert after.
4. Copy safety: each MODIFIED requirement is the whole requirement from `main`, built by a script from `openspec/specs/<cap>/spec.md` and checked with a diff of each block against `main` (only the edits above show). Reason: a MODIFIED requirement replaces the whole one at archive. Undo: n/a.
5. Tests and code phases (option A of the research): no scenario ID or THEN changes and existing tests already cover the scenarios, so there is no pass 1 (a test cannot be red: constitution §2 Red needs missing behaviour), no stubs, no migrations, no Tests gate request and no pass-1 reviewer; existing tests are not touched. Flow: spec gate, code phase (no production code), code gate, archive. Reason: a Red run is impossible for a wording fix. Undo: n/a.
6. Requirement count: 0 ADDED, 14 MODIFIED across 13 capabilities.
