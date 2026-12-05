# Design

See `proposal.md` for the motivation and for decisions 1-21 (numbers below refer to them). UI design: none, no `frontend/` change.

## Context

- Role bodies are generated from `.agents/roles/*.md` by `scripts/setup-agents`; run it after every role edit. When `X.md` changes, check `frontend-X.md` (AGENTS.md).
- `scripts/flow/` has `lib.sh`, `gate-status`, `gate-request`, `pr-draft`, `pr-ready`, `change-start`, `issue-brief` and `test` (jq fixtures plus a fake `gh`; CI runs it). Scripts listed in the permission files run their child `gh` without a prompt. `gh pr comment` and `gh pr edit` are in no list, so they prompt.
- The state file today is `.agents/reports/delegated-mode.md`, free text. The gate box regex is in `gate-status`; the boxes are in `.github/pull_request_template.md`.
- Reports are free text (`F1 (high, fix in PR) ...`); closure is not in the file; `Sources skipped:` is required only in the return.

## Goals / Non-Goals

Goals: the main agent and orchestrators read less and approve by a script that runs the same checks as today; the run can go on unattended with every decision logged; Andrey can merge most PRs alone.
Non-goals: a GitHub-side approval token; measures 6-7; the token measurement.

## Decisions

Each part says what changes, in which files, and which check it keeps.

### A. #288 items 1-5

| Item | Change | File | Check kept |
|---|---|---|---|
| 1 | The re-review rule covers only commits between the reviewed head and the gate request; later commits (archive, tick) need no review | `openspec/workflow.md` "Re-review after a fix" (line 71) | Every fix before the gate is still reviewed or closed by the rule |
| 2 | The tick and approval ban says "unless `workflow.md` lets the main agent tick and comment under a delegation" | `AGENTS.md` lines 32-34 | Only the engineer, or the main agent under a delegation, approves |
| 3 | The question delegation uses the stop list (decision 7): a new dependency (C16), deleting a token/radius/shadow (C5), a new identity, plus the existing security, data loss, cost, external services, contradicting a decision | `openspec/workflow.md` "Questions" (line 80) | These still go to the engineer in a normal delegation |
| 4 | State file renamed `.agents/reports/orchestrator-state.md` everywhere (grep proves the old name is gone) | `.agents/delegated-mode.md` (7), `openspec/workflow.md` (82), `.agents/roles/change-orchestrator.md` (16), `.agents/orchestrator.md` | A write into the tracked `.agents/delegated-mode.md` is no longer mistaken for the state file |
| 5 | "`pr-draft` for the first push, plain `git push` after" | `AGENTS.md` line 26 | Agents still do not push; the orchestrator pushes only its own branch |

### B. Scripts, report markers, state file, hook

