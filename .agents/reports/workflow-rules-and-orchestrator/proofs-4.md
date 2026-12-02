# Proofs, round 4 (fix round for code-gate-reviewer-1 F1-F12)

Commands run on the branch after the edits:
- `scripts/setup-agents` -> generated 12 agents (pre-existing warning: no codex.light in models.local); `scripts/setup-agents --check` -> `ok`.
- `scripts/flow/test` -> `flow tests: 163 passed, 0 failed`.
- `openspec validate workflow-rules-and-orchestrator --strict` -> `Change ... is valid`.
- `openspec instructions apply --change workflow-rules-and-orchestrator --json` -> JSON, 0 warnings.
- `scripts/check-design-index` -> `checked 67 references in index.md`.

## 2.2 (triage text once)
After the cut, C13 in `.agents/design/project-rules.md` holds only "No scores ..., triaged as the `triage` snippet says" and the "UI the change adds or edits" definition; the old "as step 10 says" line is gone (`grep -n "step 10\|departs from" .agents/design/project-rules.md openspec/workflow.md` -> no hit). `grep -rn "departs from" .agents` (reports and ui-ux-pro-max excluded) -> only `.agents/roles/snippets/triage.md`. Generated agents: `grep -c "departs from" .claude/agents/{reviewer,code-gate-reviewer,visual-reviewer}.md` -> 1, 1, 1.

## 6.2 (default-mode text unchanged)
`git diff 915e6969 -- .agents/orchestrator.md` is empty (this round did not touch it); `git diff origin/main -- .agents/orchestrator.md` still shows the same 6 hunks (7 sentences of D11) as proofs-2 and proofs-3.

## 6.1 affected steps (default mode, reads `workflow.md`, `orchestrator.md`, `AGENTS.md` only)
- English only: `AGENTS.md` "Rules for every agent" now has the line, so implementers and committers get it (F2); `workflow.md:93` keeps it for the main agent.
- Triage at step 10: `workflow.md:61` -> `triage` snippet; C13 points to it with no copy (F3).
- Tests gate (step 8): no new review in default mode; the Delegation paragraph says so ("without a delegation there is no such review").
- Gate-request comment: only mentioned in the Delegation paragraph, with its real text (F4). No contradiction, no pointer to `delegated-mode.md`.

## 6.3 affected steps (orchestrator mode)
- Start: brief carries issue number, change name, decisions so far, delegated gates and questions; a replacement brief says it replaces a lost one (`delegated-mode.md`, One orchestrator at a time; F8).
- Delegation source: `workflow.md` Delegation and state-file bullet say only the engineer's own message counts (F7).
- Relay a return: a turn without one of the four returns -> keep `active`, wait (F6). `DONE` -> remind the engineer of "Change archived" (F12).
- Approve a delegated tests gate: step 1 reads the gate-request comment `<!-- flow --> <Gate> gate: please review <range>`, the `reviewer` report on the pass-1 range named in `GATE tests`, CI, `gate-status`, state file against PR line; a mismatch or missing file -> do not approve, ask again (condition now in `workflow.md`; F10, F4, F1). Failed check -> send the orchestrator what is missing, wait for a new `GATE` (F5; `change-orchestrator.md` resume reasons include it).
- Orchestrator side: runs the `reviewer` only if its brief says the tests gate is delegated (F1); `reviewer.md` Check list fits a pass-1 range as it is (scenario-to-test match, migrations, secrets, scoping; "not modified in pass 2" is simply not applicable).
- Resume a `done` orchestrator for final-review comments -> `active` until `DONE` again (F9).
- PR description edits: re-read before each `gh pr edit`, change only own part, stated once in `delegated-mode.md` and once in `change-orchestrator.md` (M13 risk).

## 6.4 (no text lets an orchestrator approve or tick)
`grep -rn -i "approv"` over the listed files re-run. New hits this round: `delegated-mode.md:37` (main agent procedure, grants nothing), `change-orchestrator.md:27` (resume reason text), `AGENTS.md` unchanged lines. Only `workflow.md` "Delegation" grants an approval, to the main agent only; `change-orchestrator.md:16` still forbids approving and ticking; every other hit is a prohibition, a description of the gate, or the main agent's own procedure.

## 5.2
Ticked: the `code-gate-reviewer`'s rule table is in `code-gate-reviewer-1.md`; its two mismatching rows (English only, C13) are fixed by F2 and F3.

## Addendum: Clarifications 16 and 17 (tooling change reviews, low-fix rule)
- `scripts/setup-agents` re-run after the `change-orchestrator.md` edit; `scripts/setup-agents --check` -> `ok`.
- `openspec validate workflow-rules-and-orchestrator --strict` -> `Change ... is valid`.
- 6.2 hunk by hunk: `git diff origin/main -U0 -- .agents/orchestrator.md` shows 10 hunks (`:3`, `:16-18`, `:43-46`, `:52`, `:60`, `:64-67` (two), `:78`, `:84`, `:155`), covering the eleven sentences of `design.md` D11; each old/new text matches the table. `grep -rn "non-trivial"` in `.agents/*.md`, `.agents/roles` and `workflow.md` finds no leftover of the old rule.
- Severity: `snippets/report-format.md` asks for a severity per finding but defines no scale; the critics and reviewers add none. The rule uses the engineer's words "low" and "medium or higher".
- Other files read for contradictions: `delegated-mode.md` (GATE relay shows "what was done with each open finding"; no change needed), `workflow.md` steps 5 and 10 (step 5 edited, step 10 fine), Delegation paragraph (one sentence added: a finding fixed with no re-review is not open).
