# Proposal

## Clarifications

Issues #298 (fewer tokens and unattended runs) and #288 (follow-ups of the PR #287 review), done together. Tooling and workflow only: `skip_specs: true`, no spec deltas or scenarios. The engineer's words on 2026-12-05: "выполни в delegation mode #298. Сделай всё сам и решения прими тоже сам. Можешь сразу стартовать нового оркестратора на гейт. А также дай Андрею права мёржить всё без моего аппрува, кроме workflow and constitution".

### Decisions by the main agent on the engineer's delegation

1. (decided by the main agent on the engineer's delegation) #288 items 1-5 are done in this change. Reason: #298 says #288 changes the same files and should be done first or together.
2. (decided by the main agent on the engineer's delegation) Scope: #298 Part 1 measures 1-5 and Part 2 items 1-7. Measures 6 and 7 are out of scope. Part 2 may be split into a follow-up if size forces it; the orchestrator decides and logs it. Reason: measures 6-7 are "only if this is not enough" in the issue.
3. (decided by the main agent on the engineer's delegation) Andrey (@andreilebedevops) may merge without the owner's approval, except a PR that changes `openspec/workflow.md`, `openspec/constitution.md` or the files that enforce the guard (decision 22). This updates the `workflow.md` "Owner" role and step 12 and the CODEOWNERS comment, and adds a CI guard that `ci-ok` needs (decision 13). The GitHub ruleset setting is done by the engineer. Reason: the engineer's instruction. Andrey may merge his own PR without any approval, except the protected paths (the engineer's grant; step 12 says so explicitly, decision 23).
4. (decided by the main agent on the engineer's delegation) Changes to `openspec/workflow.md`, `.agents/roles/`, `scripts/flow/` and CODEOWNERS are required by this task. Reason: the task cannot be done without them; the code gate and the final review check them.
5. (decided by the main agent on the engineer's delegation) A fresh orchestrator per phase is allowed from now on, including for this change. Reason: the engineer said to start a new orchestrator at the gate; therefore every decision and its reason is written here and in `design.md` before each gate request.

### Orchestrator decisions, to be confirmed at the spec gate

All are "decided by the orchestrator, to be confirmed at the spec gate".

6. `skip_specs: true`. Reason: tooling and workflow only, no product behaviour.
7. Unattended stop list: deleting or exposing real data; a new paid or external service; weakening authentication or access; contradicting a written engineer decision; a new dependency (design rule C16); deleting or changing a design token, radius or shadow (C5); a new identity; and any role rule that says "stop" stays a stop. Reason: a stop parks one issue, which is cheap; shipping these is harder to undo. This list is separate from the normal delegation list (decision 24). Its exact wording is for the owner at the spec gate (#298 says the owner must agree). Items of the current normal list that are not named here ("security" beyond authentication or access, "cost" beyond a new paid service) drop out of the unattended list; data exposure through logs or a leaked secret is covered only by "exposing real data".
8. Fix-diff limit for coordinator reads: 150 changed lines (`git diff --shortstat`); above it a fresh reviewer re-reviews. Reason: easy to tune later.
9. "Independent issue" (for the next one after a park): its issue does not name the parked issue as a dependency and the engineer's start list does not order it after it. Each change branches from `origin/main`.
10. Quiet waits: the rule is "end the turn with no text while roles run". Tool wake-ups are measured on the next run. Reason: the harness behaviour is not under our control.
11. `gate-approve` protection without a person: allow rules for exactly two command forms, `scripts/flow/gate-approve ...` and `./scripts/flow/gate-approve ...`, as the whole command, plus a PreToolUse hook script `.claude/hooks/gate-approve-guard` on Bash calls. The hook allows only those two forms. Any other command that contains `gate-approve` (`bash scripts/flow/gate-approve`, `sh -c`, an env prefix, chaining) is denied by the hook (exit 2), so no prompt stalls a night run. The hook also exits 2 if `agent_id` is present (a subagent), or if the delegation quote in the state file is not found in a typed user line of the main transcript, where the quote must contain `#<issue>` and the gate word (or "unattended") and be at least 20 characters; lines with `isMeta`, `isCompactSummary`, tool results, attachments and hook or system-reminder injections do not count; a non-ASCII (Russian) quote with quotes and newlines is tested. It fails closed on any parse error. Raw `gh pr comment` and `gh pr edit` keep their prompt in interactive use; in an unattended run orchestrators and the main agent do not use commands that prompt (they use the flow scripts, such as `pr-block`), and a stalled prompt is reported in the morning. Reason: keeps a check equal to the prompt for the realistic threat (an orchestrator or other role approving) and is easy to remove. Weak points are in `design.md`.
12. Orchestrator edits of PR description blocks (Live check, Decisions to check, Lessons proposed, Parked) go through a new `scripts/flow/pr-block <block> <file>`, which replaces only that block and refuses gate boxes and the Delegation line. Reason: a night run needs no `gh pr edit` prompt; the script is small and removable.
13. CI owner guard: job `owner-approval` in `ci.yml`, which `ci-ok` needs, running the script `scripts/ci/owner-guard`. It succeeds (with "not a PR" or "no protected path") on `push`, `workflow_dispatch` and on PRs not touching a protected path; no `if:` skips it. On a PR touching a protected path it passes if the author is `antonspl` or the latest non-COMMENTED review (APPROVED, CHANGES_REQUESTED, DISMISSED) of `antonspl` is APPROVED on the head commit. It reads reviews from the API at run time, never from the event payload. A separate workflow on `pull_request_review` (submitted, dismissed) acts only when the review author is `antonspl` or the event is a dismissal; it finds the latest `ci` run for the PR head SHA, waits for it with `gh run watch` if it is in progress, then re-runs the whole run (not `--failed`), so a passed guard is re-evaluated. Reason: a review-event check run may not attach to the head SHA. "Author is `antonspl` passes" stays because GitHub does not let the owner approve his own PR (decision 25 records the residual risk).
14. Ruleset setup is recommended to the engineer in `design.md` (two rulesets: a review rule with an Andrey bypass; `ci-ok` required with no bypass). The engineer does it, not this change.
15. Report-format markers in `.agents/roles/snippets/report-format.md`, per role: first line `Head: <sha>` (or `Range: a..b`); findings `F<n> (<high|medium|low>, <mark>)` where mark is `fix-in-pr`, `issue`, `fix-in-spec` or `engineer-decision`; open questions `Q<n>`; a `Sources skipped: ...` line in every file (`none` allowed); a re-review report carries `Closes: F1 F3`. `gate-check` treats `fix-in-pr`, `fix-in-spec`, and an unanswered `engineer-decision` or `Q<n>` as open; `issue` is not open. An `engineer-decision` finding or `Q<n>` counts as answered only when a later critic or reviewer round lists it in its `Closes:` line after checking that the decision is recorded in Clarifications or `design.md`. A report without the markers makes `gate-check` print UNPARSEABLE and refuse (safe, easy to relax). Old reports and the spec gate of this very change (before the scripts exist) are checked by hand as today.
16. `gate-check` takes the report paths as arguments (from the GATE return), not by naming convention, because `reviewer` rounds are ambiguous (slice vs tests gate). Paths must lie under `.agents/reports/<change-name>/` and be the latest round per role, else it refuses. It prints about 10 lines: range against the pushed head, STALE, CI state with the names of failing jobs from `gh pr checks`, per report the head, open findings and `Sources skipped`, and the state file against the `Delegation:` line. A fix-in-pr finding with no `Closes` in a later round, fixed without a re-review, prints `CHECK diff <range>`: the main agent reads that diff only then, at most 150 changed lines, else a re-review.
17. Tests gate "red only because of the new tests": the pass-1 reviewer report carries a `Red: <n> failing, all new` line; `gate-check` checks that it is present and that `backend` is failing, and prints the other failing job names so they are not hidden. The line is the reviewer's claim, accepted with the same trust as the report itself. It is not parsed from CI logs.
18. State file renamed `.agents/reports/orchestrator-state.md`, with a `key: value` block per issue: `change`, `issue`, `phase`, `orchestrator`, `state` (active, waiting, parked, blocked, done), `delegation` (the quote), `gates`, `unattended` (yes or no), `gate-return` (the last GATE return text of the phase, with the report paths per round).
19. `gate-approve <gate> <report...>` runs `gate-check` and refuses on any failure; posts the exact comment form of `workflow.md`; ticks only that box (new `lib.sh` function `set_box`); appends `<gate>: approved <range> <date>` to the state file; is idempotent (an approval comment newer than the latest request and a ticked box give "already approved"); prints one line.
20. Permissions: allow `gate-check` and `pr-block` in `.claude/settings.json`, `opencode.json` and `.codex/rules/` (with `./` variants). `gate-approve` is allowed only in `.claude/settings.json`, and only in the two exact forms of decision 11 with the hook; in `opencode.json` and the Codex rules it stays `ask` (there is no hook there; orchestrator mode is Claude Code only). Explicit ask for raw `gh pr comment` and `gh pr edit` everywhere. Grep proof that `gate-approve` is absent from the allow lists of `opencode.json` and `.codex/rules/`.
21. Scope: one change. Part 2 depends on the Part 1 scripts, and `skip_specs` has no requirement limit. The work is split into task slices.

### Fix-round decisions (spec-critic round 1)

Each is "decided by the orchestrator, to be confirmed at the spec gate".

22. The guard protects `openspec/workflow.md`, `openspec/constitution.md` AND the files that enforce the guard: `.github/workflows/` and `scripts/ci/owner-guard`. Reason: otherwise the exception can be removed by a PR that Andrey may merge. All other owner-approval paths (`openspec/config.yaml`, CODEOWNERS, the permission files, the hook, `scripts/flow/`, `scripts/setup-agents`, `.agents/roles/`) follow the engineer's literal words: Andrey may merge them without the owner's approval. The `workflow.md` "Owner" text and the CODEOWNERS comment say: changes to those need the approval of the owner or Andrey. Flagged for confirmation at the gate: this is security-relevant, because Andrey can then edit the permission files, the hook and `scripts/flow/` alone.
23. Andrey may merge his own PR without any approval, except the protected paths (decision 22). Step 12 says so explicitly. Ruleset note: two rulesets, the `ci-ok` one without bypass. Reason: the engineer's grant.
24. Two separate lists. The normal delegation list in `workflow.md` "Questions" stays as today plus the #288 item 3 design-rule decisions (C16, C5, identity). The unattended stop list (decision 7) is separate: the #298 wording plus new dependency, token/radius/shadow, new identity and role "stop" rules. Its exact wording is for the owner at the spec gate.
25. "Author is `antonspl` passes" stays. Residual risk and effect: an agent PR opened in the owner's `gh` session (author `antonspl`) that touches a protected path passes the guard, and Andrey, with the ruleset bypass, could merge it without the owner's review. Reason: GitHub does not let the owner approve his own PR, so without the author path the owner could not merge his own workflow PRs through `ci-ok`; the risk is limited to PRs the owner's own session opened. Flag for the owner at the spec gate: accept this, or require the owner's review on every protected-path PR. The proof is fixture cases for `scripts/ci/owner-guard` (non-owner author without approval fails; approval on head passes; approval on an older commit fails; dismissed or later CHANGES_REQUESTED fails; a later COMMENTED review does not hide the approval; files outside the protected list pass; one case per protected path) plus the live run on this PR, recorded as only the author path.
26. Un-parking: a parked issue is reopened only by the engineer; a fresh orchestrator for the parked phase is started from the branch and the state file. The GATE return of each phase names the report paths, the state file gets the phase, and the `tasks.md` ticks show where a phase stopped.
27. Lesson lines (`past-misses`) are collected in the "Lessons proposed" PR block at night. The snippet edit is made only after the engineer approves them, by a fresh orchestrator, before the final review; the commit is covered by the later-commits rule (design A item 1).
28. Later commits after the reviewed head need no review only if they change only task ticks, generated files, archive output (moving the change folder, specs sync) or lesson lines the engineer approved. Any other commit needs a new gate request and a review.
29. Names: guard script `scripts/ci/owner-guard`; hook script `.claude/hooks/gate-approve-guard`.

### Research angles

R1 (codebase: `scripts/flow`, permissions, #288 locations), R2 (web: Claude Code hooks and permissions, GitHub rulesets and `pull_request_review`) and R3 (codebase: the text of measures 3-5 and Part 2). Conclusions are in `design.md`, "Context" and "Decisions".

## Why

In the 2026-12-03/04 session the main agent and the orchestrators made about 73% of all cache reads, on the strong model, by re-reading large contexts and by checking each gate by hand twice. A question waited 488 minutes and stopped the whole queue. #298 asks for a cheaper and a night-capable orchestrator mode with the same gates, reviews and tests. #288 fixes wording in the same files.

## What Changes

- **A. #288 items 1-5:** re-review rule gets an end point; the tick and approval ban in `AGENTS.md` gets the delegation exception; the question delegation covers the design-rule engineer decisions (the stop list); the state file is renamed; the orchestrator push path is named.
- **B. Scripts:** `scripts/flow/gate-check`, `gate-approve`, `pr-block`; markers in the report format; the renamed `key: value` state file; a PreToolUse hook that limits `gate-approve` to the main session; permission entries in the three tools' files.
- **C. Fewer tokens:** a fresh orchestrator per phase, read limits for coordinators, short returns and silent waits.
- **D. Unattended delegation:** naming, stop list, parked state, questions up front, standing permissions, decision log in the PR, morning report.
- **E. Owner approval:** Andrey merges without the owner's approval except PRs changing `workflow.md`, `constitution.md` or the guard files (decision 22); CI guard `owner-approval`, a re-run workflow, CODEOWNERS and `workflow.md` text. The engineer sets up the GitHub rulesets (note in `design.md`).

Every part keeps the check it replaces; `design.md` names the check per part.

## Capabilities

### New Capabilities
None. Tooling change, `skip_specs: true`.

### Modified Capabilities
None.

## Impact

- Files: `openspec/workflow.md`, `AGENTS.md`, `.agents/orchestrator.md`, `.agents/delegated-mode.md`, `.agents/roles/` (change-orchestrator and `snippets/report-format.md`, and the roles that cite the state file), `scripts/flow/` (new scripts, `lib.sh`, tests, fixtures), `.claude/settings.json`, `opencode.json`, `.codex/rules/`, `.github/CODEOWNERS`, `.github/workflows/ci.yml`, a new workflow file, `scripts/ci/owner-guard`, `.claude/hooks/gate-approve-guard`, `.github/pull_request_template.md` (blocks).
- No product code, no dependency, no migration.

## Out of scope

- #298 measures 6 (an outer `claude -p` per issue) and 7 (medium model for the orchestrator).
- The token measurement itself. "Done when" 2 and 3 are checked on the next comparable run; propose recording that as a follow-up issue.
- Real enforcement against a faked approval by a GitHub-side token (see the weak points in `design.md`).
- Setting the GitHub rulesets (the engineer does it).
- Changing the final review: no agent merges, and the final review stays with a code owner other than the engineer (except Andrey's own PRs, decision 23).
