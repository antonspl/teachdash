# Design

## Context

Three stalls from #127 (issue #325): skill stops before the spec gate, reused finding IDs that `gate-check` fails on or reopens, and a missing `stubs` block in `pr-block`. The decisions are in the proposal's Clarifications (D1-D9); this file describes how they are built. Constitution §7: the smallest change that removes each stall; no dependency, no migration.

## Goals / Non-Goals

Goals: finding and question numbers come from the files, not from memory (D1); a harmless reuse is a warning and an approved closure stays closed (D2, D3); stubs and migrations are published with an allowed script (D4); `/openspec-propose` and the other generic skills run to the workflow's own stops (D5); the permission files allow what the flow needs (D6, D7).
Non-goals: editing the skill files, parallel slices of one role (they already collide on `<role>-<round>.md`; Future), gate semantics beyond D2 and D3, the constitution.

## Decisions

### next-ids (D1)

- New script `scripts/flow/next-ids [<role>...]`. Read-only: no `gh`, no sync check, works before a PR exists, so it derives the change name from the current branch the way `guard_branch` does (not main, not detached), without the sync check; the change name is the branch name.
- New `lib.sh` helper `report_max_ids <dir> <role>`: the highest `F<n>` and `Q<n>` over the role's rounds, from a lenient regex `^[FQ][0-9]+` after the same markdown strip `gate-check` uses (list prefix and bold removed), so half-written and UNPARSEABLE reports still count. The role match is exact (`frontend-spec-critic` is not `spec-critic`).
- Output per role, one line: `spec-critic: round 3, file .agents/reports/<change>/spec-critic-3.md, start at F8 and Q4`. The round and file are the next ones to write (highest existing round plus one) and the numbers continue after the highest `F` and `Q` of all earlier rounds. No earlier round: `round 1`, `F1`, `Q1`. No argument: every role that has a report. If the highest round lacks a `Head` or `Sources` line (a half-written report), the line ends with a note: `note: spec-critic-2.md is incomplete; finish or delete it before gate-check`, because `gate-check` fails `UNPARSEABLE` on it for good. The orchestrator "Review reports" text says the same.
- Every review brief copies its line; the snippet `report-format.md` says the brief gives the first F and Q numbers, from `next-ids`.

### gate-check duplicate rule (D2)

Rounds are processed oldest first, keeping for each ID the list of rounds that declare it. In each round `Closes:` is applied first, then the round's declarations are added. A reuse of ID X in a superseded round is WARN only if both hold:

