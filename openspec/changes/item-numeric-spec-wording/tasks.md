# Tasks

Spec text only; the existing tests cover the scenarios (design.md, decision 4). No Red step, no Tests gate.

## 1. Tests: none (reason in design.md)

- [x] 1.1 No test is added or changed: no scenario ID or THEN changes, the existing tests cover R2-S8 and R2-S9 (`INVALID_FORMAT`) and every other scenario; a Red run is impossible (constitution §2 Red needs missing behaviour). No pass 1, no stubs, no migrations, no Tests gate request.

## 2. Code: none, spec text only

- [ ] 2.1 `openspec validate item-numeric-spec-wording --strict` passes.
- [ ] 2.2 `scripts/check-scenario-coverage.sh` passes (every kept scenario ID still has its test).
- [ ] 2.3 `git diff --stat origin/main...HEAD` shows nothing outside `openspec/` (and `.agents/reports/`); a touch of `backend/` would make `gate-check archived` require a tests approval.

## 3. Workflow

- [ ] 3.1 `code-gate-reviewer` reviews the PR.
- [ ] 3.2 Code gate request.
- [ ] 3.3 Archive in the same PR: sync the deltas into `openspec/specs/`.
- [ ] 3.4 `pr-ready` (the PR template Tests box stays unticked, as in #628).
