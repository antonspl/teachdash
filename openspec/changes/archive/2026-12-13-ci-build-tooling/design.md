# Design

## Context

Tooling change for #575, `skip_specs: true`: no requirements, no scenarios. Gradle is 9.8.2, the code is Java 25 (`release 25`, no toolchain block), `build.gradle.kts` plugins are at lines 1-5. There are 26 migrations `V1..V26`, all matching `V<n>__*.sql`.

## Formatter

- **Plugin and why.** `com.diffplug.spotless` `8.12.0` (needs Gradle 8.1+ and Java 17+; repo has 9.8.2 and 25). Constitution section 7 allows a dependency only with a stated reason. Reason: the record layout (one component per line, PR #17) is the owner's rule and nothing enforces it today; the Eclipse formatter has the `alignment_for_record_components` setting and Spotless gives `spotlessApply` and a `spotlessCheck` that `check` runs. It is a build plugin only; it adds nothing to the application at runtime.
- **Settings.** In `backend/build.gradle.kts`: `spotless { java { eclipse("4.41").configFile("config/eclipse-formatter.xml") } }` for `src/main` and `src/test`. Pinned: Spotless `8.12.0`, Eclipse JDT `4.41`.
- **Config file.** `backend/config/eclipse-formatter.xml` is a full exported profile (D6): tab indentation, size 4, continuation indent 2, line split 120, comment line length 120, `join_wrapped_lines=false`, comment formatting off, `text_block_indentation` set so text blocks are left as they are (58 of 608 Java files hold text blocks). `alignment_for_record_components` is set to wrap every component onto its own line (value 48 or 49, to be confirmed by the trial run); `parentheses_positions_in_record_declaration` keeps the last component and `) {` on one line (D5). `indent_switchstatements_compare_to_switch=true` keeps `case` labels indented under `switch`, as in all 6 switches of the repo (like else/catch, the repo majority style).
- **No import-order step, no blame-ignore file** (D7).
- **Version check (D8).** Spotless ships lockfiles only for some Eclipse versions; an unsupported one fails at configuration. If Spotless 8.12.0 does not offer `4.41`, the nearest offered version is used and recorded here; the fallback applies only if that fails too. Task 1.1 shows the version actually resolved. Result: Spotless 8.12.0 offers `4.41` (resolves `org.eclipse.jdt.core` 3.47.0), so no other version is used.
- **Profile values (trial run).** `alignment_for_record_components` is `49` (wrap all elements, one per line, forced); `text_block_indentation` is `3` (preserve); `insert_new_line_before_else/catch/finally/while` are `insert`, so the existing uncuddled `}` newline `else` style stays and is not reflowed (most of the repo uses it).
- **Fallback (D8).** If Eclipse cannot parse the Java 25 code or cannot give the layout, Checkstyle in check-only mode with the same layout rule is used and this section records why. The proof in tasks 1.3 decides.
- **First run** downloads the Eclipse JDT artifacts, so the first `spotlessApply` or `spotlessCheck` on a clean machine or CI cache is slower and needs network.

## Reformat commit

The commit right after the plugin commit runs `./gradlew spotlessApply` and commits only the result; nothing else is in it. It touches `backend/src/main` and `backend/src/test` although a tooling change normally leaves `backend/src/main` alone (engineer decision 6, owner's request in the issue). The code-gate reviewer is told this is an owner decision (D10). Guards: (1) `git diff -w --stat` of the commit (the issue's proof); (2) because `-w` still shows joined and split lines and counts prove nothing, for every changed file the content with all whitespace removed (`tr -d ' \t\r\n'`) must be equal before and after (`git show <parent>:<file>` against `git show <commit>:<file>`); (3) text blocks stay untouched through `text_block_indentation` and are covered by (2); (4) `./gradlew cleanTest test` is green as a second check; (5) no file under `db/migration`, no `frontend/src`.

## CI steps (`.github/workflows/ci.yml`)

- Job `backend`: a step `Check formatting` (working directory `backend`, `./gradlew spotlessCheck`) before `Test` (currently L32-34), as the issue says (D9). Risk: in the tests phase an unformatted new test file fails this step, `Test` is skipped and `ci-watch` prints `CI FAIL backend (infrastructure)` instead of the expected red; mitigation is CONTRIBUTING (run `spotlessApply` before committing Java, a format failure is not expected red).
- Job `coverage`: a step `Migration order` running `git fetch --depth=1 origin main`, then `scripts/check-migration-order.sh` and `scripts/test-check-migration-order.sh`. The checkout is depth 1 (the `origin/main` ref comes from the fetch). The fetch is written `git fetch --depth=1 origin +refs/heads/main:refs/remotes/origin/main` (same meaning as the issue's command, but it sets the ref the script reads whatever the remote's refspec is); the step log prints the `origin/main` sha. The checkout uses `persist-credentials: false`, which works because the repo is public; a private repo would need credentials here. Both scripts are added to the shellcheck list in step "Workflow scripts" (about L104).
- Job `e2e`: "Install browsers" gets `timeout-minutes: 5`, so a slow package mirror cannot hold the run to the job limit of 20 minutes and the `if: failure()` steps still run. `PROJECT_ARGS` and the step and job timeouts stay as on `main` (engineer decision 7; D11 withdrawn).

## Migration order script

`scripts/check-migration-order.sh` (bash, shellcheck clean, plain readable code):

- **Files.** It lists `backend/src/main/resources/db/migration/`. Each file name must match `V<n>__*.sql` with `<n>` an integer without a leading zero and `.sql` in lower case; any other name (`V01__a.sql`, `V1__a.SQL`) fails and is named. A missing or empty directory fails with a message.
- **Versions.** Compared as integers, sorted numerically (`V10` after `V9`). Two files with one version fail, both named.
- **Event.** `GITHUB_EVENT_NAME=pull_request`: with no `origin/main` ref the script fails with a message (it never passes silently); also fail when a migration added by the PR has a version not higher than the highest version on `origin/main`. Any other event (D2) checks duplicates and names only.
- **Added files (D1).** `git diff --no-renames --name-only --diff-filter=A origin/main HEAD -- <migration dir>`: a two-dot tree diff, so it needs no merge base and works with the depth-1 checkout. `--no-renames` is required: with rename detection (the default) a renumbered migration (`git mv V27__x.sql V29__x.sql`, what CONTRIBUTING asks for) shows as `R`, not `A`, and escapes the check; with it the file shows as deleted plus added. The highest version on `origin/main` comes from `git ls-tree` of the same directory on `origin/main`. With no added migration the PR check passes.
- **Messages** name the offending files and the rule they break.
- **Tests.** `scripts/test-check-migration-order.sh` (D4) builds a temp git repo per case with a fake `refs/remotes/origin/main` and sets `GITHUB_EVENT_NAME`. Cases: a duplicate, a lower version, a higher version, a non-matching file name, no migration added; plus a push event ignoring a lower version, `V10` after `V9`, a migration added by rename with a lower version (fails), a pull request event with no `origin/main` ref (fails with a message), a missing and an empty directory (fail), and `V01__a.sql` and `V1__a.SQL` (fail). No test only proves a migration ran (engineer decision 5).

## CONTRIBUTING.md

- New short section "Backend formatting": `./gradlew spotlessApply`, `./gradlew spotlessCheck`, run `./gradlew spotlessApply` before every commit that touches Java (D3; a one-line rule for agents too), a format failure is not expected red, IntelliJ: install the Eclipse Code Formatter plugin and point it at `backend/config/eclipse-formatter.xml`.
- "Git": "A Flyway version number is assigned at merge: rebase on `main` first and renumber your migration if another one landed; the `require-ci` ruleset does not require up-to-date branches, so `scripts/check-migration-order.sh` in CI is the guard."
- "CI" (L82-86): the sentence that pull requests run Playwright on desktop Chromium only and `main` runs all 3 projects stays as on `origin/main`; nothing says a red phone project blocks the merge. Red on a draft PR is expected only as follows: `coverage` in the spec phase; `backend` (the `Test` step) in the tests phase of a backend change; in a frontend change `coverage` stays red from the first ticked task until the last task group lands its tests (a frontend change has no tests phase). The retained sentence "red is expected until the code phase" is kept and the new list is its only exception list, so the two do not contradict. A format failure (`Check formatting`) is not expected red.

## Risks

- D9: `spotlessCheck` before `Test` (the issue's order). In the tests phase an unformatted new test file turns `backend` red at "Check formatting" and `ci-watch` prints `CI FAIL backend (infrastructure)`; the test-writer and implementer roles are not changed here, so the mitigation is the CONTRIBUTING text. Moving the step after `Test` is the undo.
- The first-run JDT download. The `Install browsers` step needs the public repo only through the checkout, see "CI steps".
- `main` "Run Playwright" runs take 7m35s-9m58s against the 10-minute step limit (runs 48973634046, 49027425731, 49036574047); left for #310.
- The reformat commit conflicts with other open branches that edit Java: after a rebase they need `spotlessApply` and see a red `spotlessCheck` until then.
- Eclipse may reflow comments or join wrapped lines with a wrong profile; D6 turns comment formatting and `join_wrapped_lines` off, but a place where the wrap policy is "do not wrap" (assignments, `alignment_for_assignment=0`) is still joined when it fits in 120 columns (12 such assignments in the first reformat). That is whitespace only, and the whitespace-stripped per-file comparison proves it.

## Decisions to check

- **Reformat commit under `backend/src/main`** (engineer decision 6, D10): the owner asked for it in the issue; the `code-gate-reviewer` brief names it as an owner decision; guards in "Reformat commit".
- **D9**: `spotlessCheck` before `Test` although it breaks the expected-red flow of the tests phase.
- **D1-D8** (proposal Clarifications): each is the easiest to undo; D3 and D5 are the ones with a visible effect.
