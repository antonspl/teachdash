# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section and no test review task. Each task says how it is proven; the proofs go to the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`). Each slice touches either `frontend/` or `scripts/`, never both. Frontend slices run targeted Playwright; the full suite on 3 projects is left to the `test-runner` role after the last slice.

## 1. Flow scripts (scripts/)

- [x] 1.1 Add the shared CI reader to `scripts/flow/lib.sh` and use it in `gate-check` (code, archived, tests gates), per D16 and D19: no hard-coded job list; no run or a run expected after the PR's latest `ready_for_review` event (read with `gh api --paginate`, last event; none means none expected; equal timestamps are not later) gives `pending<TAB>ci-ok`; a run not completed gives every listed job pending plus `pending ci-ok`; a completed run maps its own jobs and a missing `ci-ok` is fail. Proof: `scripts/flow/test` cases for newest run pending with an older pass (exit 3 for code and archived), newest success (pass), newest e2e failure (fail), no run (exit 3, single `pending ci-ok` line), a running run (jobs pending), a completed run without `ci-ok` (fail), two runs with the newest winning both ways, a newer `workflow_dispatch` run ignored, old run completed with `ci-ok` pass and ready event later with no new run listed (exit 3), new run listed after the ready event and completed success (pass), ready event on a later page, no ready event, ready event equal to the run's createdAt, the tests gate with backend Red still passing, `gate-approve archived` passing exit 3 through, and the `gh` failure message.
- [x] 1.2 `pr-ready` waits up to `FLOW_CI_WAIT` through the reader and prints the new run's result or `CI running` with the re-check command. Proof: update the existing `pr-ready` test (gh log) and add cases for a finished run and a running one.
- [x] 1.3 `--diff-checked` accepts low `fix-in-spec` (150-line limit unchanged); update the `gate-check` header comment (`workflow.md` is not changed). Proof: cases for low `fix-in-spec` of at most 150 lines (`CHECK diff`, exit 2), 151 lines (fail), medium `fix-in-spec` (fail), low `engineer-decision` (fail), and `gate-approve --diff-checked` approving a critic finding.
- [x] 1.4 Update the CI wording (D20): `.agents/orchestrator.md` only (the line saying CI is read with `gh pr checks`); keep the edit to those words; `openspec/workflow.md` is not changed. Proof: diff of that file limited to the wording.
- [x] 1.5 Run `scripts/flow/test` fully green and record the output in the PR "Proofs".

## 2. e2e helper and the five flakes (frontend/e2e)

- [x] 2.1 Add `frontend/e2e/layout.ts` (`settle`, `stableBox`); make the existing per-spec wrappers call it; add the heading wait inside `goToProfile`. Proof: targeted run of the touched specs green on desktop-chromium; the diff keeps every assertion, threshold and tolerance, and has no `waitForTimeout` (grep).
- [ ] 2.2 Fix R36-S13, R36-S23 (`rail.spec.ts`), R1-S9 (`adminTeachers.spec.ts`), R30-S6 (`fieldStates.spec.ts`, `accounts.ts`), R5-S1 (`auth.spec.ts`) as in design. Proof: each scenario passes in a targeted run; repeat each 20 times locally on the project it failed on (D17): R36-S13 and R1-S9 desktop-chromium; R36-S23 phone-chrome; R30-S6 and R5-S1 phone-safari. Local WebKit differs from CI WebKit, so the decisive proof is task 5.2.

## 3. Suite-wide sweep (frontend/e2e)

Each group fixes only reads right after `goto`, `setViewportSize`, `click` or `waitFor` without a settled state. Proof per group: a list in the implementer report of each measurement site (`boundingBox()`, `getBoundingClientRect`, `scrollWidth`, `lineCount` reads) classified as fixed, already after a web-first wait, or not racy (with the reason), and a targeted run of the group on all 3 projects. Existing `waitForTimeout` (`dataTable.spec.ts:492`, `:548`, `rail.spec.ts:477`): replace with `settle`/`stableBox` if it waits for layout to settle; keep it, with the reason in the report, if it deliberately lets time pass to prove something does not happen. No new `waitForTimeout` in the diff.

- [x] 3.1 Group (a): `rail.spec.ts`.
- [x] 3.2 Group (b): `courses`, `adminTeachers`, `adminDialogs`.
- [x] 3.3 Group (c): `selectArrow`, `dataTable`, `tooltip`.
- [x] 3.4 Group (d): `fieldStates`, `profile`, `russianFit`, `uiLanguage`, `menu`, `busyButton`, `skeleton`, `icons`, `focusRing`, `auth`, `chevron`, `fieldErrors`.

## 4. Vitest (frontend/src)

- [x] 4.1 `PasswordHints` R14-S9: wait for the startup requests before `callsBefore` (confirm the URL). Proof: the file passes 50 times in a loop (`vitest run` repeated) and the assertion is unchanged.
- [x] 4.2 Sweep the Vitest suite for the same snapshot-before-startup pattern and the `getByRole('main')` sites (`frame.test.tsx:208`, `:630`, `:947`, `:1165`; `App.test.tsx:198`); fix only real races. Confirm `AdminTeachersPage` R1-S6 needs nothing. Proof: `npm test` green; the touched files pass 50 times in a loop.

## 5. Proofs (PR block "Proofs")

- [x] 5.1 20 repeats of `menu.spec.ts` R35-S5, `menu.spec.ts:301` and `selectArrow.spec.ts` R13-S5 on phone-chrome and phone-safari (locally; local WebKit differs from CI WebKit, so 5.2 is the decisive proof). If R35-S5 fails, read the trace and fix it in this change; if not, list it as unexplained with the run links.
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