- (a) when a later round declares X, no copy of X is open at that point (that round's `Closes:` applied first, so `Closes: X` in the same round as the re-declaration counts; `issue` findings are never open);
- (b) a `Closes: X` closes the one open copy of X and ignores copies already closed. It is ambiguous only when two copies of X are open at the same time: FAIL `Closes: X is ambiguous: open in rounds m and n`. A `Closes: X` in the same round as a re-declaration closes the older copy, and a later `Closes: X` closes the re-declared copy.

`F` and `Q` are separate by prefix. An ID in the latest round given that an earlier round already declared, and a duplicate inside the latest round, stay a FAIL. A number declared twice inside one superseded round follows the same rule as a reuse across rounds: WARN when harmless under (a) and (b) (no open copy, no ambiguous `Closes:`), else FAIL; inside the latest round it stays a FAIL (the current test at `scripts/flow/test:1313` keeps its verdict). A round that was never meant to be the latest can be superseded by an empty extra round, which turns its reuse into a WARN under (a) and (b); this is accepted: the rule judges only the files, and `next-ids` is the guard against the reuse. Case to allow: round 1 declares F1, round 2 has `Closes: F1` and declares F1 again (a restart at F1), round 3 has `Closes: F1`: passes, because only one copy is open at each `Closes:`. Case to keep: two copies of F1 open at the same time (a re-declaration with no `Closes: F1` in that round or before) stays a FAIL under (a), and a `Closes: F1` while both are open is ambiguous under (b).

A WARN is printed by a new `warn()` helper in `gate-check` as a line `WARN <text>`. It does not change the exit code and does not stop the other checks; `gate-approve` today prints the `gate-check` output only on exit 3 or on a failure; this change makes it print the `WARN` lines of that output on its pass path too (after `PR #n: gate approved`), so the main agent sees them. `.agents/delegated-mode.md` approval step 1 says so. `workflow.md` "Gates" says so.

### Record of --diff-checked (D3, D8)

- `gate-check` prints a machine line after each `CHECK diff`: `DIFFIDS <role> F3 F4 <a>..<b>`. `gate-approve` appends to its state entry the clause `diff-checked <a>..<b> <role>:F3,F4` (no ";" inside, because entries are joined by "; " in one-line state values; `state_set` and `state_get` keep one line).
- `gate-check` reads the entries of the same gate (the issue-number lookup now done late is moved into a helper run earlier). A closure applies only if all hold: gate, role and ID match; `a` equals the Head of the round that declared the ID or of any later round of the same role (D8: the `CHECK diff` range starts at the Head of the latest round, one range covers every open ID, so `a` is the latest round's Head at the time of approval; a newer round written after the approval does not drop the closure); the ID is still `low` with `fix-in-pr` or `fix-in-spec` in the report file now being read (content binding: an ID rewritten to `high` or `engineer-decision` is not closed); `b` is an ancestor of or equal to head; `a..b` is re-measured and is at most 150 changed lines (`max_fix_lines`); the commits after `b` are measured from `b` and are bookkeeping only (`workflow.md` "Re-review after a fix"), except that this condition is skipped when `b` is an ancestor of, or equal to, the Head of the latest round of the same role: that round already reviewed past `b`, and its Head..head is judged by the normal path. A newer round of the same role that declares the same ID as open reopens it (the open computation of D2 sees a declaration after the closure). An entry without the clause (an old one) behaves as today. Report files are never changed.
- Read-back order: the closure removes the ID from the open set at the round whose Head equals `a` (a round at or after the declaring round), as a `Closes:` of that round would; a declaration of the same ID in a round after that round re-adds it. A round written after the approval that declares the ID open reopens it.

### pr-block stubs (D4)

`pr-block` header, usage and `case` get `stubs`; the template gets `<!-- block:stubs --> ... <!-- /block -->` under "Pass 1 production code" (the intro comment is fixed to say the block holds stubs and migrations). An old PR without the marker gets the block appended at the end of the description, as for the other blocks (not under "Pass 1 production code"); the docs say so. The `pr-block` header, usage and the unknown-block message list `stubs`; `.agents/orchestrator.md` (the live-check line at about line 131) names it too. The `workflow.md` tests gate says the reviewer reads the stubs and migrations; the reviewer checks that `.agents/reports/<change>/stubs.md` exists when the slice has stubs, so no script check is added. Docs that list the blocks are updated: `.agents/orchestrator.md`, `openspec/workflow.md` "Unattended runs", `.agents/roles/change-orchestrator.md`, `.agents/delegated-mode.md`. Only the backend `implementer` writes `.agents/reports/<change>/stubs.md` (gitignored, not committed); the `frontend-implementer` twin gets no stubs line (it has no pass 1, writes no stubs, and migrations are backend-only). The coordinator (the main agent or the change-orchestrator, phase (b)) publishes the file with `pr-block stubs`. `config.yaml` and `CONTRIBUTING.md` point to the block.

### Skill stops (D5, D7)

Text only: the rule in `.agents/orchestrator.md` "Before a proposal", the pointer in `AGENTS.md`, and the CI wording at about line 100. The rule says that all generic OpenSpec skills (`openspec-propose`, `-update-change`, `-archive-change`, `-apply-change`, `-explore`, `-sync-specs`) are subject to the workflow's gates and stop list instead of their own stops. The quoted skill wording is its "Planning boundary" paragraph ("After the planning artifacts are complete, stop", `.agents/skills/openspec-propose/SKILL.md`). The skills' other stops are covered by the same rule: store and project check, "ask the user to clarify" in the artifact loop, update-change's "select one" and per-edit confirmation, archive's "Cancel" and warning confirmations. The orchestrator text also lists `next-ids` in the scripts and the numbering rule at "Review reports". `.agents/delegated-mode.md` (the `approved` log format and approval step 1) and `workflow.md` "Gates" get one clause each on the WARN and the `diff-checked` record. After role and snippet edits `scripts/setup-agents` is re-run.

### Permission files (D6)

Allow `scripts/flow/next-ids *` and `./scripts/flow/next-ids *`, and `openspec validate|instructions|status|list|show *`, in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`, in each file's existing form. `openspec context` is not allowed: `--code-workspace <path> --force` overwrites files with no prompt, including the protected ones (review fix F1). The allowed `openspec` commands are validate, instructions, status, list, show. `openspec archive` and the rest stay as they are. `openspec new change` stays inside `scripts/flow/change-start` and `openspec store list` is not used (D9). The `npx -y @fission-ai/openspec@...` fallback in `change-start` is not allowed here and keeps prompting.

### Proof plan

Each script change has cases in `scripts/flow/test` (helpers `gc_report`, `gc_run`, `gc_has`, `ga_run`, `ga_reset`, `ga_body`; the existing reuse test and `--diff-checked` tests are updated). The `pr-block` fixture is the real template. Text edits are proven by a diff limited to the named places, `scripts/setup-agents --check` and grep proofs: every block-list file (`.agents/orchestrator.md`, `openspec/workflow.md`, `.agents/roles/change-orchestrator.md`, `.agents/delegated-mode.md`, `scripts/flow/pr-block`) contains `stubs`, and `next-ids` appears in `.agents/orchestrator.md`, `.agents/roles/change-orchestrator.md` and `.agents/roles/snippets/report-format.md`. The codex rule examples are checked with `codex execpolicy check` if available.

## UI design

UI design: none, no `frontend/` change.

## Risks / Trade-offs

- `gate-check` is the most tested path: run the whole `scripts/flow/test` before and after. `parse_report` is not moved.
- An empty extra round turns a latest-round reuse into a WARN; accepted, see D2.
- A `diff-checked` closure now survives newer rounds (D8); the content binding (still `low` and fixable in the report read) and the re-measured cap limit the risk.
- A WARN lets a reuse through that could confuse a reader; the two conditions of D2 limit it to a reuse that cannot change which findings are open.
- The `diff-checked` clause makes the state entry longer; old entries still work.
- Allowing five `openspec` read commands widens the allow list slightly; none has a write option.
- The skill-stop rule is text in the orchestrator file; a model may still stop. The rule is short and names each skill to keep it findable.

## Migration Plan

No migration, no dependency. Revert the commits to restore the old scripts and text. After merge each developer runs `scripts/setup-agents` (it is also part of the tasks). The owner approves the `scripts/flow/`, role, permission and config edits at the final review.
