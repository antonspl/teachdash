# Tasks

Tooling change with `skip_specs: true`: no "Failing tests" section and no test review stop. Scope is #298 only (proposal decision 1). Each task says how it is proven; the proof is recorded in the PR for the code review. Work starts after the spec gate. Slices are independent unless noted.

## 1. Report format and state file

- [x] 1.1 Add the markers (decision 12) to `.agents/roles/snippets/report-format.md`; find the role files that cite the format with `grep -rln "report-format\|Sources skipped" .agents/roles/ .agents/*.md`, and check `frontend-X.md` for each changed `X.md` (including `frontend-spec-critic`); define markers per role, including that an `engineer-decision` or `Q<n>` is answered only by a `Closes:` line of a later round (decision 12). Run `scripts/setup-agents` and then `scripts/setup-agents --check`. Proof: `--check` prints `ok`; `grep` shows the markers in the generated role bodies; `report-format.md` documents the marker set per role.
- [x] 1.2 Add the `key: value` state file reader and writer to `scripts/flow/lib.sh`; the file path stays `.agents/reports/delegated-mode.md` (decision 15). Key list: decision 15 including `gate-return`. Proof: `scripts/flow/test` cases for read, write and a missing key.

## 2. gate-check

- [x] 2.1 Add `scripts/flow/gate-check` (design B). Proof: `scripts/flow/test` fixture cases: all pass; STALE; range not at head; an open fix-in-pr finding; missing `Sources skipped`; UNPARSEABLE report; `Closes:` closing a finding; `CHECK diff` for a fixed finding with no re-review; a spec-critic report with an open `engineer-decision`, one closed by a later `Closes:` line, and one with only `issue` findings; a report path outside `.agents/reports/<change-name>/` or an old round; tests gate with and without the `Red:` line; failing job names printed; CI red at the code gate; state file against `Delegation:` mismatch.

## 3. gate-approve, hook, permissions

- [x] 3.1 Add `scripts/flow/gate-approve` and `set_box` in `lib.sh`. Proof: test cases: refuses when `gate-check` fails; posts the exact comment; ticks only that box; appends to the state file; second run prints "already approved"; the PR description is not printed.
- [x] 3.2 Add `.claude/hooks/gate-approve-guard` and its entry in `.claude/settings.json`. Proof: a hook test with fixture JSON inputs: subagent (`agent_id` set) blocked; chained command blocked; `bash -c`, env prefix and other forms mentioning `gate-approve` blocked; `./scripts/flow/gate-approve` allowed; quote absent, short (under 20 characters), for another issue, or only in a compact summary or a `tool_result` blocked; quote in a typed user line allowed; Russian quote with quotes and newlines allowed; unparseable input blocked. Record the weak points of `design.md` in the PR.
- [x] 3.3 Add the permission entries for `gate-check` and `pr-block` (with `./` variants) in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`; `gate-approve` wildcard allow rules only in `.claude/settings.json`, limited by the hook to the two exact forms; the ask for raw `gh pr comment` and `gh pr edit` everywhere; fix the header comments. Proof: `grep` of each file shows the entries and shows `gate-approve` absent from the allow lists of `opencode.json` and `.codex/rules/`; `scripts/setup-agents --check` is `ok`; JSON files parse.
- [ ] 3.4 Live hook check on the Claude Code version in use, recorded in the PR: a subagent Bash call of `scripts/flow/gate-approve` is blocked by the hook; a main-session call reaches the script. A fixture proves only the parser.

## 4. pr-block

- [x] 4.1 Add `scripts/flow/pr-block` with markers `<!-- block:<name> -->` ... `<!-- /block -->` in `.github/pull_request_template.md`. Proof: test cases: replaces only the named block; adds it if missing; refuses a file with any marker, a gate box, or "Delegation:" in any case; refuses a replacement that changes the box lines; file with an end marker; boxes inside a code fence.

## 5. Orchestrator and workflow text (C)

- [x] 5.1 Write M3, M4 and M5 into `.agents/orchestrator.md`, `.agents/delegated-mode.md`, `.agents/roles/change-orchestrator.md` and `openspec/workflow.md` as in `design.md` part C; replace the "reads the report itself" step with `gate-check` and `gate-approve` (including `orchestrator.md` lines 95-96). Include the existing sentences listed in `design.md` part C ("does not free the slot", "A blocked change is not resumed", "never two for one issue", the lost-orchestrator paragraph, "Relaying a return", the state values `waiting` and `parked`) and the `gate-return` resume list. Check `frontend-change-orchestrator.md` if it exists. Run `scripts/setup-agents`. Proof: `--check` is `ok`; `grep` for "does not free the slot" and "never two for one issue" shows only the new text; each of the three measures is found by `grep`; the PR lists the check each keeps.

## 6. Unattended text (D)

- [x] 6.1 Write D items 1-7 into `openspec/workflow.md` "Delegation", `.agents/delegated-mode.md` and the orchestrator files (naming, the separate unattended stop list with the wording of decision 6, parked state and un-parking by a fresh orchestrator, questions up front, standing permissions with the lesson-line rule, decision log, morning report). The normal "Questions" list in `workflow.md` is not changed. Add the narrow exemption of decision 21 to "Re-review after a fix" in `workflow.md` (lesson lines the engineer approved, committed after the gate). Run `scripts/setup-agents`. Proof: `--check` is `ok`; `grep` finds "unattended for", the stop list, `parked`, "Decisions to check" and "Lessons proposed"; `git diff` of `workflow.md` "Questions" is empty; the PR notes that the owner checks the stop list at the final review.

## 7. Workflow follow-up

- Code review gate: run the `code-gate-reviewer`, fix findings, post the range with `gate-request`.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
- Propose a follow-up issue: measure cache reads on the next comparable run ("Done when" 2 and 3 of #298).
