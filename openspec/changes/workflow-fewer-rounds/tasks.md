# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section and no test review task. Each task says how it is proven; the proofs go to the PR block "Proofs". Script groups and text groups are separate slices. Before group 1 run the whole `scripts/flow/test` as the baseline (655 passed).

## 1. Gate scripts: A1, A2, A3, A5, E1 (scripts/flow)

- [ ] 1.1 `TESTS_RANGE_EXTRA` in `lib.sh` and its use in `gate-check` (A1). Proof: `scripts/flow/test` cases "tests re-approval allows proposal/design edit" and "production file still fails".
- [ ] 1.2 Union of test ranges since the last approval; `gate-approve` logs `S..HEAD` (A2). Proof: cases "tests re-approval chains two rounds", "gap in the chain refused", "no earlier approval starts at the request".
- [ ] 1.3 Whitespace-only proof and `--diff-checked` with zero reports (A3). Proof: cases "whitespace-only range passes", "token change falls to the normal path", "150-line cap skipped only for the whitespace tag".
- [ ] 1.4 `skip_specs` waives the tests-gate demand under the path condition (A5, #637). Proof: cases "skip_specs tooling change with backend test edit needs no tests gate", "skip_specs with backend/src/main still needs it", "archived folder read".
- [ ] 1.5 `retry`, `RETRY`, exit 3 in `gate-check`, `gate-approve`, `gate-status` (E1). Proof: cases "gh read fails once then passes", "persistent failure exits 3 RETRY", "real FAIL wins over RETRY", "write is not retried".

## 2. New scripts and coverage check: E3, E4, F4 (scripts)

- [ ] 2.1 `report-lint`, `RED_RE` in `lib.sh`, permission entries in `.claude/settings.json`, `opencode.json`, `.codex/rules/flow.rules` (E3). Proof: the block cases run through `gate-check` and `report-lint` ("report-lint matches parse_report"); JSON files stay valid (`jq`).
- [ ] 2.2 `scripts/check-scenario-coverage.sh` finishes the backend when the frontend is unavailable (E4). Proof: case "frontend unavailable still reports backend MISSING".
- [ ] 2.3 `flake` and its permission entries (F4). Proof: cases "flake finds the test and comments", "flake creates an issue in the milestone", "flake reruns failed jobs", and each refusal (no run, in progress, not a test step, other head, unreadable log).

## 3. Role and workflow text: A4, B, C, E2, F1-F3

- [ ] 3.1 B1-B3 and the frontend batch: `openspec/workflow.md`, `.agents/orchestrator.md`, `.agents/roles/change-orchestrator.md`, `implementer.md`, `frontend-implementer.md`, `spec-writer.md`, `snippets/triage.md`, `spec-critic.md`, `frontend-spec-critic.md`. Proof: by the diff.
- [ ] 3.2 C1-C4 and A4: `code-gate-reviewer.md`, `snippets/past-misses-code.md`, `reviewer.md`, `snippets/report-format.md` (sibling grep, `report-lint` line), `spec-writer.md`, `implementer.md`, `frontend-implementer.md` (twins together). Proof: by the diff.
- [ ] 3.3 E2, F1, F2, F3: `workflow.md`, `orchestrator.md`, `delegated-mode.md`, `change-orchestrator.md`, `.github/pull_request_template.md`. Proof: by the diff.

## 4. Proofs (PR block "Proofs")

- [ ] 4.1 Run `scripts/setup-agents`, then `scripts/setup-agents --check`. Proof: no `stale`.
- [ ] 4.2 Run the whole `scripts/flow/test` (and `shellcheck` on changed scripts if used) and `openspec validate workflow-fewer-rounds --strict`. Proof: output next to the baseline.

## Done when

- every item A1-A5, B, C, E1-E4, F1-F4 is proven by a named case or the diff;
- `scripts/flow/test` is green and baseline cases are unchanged except where the items change them.

## Workflow follow-up

- Request the code review gate after independent review and record the proofs in the PR.
- Archive the change in the same PR after code approval.
- Mark the PR ready for the final code owner review.
- After the merge: one unattended backend run and one frontend run, counting tests-gate requests and review rounds (D4); stacked changes continue in #683.
