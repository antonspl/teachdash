# Tasks

Tooling change with `skip_specs: true`: no "Failing tests" section and no test review stop. Each task says how it is proven; the proof is recorded in the PR for the code review. Work starts after the spec gate. Slices are independent unless noted.

## 1. A. #288 text

- [ ] 1.1 Edit the five places listed in `design.md` part A (`workflow.md` lines 71 and 80, `AGENTS.md` lines 26 and 32-34, the state file name in `.agents/delegated-mode.md`, `workflow.md`, `change-orchestrator.md`, `orchestrator.md`). Proof: `grep -rn "reports/delegated-mode.md" .` finds nothing outside `openspec/changes/archive/`; the edited sentences are quoted in the PR.

## 2. Report format and state file

- [ ] 2.1 Add the markers (decision 15) to `.agents/roles/snippets/report-format.md`; check each role file that cites the format, and `frontend-X.md` for each changed `X.md`. Run `scripts/setup-agents` and then `scripts/setup-agents --check`. Proof: `--check` prints `ok`; `grep` shows the markers in the generated role bodies.
- [ ] 2.2 Add the `key: value` state file reader and writer to `scripts/flow/lib.sh` and the new file name. Proof: `scripts/flow/test` cases for read, write and a missing key.

## 3. gate-check

- [ ] 3.1 Add `scripts/flow/gate-check` (design B). Proof: `scripts/flow/test` fixture cases: all pass; STALE; range not at head; an open fix-in-pr finding; missing `Sources skipped`; UNPARSEABLE report; `Closes:` closing a finding; `CHECK diff` for a fixed finding with no re-review; tests gate with and without the `Red:` line; CI red at the code gate; state file against `Delegation:` mismatch.

## 4. gate-approve, hook, permissions

- [ ] 4.1 Add `scripts/flow/gate-approve` and `set_box` in `lib.sh`. Proof: test cases: refuses when `gate-check` fails; posts the exact comment; ticks only that box; appends to the state file; second run prints "already approved"; the PR description is not printed.
- [ ] 4.2 Add the PreToolUse hook script and its entry in `.claude/settings.json`. Proof: a hook test with fixture JSON inputs: subagent (`agent_id` set) blocked; chained command blocked; quote absent blocked; quote in a `tool_result` only blocked; quote in a typed user line allowed; unparseable input blocked. Record the weak points of `design.md` in the PR.
- [ ] 4.3 Add the permission entries for `gate-check`, `gate-approve`, `pr-block` (with `./` variants) and the ask for raw `gh pr comment` and `gh pr edit` in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`. Proof: `grep` of each file shows the entries; `scripts/setup-agents --check` is `ok`; JSON files parse.

## 5. pr-block

- [ ] 5.1 Add `scripts/flow/pr-block`. Proof: test cases: replaces only the named block; adds it if missing; refuses a file with a gate box; refuses the Delegation line; leaves the boxes unchanged. Add the block markers to `.github/pull_request_template.md`.

## 6. Orchestrator and workflow text (C)

- [ ] 6.1 Write M3, M4 and M5 into `.agents/orchestrator.md`, `.agents/delegated-mode.md`, `.agents/roles/change-orchestrator.md` and `openspec/workflow.md` as in `design.md` part C; replace the "reads the report itself" step with `gate-check` and `gate-approve` (including `orchestrator.md` lines 95-96). Check `frontend-change-orchestrator.md` if it exists. Run `scripts/setup-agents`. Proof: `--check` is `ok`; each of the three measures is found by `grep`; the PR lists the check each keeps.

## 7. Unattended text (D)

- [ ] 7.1 Write D items 1-7 into `openspec/workflow.md` "Delegation", `.agents/delegated-mode.md` and the orchestrator files (naming, stop list, parked state, questions up front, standing permissions, decision log, morning report). Run `scripts/setup-agents`. Proof: `--check` is `ok`; `grep` finds "unattended for", the stop list, `parked`, "Decisions to check" and "Lessons proposed".

## 8. E. CI owner guard

- [ ] 8.1 Add the guard script with fixtures. Proof: fixture cases: no protected file; protected file by `antonspl`; protected file, owner approved on head; approved on an older commit; changes requested after approval; no review; approval by another user; more than one page of reviews.
- [ ] 8.2 Add job `owner-approval` to `.github/workflows/ci.yml` and add it to `ci-ok` `needs` and its result check; add the `pull_request_review` re-run workflow. Proof: a live run of the guard on this PR (the PR touches `workflow.md`, so the job must show the rule at work); the run link is in the PR.
- [ ] 8.3 Write the Owner role and step 12 into `openspec/workflow.md` and the comment into `.github/CODEOWNERS`. Proof: quoted in the PR; the "for the engineer" ruleset note in `design.md` is linked in the PR description.

## 9. Workflow follow-up

- Code review gate: run the `code-gate-reviewer`, fix findings, post the range with `gate-request`.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
- Propose a follow-up issue: measure cache reads on the next comparable run ("Done when" 2 and 3 of #298).
