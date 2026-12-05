# Design

See `proposal.md` for the motivation and for decisions 1-21 (numbers below refer to them). UI design: none, no `frontend/` change. Scope is #298 only (decision 1).

## Context

- Role bodies are generated from `.agents/roles/*.md` by `scripts/setup-agents`; run it after every role edit. When `X.md` changes, check `frontend-X.md` (AGENTS.md).
- `scripts/flow/` has `lib.sh`, `gate-status`, `gate-request`, `pr-draft`, `pr-ready`, `change-start`, `issue-brief` and `test` (jq fixtures plus a fake `gh`; CI runs it). Scripts listed in the permission files run their child `gh` without a prompt. `gh pr comment` and `gh pr edit` are in no list, so they prompt.
- The state file is `.agents/reports/delegated-mode.md`, free text today, and keeps that path (decision 1). The gate box regex is in `gate-status`; the boxes are in `.github/pull_request_template.md`.
- Reports are free text (`F1 (high, fix in PR) ...`); closure is not in the file; `Sources skipped:` is required only in the return.

## Goals / Non-Goals

Goals: the main agent and orchestrators read less and approve by a script that runs the same checks as today; the run can go on unattended with every decision logged.
Non-goals: a GitHub-side approval token; measures 6-7; the token measurement; the rest of #288; merge rights.

## Decisions

Each part says what changes, in which files, and which check it keeps.

### B. Scripts, report markers, state file, hook

