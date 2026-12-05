# Tasks

Tooling change with `skip_specs: true`: no "Failing tests" section and no test review stop. Each task says how it is proven; the proof is recorded in the PR for the code review. Work starts after the spec gate. Slices are independent unless noted.

## 1. A. #288 text

- [ ] 1.1 Edit the five places listed in `design.md` part A (`workflow.md` lines 71 and 80, `AGENTS.md` lines 26 and 32-34, the state file name in `.agents/delegated-mode.md`, `workflow.md`, `change-orchestrator.md`, `orchestrator.md`). Proof: `grep -rn "reports/delegated-mode.md" .` finds nothing outside `openspec/changes/archive/`, and `grep -rn "delegated-mode.md"` in `design.md`, `tasks.md`, `AGENTS.md` (line 3) is checked by hand so a state-file use is not missed (the tracked file name `.agents/delegated-mode.md` stays); the edited sentences are quoted in the PR.

## 2. Report format and state file

- [ ] 2.1 Add the markers (decision 15) to `.agents/roles/snippets/report-format.md`; find the role files that cite the format with `grep -rln "report-format\|Sources skipped" .agents/roles/ .agents/*.md`, and check `frontend-X.md` for each changed `X.md` (including `frontend-spec-critic`); define markers per role, including that an `engineer-decision` or `Q<n>` is answered only by a `Closes:` line of a later round (decision 15). Run `scripts/setup-agents` and then `scripts/setup-agents --check`. Proof: `--check` prints `ok`; `grep` shows the markers in the generated role bodies; `report-format.md` documents the marker set per role.
- [ ] 2.2 Add the `key: value` state file reader and writer to `scripts/flow/lib.sh` and the new file name. Key list: decision 18 including `gate-return`. Proof: `scripts/flow/test` cases for read, write and a missing key.

## 3. gate-check

- [ ] 3.1 Add `scripts/flow/gate-check` (design B). Proof: `scripts/flow/test` fixture cases: all pass; STALE; range not at head; an open fix-in-pr finding; missing `Sources skipped`; UNPARSEABLE report; `Closes:` closing a finding; `CHECK diff` for a fixed finding with no re-review; a spec-critic report with an open `engineer-decision`, one closed by a later `Closes:` line, and one with only `issue` findings; a report path outside `.agents/reports/<change-name>/` or an old round; tests gate with and without the `Red:` line; failing job names printed; CI red at the code gate; state file against `Delegation:` mismatch.

## 4. gate-approve, hook, permissions

