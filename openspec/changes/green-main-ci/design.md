# Design

## Context

Approved e2e and Vitest tests measure before the page has settled, so a few of them fail in each run of about 350. The flow scripts judge CI by `gh pr checks`, which shows the previous run's pass after `pr-ready`. The decisions are in the proposal's Clarifications (D1-D15); this file describes how they are built. Constitution §2: approved tests are not changed in meaning. §7: the smallest change, one new helper file and one new shell function.

## Goals / Non-Goals

Goals: remove the measure-before-settled race across the e2e suite and the two Vitest flakes; make the flow scripts judge the latest run for the head commit; prove it with repeats and ten serial CI runs.
Non-goals: product or UI change, spec change, `ci.yml` change, PR e2e policy (issue #310), the local 3,000-teacher failures (D6), `waitForTimeout` as a fix.

## Decisions

### e2e pattern (D4, D5)

- **A. Heading wait.** After `goto` or login, wait for the route's own heading (`getByRole('heading', { name })`) before measuring `main` or anything under it. `RequireUser` renders `Loading` as `Page` with a `<main>` and the plain text "Loading…" (not a heading), so the heading proves the real page mounted. `rail.spec.ts` R36-S13 already does this at the heading step. The wait also goes inside `goToProfile` (`accounts.ts`), so every caller gets it, and `toHaveValue` after `fill` where a field is filled before hydration (R5-S1 `logIn`).
- **B. `frontend/e2e/layout.ts`.** Two helpers. `settle(page)` awaits `document.fonts.ready` and two `requestAnimationFrame` ticks in the page; used after `setViewportSize`, a menu open and a language switch. `stableBox(locator)` polls with `expect.poll` until two consecutive `boundingBox()` reads are non-null and equal, and returns the box. The existing per-spec wrappers (`boxOf`, `baselineOf`, `box`, `lineCount`, `messageGeometry`) keep their names and call these helpers, so call sites stay as they are.
- **C. `toHaveCSS`** per property only where the expected value is already known in the scenario; no new thresholds.
- **Exclusions.** Endlessly animated elements (skeletons, busy-button spinners) never reach a stable box, so they are excluded from `stableBox` or bounded to the static part (for example the button text, not the spinner). `settle` does not cover fetch-driven layout, so A is used there.
- Every assertion, threshold and tolerance is unchanged; only a wait is put before the read.

### The five flakes

| Scenario | Fix |
|---|---|
| web-client R36-S13 `rail.spec.ts` (`main` box null) | heading wait exists; read `main` with `stableBox` |
| web-admin-teachers R1-S9 `adminTeachers.spec.ts` (~310-323) | `settle` after each `setViewportSize`; poll the lines and nowrap reads |
| web-client R36-S23 `rail.spec.ts:704` | `settle` after the viewport and menu open; `stableBox` of menu and bar; poll `scrollHeight > clientHeight` |
| web-client R30-S6 `fieldStates.spec.ts:130` (inferred cause) | heading wait inside `goToProfile`; `toHaveValue` after `fill` |
| web-auth R5-S1 `auth.spec.ts` (inferred cause) | wait for the email field and `toHaveValue` in `logIn` after `clearCookies` |

Sweep (task 3) covers the other ~270 measurement lines in 17 spec files by file group, fixing only reads that follow `goto`, `setViewportSize`, `click` or `waitFor` without a settled state. Known likely sites: `rail.spec.ts:491`, `:696`; `courses.spec.ts:499`.

### Dec 2-6 failures (D13)

`menu.spec.ts:301` is fixed by #303 (product `Menu.tsx`; test unchanged). `selectArrow.spec.ts` R13-S5 was rewritten in #303 and matches the spec text. `menu.spec.ts:107` R35-S5 is unexplained; proof is 20 repeats on phone-chrome and phone-safari. If it fails, the trace decides a fix in this change.

### Vitest (D14)

`AdminTeachersPage` R1-S6: nothing to do (fixed in #303). `PasswordHints` R14-S9: take `callsBefore` only after the page's startup requests have been made (confirm the URL in the code, probably `/api/languages` from `LanguageSelect`; wait with `waitFor`/`findBy` on the observed call, not on time). The assertion (no password check request while typing) is unchanged. Sweep: same snapshot-before-startup pattern, and `getByRole('main')` at `frame.test.tsx:208`, `:630`, `:947`, `:1165` and `App.test.tsx:198`, using `findBy*` for the page's heading first; only real races are changed.

### Flow scripts (D7-D9, D11)

- **Shared CI reader (`scripts/flow/lib.sh`).** One function takes the head sha and prints lines `<job>\t<bucket>`, as `gh pr checks --json name,bucket` did. It runs `gh run list --workflow ci.yml --commit <sha> --event pull_request --json databaseId,status,conclusion,createdAt` and takes the newest run (a newer `workflow_dispatch` run is not considered). Mapping: no run, or `status != completed` gives every expected job `pending`; the callers wait up to `FLOW_CI_WAIT` and then print `CI running` and exit 3. A completed run: `gh run view <id> --json jobs`, each job's conclusion maps to `pass` (success), `skipping` (skipped), `fail` (other). So `bucket_of`, `bad_jobs` and `ci_state` stay unchanged. A `gh` failure prints a clear message and exits non-zero.
- **`gate-check`** uses it for the code, archived and tests gates; at the tests gate backend Red still passes as before. **`gate-approve`** passes exit 3 through unchanged, so it needs no logic change.
- **`pr-ready`.** After `gh pr ready` succeeds it waits up to `FLOW_CI_WAIT` for the run created after ready, and prints its result or `CI running` with the re-check command (`gate-check ...`); exit 0 once ready succeeded. The hard stop is the archived check.
- **`--diff-checked`.** The case `*/low/fix-in-pr` in `gate-check` becomes `*/low/fix-in-pr|*/low/fix-in-spec`; the 150-line limit in `gate-check` and `gate-approve` is unchanged; `engineer-decision` and questions stay refused. The header comment is updated; `openspec/workflow.md` ("low findings only") is edited only if a re-read shows it names `fix-in-pr` only.
- **Tests in `scripts/flow/test`** (fake `gh` in `$work/fakegc/gh`, answering `run list` and `run view` from fixture JSON): the cases of D11. The existing `pr-ready` test (gh log exactly `ready`) is updated for the new calls.
- These are `scripts/flow/` changes: the owner approves them at the final review.

### Proof plan (D10, D13)

Tooling change, so proofs go to the PR block "Proofs": 20 repeats of menu R35-S5, menu `:301` and selectArrow R13-S5 on phone-chrome and phone-safari; ten serial `gh workflow run ci.yml --ref green-main-ci` runs on the final head, each green on all jobs (the concurrency group allows one pending run per sha, so they are started one after another); run links; any run that fails is explained or its test fixed. Nothing is added to `ci.yml`, so nothing is removed before merge.

## UI design

UI design: none, test-only change. No screen changes, so no layout, states, copy, a11y, tokens or visual plan. No screenshots: test-only change. No live-check items. The rule "Loading is plain text in the page body with the layout space kept" (`design-code.md`, web-client R31-S5) stays as it is; product code is unchanged. Valid for this change only; on a conflict `design-code.md` wins.

## Risks / Trade-offs

- A stable-box poll on an animated element never ends: use the exclusions above; every poll has the Playwright expect timeout.
- A wait that is too weak keeps the flake; a wait that changes what is measured changes the scenario. Mitigation: only a wait before a read; the diff of each spec is reviewed for unchanged assertions; proof by repeats.
- The CI reader depends on `gh run list` and `gh run view`; a failure of `gh` stops the gate with a message (never a pass).
- Merge-while-red is only explained here; the policy decision is left to the owner (#310).

## Migration Plan

No migration, no dependency, no backend. Revert the commits to restore the old tests and scripts. The owner approves the `scripts/flow/` changes at the final review.