- **State file** (decision 15): `.agents/reports/delegated-mode.md` (path unchanged), one block per issue with the keys `change`, `issue`, `phase`, `orchestrator`, `state` (active, waiting, parked, blocked, done), `delegation`, `gates`, `unattended`, `gate-return`. A `lib.sh` reader gets a key by name. Keeps: the state file against the PR `Delegation:` line (a mismatch means no approval).
- **Report markers** (decision 12): one edit in `.agents/roles/snippets/report-format.md` defines markers per role: findings `F<n> (<sev>, <mark>)` with mark `fix-in-pr`, `issue`, `fix-in-spec` or `engineer-decision`; questions `Q<n>`. `gate-check` counts `fix-in-pr`, `fix-in-spec` and an unanswered `engineer-decision` or `Q<n>` as open; `issue` is not open. An `engineer-decision` finding or `Q<n>` counts as answered only when a later critic or reviewer round lists it in its `Closes:` line after checking that the decision is recorded in Clarifications or `design.md`. Old reports and the spec gate of this change are checked by hand. Keeps: `Sources skipped` now required in the file, so the check of `workflow.md` step (2) can be mechanical.
- **`gate-check <gate> <report...>`** (decisions 13, 14): new script plus `lib.sh` helpers. Reads the PR, the latest request comment `<!-- flow --> <Label> gate: please review <range>`, the pushed head, CI, the reports and the state file. Prints about 10 lines, exit 1 on any failure. Checks kept, one for one from `workflow.md` "Gates": (1) range ends at the pushed head and no STALE; (2) reports: paths under `.agents/reports/<change-name>/` and the latest round per role (decision 13), head matches, no open finding (as above), `Sources skipped`, a fixed-without-re-review finding is closed only by `Closes:` or by the `CHECK diff` rule (low severity only, diff at most 150 changed lines); (3) CI: spec none, tests `backend` failing plus the `Red:` line (the reviewer's claim, same trust as the report) and everything else per `CONTRIBUTING.md` "CI", code `ci-ok`; failing job names from `gh pr checks` are printed; the state file and `Delegation:` agree (both are agent-written; the hook, not `gate-check`, ties the quote to a typed user line). A tooling or frontend-only change has no tests gate check.
- **`gate-approve <gate> <report...>`** (decision 16): runs `gate-check`, then posts the comment `<gate> approved by the main agent on the engineer's delegation (issue #<n>; engineer's words: "<quote>")` (with `; live check not done` for a code gate with screenshots), ticks only that box with `set_box`, appends to the state file. The PR description is never printed. Keeps: the same comment form and the same box rule; no approval without a passing check.
- **Hook** (decision 10): script `.claude/hooks/gate-approve-guard`, a PreToolUse hook in `.claude/settings.json` for Bash calls. It matches the command: only `scripts/flow/gate-approve ...` and `./scripts/flow/gate-approve ...` as the whole command pass the form check; any other command that contains `gate-approve` (`bash -c`, `sh -c`, env prefix, chaining, `./` variants with extras) exits 2, so there is no prompt to stall a night run. The allow rules list exactly the two forms, so the matchers agree. It also exits 2 unless: no `agent_id` in the input (main session only); and the `delegation` quote of that issue in the state file occurs in a typed user line of the main transcript (`transcript_path` JSONL, `type:"user"`, `userType:"external"`, `isSidechain:false`, content a string or a text block; excluded: `tool_result`, `isMeta`, `isCompactSummary`, attachments, hook and system-reminder injections), and the quote contains `#<issue>` of the PR in the command and the gate word (or "unattended") and has at least 20 characters. Any parse error blocks (fail closed). Hook allow does not override ask/deny rules, and permission rules are not per subagent, so the allow rule lets every role run the script and the hook limits it. Keeps: the protection the prompt gave against an approval by a role other than the main agent, without a person at night. Raw `gh pr comment|edit` stay `ask`; in an unattended run orchestrators and the main agent do not use commands that prompt (they use the flow scripts, such as `pr-block`), and a stalled prompt is reported in the morning.
- **Weak points** (recorded, accepted): `agent_id` may be missing on some path (version not documented, seen in v2.1.92; test on the version in use); a subagent with Bash can write files, so it could edit the state file or a script (the quote check against the issue number and gate word narrows this, it does not close it); prompt injection of the main agent; the transcript may lag behind a just-typed message. Real enforcement would need a GitHub-side token; out of scope. The hook is easy to remove.
- **`pr-block <block> <file>`** (decision 11): blocks are marked `<!-- block:live-check -->` ... `<!-- /block -->` (names: live-check, decisions, lessons, parked) in `.github/pull_request_template.md`. It replaces only the content between the named pair. It refuses a file that contains any marker, a `- [ ]` or `- [x]` line, or "Delegation:" in any case, and a replacement after which the box lines differ from before (compared line by line, since `gate-status` strips comments and code fences). Keeps: gates cannot be ticked or the delegation changed through it. Cases: file with an end marker, boxes inside a code fence.
- **Permissions** (decision 17): allow `gate-check` and `pr-block` (with `./` variants) in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`. `gate-approve`: allowed only in `.claude/settings.json`, in the two exact forms, with the hook; `ask` in `opencode.json` and the Codex rules (no hook there; orchestrator mode is Claude Code only), and the header comments of those files say so. Explicit ask for raw `gh pr comment` and `gh pr edit`. Grep proof that `gate-approve` is not in the allow lists of `opencode.json` and `.codex/rules/`.
- **Tests**: `scripts/flow/test` gets fixture cases for `gate-check` and `gate-approve` (jq fixtures, fake `gh`), `pr-block` cases, and a hook test with fixture JSON inputs (subagent, chained command, `bash -c`, env prefix, `./` form, short quote, quote for another issue, quote only in a compact summary, quote only in a tool result, Russian quote with quotes and newlines, quote present, parse error), and a recorded live check (task 4.4).

### C. Fewer tokens

Files: `.agents/orchestrator.md`, `.agents/delegated-mode.md`, `.agents/roles/change-orchestrator.md`, `openspec/workflow.md` (steps and "Gates").
Existing sentences that change (grep targets; the proof is that the grep then shows only the new text): in `delegated-mode.md` "does not free the slot", "A blocked change is not resumed", "never two for one issue", the "lost orchestrator" paragraph and "Relaying a return" (a phase return `GATE` is followed by a fresh orchestrator, not a message to the old one; `DONE` is per phase), and the state values (`waiting`, `parked`). The slot rule becomes: waiting at a QUESTION or a GATE frees no slot; `done`, `blocked` and `parked` do; never two active orchestrators for one issue.
- **M3 fresh orchestrator per phase:** phases (a) clarify to the spec gate, (b) tests, (c) code, archive, `pr-ready`. After "gate g approved" the main agent starts a fresh orchestrator; not approved or comments: it resumes the same one. The start brief holds issue, change, phase, delegation and decisions. The resume list for phase (b) and (c): the state file block (including `phase` and `gate-return`), `tasks.md` ticks (they show where a phase stopped), the report paths per round from the last GATE return (saved as `gate-return`), where the implementer reports live (`.agents/reports/<change-name>/`), and `design.md`. The GATE return of each phase names the report paths; the state file gets the phase. A fresh orchestrator is also the way to un-park (D4). Final-review comments go to a fresh phase (c) orchestrator. Keeps: all gates and reviews; the next phase knows only what is written, so every decision and reason is in Clarifications or `design.md` before the gate request.
- **M4 read limits:** coordinators (main agent, orchestrators) never open a full spec, tasks file, source file or diff; they ask a researcher or reviewer. Files up to 20 lines are allowed. Fix-diff exception: at most 150 changed lines (decision 7), above it a fresh reviewer. `workflow.md` step (2) "reads the report itself" is replaced by `gate-check`, together with `orchestrator.md` lines 95-96. Keeps: the same mechanical check, now by script.
- **M5 short returns:** one return per gate, at most 8 lines, report paths and not finding text; while roles run, end the turn with no text (decision 9). Keeps: the GATE return still names the report paths and the range.

### D. Unattended delegation (Part 2 items 1-7)

Files: `openspec/workflow.md` "Delegation", `.agents/delegated-mode.md`, `.agents/orchestrator.md`, `.agents/roles/change-orchestrator.md`, `.github/pull_request_template.md` (blocks).
1. **Naming:** the engineer's own message says "unattended for #a, #b"; the main agent copies it into the state file (`unattended: yes`). It covers gates and questions. Keeps: a delegation is only the engineer's own message; the final review is never delegated.
2. **Decides itself:** when the issue, specs and decisions do not answer, a `researcher` gives options and the main agent takes the option easiest to undo, and logs it. A state file and `Delegation:` mismatch, or a denied permission prompt parks the issue; it does not ask. Orchestrators and the main agent avoid commands that prompt (they use the flow scripts), and a stalled prompt is reported in the morning (the stalled session is the problem of #298 Part 2). Critique trade-offs become logged decisions.
3. **Stop list** (decision 6): the only stops in an unattended run, a separate list from the normal delegation list, which stays exactly as today in `workflow.md` "Questions"; dropped items are named in decision 6. The main agent keeps the wording; the owner checks it at the final review. Each stop parks one issue.
4. **Parked state:** a clean pushed branch, the question in the PR ("Parked" block via `pr-block`) and in the log, `state: parked`, the slot freed; the next independent issue (decision 8) starts. A parked issue is reopened only by the engineer; it is resumed by a fresh orchestrator for the parked phase, started by the main agent from the branch and the state file.
5. **Questions up front:** before the engineer leaves, the main agent reads all issues of the run and asks the foreseeable stop-list questions in one batch.
6. **Standing permissions:** creating follow-up issues (logged); `past-misses` lessons are collected in the PR block "Lessons proposed" at night. The snippet edit (`.agents/roles/snippets/`) is made only after the engineer approves them, by a fresh orchestrator, before the final review; the commit adds only approved lesson lines, so the narrow exemption of `workflow.md` "Re-review after a fix" applies (decisions 20, 21). The exemption is the one part of #288 item 1 kept here (decision 1); its check kept: any other commit after the reviewed head needs a new gate request and a review (`gate-status` STALE catches it).
7. **Decision log:** Clarifications for decisions about the change; the PR block "Decisions to check" lists question, options, choice, reason, how to undo, report path. **Morning report:** the main agent's final reply (done, parked and why, decisions to check, what people must do), not a file.
Keeps: no agent merges; the final review is unchanged; every decision is logged.

## Risks / Trade-offs

- [The hook is bypassed by a missing `agent_id` or a subagent writing files] -> recorded weak points; the PR gate checks and the final review remain; easy to remove or harden.
- [A strict marker format breaks old reports] -> `UNPARSEABLE` refusal is safe; the relax is one edit.
- [The 150-line limit is wrong] -> one number in the text.
- [A fresh orchestrator misses context] -> brief and resume list are fixed lists; decisions must be written before the gate.
- [Size] -> the orchestrator may split Part 2 into a follow-up (decision 1).

## Migration Plan

Merge the PR. No data or deployment change. The first run after the merge uses the new scripts; Rollback: revert the PR; the scripts and hook are separable.

## Open Questions

- Exact wording of the unattended stop list (decision 6): the main agent keeps it; the owner checks it at the final review.

## Implementation decisions

Decided during implementation by the change-orchestrator on the main agent's delegation (easiest to undo).

- gate-check exit codes: 0 pass, 1 fail, 2 only a `CHECK diff` is left; gate-approve treats 2 as a refusal.
- gate-check requires spec-critic or frontend-spec-critic (spec), reviewer (tests), code-gate-reviewer (code); no visual-reviewer check.
- `Closes:` IDs close open findings of earlier rounds of the same role; an unparseable earlier round fails the gate.
- The pushed head comes from the synced local HEAD; STALE comes from gate-status; at the tests gate every job except `backend` and `ci-ok` must be green.
- The state file `delegation` value must equal the PR text after `Delegation: ` exactly.
- State file format: blocks separated by a blank line, each starting `issue: <n>`; values are one line (newlines become spaces).
- The hook finds the issue from the change name in the first report path, through the state block with that `change:`; the quote must contain `#<issue>`, a gate stem (spec, test, code) or "unattended", and be at least 20 characters; typed text starting with `<` never counts; whitespace is normalized before matching.
- The approval script adds `; live check not done` when the PR live-check block is non-empty; it posts the comment first, then ticks the box.
- pr-block refuses any HTML comment marker and any unbalanced fence in the replacement; a missing block is appended at the end.
- Hook tests live in `scripts/flow/test`.
- A change-orchestrator runs one phase; `DONE` belongs to the last phase only; the state file `phase` values are clarify, tests and code.
- The approval script refuses on a `CHECK diff` (exit 2). After the diff is read, a fix needs a re-review report with `Closes:` lines before approval. This is stricter than the decision-21 / low-severity exemption, and it is easiest to undo (decided by the change-orchestrator on the main agent's delegation).
- The `Delegation:` line is still written with `gh pr edit`. In an unattended run it is written before the engineer leaves, or the issue parks.
