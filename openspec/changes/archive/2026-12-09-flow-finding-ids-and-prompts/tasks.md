# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section and no test review task. Each task says how it is proven; the proofs go to the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`). Each group touches `scripts/`, text files or config, never `frontend/` or `backend/`. Before group 1 run the whole `scripts/flow/test` and keep the output as the baseline.

## 1. next-ids (D1)

- [x] 1.1 Add `report_max_ids <dir> <role>` to `scripts/flow/lib.sh` and the new `scripts/flow/next-ids [<role>...]` (design: next-ids). Proof: cases in `scripts/flow/test` for no report (round 1, F1, Q1), two rounds, a Q number, `frontend-spec-critic` versus `spec-critic`, a half-written report, no argument (every role with a report), a half-written highest round (the note), and no `gh` call; the change name comes from the branch (error on main or detached).
- [x] 1.2 Text: `report-format.md` (the brief gives the first F and Q, from `next-ids`), `.agents/orchestrator.md` "Review reports" and the scripts list, `.agents/roles/change-orchestrator.md` (incl. the note for an incomplete round). Proof: the diff is limited to those places; `grep -l next-ids` finds `.agents/orchestrator.md`, `.agents/roles/change-orchestrator.md` and `.agents/roles/snippets/report-format.md`; `scripts/setup-agents --check` is clean after a re-run.

## 2. gate-check duplicate rule (D2)

- [x] 2.1 Implement the WARN-or-FAIL rule in `scripts/flow/gate-check` (design: gate-check duplicate rule). Proof: cases for a closed duplicate in a superseded round (WARN), an `issue` duplicate (WARN), an open copy (FAIL), an ambiguous `Closes:` with two copies open at once (FAIL), a duplicate in the latest round (FAIL), round 1 F1, round 2 `Closes: F1` plus a re-declared F1, round 3 `Closes: F1` (passes: one open copy at each `Closes:`), `Closes: X` in the same round as the re-declaration (WARN, a restart), `Closes: X` in an earlier round than the second declaration (WARN), a `Q` ID with the same logic, a reuse in the latest round (FAIL), and the WARN line printed with exit 0; `gate-approve` prints the WARN lines on its pass path (a case with a WARN and one without); the existing reuse test (about `scripts/flow/test:1313`) is updated to the latest-round rule. `gate-check` gets a `warn()` helper.

## 3. diff-checked record (D3)

- [x] 3.1 `gate-check` prints `DIFFIDS`, `gate-approve` appends the `diff-checked` clause to its state entry and prints the WARN lines of the `gate-check` output on its pass path, `gate-check` reads it back (design: Record of --diff-checked). Proof: cases for the record after `--diff-checked`, read-back that keeps the IDs closed on re-approval, no closure with another range start, another gate, or a non-bookkeeping commit after `b`, an old entry without the clause behaving as before, a closure that survives a newer round of the same role (finding in round 1, round 2 does not close it, the recorded `a` is round 2's Head: still closed on read-back; also `a` equal to round 1's Head, and round 2 written after the approval), a newer round that re-declares the ID as open (reopens it), the finding rewritten to `high` or `engineer-decision` or the range over 150 lines on read-back (no closure); the existing `--diff-checked` tests (about `scripts/flow/test:1038`) still pass.
- [x] 3.2 Text: `openspec/workflow.md` "Gates" (one clause each on the WARN and the record), `.agents/delegated-mode.md` (the `approved` log format and approval step 1, which says `gate-approve` prints the WARN lines); the clauses say that a WARN is shown by `gate-approve` and does not change the exit code. Proof: the diff is limited to those places.

## 4. stubs block (D4)

- [x] 4.1 Add `stubs` to `scripts/flow/pr-block` (header, usage, `case`, intro comment) and the marker to `.github/pull_request_template.md` under "Pass 1 production code". Proof: cases (fixture from the real template, about `scripts/flow/test:1119`) for replacing the block, appending it to an old PR without the marker (at the end of the description), and the unknown-block message listing `stubs`.
- [x] 4.2 Text: `.agents/roles/implementer.md` (write `.agents/reports/<change>/stubs.md`, not committed; no line in `frontend-implementer.md`), `.agents/roles/change-orchestrator.md` phase (b) and the main agent's rules in `.agents/orchestrator.md` (publish it), the block lists in `.agents/orchestrator.md`, `openspec/workflow.md` "Unattended runs", `.agents/roles/change-orchestrator.md` and `.agents/delegated-mode.md`, `openspec/config.yaml` (tasks template, about line 44) and `CONTRIBUTING.md` (about line 74). Also the live-check line of `.agents/orchestrator.md` (about line 131). Proof: the diff is limited to those places; `grep -l stubs` finds every file of the block lists (`.agents/orchestrator.md`, `openspec/workflow.md`, `.agents/roles/change-orchestrator.md`, `.agents/delegated-mode.md`, `scripts/flow/pr-block`); `openspec validate --all` still passes.

## 5. Skill stops and CI wording (D5, D7)

- [x] 5.1 Add the rule to `.agents/orchestrator.md` "Before a proposal" and the one-line pointer to `AGENTS.md` "Rules for every agent" (design: Skill stops). Proof: the diff shows the stop list, the pre-authorised steps, the three named skills (`openspec-propose`, `openspec-update-change`, `openspec-archive-change`) and the line that covers `openspec-apply-change`, `openspec-explore` and `openspec-sync-specs`; no skill file is changed (`git diff --stat` has none).
- [x] 5.2 Drop "or the newest `ci.yml` run for the head" at about line 100 of `.agents/orchestrator.md`. Proof: the diff is limited to those words.

## 6. Permission files (D6)

- [x] 6.1 Allow `scripts/flow/next-ids` (both spellings) and `openspec validate`, `instructions`, `status`, `list`, `show` (not `context`) in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules`. Proof: the files stay valid (`jq` on the two JSON files); the diff is limited to the new entries; no existing `ask` or `deny` entry changes; the codex rule `match` examples pass `codex execpolicy check` if available.

## 7. Proofs (PR block "Proofs")

- [x] 7.1 Run `scripts/setup-agents` (then `--check`) after the role and snippet edits. Proof: `--check` prints no `stale`.
- [x] 7.2 Run the whole `scripts/flow/test` and `shellcheck` on the changed scripts if the repository uses it; record the output next to the baseline. `openspec validate flow-finding-ids-and-prompts --strict` passes.

## Done when

- every cause in issue #325 has a script case or a reviewed text edit named above;
- `scripts/flow/test` is green, and the baseline cases are unchanged except those named in 2.1 and 3.1.

## Workflow follow-up

- Request the code review gate after independent review and record the proofs in the PR.
- Archive the change in the same PR after code approval.
- Mark the PR ready for the final code owner review (the owner approves the `scripts/flow/`, role, permission and config edits there).
