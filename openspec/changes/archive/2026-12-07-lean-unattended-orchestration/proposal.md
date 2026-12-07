# Proposal

## Clarifications

Issue #298 (fewer tokens and unattended runs). Tooling and workflow only: `skip_specs: true`, no spec deltas or scenarios. The engineer's words on 2026-12-05: "выполни в delegation mode #298. Сделай всё сам и решения прими тоже сам. Можешь сразу стартовать нового оркестратора на гейт. А также дай Андрею права мёржить всё без моего аппрува, кроме workflow and constitution".

The engineer then changed the scope (2026-12-05): "не делаем права андрея на мердж. Продолжи таску только то что написано в ней самой" (English: "we do not do Andrey's merge right. Continue the task with only what is written in the issue itself"). Decisions 1 and 2 record this.

### Decisions by the main agent on the engineer's delegation

1. (decided by the main agent on the engineer's delegation) Scope is only what #298 itself says: Part 1 measures 1-5 and Part 2 items 1-7. Measures 6 and 7 are out of scope ("only if this is not enough" in the issue). Part 2 may be split into a follow-up if size forces it; the orchestrator decides and logs it. The items of #288 are not done here; #288 stays open as its own issue. Only what a #298 measure itself needs is kept from #288, and each kept item is named:
   - #288 item 4 (state file): the path stays `.agents/reports/delegated-mode.md`, no rename. Only the new `key: value` format is kept, because `gate-approve` (Part 1 measure 2) parses it (decision 15).
   - #288 item 3 (stop list): the normal delegation list in `workflow.md` "Questions" stays exactly as today, with no additions. The unattended stop list keeps the wording of decision 6, because it is the #298 Part 2 item 3 list. Its three design-rule items (a new dependency C16; a design token, radius or shadow change C5; a new identity) come from #288 item 3, not from #298; they are kept because the main agent, after the engineer's scope message, decided to keep the decision 6 wording as written (they are also covered by the "role rule that says stop" clause). The owner checks the list at the final review.
   - #288 item 1 (re-review end point): only the narrow exemption that #298 Part 2 item 6 needs is kept (decision 21): lesson lines the engineer approved, committed after the gate, need no re-review. The rest of item 1 is dropped.
   - #288 items 2 and 5: dropped.
2. (decided by the main agent on the engineer's delegation) The engineer withdrew the Andrey merge right, in his own words (2026-12-05): "не делаем права андрея на мердж. Продолжи таску только то что написано в ней самой". It is not done: no owner guard, no CI job or re-run workflow, no ruleset note, no CODEOWNERS, `workflow.md` "Owner" or step 12 change. The rules for merging and the final review stay as they are.
3. (decided by the main agent on the engineer's delegation) Changes to `openspec/workflow.md`, `.agents/roles/`, `scripts/flow/` and the permission files are required by this task. Reason: the task cannot be done without them; the code gate and the final review check them.
4. (decided by the main agent on the engineer's delegation) A fresh orchestrator per phase is allowed from now on, including for this change. Reason: the engineer said to start a new orchestrator at the gate; therefore every decision and its reason is written here and in `design.md` before each gate request.

### Orchestrator decisions, to be confirmed at the spec gate

All are "decided by the orchestrator, to be confirmed at the spec gate", unless marked otherwise.

5. `skip_specs: true`. Reason: tooling and workflow only, no product behaviour.
6. (decided by the main agent on the engineer's delegation; to be checked by the owner at the final review) Unattended stop list: deleting or exposing real data; a new paid or external service; weakening authentication or access; contradicting a written engineer decision; a new dependency (design rule C16); deleting or changing a design token, radius or shadow (C5); a new identity; and any role rule that says "stop" stays a stop. Reason: a stop parks one issue, which is cheap; shipping these is harder to undo. This list is separate from the normal delegation list, which stays exactly as today in `workflow.md` "Questions" (no additions). Items of the current normal list that are not named here ("security" beyond authentication or access, "cost" beyond a new paid service) drop out of the unattended list; data exposure through logs or a leaked secret is covered only by "exposing real data". The main agent keeps this wording; the owner checks it at the final review.
7. Fix-diff limit for coordinator reads: 150 changed lines (`git diff --shortstat`); above it a fresh reviewer re-reviews. Reason: easy to tune later.
8. "Independent issue" (for the next one after a park): its issue does not name the parked issue as a dependency and the engineer's start list does not order it after it. Each change branches from `origin/main`.
9. Quiet waits: the rule is "end the turn with no text while roles run". Tool wake-ups are measured on the next run. Reason: the harness behaviour is not under our control.
10. (decided by the main agent on the engineer's delegation) `gate-approve` protection without a person: wildcard allow rules for `scripts/flow/gate-approve *` and `./scripts/flow/gate-approve *`, plus a PreToolUse hook script `.claude/hooks/gate-approve-guard` on Bash calls. The hook allows only two exact forms as the whole command. The allow rules are wildcards, so the hook also denies (exit 2), for the main agent too, a command line in which a command word of any command names the script but the line is not an exact form (extra arguments, `2>&1`, a quoted path, a chain such as `gate-check ... && gate-approve ...`, even when the approval part is exact); a chain with no call of the script passes; for a subagent it denies any command with a command word that would run the script (`bash scripts/flow/gate-approve`, `sh -c`, an env prefix, chaining; decision 22), so no prompt stalls a night run. The hook also exits 2 if `agent_id` is present (a subagent), or if the delegation quote in the state file is not found in a typed user line of the main transcript, where the quote must contain `#<issue>` and the gate word (or "unattended") and be at least 20 characters; lines with `isMeta`, `isCompactSummary`, tool results, attachments and hook or system-reminder injections do not count; a non-ASCII (Russian) quote with quotes and newlines is tested. It fails closed on any parse error. Raw `gh pr comment` and `gh pr edit` keep their prompt in interactive use; in an unattended run orchestrators and the main agent do not use commands that prompt (they use the flow scripts, such as `pr-block`), and a stalled prompt is reported in the morning. Reason: keeps a check equal to the prompt for the realistic threat (an orchestrator or other role approving) and is easy to remove. The recorded weak points are in `design.md`.
11. Orchestrator edits of PR description blocks (Live check, Decisions to check, Lessons proposed, Parked) go through a new `scripts/flow/pr-block <block> <file>`, which replaces only that block and refuses gate boxes and the Delegation line. Reason: a night run needs no `gh pr edit` prompt; the script is small and removable.
12. Report-format markers in `.agents/roles/snippets/report-format.md`, per role: first line `Head: <sha>` (or `Range: a..b`); findings `F<n> (<high|medium|low>, <mark>)` where mark is `fix-in-pr`, `issue`, `fix-in-spec` or `engineer-decision`; open questions `Q<n>`; a `Sources skipped: ...` line in every file (`none` allowed); a re-review report carries `Closes: F1 F3`. `gate-check` treats `fix-in-pr`, `fix-in-spec`, and an unanswered `engineer-decision` or `Q<n>` as open; `issue` is not open. An `engineer-decision` finding or `Q<n>` counts as answered only when a later critic or reviewer round lists it in its `Closes:` line after checking that the decision is recorded in Clarifications or `design.md`. A report without the markers makes `gate-check` print UNPARSEABLE and refuse (safe, easy to relax). Old reports and the spec gate of this very change (before the scripts exist) are checked by hand as today.
13. `gate-check` takes the report paths as arguments (from the GATE return), not by naming convention, because `reviewer` rounds are ambiguous (slice vs tests gate). Paths must lie under `.agents/reports/<change-name>/` and be the latest round per role, else it refuses. It prints about 10 lines: range against the pushed head, STALE, CI state with the names of failing jobs from `gh pr checks`, per report the head, open findings and `Sources skipped`, and the state file against the `Delegation:` line. A fix-in-pr finding with no `Closes` in a later round, fixed without a re-review, prints `CHECK diff <range>`: the main agent reads that diff only then, at most 150 changed lines, else a re-review.
14. Tests gate "red only because of the new tests": the pass-1 reviewer report carries a `Red: <n> failing, all new` line; `gate-check` checks that it is present and that `backend` is failing, and prints the other failing job names so they are not hidden. The line is the reviewer's claim, accepted with the same trust as the report itself. It is not parsed from CI logs.
15. State file: the path stays `.agents/reports/delegated-mode.md` (no rename, decision 1). Its format is a `key: value` block per issue: `change`, `issue`, `phase`, `orchestrator`, `state` (active, waiting, parked, blocked, done), `delegation` (the quote), `gates`, `unattended` (yes or no), `gate-return` (the last GATE return text of the phase, with the report paths per round). Reason: `gate-approve` and the hook parse it.
16. `gate-approve <gate> <report...>` runs `gate-check` and refuses on any failure; posts the exact comment form of `workflow.md`; ticks only that box (new `lib.sh` function `set_box`); appends `<gate>: approved <range> <date>` to the state file; is idempotent (an approval comment newer than the latest request and a ticked box give "already approved"); prints one line.
17. Permissions: allow `gate-check` and `pr-block` in `.claude/settings.json`, `opencode.json` and `.codex/rules/` (with `./` variants). `gate-approve` is allowed only in `.claude/settings.json`, with the hook of decision 10, which checks the exact forms; in `opencode.json` and the Codex rules it stays `ask` (there is no hook there; orchestrator mode is Claude Code only). Explicit ask for raw `gh pr comment` and `gh pr edit` everywhere. Grep proof that `gate-approve` is absent from the allow lists of `opencode.json` and `.codex/rules/`.
18. Scope: one change. Part 2 depends on the Part 1 scripts, and `skip_specs` has no requirement limit. The work is split into task slices.

### Fix-round decisions

Each is "decided by the orchestrator, to be confirmed at the spec gate".

19. Un-parking: a parked issue is reopened only by the engineer; a fresh orchestrator for the parked phase is started from the branch and the state file. The GATE return of each phase names the report paths, the state file gets the phase, and the `tasks.md` ticks show where a phase stopped.
20. Lesson lines (`past-misses`) are collected in the "Lessons proposed" PR block at night. The snippet edit is made only after the engineer approves them, by a fresh orchestrator, before the final review (#298 Part 2 item 6).
21. (kept from #288 item 1, decision 1) Narrow exemption in `workflow.md` "Re-review after a fix": a commit after the reviewed head needs no review only when it adds lesson lines the engineer approved (decision 20). Any other commit needs a new gate request and a review, as today.
22. (decided by the main agent on the engineer's delegation) Question: the hook kept failing review (rounds 3-5) with new bypasses and false blocks, because it imitated a bash parser. Choice: simplify it. It blocks only a command word that resolves to the approval script (name, path or glob) in first position of a command, or after `-c`, `eval` or `-exec`; arguments are never treated as commands. The spelling checks apply only to subagent calls; for the main agent the hook checks the exact approval call against the typed quote and blocks a command line in which a command word of any command (after `&&`, `;`, `||`, `|`, inside parentheses) names the script unless the whole line is the exact form (the allow rules are wildcards); arguments are never checked; it never blocks any other command. Contrived spellings (names built from parts, `$'..'`, functions, `sudo`/`env` with option arguments, `python3 -c`, pipes into `sh`) are accepted gaps in `design.md` "Weak points"; the permission prompt and `gate-check` are the real safeguards. The engineer's words: "Все глупые блоки долджны быть удалены, мы целимся на уменьшения контекста ботов, а не на блок их работы". Report: `.agents/reports/lean-unattended-orchestration/code-gate-reviewer-5.md`.

### Research angles

R1 (codebase: `scripts/flow`, permissions), R2 (web: Claude Code hooks and permissions) and R3 (codebase: the text of measures 3-5 and Part 2). Conclusions are in `design.md`, "Context" and "Decisions".

## Why

In the 2026-12-03/04 session the main agent and the orchestrators made about 73% of all cache reads, on the strong model, by re-reading large contexts and by checking each gate by hand twice. A question waited 488 minutes and stopped the whole queue. #298 asks for a cheaper and a night-capable orchestrator mode with the same gates, reviews and tests.

## What Changes

- **B. Scripts (Part 1 measures 1-2):** `scripts/flow/gate-check`, `gate-approve`, `pr-block`; markers in the report format; the `key: value` state file; a PreToolUse hook that limits `gate-approve` to the main session; permission entries in the three tools' files.
- **C. Fewer tokens (Part 1 measures 3-5):** a fresh orchestrator per phase, read limits for coordinators, short returns and silent waits.
- **D. Unattended delegation (Part 2 items 1-7):** naming, stop list, parked state, questions up front, standing permissions, decision log in the PR, morning report.

Every part keeps the check it replaces; `design.md` names the check per part.

## Capabilities

### New Capabilities
None. Tooling change, `skip_specs: true`.

### Modified Capabilities
None.

## Impact

- Files: `openspec/workflow.md`, `.agents/orchestrator.md`, `.agents/delegated-mode.md`, `.agents/roles/` (change-orchestrator and `snippets/report-format.md`), `scripts/flow/` (new scripts, `lib.sh`, tests, fixtures), `.claude/settings.json`, `opencode.json`, `.codex/rules/`, `.claude/hooks/gate-approve-guard`, `.github/pull_request_template.md` (blocks).
- No product code, no dependency, no migration.

## Out of scope

- #298 measures 6 (an outer `claude -p` per issue) and 7 (medium model for the orchestrator).
- The token measurement itself. "Done when" 2 and 3 are checked on the next comparable run; propose recording that as a follow-up issue.
- Real enforcement against a faked approval by a GitHub-side token (see the weak points in `design.md`).
- Everything else in #288, which stays open as its own issue.
- Merge rights and the final review: no agent merges, and the final review stays as it is today.
