# Design

## Context

Tooling change for #575, `skip_specs: true`: no requirements, no scenarios. Gradle is 9.8.2, the code is Java 25 (`release 25`, no toolchain block), `build.gradle.kts` plugins are at lines 1-5. There are 26 migrations `V1..V26`, all matching `V<n>__*.sql`.

## Formatter

- **Plugin and why.** `com.diffplug.spotless` `8.12.0` (needs Gradle 8.1+ and Java 17+; repo has 9.8.2 and 25). Constitution section 7 allows a dependency only with a stated reason. Reason: the record layout (one component per line, PR #17) is the owner's rule and nothing enforces it today; the Eclipse formatter has the `alignment_for_record_components` setting and Spotless gives `spotlessApply` and a `spotlessCheck` that `check` runs. It is a build plugin only; it adds nothing to the application at runtime.
- **Settings.** In `backend/build.gradle.kts`: `spotless { java { eclipse("4.41").configFile("config/eclipse-formatter.xml") } }` for `src/main` and `src/test`. Pinned: Spotless `8.12.0`, Eclipse JDT `4.41`.
- **Config file.** `backend/config/eclipse-formatter.xml` is a full exported profile (D6): tab indentation, size 4, continuation indent 2, line split 120, comment line length 120, `join_wrapped_lines=false`, comment formatting off. `alignment_for_record_components` is set to wrap every component onto its own line (value 48 or 49, to be confirmed by the trial run); `parentheses_positions_in_record_declaration` keeps the last component and `) {` on one line (D5).
- **No import-order step, no blame-ignore file** (D7).
- **Fallback (D8).** If Eclipse 4.41 cannot parse the Java 25 code or cannot give the layout, Checkstyle in check-only mode with the same layout rule is used and this section records why. The proof in tasks 1.3 decides.
- **First run** downloads the Eclipse JDT artifacts, so the first `spotlessApply` or `spotlessCheck` on a clean machine or CI cache is slower and needs network.

## Reformat commit

The commit right after the plugin commit runs `./gradlew spotlessApply` and commits only the result; nothing else is in it. It touches `backend/src/main` and `backend/src/test` although a tooling change normally leaves `backend/src/main` alone (engineer decision 6, owner's request in the issue). Guard: `git diff -w --stat` shows only whitespace and line-wrap changes; `./gradlew cleanTest test` is green; no file under `db/migration`, no `frontend/src`.

## CI steps (`.github/workflows/ci.yml`)

- Job `backend`: a step `Check formatting` (working directory `backend`, `./gradlew spotlessCheck`) before `Test` (currently L32-34). Risk D3: a format error at a later tests gate shows as `CI FAIL backend (infrastructure)`, not expected red.
- Job `coverage`: a step `Migration order` running `git fetch --depth=1 origin main`, then `scripts/check-migration-order.sh` and `scripts/test-check-migration-order.sh`. The checkout is depth 1 (the `origin/main` ref comes from the fetch). Both scripts are added to the shellcheck list in step "Workflow scripts" (about L104).
- Job `e2e`: delete the `env` block with `PROJECT_ARGS` and its comment (L139-141) and `$PROJECT_ARGS` from `npm run test:e2e` (L163); every pull request runs all 3 projects like `main`. "Install browsers" (L156-159) gets `timeout-minutes: 5`, so a slow package mirror cannot hold the run to the job limit of 20 minutes and the `if: failure()` steps still run.

## Migration order script

`scripts/check-migration-order.sh` (bash, shellcheck clean, plain readable code):

- **Files.** It lists `backend/src/main/resources/db/migration/`. Each file name must match `V<n>__*.sql` with `<n>` an integer; any other name fails and is named.
- **Versions.** Compared as integers, sorted numerically (`V10` after `V9`). Two files with one version fail, both named.
- **Event.** `GITHUB_EVENT_NAME=pull_request`: also fail when a migration added by the PR has a version not higher than the highest version on `origin/main`. Any other event (D2) checks duplicates and names only.
- **Added files (D1).** `git diff --name-only --diff-filter=A origin/main HEAD -- <migration dir>`: a two-dot tree diff, so it needs no merge base and works with the depth-1 checkout. The highest version on `origin/main` comes from `git ls-tree` of the same directory on `origin/main`. With no added migration the PR check passes.
- **Messages** name the offending files and the rule they break.
- **Tests.** `scripts/test-check-migration-order.sh` (D4) builds a temp git repo per case with a fake `refs/remotes/origin/main` and sets `GITHUB_EVENT_NAME`. Cases: a duplicate, a lower version, a higher version, a non-matching file name, no migration added; plus a push event ignoring a lower version, and `V10` after `V9`. No test only proves a migration ran (engineer decision 5).

## CONTRIBUTING.md

- New short section "Backend formatting": `./gradlew spotlessApply`, `./gradlew spotlessCheck`, run `spotlessApply` before committing (D3), IntelliJ: install the Eclipse Code Formatter plugin and point it at `backend/config/eclipse-formatter.xml`.
- "Git": "A Flyway version number is assigned at merge: rebase on `main` first and renumber your migration if another one landed; the `require-ci` ruleset does not require up-to-date branches, so `scripts/check-migration-order.sh` in CI is the guard."
- "CI" (L82-86): remove "Pull requests run Playwright on desktop Chromium only. `main` runs all 3 projects, and a phone failure there is fixed later"; say pull requests and `main` run all 3 projects and a red phone project blocks the merge. Red on a draft PR is expected only as follows: `coverage` in the spec phase; `backend` in the tests phase of a backend change; in a frontend change `coverage` stays red from the first ticked task until the last task group lands its tests (a frontend change has no tests phase).

## Risks

- Phone projects on every PR depend on #569 (phone-safari flakes fixed first).
- A format failure and D3 (above); the first-run JDT download.
- Eclipse may reflow comments or join wrapped lines with a wrong profile; D6 turns both off and `git diff -w` proves it.

## Decisions to check

- **Reformat commit under `backend/src/main`** (engineer decision 6): the owner asked for it in the issue; guard in "Reformat commit".
- **D1-D8** (proposal Clarifications): each is the easiest to undo; D3 and D5 are the ones with a visible effect.
