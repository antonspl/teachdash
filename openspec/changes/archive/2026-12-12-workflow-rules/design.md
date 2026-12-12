# Design

## Context

Issue #574 lists 36 Scope items (the 35 of the issue plus the follow-up issues item, engineer decision 3); most are text edits, six change scripts. The decisions are in the proposal's Clarifications (D1-D23); this file describes how they are built. Constitution section 7: the smallest change per item; no dependency, no migration, no `frontend/` or `backend/` change.

## Goals / Non-Goals

Goals: every Scope item of #574 is done in one PR; `scripts/flow/test` is green after every task group; the proofs go to the PR "Proofs" block.
Non-goals: stacked-change or parallel-run tooling; new edge-case fixes in `.claude/hooks/gate-approve-guard` (it stays; a new bypass is added to its header list, not patched); a per-role round cap of 3; dropping the `needs-spec` label.

## Decisions

### Findings block (D10-D14)

A review report ends with exactly one fenced block labelled `findings` that holds JSON. `gate-check` and `next-ids` read only this block, with `jq`; prose is never parsed.

```json
{
  "head": "<sha>",
  "sources_skipped": "none",
  "red": "<pass-1 line>",
  "reapproval": "tests changed after pass 2",
  "findings": [
    {"id": "F1", "severity": "high|medium|low", "mark": "fix-in-pr|issue|fix-in-spec|engineer-decision", "class": "<short text>"}
  ],
  "questions": [{"id": "Q1", "text": "..."}],
  "closes": ["F1", "Q1"]
}
```

- Exactly one of `head` or `range` (`"range": "<a>..<b>"`). Each is 7-40 hex characters; the range end is used as today.
- `sources_skipped` is a non-empty string (`"none"` allowed). `red` and `reapproval` appear at the tests gate only; `red` must be `<n> failing, all new` with n above 0, from a `reviewer` report (D14, D25), unless `reapproval` is set (D20); with an earlier tests approval and a request range that modifies or deletes an existing test file, the re-approval path is forced (D26, D31); a control character in either field is UNPARSEABLE.
- `findings`, `questions` and `closes` are lists and may be empty. A finding needs an id `F<n>`, a severity, a mark from the enum and a non-empty `class`. A question needs an id `Q<n>` and non-empty text.
- Exactly one `findings` fence. A missing fence, two fences, malformed JSON, a missing field or an unknown enum value is UNPARSEABLE and the message names the problem (D12). Marks per role are not enforced, as today.
- Only `parse_report` in `gate-check` is rewritten. It runs `jq` over the fence and emits the same tag stream (H/F/Q/C/S/R) as before, so rounds (from file names), WARN, ambiguity and the `--diff-checked` logic are unchanged (D10). A closure by `--diff-checked` stays in the state file `approved` log; the JSON `closes` serves later rounds only. `engineer-decision` findings and questions have no `answered` flag; they stay open until a later round's `closes` names them (D11).
- `next-ids` and `report_max_ids` read ids only from files whose block parses; for any other file `next-ids` prints `note: <file> has no valid findings block` (D13). No prose fallback. Old-format reports (D19): `gate-check` reports an old-format file in the change folder as UNPARSEABLE "no findings block"; the orchestrator moves such files to `.agents/reports/<change>/old/` before re-running that role in the block format, and a file under `old/` is ignored by `gate-check` and `next-ids` (they glob only the change folder). Cases: an old-format report is UNPARSEABLE; `next-ids` prints the note for it; a file under `old/` is ignored.
- The old line markers (`Head:`, `F<n> (...)`, `Q<n>:`, `Sources skipped:`, `Closes:`, `Red:`) are removed from `report-format.md` and the parser. Every review role names the block in its output section. `gc_report` and the direct report writers in `scripts/flow/test` are converted to the block. New cases: valid block, missing block, malformed JSON, a prose line that looks like a finding (no effect).

### ci-watch (D1-D4)

`scripts/flow/ci-watch <pr> <spec|tests|code>`, run in the background by the main agent, which reacts only to `CI FAIL`.

