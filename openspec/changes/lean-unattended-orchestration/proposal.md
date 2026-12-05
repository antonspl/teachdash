# Proposal

## Clarifications

Issues #298 (fewer tokens and unattended runs) and #288 (follow-ups of the PR #287 review), done together. Tooling and workflow only: `skip_specs: true`, no spec deltas or scenarios. The engineer's words on 2026-12-05: "выполни в delegation mode #298. Сделай всё сам и решения прими тоже сам. Можешь сразу стартовать нового оркестратора на гейт. А также дай Андрею права мёржить всё без моего аппрува, кроме workflow and constitution".

### Decisions by the main agent on the engineer's delegation

1. (decided by the main agent on the engineer's delegation) #288 items 1-5 are done in this change. Reason: #298 says #288 changes the same files and should be done first or together.
2. (decided by the main agent on the engineer's delegation) Scope: #298 Part 1 measures 1-5 and Part 2 items 1-7. Measures 6 and 7 are out of scope. Part 2 may be split into a follow-up if size forces it; the orchestrator decides and logs it. Reason: measures 6-7 are "only if this is not enough" in the issue.
3. (decided by the main agent on the engineer's delegation) Andrey (@andreilebedevops) may merge without the owner's approval, except a PR that changes `openspec/workflow.md` or `openspec/constitution.md`. This updates the `workflow.md` "Owner" role and step 12 and the CODEOWNERS comment, and adds a CI guard that `ci-ok` needs: it fails on a PR touching those two files unless `antonspl` is the author or approved it, and it re-runs on `pull_request_review`. The GitHub ruleset setting is done by the engineer. Reason: the engineer's instruction.
4. (decided by the main agent on the engineer's delegation) Changes to `openspec/workflow.md`, `.agents/roles/`, `scripts/flow/` and CODEOWNERS are required by this task. Reason: the task cannot be done without them; the code gate and the final review check them.
5. (decided by the main agent on the engineer's delegation) A fresh orchestrator per phase is allowed from now on, including for this change. Reason: the engineer said to start a new orchestrator at the gate; therefore every decision and its reason is written here and in `design.md` before each gate request.

### Orchestrator decisions, to be confirmed at the spec gate

All are "decided by the orchestrator, to be confirmed at the spec gate".

6. `skip_specs: true`. Reason: tooling and workflow only, no product behaviour.
7. Unattended stop list: deleting or exposing real data; a new paid or external service; weakening authentication or access; contradicting a written engineer decision; a new dependency (design rule C16); deleting or changing a design token, radius or shadow (C5); a new identity; and any role rule that says "stop" stays a stop. Reason: a stop parks one issue, which is cheap; shipping these is harder to undo. The same list applies to #288 item 3 for a normal question delegation.
8. Fix-diff limit for coordinator reads: 150 changed lines (`git diff --shortstat`); above it a fresh reviewer re-reviews. Reason: easy to tune later.
9. "Independent issue" (for the next one after a park): its issue does not name the parked issue as a dependency and the engineer's start list does not order it after it. Each change branches from `origin/main`.
10. Quiet waits: the rule is "end the turn with no text while roles run". Tool wake-ups are measured on the next run. Reason: the harness behaviour is not under our control.
11. `gate-approve` protection without a person: an allow rule for `scripts/flow/gate-approve` only, plus a PreToolUse hook on Bash calls of it. The hook exits 2 if `agent_id` is present (a subagent), if the command is not exactly the script call (no chaining), or if the delegation quote in the state file is not found in a typed user message of the main transcript; it fails closed on any parse error. Raw `gh pr comment` and `gh pr edit` keep their current prompt. Reason: keeps a check equal to the prompt for the realistic threat (an orchestrator or other role approving) and is easy to remove. Weak points are in `design.md`.
12. Orchestrator edits of PR description blocks (Live check, Decisions to check, Lessons proposed, Parked) go through a new `scripts/flow/pr-block <block> <file>`, which replaces only that block and refuses gate boxes and the Delegation line. Reason: a night run needs no `gh pr edit` prompt; the script is small and removable.
13. CI owner guard: job `owner-approval` in `ci.yml`, which `ci-ok` needs. It passes if the PR does not touch the two files, or the author is `antonspl`, or `antonspl`'s latest review is APPROVED on the head commit. A separate workflow on `pull_request_review` (submitted, dismissed) re-runs the failed jobs of the latest `ci` run for the head SHA, because a review-event check run may not attach to the head SHA. PRs opened by agents in the owner's `gh` session have author `antonspl` and pass. The guard logic lives in a small script so it can be tested.
14. Ruleset setup is recommended to the engineer in `design.md` (two rulesets: a review rule with an Andrey bypass; `ci-ok` required with no bypass). The engineer does it, not this change.
15. Report-format markers in `.agents/roles/snippets/report-format.md`: first line `Head: <sha>` (or `Range: a..b`); findings exactly `F<n> (<high|medium|low>, <fix-in-pr|issue>)`; a `Sources skipped: ...` line in every file (`none` allowed); a re-review report carries `Closes: F1 F3`. A report without the markers makes `gate-check` print UNPARSEABLE and refuse (safe, easy to relax).
16. `gate-check` takes the report paths as arguments (from the GATE return), not by naming convention, because `reviewer` rounds are ambiguous (slice vs tests gate). It prints about 10 lines: range against the pushed head, STALE, CI state, per report the head, open fix-in-pr findings and `Sources skipped`, and the state file against the `Delegation:` line. A fix-in-pr finding with no `Closes` in a later round, fixed without a re-review, prints `CHECK diff <range>`: the main agent reads that diff only then, at most 150 changed lines, else a re-review.
17. Tests gate "red only because of the new tests": the pass-1 reviewer report carries a `Red: <n> failing, all new` line; `gate-check` checks that it is present and that `backend` is failing. It is not parsed from CI logs.
18. State file renamed `.agents/reports/orchestrator-state.md`, with a `key: value` block per issue: `change`, `issue`, `phase`, `orchestrator`, `state` (active, waiting, parked, blocked, done), `delegation` (the quote), `gates`, `unattended` (yes or no).
19. `gate-approve <gate> <report...>` runs `gate-check` and refuses on any failure; posts the exact comment form of `workflow.md`; ticks only that box (new `lib.sh` function `set_box`); appends `<gate>: approved <range> <date>` to the state file; is idempotent (an approval comment newer than the latest request and a ticked box give "already approved"); prints one line.
20. Permissions: allow `gate-check`, `gate-approve` and `pr-block` in `.claude/settings.json`, `opencode.json` and `.codex/rules/` (with `./` variants); an explicit ask for raw `gh pr comment` and `gh pr edit`. The hook (decision 11) limits `gate-approve` to the main session.
21. Scope: one change. Part 2 depends on the Part 1 scripts, and `skip_specs` has no requirement limit. The work is split into task slices.

### Research angles

R1 (codebase: `scripts/flow`, permissions, #288 locations), R2 (web: Claude Code hooks and permissions, GitHub rulesets and `pull_request_review`) and R3 (codebase: the text of measures 3-5 and Part 2). Conclusions are in `design.md`, "Context" and "Decisions".

## Why

In the 2026-12-03/04 session the main agent and the orchestrators made about 73% of all cache reads, on the strong model, by re-reading large contexts and by checking each gate by hand twice. A question waited 488 minutes and stopped the whole queue. #298 asks for a cheaper and a night-capable orchestrator mode with the same gates, reviews and tests. #288 fixes wording in the same files.

## What Changes

- **A. #288 items 1-5:** re-review rule gets an end point; the tick and approval ban in `AGENTS.md` gets the delegation exception; the question delegation covers the design-rule engineer decisions (the stop list); the state file is renamed; the orchestrator push path is named.
- **B. Scripts:** `scripts/flow/gate-check`, `gate-approve`, `pr-block`; markers in the report format; the renamed `key: value` state file; a PreToolUse hook that limits `gate-approve` to the main session; permission entries in the three tools' files.
- **C. Fewer tokens:** a fresh orchestrator per phase, read limits for coordinators, short returns and silent waits.
- **D. Unattended delegation:** naming, stop list, parked state, questions up front, standing permissions, decision log in the PR, morning report.
- **E. Owner approval:** Andrey merges without the owner's approval except PRs changing `workflow.md` or `constitution.md`; CI guard `owner-approval`, a re-run workflow, CODEOWNERS and `workflow.md` text. The engineer sets up the GitHub rulesets (note in `design.md`).

Every part keeps the check it replaces; `design.md` names the check per part.

## Capabilities

### New Capabilities
None. Tooling change, `skip_specs: true`.

### Modified Capabilities
None.

## Impact

- Files: `openspec/workflow.md`, `AGENTS.md`, `.agents/orchestrator.md`, `.agents/delegated-mode.md`, `.agents/roles/` (change-orchestrator and `snippets/report-format.md`, and the roles that cite the state file), `scripts/flow/` (new scripts, `lib.sh`, tests, fixtures), `.claude/settings.json`, `opencode.json`, `.codex/rules/`, `.github/CODEOWNERS`, `.github/workflows/ci.yml`, a new workflow file and a guard script, `.github/pull_request_template.md` (blocks).
- No product code, no dependency, no migration.

## Out of scope

- #298 measures 6 (an outer `claude -p` per issue) and 7 (medium model for the orchestrator).
- The token measurement itself. "Done when" 2 and 3 are checked on the next comparable run; propose recording that as a follow-up issue.
- Real enforcement against a faked approval by a GitHub-side token (see the weak points in `design.md`).
- Setting the GitHub rulesets (the engineer does it).
- Changing the final review: no agent merges, and the final review stays with a code owner other than the engineer.