- **State file** (decision 18): `.agents/reports/orchestrator-state.md`, one block per issue with the keys `change`, `issue`, `phase`, `orchestrator`, `state`, `delegation`, `gates`, `unattended`. A `lib.sh` reader gets a key by name. Keeps: the state file against the PR `Delegation:` line (a mismatch means no approval).
- **Report markers** (decision 15): one edit in `.agents/roles/snippets/report-format.md` covers every role. Keeps: `Sources skipped` now required in the file, so the check of `workflow.md` step (2) can be mechanical.
- **`gate-check <gate> <report...>`** (decisions 16, 17): new script plus `lib.sh` helpers. Reads the PR, the latest request comment `<!-- flow --> <Label> gate: please review <range>`, the pushed head, CI, the reports and the state file. Prints about 10 lines, exit 1 on any failure. Checks kept, one for one from `workflow.md` "Gates": (1) range ends at the pushed head and no STALE; (2) reports: head matches, no open fix-in-pr finding, `Sources skipped`, a fixed-without-re-review finding is closed only by `Closes:` or by the `CHECK diff` rule (low severity only, diff at most 150 changed lines); (3) CI: spec none, tests `backend` failing plus the `Red:` line and everything else per `CONTRIBUTING.md` "CI", code `ci-ok`; the state file and `Delegation:` agree. A tooling or frontend-only change has no tests gate check.
- **`gate-approve <gate> <report...>`** (decision 19): runs `gate-check`, then posts the comment `<gate> approved by the main agent on the engineer's delegation (issue #<n>; engineer's words: "<quote>")` (with `; live check not done` for a code gate with screenshots), ticks only that box with `set_box`, appends to the state file. The PR description is never printed. Keeps: the same comment form and the same box rule; no approval without a passing check.
- **Hook** (decision 11): a PreToolUse hook in `.claude/settings.json` calls a small script, for Bash calls whose command mentions `gate-approve`. It exits 2 (block) unless: no `agent_id` in the input (main session only); the command is exactly `scripts/flow/gate-approve <gate> <args>` with no chaining; and the `delegation` quote of that issue in the state file occurs in a typed user message of the main transcript (`transcript_path` JSONL lines with `type:"user"`, `userType:"external"`, `isSidechain:false`, content a string or a text block, not a `tool_result`). Any parse error blocks (fail closed). Hook allow does not override ask/deny rules, and permission rules are not per subagent, so the allow rule lets every role run the script and the hook is what limits it. Keeps: the protection the prompt gave against an approval by a role other than the main agent, without a person at night.
- **Weak points** (recorded, accepted): `agent_id` may be missing on some path (version not documented, seen in v2.1.92; test on the version in use); a subagent with Bash can write files, so it could edit the state file or a script; prompt injection of the main agent; the transcript may lag behind a just-typed message. Real enforcement would need a GitHub-side token; out of scope. The hook is easy to remove.
- **`pr-block <block> <file>`** (decision 12): replaces only the named block (Live check, Decisions to check, Lessons proposed, Parked) in the PR description, refuses a file that contains a gate box or the Delegation line. Keeps: gates cannot be ticked or the delegation changed through it.
- **Permissions** (decision 20): allow entries for the three scripts, with `./` variants, in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`; an explicit ask for raw `gh pr comment` and `gh pr edit`. Permission files need the owner's approval (CODEOWNERS).
- **Tests**: `scripts/flow/test` gets fixture cases for `gate-check` and `gate-approve` (jq fixtures, fake `gh`), `pr-block` cases, and a hook test with fixture JSON inputs (subagent, chained command, quote missing, quote present, parse error).

### C. Fewer tokens

Files: `.agents/orchestrator.md`, `.agents/delegated-mode.md`, `.agents/roles/change-orchestrator.md`, `openspec/workflow.md` (steps and "Gates").
- **M3 fresh orchestrator per phase:** phases (a) clarify to the spec gate, (b) tests, (c) code, archive, `pr-ready`. After "gate g approved" the main agent starts a fresh orchestrator; not approved or comments: it resumes the same one. The start brief holds issue, change, phase, delegation and decisions. The resume list is the state file Sessions list, `design.md` and the report paths of the last GATE return. The state file `phase` field says where it is. Final-review comments go to a fresh phase (c) orchestrator. Keeps: all gates and reviews; the next phase knows only what is written, so every decision and reason is in Clarifications or `design.md` before the gate request.
- **M4 read limits:** coordinators (main agent, orchestrators) never open a full spec, tasks file, source file or diff; they ask a researcher or reviewer. Files up to 20 lines are allowed. Fix-diff exception: at most 150 changed lines (decision 8), above it a fresh reviewer. `workflow.md` step (2) "reads the report itself" is replaced by `gate-check`, together with `orchestrator.md` lines 95-96. Keeps: the same mechanical check, now by script.
- **M5 short returns:** one return per gate, at most 8 lines, report paths and not finding text; while roles run, end the turn with no text (decision 10). Keeps: the GATE return still names the report paths and the range.

### D. Unattended delegation (Part 2 items 1-7)

Files: `openspec/workflow.md` "Delegation", `.agents/delegated-mode.md`, `.agents/orchestrator.md`, `.agents/roles/change-orchestrator.md`, `.github/pull_request_template.md` (blocks).
1. **Naming:** the engineer's own message says "unattended for #a, #b"; the main agent copies it into the state file (`unattended: yes`). It covers gates and questions. Keeps: a delegation is only the engineer's own message; the final review is never delegated.
2. **Decides itself:** when the issue, specs and decisions do not answer, a `researcher` gives options and the main agent takes the option easiest to undo, and logs it. A state file and `Delegation:` mismatch or a denied permission prompt parks the issue; it does not ask. Critique trade-offs become logged decisions.
3. **Stop list** (decision 7): the only stops. Each stop parks one issue.
4. **Parked state:** a clean pushed branch, the question in the PR ("Parked" block via `pr-block`) and in the log, `state: parked`, the slot freed; the next independent issue (decision 9) starts.
5. **Questions up front:** before the engineer leaves, the main agent reads all issues of the run and asks the foreseeable stop-list questions in one batch.
6. **Standing permissions:** creating follow-up issues (logged); `past-misses` lessons are collected in the PR block "Lessons proposed", approved once, then edited into the snippets in the same PR.
7. **Decision log:** Clarifications for decisions about the change; the PR block "Decisions to check" lists question, options, choice, reason, how to undo, report path. **Morning report:** the main agent's final reply (done, parked and why, decisions to check, what people must do), not a file.
Keeps: no agent merges; the final review stays with a code owner other than the engineer; every decision is logged.

### E. Owner approval for Andrey

- **`openspec/workflow.md`:** the "Owner" role and step 12 say Andrey may merge a PR with `ci-ok` green and no owner approval, unless it changes `openspec/workflow.md` or `openspec/constitution.md`; the owner's approval is then required.
- **`.github/CODEOWNERS`:** the header comment says the same. The entries for the two files stay (`@antonspl`); the other owner-only entries in the file are unchanged.
- **Guard script** `scripts/owner-guard` (name to be fixed when written): inputs are the changed file list, the PR author and the reviews JSON; passes if the PR touches neither file, or the author is `antonspl`, or `antonspl`'s latest review is APPROVED on the head SHA (reviews API: latest per user, paginated, `commit_id` equals the head SHA). Prints one line. Tested with fixtures.
- **`ci.yml`:** job `owner-approval` on `pull_request` runs the script (permissions `pull-requests: read`); `ci-ok` adds it to `needs`. Keeps: `ci-ok` still requires every existing job.
- **Re-run workflow** on `pull_request_review` (submitted, dismissed): finds the latest `ci` run for the head SHA and runs `gh run rerun --failed` (permission `actions: write`). Reason: the check run of a review event runs on `refs/pull/N/merge` and may not attach to the head SHA, so it would not satisfy `ci-ok`; re-running the real run does.
- **For the engineer (not done by this change):** two rulesets. Ruleset A: the PR review rule (one approval, code owner) with Andrey in the bypass list "for pull requests only". Ruleset B: required status check `ci-ok`, no bypass. Test it with a throwaway PR. Until it is set, merge rights stay as they are.
- **Note:** PRs opened by agents in the owner's `gh` session have author `antonspl` and pass the guard. A PR touching the two files that the owner authored passes without a review; the final review still applies (CODEOWNERS) .

## Risks / Trade-offs

- [The hook is bypassed by a missing `agent_id` or a subagent writing files] -> recorded weak points; the PR gate checks and the final review remain; easy to remove or harden.
- [A strict marker format breaks old reports] -> `UNPARSEABLE` refusal is safe; the relax is one edit.
- [The 150-line limit is wrong] -> one number in the text.
- [The re-run workflow does not satisfy `ci-ok`] -> live run of the guard on this PR; fallback is a manual re-run.
- [A fresh orchestrator misses context] -> brief and resume list are fixed lists; decisions must be written before the gate.
- [Size] -> the orchestrator may split Part 2 into a follow-up (decision 2).

## Migration Plan

Merge the PR. No data or deployment change. The first run after the merge uses the new scripts; the engineer sets the rulesets. Rollback: revert the PR; the scripts and hook are separable.

## Open Questions

- The name of the guard script and the hook script (decided when written; no effect on the tasks).