- Head is read with `gh pr view --json headRefOid`; the run is the newest `gh run list --workflow ci.yml --commit <head> --event pull_request` (as `ci_read` does); jobs and steps come from `gh run view --json jobs,attempt`. `ci-ok` and skipped jobs never count as failed jobs, so `CI expected red (backend)` means only the `backend` job failed (D21).
- Polls the CI run of the PR head every `FLOW_CI_WATCH_INTERVAL` seconds (default 30) for at most `FLOW_CI_WATCH_LIMIT` seconds (default 1500, 25 minutes; each `ci.yml` job has a 20-minute timeout). Both variables exist so tests run fast.
- Output is exactly one line: `CI green`; `CI expected red (backend)` (tests gate only, only the `backend` job failed, with `Test` among its failed steps); `CI FAIL backend (infrastructure)` (tests gate, only `backend` failed, without `Test` among its failed steps); `CI FAIL <jobs>`; `CI FAIL timeout (<reason>)` when the run is still running or absent at the limit (D2); `CI FAIL head moved <sha>` when the PR head changed since the start (D3, the head is re-read each poll). A cancelled run is not a failure: the watch keeps polling until the limit and then prints the timeout line; a cancelled job in a run that was not cancelled counts as failed. Exit 0 for the first two, exit 1 for every `CI FAIL`. A bad argument or an unknown gate is a usage error (exit 2). The limit includes the rerun: it does not reset. A rerun is made only when the whole run is completed (D4); while other jobs still run, it waits. At the `tests` gate an all-green run prints `CI green` (exit 0): the red proof is the reviewer's `red` field, not CI, and the main agent reads only `CI FAIL` (D21). Copy the old `gate-check` tests-gate CI rules (`gate-check` lines 410-456) as the base. `spec` follows the `code` rule: no expected red (D1).
- Rerun (D4): when the run is completed, on attempt 1 (`gh run list --json attempt`), and a job failed in a step named `Set up job`, `Start the stack`, `Install frontend dependencies` or `Install browsers`, or whose name starts with `Run actions/` or `Run npm ci`, it runs `gh run rerun <run-id> --failed` once and keeps polling. A failed rerun call is `CI FAIL`. A second failure on attempt 2 is never rerun.
### issue-comment (engineer decision 4)

