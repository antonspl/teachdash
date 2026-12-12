# Proposal

## Clarifications

Issue #575 (`ci-build-tooling`: Java formatter, migration order check, phone e2e on pull requests, CI fixes). Tooling change, `skip_specs: true`: no spec deltas, no scenarios, no tests gate, no `frontend/` change. It depends on #574 `workflow-rules` and #569 `ui-test-stability`.

Engineer's decisions (via the issue):

1. **Formatter.** Spotless Gradle plugin with the Eclipse formatter (issue item 1). The Checkstyle check-only fallback applies only if the proof shows Spotless cannot keep the one-component-per-line record layout on Java 25; `design.md` then records why.
2. **#310 and #60.** #310 option a only; #60 points 2 and 6 are dropped (reasons in the issue).
3. **Migration check.** It compares file names only; it reads no Flyway state from a database.
4. **One PR** for all 10 items.
5. **Standing owner rules.** Only non-obvious comments; readable code, no dense one-liners; no tests that only prove a migration ran.
6. **Reformat commit under `backend/src`.** The formatting-only commit touches `backend/src/main` and `backend/src/test`, although the workflow tooling rule says a tooling change touches nothing under `backend/src/main`. The owner asked for it in the issue. Guard: `git diff -w --stat` of that commit shows only whitespace and line-wrap changes, and `./gradlew cleanTest test` is green; no file under `db/migration` and no `frontend/src` is touched. Listed in "Decisions to check".

Decided by the orchestrator on the engineer's unattended delegation (easiest to undo):

- **D1.** "Added by the PR" is `git diff --name-only --diff-filter=A origin/main HEAD -- <migration dir>` (two-dot tree diff). Reason: it works with the depth-1 checkout and the depth-1 fetch the issue names. Undo: change one command in the script.
- **D2.** An event other than `pull_request` (push, `workflow_dispatch`) checks duplicates and file names only. Reason: the issue says so for a push to `main`; the same rule is the safe one for the rest. Undo: one condition.
- **D3.** `spotlessCheck` runs before `Test`, as the issue says. A format failure seen at a later tests gate then shows in `ci-watch` as `CI FAIL backend (infrastructure)`, not as expected red. Kept as the issue says; CONTRIBUTING tells to run `spotlessApply` before committing. Undo: move the step after `Test`.
- **D4.** `scripts/test-check-migration-order.sh` builds temp git repos with a fake `refs/remotes/origin/main` and sets `GITHUB_EVENT_NAME`, in the style of `test-scenario-coverage.sh`. Reason: no network and no real `origin`. Undo: rewrite the fixtures.
- **D5.** The target record layout is the one in the code today: the last component and `) {` on the same line (`LoginRequest.java`, `Course.java`). The issue's "then `) {`" is read as this layout, the owner's PR #17 layout as committed. Undo: change `parentheses_positions_in_record_declaration`.
- **D6.** Pinned versions: Spotless `8.12.0` and `eclipse("4.41")`. A full exported profile is committed, not overrides only: tab, size 4, continuation 2, line split 120, comment line length 120, `join_wrapped_lines=false`, comment formatting off, so the reformat is whitespace and line wrap only. Undo: edit the XML.
- **D7.** No import-order step (it moves lines and would break the `git diff -w` proof) and no `.git-blame-ignore-revs`; the issue asks for neither. Undo: add later.
- **D8.** If the trial shows Eclipse 4.41 cannot parse the Java 25 code or cannot produce the D5 layout, the Checkstyle check-only fallback of the issue applies and `design.md` records why. The proof decides in the code phase, as the issue says.

## Why

Backend Java has no formatter, so layout depends on each author. Two migrations with the same Flyway version can land from parallel branches and nothing in CI notices. Pull requests run one Playwright project, so a phone failure shows up only on `main`. The Playwright browser install has no own timeout.

## What Changes

- Spotless plugin, `backend/config/eclipse-formatter.xml`, `./gradlew spotlessCheck` in CI; one separate formatting-only commit for `backend/src/main` and `backend/src/test`.
- `scripts/check-migration-order.sh` and `scripts/test-check-migration-order.sh`, run in the `coverage` job and in its shellcheck list.
- `ci.yml`: all 3 Playwright projects on pull requests; `timeout-minutes: 5` on "Install browsers".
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
