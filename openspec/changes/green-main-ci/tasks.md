# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section and no test review task. Each task says how it is proven; the proofs go to the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`). Each slice touches either `frontend/` or `scripts/`, never both. Frontend slices run targeted Playwright (desktop-chromium) only; the full suite on 3 projects is left to the `test-runner` role after the last slice.

## 1. Flow scripts (scripts/)

- [ ] 1.1 Add the shared CI reader to `scripts/flow/lib.sh` (newest `ci.yml` run for the head sha, event `pull_request`; no run or not completed means every job pending; completed maps `gh run view --json jobs` to bucket lines). Proof: `scripts/flow/test` cases for newest run pending with an older pass (exit 3 for code and archived), newest success (pass), newest e2e failure (fail), no run (exit 3), two runs with the newest winning both ways, a newer `workflow_dispatch` run ignored, the tests gate with backend Red still passing, and the `gh` failure message.
- [ ] 1.2 Use it in `gate-check` (code, archived, tests gates). Proof: the cases of 1.1 pass; `gate-approve archived` passes exit 3 through (a case).
- [ ] 1.3 `pr-ready` waits up to `FLOW_CI_WAIT` for the new run and prints its result or `CI running` with the re-check command. Proof: update the existing `pr-ready` test (gh log) and add cases for a finished run and a running one.
- [ ] 1.4 `--diff-checked` accepts low `fix-in-spec` (150-line limit unchanged); update the `gate-check` header comment, and `openspec/workflow.md` only if it names `fix-in-pr` only. Proof: cases for low `fix-in-spec` of at most 150 lines (`CHECK diff`, exit 2), 151 lines (fail), medium `fix-in-spec` (fail), low `engineer-decision` (fail), and `gate-approve --diff-checked` approving a critic finding.
- [ ] 1.5 Run `scripts/flow/test` fully green and record the output in the PR "Proofs".

## 2. e2e helper and the five flakes (frontend/e2e)

- [ ] 2.1 Add `frontend/e2e/layout.ts` (`settle`, `stableBox`); make the existing per-spec wrappers call it; add the heading wait inside `goToProfile`. Proof: targeted desktop-chromium run of the touched specs green; the diff keeps every assertion, threshold and tolerance, and has no `waitForTimeout` (grep).
- [ ] 2.2 Fix R36-S13, R36-S23 (`rail.spec.ts`), R1-S9 (`adminTeachers.spec.ts`), R30-S6 (`fieldStates.spec.ts`, `accounts.ts`), R5-S1 (`auth.spec.ts`) as in design. Proof: each scenario passes in a targeted run; repeat each 20 times on desktop-chromium.

## 3. Suite-wide sweep (frontend/e2e)

- [ ] 3.1 Sweep measurement call sites by file group: (a) `rail`, `menu`, `selectArrow`; (b) `adminTeachers`, `dataTable`, `courses`; (c) `fieldStates`, `busyButton` and the other specs with a `boundingBox()`, `getBoundingClientRect`, `scrollWidth` or `lineCount` read. Fix only reads right after `goto`, `setViewportSize`, `click` or `waitFor` without a settled state. Proof: `grep` of the measurement patterns listed in the PR with the reviewed sites; targeted desktop-chromium run of each group green; no `waitForTimeout` in the diff.

## 4. Vitest (frontend/src)

- [ ] 4.1 `PasswordHints` R14-S9: wait for the startup requests before `callsBefore` (confirm the URL). Proof: the file passes 50 times in a loop (`vitest run` repeated) and the assertion is unchanged.
- [ ] 4.2 Sweep the Vitest suite for the same snapshot-before-startup pattern and the `getByRole('main')` sites (`frame.test.tsx:208`, `:630`, `:947`, `:1165`; `App.test.tsx:198`); fix only real races. Confirm `AdminTeachersPage` R1-S6 needs nothing. Proof: `npm test` green; the touched files pass 50 times in a loop.

## 5. Proofs (PR block "Proofs")

- [ ] 5.1 20 repeats of `menu.spec.ts` R35-S5, `menu.spec.ts:301` and `selectArrow.spec.ts` R13-S5 on phone-chrome and phone-safari (locally or in a dispatch). If R35-S5 fails, read the trace and fix it in this change; if not, list it as unexplained with the run links.
- [ ] 5.2 Ten serial `gh workflow run ci.yml --ref green-main-ci` runs on the final head (all 3 projects, all jobs green), started one after another; record the run links. Any new flake found is fixed or listed with its run link.
- [ ] 5.3 Note in the PR: the explanation of merge-while-red and follow-up issue #310; the local 3,000-teacher failures logged and not fixed.

## Done when

- 10 consecutive green CI runs (all jobs) on the branch from current `main`, then green on `main` after merge;
- no known flaky test left in the issue's list; any new flake is fixed or listed with its run link;
- the flow-script checks are fixed and each is covered by a case in `scripts/flow/test`;
- every touched approved scenario keeps its meaning, product code, specs and `ci.yml` unchanged.

## Workflow follow-up

- Request the code review gate after independent review and record the proofs in the PR.
- Archive the change in the same PR after code approval.
- Mark the PR ready for the final code owner review (the owner approves the `scripts/flow/` changes there).
