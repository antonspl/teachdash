# Proposal

## Clarifications

Issue #574 (`workflow-rules`: size targets, review rounds, unattended runs, queue rule and tooling fixes). Tooling change, `skip_specs: true`: no spec deltas, no scenarios, no tests gate, no `frontend/` change.

Engineer's decisions:

1. **Scope.** Exactly the issue's "Decisions" section and its 36 Scope items (the 35 of the issue plus the follow-up issues item, engineer decision 3), one PR for every item. The items that change owner files (`openspec/workflow.md`, `openspec/config.yaml`, `openspec/constitution.md`, `.agents/roles/`, `scripts/flow/`, `scripts/setup-agents`, `.claude/settings.json`, `opencode.json`, `.codex/rules/`) are required by the task.
2. **Unattended run.** Decisions D1-D23 below were "decided by the orchestrator in the unattended run (easiest to undo, after a researcher gave options)". The engineer has not seen them; they are listed in "Decisions to check". Technical detail is in `design.md`.
3. **Follow-up issues (36th Scope item).** The engineer added it in a comment on #574, words (Russian, translated): "add to the workflow too: when creating a follow-up issue, the agent checks whether one like it already exists and whether it is better to add to an existing one. If this is not already in the issue." It is not covered by the 35 Scope items. Content: before `gh issue create`, the agent searches open issues (`gh issue list --search`) for the same subject; if one covers it, it adds the point to that issue as a comment (`scripts/flow/issue-comment`, allowed by task 3.2) and logs which issue; it creates a new issue only when none fits.
4. **Issue comments (engineer decision on #574 PR #621).** Question: "#574 (PR #621) is parked on one point. The issue's item "Research tasks" adds the allow entry Bash(gh issue comment *) to the permission files. The code-gate reviewer found that `gh issue comment` also accepts PR numbers, so an agent could post a comment such as "tests approved" on a PR with no prompt, which gets around the ask on `gh pr comment`. What should the run do?" Chosen option: "Wrapper script (Recommended)": replace the `gh issue comment *` allow entry with a new script `scripts/flow/issue-comment <issue> <body-file>` that refuses a pull request number (and any argument that is not a plain issue number), and allow only that script (`scripts/flow/issue-comment *` and `./scripts/flow/issue-comment *`) in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`; raw `gh issue comment` is no longer allowed and asks again.

Decided by the orchestrator in the unattended run (easiest to undo, after a researcher gave options):

- **D1.** `ci-watch` accepts the gate `spec` with the same rule as `code` (no expected red). Undo: reject `spec` in the usage check.
- **D2.** `ci-watch` still running, or with no run, after 25 minutes prints `CI FAIL timeout (<reason>)` and exits 1. Undo: change the line.
- **D3.** `ci-watch` re-reads the PR head on each poll; if it moved it prints `CI FAIL head moved <sha>` and exits 1 (the main agent restarts it). Undo: drop the check.
- **D4.** `ci-watch` reruns only when the run is completed, on attempt 1, and a failed step matches the list; a failed rerun call is `CI FAIL`. Interval and limit come from `FLOW_CI_WATCH_INTERVAL` (default 30) and `FLOW_CI_WATCH_LIMIT` (default 1500 seconds) so tests are fast.
- **D5.** Superseded by engineer decision 4: the entries `Bash(scripts/flow/issue-comment *)` and `Bash(./scripts/flow/issue-comment *)` go into all three permission files; in `opencode.json` and `.codex/rules/flow.rules` next to the `gate-status` and `ci-watch` entries, because those files have no `gh issue create` entry; in `.claude/settings.json` next to `gh issue create` or the other flow scripts.
- **D6.** `reviewer.md` names no base ref, so it gets no edit (the item says "where it names a base").
- **D7.** The state-file rename covers every real hit; the issue's file counts and its listing of `AGENTS.md` and `.agents/orchestrator.md` are not binding. The proof grep stays.
- **D8.** SC2015 in `guard_synced` is rewritten as an `if` anyway; the proof is `shellcheck -x scripts/flow/lib.sh` clean.
- **D9.** `.agents/roles/change-orchestrator.md` has no CI-wait text to replace, so it gets new text for the no-CI-wait rule.
- **D10.** Findings block: only `parse_report` in `gate-check` is rewritten (`jq` over the single `findings` fence, the same tag stream out); rounds, WARN, ambiguity and `--diff-checked` logic are unchanged. Closes made by `--diff-checked` stay in the state file `approved` log; the JSON `closes` is for later rounds only.
- **D11.** No `answered` flag for `engineer-decision` findings or questions: they stay open until a later round's `closes` names them, as today.
- **D12.** Block validation: exactly one `findings` fence; exactly one of `head` and `range` (7-40 hex; the range end is used as today); `sources_skipped` a non-empty string; every finding has an id `F<n>`, a severity, a mark from the enum and a non-empty class; every question has an id `Q<n>` and text. An unknown enum value or a missing field is UNPARSEABLE and names the problem. Marks per role are not enforced (as today).
- **D13.** `next-ids` reads ids only from files whose block parses and prints `note: <file> has no valid findings block` for the others (no prose fallback).
- **D14.** `red` is required non-empty at the tests gate (no pattern check, as today's `Red:` line).
- **D15.** Tests re-approval passes only with: an earlier tests approval in the state `approved` log, a request range whose files are all under `backend/src/test/`, task ticks or review reports, the report's range equal to the request range, and `reapproval` equal to `tests changed after pass 2`. No backend-green check (the tests gate reads no CI). `gate-check` prints an `ok   re-approval` line; `gate-approve` adds "; re-approval: tests changed after pass 2" to the comment.
- **D16.** The rename touches only the 7 literal `reports/delegated-mode.md` hits (refines D7). The tracked doc `.agents/delegated-mode.md` and every reference to it stay.
- **D17.** Task order, so that `scripts/flow/test` passes after every group: 1 small script fixes; 2 state-file rename; 3 `ci-watch` and permission entries; 4 findings block in one commit; 5 tests-gate items; 6 text-only items, then `scripts/setup-agents`; 7 proofs.
- **D18.** Bootstrapping: the spec-gate reports of this PR use the old line markers (the head `gate-check` is old at the spec gate). Every code-gate review of this PR is a JSON block. See `design.md` "Bootstrapping".
- **D19.** After group 4 a role whose reports in the change folder are old-format is re-run in the block format; the orchestrator first moves that role's old-format files to `.agents/reports/<change>/old/` (gitignored; `gate-check` and `next-ids` glob only the change folder itself), so that role's numbering restarts. An old-format report left in the folder is UNPARSEABLE ("no findings block"); `next-ids` prints its note. Undo: keep a one-time legacy reader instead.
- **D20.** When `reapproval` is set (and D15 holds), `red` is not required in that report. Undo: require `red` from the pass-1 round.
- **D21.** `ci-watch` details: head from `gh pr view --json headRefOid`; run is the newest `gh run list --workflow ci.yml --commit <head> --event pull_request`; steps from `gh run view --json jobs,attempt`; `ci-ok` and skipped jobs never count as failed jobs; the 25-minute limit includes the rerun; usage error exits 2; at `tests`, an all-green run prints `CI green` (exit 0; the red proof is the reviewer's `red` field, not CI). Undo: change the lines in `ci-watch`.
- **D22.** Placement of the follow-up issues rule (Clarifications item 3): written once, as a new paragraph "**Follow-up issues.**" in `openspec/workflow.md` (after "Tooling changes"), covering every place an issue is filed (step 5 "turn findings outside the change into issues", findings marked `issue` at step 10, the re-review rule's "files one issue for the root cause" case, and the unattended standing permission), with a pointer to it in step 5 of `workflow.md`. `.agents/delegated-mode.md` "Standing permissions" says follow-up issues are created as that paragraph says. `.agents/roles/snippets/triage.md` gets no edit: it only marks findings and never tells a role to file an issue. Undo: delete the paragraph and the reference.
- **D23.** `gh issue list --search`, which the follow-up issues rule (Clarifications item 3) uses, has no allow entry. Choice: no new entry in this PR; the search may prompt once in a run. Reason: the engineer decided only the `ci-watch` and `issue-comment` entries; the orchestrator does not widen permissions on its own, and a read-only prompt does not block correctness. Undo: add `Bash(gh issue list *)` next to `gh issue create` in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`.
- **D24.** Final-review finding 4 (`.agents/reports/workflow-rules/final-review-1.md`): the tests re-approval was refused for a range with a `tasks.md` tick. The engineer gave two options: allow the files `only_bookkeeping` allows (the change's `tasks.md`, `.agents/reports/`), or make the roles tick only after approval. Choice (decided by the orchestrator in the unattended run, on the main agent's brief): the first, a script-only fix in `gate-check` that changes no role rule. Undo: restrict the check to `backend/src/test/` again and make the roles tick after approval.

## Research summary

- **R1 (non-gate-check items).** `ci.yml` is the only workflow; jobs `backend`, `frontend`, `coverage`, `e2e`, `ci-ok`; the step names of the rerun list exist (`Run npm ci` is the unnamed frontend step); each job has a 20-minute timeout, so 25 minutes fits. The fake `gh` in `scripts/flow/test` (`fakegc`, about lines 630-693) can be extended with `run rerun`, `attempt` and steps. Permission anchors: `.claude/settings.json` lines 29-30 (`gate-status`) and 49 (`gh issue create`); `opencode.json` 16-17 and `.codex/rules/flow.rules` 46-51 (`gate-status`). `shellcheck -x scripts/flow/lib.sh` is already clean locally; CI shellchecks every file in `scripts/flow`, so `ci-watch` must pass.
- **R2 (gate-check and bootstrapping).** `parse_report` (`gate-check` lines 89-132) emits tags H/F/Q/C/S/R; the rest of `gate-check` works on tags only, rounds come from file names. There are no report fixture files: reports are built inline by `gc_report` (66 calls, `scripts/flow/test` line 714) and about 12 direct writers. The state file name has 7 literal hits (`openspec/workflow.md:82`, `.agents/delegated-mode.md:7`, `.agents/roles/change-orchestrator.md:17`, `scripts/flow/lib.sh:107`, `gate-check:41`, `gate-approve:43`, `pr-draft:28`). The tests gate reads CI today (`gate-check:431-456`). The dead test block is at `scripts/flow/test` lines 27-44. Every current role already passes the new snippet-note check.

## Why

Issue #574 collects the workflow changes that came out of the reviews and unattended runs so far: size targets that make changes smaller, review rounds that stop stalling, an unattended queue rule, a CI watcher so the orchestrator does not wait for CI at the spec and tests gates, machine-readable review findings so a prose line cannot fail or pass a gate, and a set of small tooling fixes. They are one PR because the owner approves all owner-file edits together.

## What Changes

- Scripts: `scripts/flow/ci-watch` (new), `scripts/flow/issue-comment` (new, engineer decision 4), `gate-check` (findings block, tests gate without CI, re-approval), `gate-approve` (re-approval comment, state file name), `next-ids` (findings block), `lib.sh` (SC2015, state file name), `pr-draft` (state file name, `needs-spec` label), `scripts/setup-agents` (snippet note check), `scripts/check-scenario-coverage.sh` (`@Disabled` check, comment), `scripts/flow/test` and `scripts/test-scenario-coverage.sh` (new cases, dead block removed, fixtures converted).
- Text: `openspec/workflow.md`, `openspec/config.yaml`, `openspec/constitution.md` (sections 2 and 3), `AGENTS.md`, `CONTRIBUTING.md`, `.agents/delegated-mode.md`, `.agents/orchestrator.md`, `.agents/roles/` (spec-critic, frontend-spec-critic, spec-writer, change-orchestrator, code-gate-reviewer, visual-reviewer, frontend-implementer, every review role, snippets `report-format.md`, `re-review.md`, `triage.md`, `tooling-change.md`), `.agents/design/index.md`, `.github/ISSUE_TEMPLATE/task.yml`, `.github/pull_request_template.md`.
- Permission files: `ci-watch` and `scripts/flow/issue-comment` allow entries in `.claude/settings.json`, `opencode.json`, `.codex/rules/flow.rules`.
- Generated agents are rebuilt with `scripts/setup-agents` (gitignored).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a tooling change with `skip_specs: true` under constitution section 1; there are no spec deltas.

## Impact

- `scripts/flow/*`, `scripts/setup-agents`, `scripts/check-scenario-coverage.sh`, `scripts/test-scenario-coverage.sh`.
- `openspec/workflow.md`, `openspec/config.yaml`, `openspec/constitution.md`, `AGENTS.md`, `CONTRIBUTING.md`, `.agents/`, `.github/`.
- `.claude/settings.json`, `opencode.json`, `.codex/rules/flow.rules`.
- No backend, frontend, migration, dependency, spec or `ci.yml` change. The owner approves the owner-file edits at the final review.