`gh issue comment` also accepts PR numbers, which would get around the ask on `gh pr comment`; so only a wrapper is allowed. Usage `scripts/flow/issue-comment <issue> <body-file>`. It refuses (exit 1, one message line) unless the first argument is digits only; when the number is a pull request (REST `gh api repos/{owner}/{repo}/issues/<n>` has a non-null `pull_request` key) or does not exist; and when the body file is missing or empty. Otherwise it posts with `gh issue comment <n> --body-file <file>` and prints one line (the comment URL). The "Research tasks" text in `openspec/workflow.md` ("Tooling changes" paragraph: a research task's result is one comment on the issue) and the "Follow-up issues" paragraph name `scripts/flow/issue-comment`.

- Allow entries `Bash(scripts/flow/ci-watch *)` and `Bash(./scripts/flow/ci-watch *)` go next to the `gate-status` entries in the three permission files; `Bash(scripts/flow/issue-comment *)` and `Bash(./scripts/flow/issue-comment *)` go next to `gh issue create` or the flow scripts in `.claude/settings.json` and next to the `gate-status` and `ci-watch` entries in `opencode.json` and `.codex/rules/flow.rules` (D5, engineer decision 4). No `gh issue comment` allow entry exists.
- Text: at the spec and tests gates the orchestrator pushes, posts the gate request and returns at once; only the code gate and `archived` wait for CI. `openspec/workflow.md` gate check (3), `.agents/delegated-mode.md` and `.agents/roles/change-orchestrator.md` say so (the last has no CI-wait text today, so it gets new text, D9).
- Cases with the extended fake `gh`: green, expected red, unexpected red, backend failed outside the `Test` step (infrastructure), a cancelled run, one rerun after an image-pull failure and no second rerun, timeout, head moved, a failed rerun call, and (D27) a failed `gh` read as a poll with the reason `gh error`: four failed reads then green passes, five in a row fail, a good poll resets the count, and the limit ends in `CI FAIL timeout (gh error)`.

### Tests gate (D15)

`gate-check` at the tests gate no longer reads CI; the red proof is the pass-1 `reviewer` report's `red` field (`<n> failing, all new`, n above 0; D25). A re-request after pass 2 passes only when all hold: an earlier tests approval is in the state `approved` log or reported by `gate-status` for the PR with a ticked box, `STALE`, by the PR author (D30); the request range modifies or deletes an existing test file (D31); every file of the request range is under `backend/src/test/`, or is a task tick (`openspec/changes/<name>/tasks.md`) or a review report (`.agents/reports/`); the report's `range` equals the request range; `reapproval` equals `tests changed after pass 2`. `gate-check` prints an `ok   re-approval` line; `gate-approve` adds "; re-approval: tests changed after pass 2" to the approval comment. The issue's "backend green instead of red" is moot: with no CI read at the tests gate there is nothing to be green. When `reapproval` is set, `red` is not required in that report (D20: the pass-1 `red` is in an earlier round and is not re-read). Cases: a test-only re-request passes with an empty `red`; a block with `reapproval` and a wrong value fails; a test-only re-request passes; the same range with a file outside `backend/src/test/` fails; a re-request without the `reapproval` field fails. With an earlier tests approval and a range that modifies or deletes an existing test file, a report with `red` and no `reapproval` is refused (D26); a range that only adds tests and stubs takes the `red` path (D31). Red cases: `0 failing, all new`, `n/a`, a `red` in a `code-gate-reviewer` report fail.

### State file rename (D7, D16)

Only the 7 literal `reports/delegated-mode.md` hits change to `reports/orchestrator-state.md`: `openspec/workflow.md:82`, `.agents/delegated-mode.md:7`, `.agents/roles/change-orchestrator.md:17`, `scripts/flow/lib.sh:107`, `gate-check:41`, `gate-approve:43`, `pr-draft:28`. The tracked doc `.agents/delegated-mode.md` and the references to it (`AGENTS.md:3`, `.agents/orchestrator.md:99`, `change-orchestrator.md:22,32`) stay. The issue's counts differ from the repo: it lists `AGENTS.md` and `.agents/orchestrator.md` (no literal hit there) and counts 2 hits in `workflow.md` and 3 in `change-orchestrator.md` (1 each). No fallback to the old name. Tests set `FLOW_STATE_FILE`, so no test depends on the name. Proof: `grep -rn "reports/delegated-mode.md" . --exclude-dir=archive` finds nothing outside `openspec/changes/archive/`.

### Smaller script items

- `guard_synced` in `lib.sh`: the `[ ... ] && [ ... ] || die` becomes an `if` calling `die` (D8; shellcheck was already clean locally, the rewrite is done anyway).
- `pr-draft`: after `gh pr create` succeeds, `gh issue edit <issue> --remove-label needs-spec`; a failure prints a warning and the exit code stays that of `gh pr create`.
- `scripts/setup-agents` `validate_roles`: for a role whose first paragraph starts "This file includes the snippet(s) ...", fail when a listed name has no `{{snippet:name}}` marker or a marker is not listed.
- `scripts/check-scenario-coverage.sh`: a `@Disabled` annotation (not `@DisabledOnOs` and the like) in a `.java` file under `backend/src/test` fails the check and names the file; the header comment is updated; the top comment gets the FRONTEND_CAPABILITIES sentence.
- `scripts/flow/test`: the dead block (lines 27-44, using `$sa` before it is defined) is removed.
- `reviewer.md` names no base ref, so the "origin/main" item changes only `code-gate-reviewer.md` (D6).

### Text items

All other items edit text as the issue names the files and the exact change. The "Hook stays" item is a decision with no edit. Round rules (re-review (a)-(d)) go to `workflow.md`, `snippets/re-review.md` and `snippets/triage.md`; the size, one-layer and capability-registration rules go to `workflow.md`, `config.yaml` and the two spec critics.
- Follow-up issues (D22): one paragraph "**Follow-up issues.**" in `openspec/workflow.md` after "Tooling changes" (search open issues with `gh issue list --search` before `gh issue create`; comment on a fitting issue with `scripts/flow/issue-comment` and log which; create a new issue only when none fits); it covers step 5, findings marked `issue` at step 10, the re-review rule's "files one issue for the root cause" case and the unattended standing permission; step 5 of `workflow.md` gets a pointer to the paragraph. `.agents/delegated-mode.md` "Standing permissions" refers to it. `snippets/triage.md` is not edited.

## Bootstrapping

1. **Spec-gate reports of this PR** use the old line markers: at the spec gate the head `gate-check` is the old one. Every code-gate review of this PR uses the JSON block; the first one runs after task group 4. Its brief quotes the block format and says it replaces the role's marker rules, because the generated agents are stale until `scripts/setup-agents` runs and the session restarts.
2. **State file.** After group 2 the head scripts read `.agents/reports/orchestrator-state.md`. The file is gitignored and only the main agent writes it, so the file in a running session keeps the old name. The main agent copies it to the new name (the old file stays, for the not-yet-merged scripts of `main`) before the first `gate-approve` or `gate-check` run from a checkout where group 2 has landed; the spec gate is approved before group 2, so it is not affected. Every GATE return after group 2 says so. There is no fallback to the old name.
3. **Old-format reports (D19).** No code-gate role report exists before group 4 in this PR; spec-critic reports are old-format and are re-parsed only on a spec re-request after group 4, so the orchestrator first moves them to `old/` and the role restarts its numbering.
4. **Task order** is D17, so that `scripts/flow/test` passes after every group.

## Risks / Trade-offs

- A rewrite of `parse_report` changes every report fixture: group 4 is one commit so no commit has a half-converted test file.
- D1-D4, D11-D15, D19-D23, D25-D31 are unattended decisions (see "Decisions to check" in the PR); each is the easiest to undo.

## Decisions to check

For the orchestrator to publish in the PR (`Decisions to check`):

- **D3 (ci-watch, head moved).** Question: what if the PR head moves while `ci-watch` runs? Options: fail with `CI FAIL head moved <sha>`; ignore bookkeeping-only moves (`only_bookkeeping`); follow the new head. Choice: fail (the main agent restarts it). Reason: even a bookkeeping push cancels the old run, so the old run's result means nothing. Undo: drop the head check in `ci-watch`.
- **D15 (tests re-approval).** Question: how does a test-only re-request after pass 2 pass? Options: the issue's "`backend` green instead of red"; the precondition rule without a CI read. Choice: precondition rule (earlier tests approval in the `approved` log, request files under `backend/src/test/` (task ticks and review reports are also allowed), report range equal to request range, `reapproval` value), no backend-green check. Reason: the tests gate reads no CI, so there is nothing to be green. Cost: a test-only re-request after a broken edit is not checked against CI until the code gate. Undo: re-add the CI read and require backend green in `gate-check` for a re-approval.
- **D22 (follow-up issues placement).** Question: where is the search-before-create rule written? Options: one paragraph in `workflow.md` plus a reference in `delegated-mode.md`; the same text in every file that files issues; also in `snippets/triage.md`. Choice: one paragraph plus a reference. Reason: one owner of the text; `triage.md` only marks findings and never files an issue. The paragraph also covers the re-review rule's "files one issue for the root cause" case, and step 5 points to it. Undo: delete the paragraph, the step-5 pointer and the reference.
- **D23 (issue search permission).** Question: `gh issue list --search`, which the follow-up issues rule (engineer decision 3) uses, has no allow entry; add one? Options: add `Bash(gh issue list *)` to the three permission files; a flow script wrapper; no new entry. Choice: no new entry in this PR; the search may prompt once in a run. Reason: the engineer decided only the `ci-watch` and `issue-comment` entries; the orchestrator does not widen permissions on its own, and a read-only prompt does not block correctness. Undo: add `Bash(gh issue list *)` next to `gh issue create` in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`.
- **D25-D31 (final-review-2, code-gate-reviewer-6).** Red pattern and reviewer-only (D25); forced re-approval when an earlier approval exists and the request range modifies or deletes an existing test file (D26); a range that only adds tests and stubs takes `red` (D31); `ci-watch` treats a failed `gh` read as a poll, 5 in a row fail (D27); `frontend-implementer` keeps "stop and report it" (D28); the round cap is a fresh report marking the open low and medium findings `issue` with the old ids in `closes`, no waiver (D29); a PR-comment tests approval counts only with a ticked box, older than the request and by the PR author, and a gate-status failure fails the check (D30). Each is the engineer's option chosen by the run; the undo of each is in `proposal.md` Clarifications.
