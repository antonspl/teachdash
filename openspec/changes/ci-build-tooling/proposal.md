# Proposal

## Clarifications

Issue #575 (`ci-build-tooling`: Java formatter, migration order check, CI fixes). Tooling change, `skip_specs: true`: no spec deltas, no scenarios, no tests gate, no `frontend/` change. It depends on #574 `workflow-rules`.

Engineer's decisions (via the issue):

1. **Formatter.** Spotless Gradle plugin with the Eclipse formatter (issue item 1). The Checkstyle check-only fallback applies only if the proof shows Spotless cannot keep the one-component-per-line record layout on Java 25; `design.md` then records why.
2. **#310 and #60.** The issue said "#310 option a only"; this is overridden by decision 7 below (phone projects on pull requests dropped, #310 stays open). #60 points 2 and 6 are dropped (reasons in the issue).
3. **Migration check.** It compares file names only; it reads no Flyway state from a database.
4. **One PR** for the items of the issue (9, after decision 7 dropped one).
5. **Standing owner rules.** Only non-obvious comments; readable code, no dense one-liners; no tests that only prove a migration ran.
6. **Reformat commit under `backend/src`.** The formatting-only commit touches `backend/src/main` and `backend/src/test`, although the workflow tooling rule says a tooling change touches nothing under `backend/src/main`. The owner asked for it in the issue. Guard: `git diff -w --stat` of that commit (the issue's proof) plus a whitespace-stripped content comparison of every changed file before and after (F1), and `./gradlew cleanTest test` is green; no file under `db/migration` and no `frontend/src` is touched. Listed in "Decisions to check" and named in the `code-gate-reviewer` brief as an owner decision (D10).
7. **Phone projects on pull requests dropped (2026-12-13).** The item "Phone projects on pull requests" (#310 option a) is dropped. Engineer's words: "it is too long, we cannot wait for 14 mins on every ci. we are not even live yet"; asked what to do with the item, the engineer chose "Drop the item". Pull requests stay on desktop Chromium only (`PROJECT_ARGS` stays in job `e2e` as on `main`); `main` keeps all 3 projects; #310 stays open for later. This overrides decision 2 as the issue wrote it.
8. **"Install browsers" `timeout-minutes: 5` stays.** (Engineer's decision of 2026-12-13.) Reason: the issue asks for it and it does not depend on the phone projects; it keeps a slow mirror from holding the job.

Decided by the orchestrator on the engineer's unattended delegation (easiest to undo):

- **D1.** "Added by the PR" is `git diff --no-renames --name-only --diff-filter=A origin/main HEAD -- <migration dir>` (two-dot tree diff; `--no-renames` so a renumbered migration shows as added, not renamed). Reason: it works with the depth-1 checkout and the depth-1 fetch the issue names. Undo: change one command in the script.
- **D2.** An event other than `pull_request` (push, `workflow_dispatch`) checks duplicates and file names only. Reason: the issue says so for a push to `main`; the same rule is the safe one for the rest. Undo: one condition.
- **D3.** `spotlessCheck` runs before `Test`, as the issue says; see D9. A format failure seen at a later tests gate then shows in `ci-watch` as `CI FAIL backend (infrastructure)`, not as expected red. CONTRIBUTING tells to run `spotlessApply` before committing Java and says a format failure is not expected red. Undo: move the step after `Test`.
- **D4.** `scripts/test-check-migration-order.sh` builds temp git repos with a fake `refs/remotes/origin/main` and sets `GITHUB_EVENT_NAME`, in the style of `test-scenario-coverage.sh`. Reason: no network and no real `origin`. Undo: rewrite the fixtures.
- **D5.** The target record layout is the one in the code today: the last component and `) {` on the same line (`LoginRequest.java`, `Course.java`). The issue's "then `) {`" is read as this layout, the owner's PR #17 layout as committed. Undo: change `parentheses_positions_in_record_declaration`.
- **D6.** Pinned versions: Spotless `8.12.0` and `eclipse("4.41")`. A full exported profile is committed, not overrides only: tab, size 4, continuation 2, line split 120, comment line length 120, `join_wrapped_lines=false`, comment formatting off, `text_block_indentation` set to leave text blocks as they are, so the reformat is whitespace and line wrap only. Undo: edit the XML.
- **D7.** No import-order step (it moves lines and would break the `git diff -w` proof) and no `.git-blame-ignore-revs`; the issue asks for neither. Undo: add later.
- **D8.** If the trial shows Eclipse 4.41 cannot parse the Java 25 code, cannot produce the D5 layout, or Spotless 8.12.0 does not offer Eclipse 4.41 (then the nearest offered version is used and recorded in `design.md` first; the fallback applies if that fails too), the Checkstyle check-only fallback of the issue applies and `design.md` records why. The proof decides in the code phase, as the issue says.
- **D9.** (spec-critic-1 F4/Q1, decided by the orchestrator on the unattended delegation.) `spotlessCheck` stays BEFORE `Test`. Reason: the issue (owner) says "before the Test step", and moving it would contradict a written engineer decision. Mitigation: CONTRIBUTING says a format failure is not expected red and to run `./gradlew spotlessApply` before committing Java (F9); the risk is in `design.md` Risks. Undo: move the step after `Test` in a later change with the owner's OK.
- **D10.** (spec-critic-1 F5/Q2, same delegation.) The reformat commit stays under `backend/src` as the issue asks. Reason: it is the owner's item 2; no workflow change is in scope. It is listed in "Decisions to check" and named in the `code-gate-reviewer` brief as an owner decision; guard: the F1 proofs and tests green. Undo: drop the commit and the formatter check.
- **D11. Withdrawn.** (code phase, same delegation; withdrawn by the orchestrator after engineer decision 7.) It raised the "Run Playwright" step limit to 20 minutes and the `e2e` job limit to 30 because all 3 projects on pull requests hit the 10-minute step limit (run 49038306339). Its only reason was the 3 projects on pull requests, which are dropped, so both values go back to 10 and 20 as on `main`.

## Why

Backend Java has no formatter, so layout depends on each author. Two migrations with the same Flyway version can land from parallel branches and nothing in CI notices. The Playwright browser install has no own timeout.

## What Changes

- Spotless plugin, `backend/config/eclipse-formatter.xml`, `./gradlew spotlessCheck` in CI; one separate formatting-only commit for `backend/src/main` and `backend/src/test`.
- `scripts/check-migration-order.sh` and `scripts/test-check-migration-order.sh`, run in the `coverage` job and in its shellcheck list.
- `ci.yml`: `timeout-minutes: 5` on "Install browsers".
- `CONTRIBUTING.md`: "Backend formatting" section, Flyway numbering rule in "Git", new "CI" paragraph.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Tooling change with `skip_specs: true` under constitution section 1; no spec deltas.

## Impact

- `backend/build.gradle.kts`, `backend/config/eclipse-formatter.xml` (new), `backend/src/main` and `backend/src/test` (whitespace only).
- `.github/workflows/ci.yml`, `scripts/check-migration-order.sh`, `scripts/test-check-migration-order.sh`, `CONTRIBUTING.md`.
- One new build dependency (Spotless), justified in `design.md`. No migration, frontend or spec change.