- [ ] 4.1 Add `scripts/flow/gate-approve` and `set_box` in `lib.sh`. Proof: test cases: refuses when `gate-check` fails; posts the exact comment; ticks only that box; appends to the state file; second run prints "already approved"; the PR description is not printed.
- [ ] 4.2 Add `.claude/hooks/gate-approve-guard` and its entry in `.claude/settings.json`. Proof: a hook test with fixture JSON inputs: subagent (`agent_id` set) blocked; chained command blocked; `bash -c`, env prefix and other forms mentioning `gate-approve` blocked; `./scripts/flow/gate-approve` allowed; quote absent, short (under 20 characters), for another issue, or only in a compact summary or a `tool_result` blocked; quote in a typed user line allowed; Russian quote with quotes and newlines allowed; unparseable input blocked. Record the weak points of `design.md` in the PR.
- [ ] 4.3 Add the permission entries for `gate-check` and `pr-block` (with `./` variants) in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`; `gate-approve` allow (two exact forms) only in `.claude/settings.json`; the ask for raw `gh pr comment` and `gh pr edit` everywhere; fix the header comments. Proof: `grep` of each file shows the entries and shows `gate-approve` absent from the allow lists of `opencode.json` and `.codex/rules/`; `scripts/setup-agents --check` is `ok`; JSON files parse.
- [ ] 4.4 Live hook check on the Claude Code version in use, recorded in the PR: a subagent Bash call of `scripts/flow/gate-approve` is blocked by the hook; a main-session call reaches the script. A fixture proves only the parser.

## 5. pr-block

- [ ] 5.1 Add `scripts/flow/pr-block` with markers `<!-- block:<name> -->` ... `<!-- /block -->` in `.github/pull_request_template.md`. Proof: test cases: replaces only the named block; adds it if missing; refuses a file with any marker, a gate box, or "Delegation:" in any case; refuses a replacement that changes the box lines; file with an end marker; boxes inside a code fence.

## 6. Orchestrator and workflow text (C)

- [ ] 6.1 Write M3, M4 and M5 into `.agents/orchestrator.md`, `.agents/delegated-mode.md`, `.agents/roles/change-orchestrator.md` and `openspec/workflow.md` as in `design.md` part C; replace the "reads the report itself" step with `gate-check` and `gate-approve` (including `orchestrator.md` lines 95-96). Include the existing sentences listed in `design.md` part C ("does not free the slot", "A blocked change is not resumed", "never two for one issue", the lost-orchestrator paragraph, "Relaying a return", the state values `waiting` and `parked`) and the `gate-return` resume list. Check `frontend-change-orchestrator.md` if it exists. Run `scripts/setup-agents`. Proof: `--check` is `ok`; `grep` for "does not free the slot" and "never two for one issue" shows only the new text; each of the three measures is found by `grep`; the PR lists the check each keeps.

## 7. Unattended text (D)

- [ ] 7.1 Write D items 1-7 into `openspec/workflow.md` "Delegation", `.agents/delegated-mode.md` and the orchestrator files (naming, the separate unattended stop list, parked state and un-parking by a fresh orchestrator, questions up front, standing permissions with the lesson-line rule, decision log, morning report); the normal "Questions" list gets only the #288 item 3 additions. Slice order for `workflow.md`: 6.1, 7.1, then 8.3. Run `scripts/setup-agents`. Proof: `--check` is `ok`; `grep` finds "unattended for", the stop list, `parked`, "Decisions to check" and "Lessons proposed".

## 8. E. CI owner guard

- [ ] 8.1 Add `scripts/ci/owner-guard` with fixtures; protected list: `workflow.md`, `constitution.md`, `.github/workflows/`, the script itself (one case per path). Proof: fixture cases: no protected file; `push` and `workflow_dispatch` (not a PR) succeed; protected file by `antonspl` (author path); non-owner author without a review fails; owner approved on head; approved on an older commit fails; dismissed or later CHANGES_REQUESTED fails; approval then dismissal; a later COMMENTED review does not hide the approval; no review; approval by another user; more than one page of reviews; files outside the protected list pass.
- [ ] 8.2 Add job `owner-approval` to `.github/workflows/ci.yml` and add it to `ci-ok` `needs` and its result check; add the `pull_request_review` re-run workflow (only for `antonspl` reviews or dismissals; waits with `gh run watch` for a run in progress; re-runs the whole run). The job succeeds on `push` and `workflow_dispatch`; `ci-ok` requires `success`. Proof: a live run of the guard on this PR, recorded as only the author path (the PR touches `workflow.md` and is authored by `antonspl`); the run link is in the PR; the review path is proved by fixtures.
- [ ] 8.3 Write the Owner role and step 12 into `openspec/workflow.md` (protected list; a PR changing a protected path needs the owner's approval or must be authored by the owner's account; Andrey's own PR; other paths need the owner or Andrey) and the comment into `.github/CODEOWNERS`; this is the last `workflow.md` slice. Proof: quoted in the PR; the "for the engineer" ruleset note in `design.md` is linked in the PR description.

## 9. Workflow follow-up

- Code review gate: run the `code-gate-reviewer`, fix findings, post the range with `gate-request`.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
- Propose a follow-up issue: measure cache reads on the next comparable run ("Done when" 2 and 3 of #298).
