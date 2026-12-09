# Design

## Context

Three stalls from #127 (issue #325): skill stops before the spec gate, reused finding IDs that `gate-check` fails on or reopens, and a missing `stubs` block in `pr-block`. The decisions are in the proposal's Clarifications (D1-D7); this file describes how they are built. Constitution §7: the smallest change that removes each stall; no dependency, no migration.

## Goals / Non-Goals

Goals: finding and question numbers come from the files, not from memory (D1); a harmless reuse is a warning and an approved closure stays closed (D2, D3); stubs and migrations are published with an allowed script (D4); `/openspec-propose` and the other generic skills run to the workflow's own stops (D5); the permission files allow what the flow needs (D6, D7).
Non-goals: editing the skill files, parallel slices of one role (they already collide on `<role>-<round>.md`; Future), gate semantics beyond D2 and D3, the constitution.

## Decisions

### next-ids (D1)

- New script `scripts/flow/next-ids [<role>...]`. Read-only: no `gh`, no sync check, works before a PR exists, so it uses the branch (change name) as `change-start` does and not `guard_branch`.
- New `lib.sh` helper `report_max_ids <dir> <role>`: the highest `F<n>` and `Q<n>` over the role's rounds, from a lenient regex `^[FQ][0-9]+` after the same markdown strip `gate-check` uses (list prefix and bold removed), so half-written and UNPARSEABLE reports still count. The role match is exact (`frontend-spec-critic` is not `spec-critic`).
- Output per role, one line: `spec-critic: round 3, file .agents/reports/<change>/spec-critic-3.md, start at F8 and Q4`. The round and file are the next ones to write (highest existing round plus one) and the numbers continue after the highest `F` and `Q` of all earlier rounds. No earlier round: `round 1`, `F1`, `Q1`. No argument: every role that has a report.
- Every review brief copies its line; the snippet `report-format.md` says the brief gives the first F and Q numbers, from `next-ids`.

### gate-check duplicate rule (D2)

Rounds are processed oldest first, keeping for each ID the list of rounds that declare it. A reuse of ID X in a superseded round is WARN only if both hold:

- (a) when a later round declares X, no copy of X is open at that point (that round's `Closes:` applied first; `issue` findings are never open);
- (b) no `Closes:` line names X once X has two or more declarations (else FAIL `Closes: X is ambiguous: declared in rounds m and n`).

`F` and `Q` are separate by prefix. A duplicate inside the latest round given stays a FAIL. Case to keep: round 1 F1 closed by round 2, round 3 re-declares F1 open, a later `Closes: F1` fails through (b).

### Record of --diff-checked (D3)

- `gate-check` prints a machine line after each `CHECK diff`: `DIFFIDS <role> F3 F4 <a>..<b>`. `gate-approve` appends to its state entry the clause `diff-checked <a>..<b> <role>:F3,F4` (no ";" inside, because entries are joined by "; " in one-line state values; `state_set` and `state_get` keep one line).
- `gate-check` reads the entries of the same gate (the issue-number lookup now done late is moved into a helper run earlier). A closure applies only if gate, role and ID match, `a` equals the report's reviewed commit, and `b` is an ancestor of or equal to head; the commits after `b` are then measured from `b` and must be bookkeeping only (`workflow.md` "Re-review after a fix"). An entry without the clause (an old one) behaves as today. Report files are never changed.

### pr-block stubs (D4)

`pr-block` header, usage and `case` get `stubs`; the template gets `<!-- block:stubs --> ... <!-- /block -->` under "Pass 1 production code" (the intro comment is fixed to say the block holds stubs and migrations). An old PR without the marker gets the block appended, as for the other blocks. Docs that list the blocks are updated: `.agents/orchestrator.md`, `openspec/workflow.md` "Unattended runs", `.agents/roles/change-orchestrator.md`, `.agents/delegated-mode.md`. The `implementer` and `frontend-implementer` (twin, `AGENTS.md`) write `.agents/reports/<change>/stubs.md`; the main agent and the change-orchestrator (phase (b)) publish it with `pr-block stubs`. `config.yaml` and `CONTRIBUTING.md` point to the block.

### Skill stops (D5, D7)

Text only: the rule in `.agents/orchestrator.md` "Before a proposal", the pointer in `AGENTS.md`, and the CI wording at about line 100. The orchestrator text also lists `next-ids` in the scripts and the numbering rule at "Review reports". `.agents/delegated-mode.md` (the `approved` log format and approval step 1) and `workflow.md` "Gates" get one clause each on the WARN and the `diff-checked` record. After role and snippet edits `scripts/setup-agents` is re-run.

### Permission files (D6)

Allow `scripts/flow/next-ids *` and `./scripts/flow/next-ids *`, and `openspec validate|instructions|status|list|context *`, in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`, in each file's existing form. `openspec archive` and the rest stay as they are.

### Proof plan

Each script change has cases in `scripts/flow/test` (helpers `gc_report`, `gc_run`, `gc_has`, `ga_run`, `ga_reset`, `ga_body`; the existing reuse test and `--diff-checked` tests are updated). The `pr-block` fixture is the real template. Text edits are proven by a diff limited to the named places and `scripts/setup-agents --check`.

## UI design

UI design: none, no `frontend/` change.

## Risks / Trade-offs

- Moving `parse_report` to `lib.sh` (if needed by `next-ids`) touches the most tested path: run the whole `scripts/flow/test` before and after.
- A WARN lets a reuse through that could confuse a reader; the two conditions of D2 limit it to a reuse that cannot change which findings are open.
- The `diff-checked` clause makes the state entry longer; old entries still work.
- Allowing five `openspec` read commands widens the allow list slightly; they read only.
- The skill-stop rule is text in the orchestrator file; a model may still stop. The rule is short and names each skill to keep it findable.

## Migration Plan

No migration, no dependency. Revert the commits to restore the old scripts and text. After merge each developer runs `scripts/setup-agents` (it is also part of the tasks). The owner approves the `scripts/flow/`, role, permission and config edits at the final review.
