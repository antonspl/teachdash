# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section and no test review task. Each task says how it is proven; proofs go to the PR block "Proofs". Commit order: group 1, then group 2 as its own commit with nothing else, then groups 3-5.

## 1. Plugin and config

- [x] 1.1 Add the Spotless plugin `com.diffplug.spotless` `8.12.0` and the `spotless` block (`eclipse("4.41")`, `src/main` and `src/test`) to `backend/build.gradle.kts`. Proof: `./gradlew spotlessCheck` runs on Java 25 and the resolved Eclipse version is quoted (if Spotless does not offer `4.41`, use the nearest offered one and record it in `design.md`, D8); `./gradlew check --dry-run` lists `spotlessCheck` under `check`; negative control: in a scratch copy one badly formatted record makes `spotlessCheck` exit non-zero and name the file.
- [x] 1.2 Add `backend/config/eclipse-formatter.xml` (full profile, tabs, record components one per line, `text_block_indentation` set so text blocks are untouched, D5 and D6). Proof: `./gradlew spotlessApply` leaves a copy of a short record (`LoginRequest`), a long record (`Course`), a record with annotated components, a nested record and a record with a compact constructor with one component per line, last component with `) {`, and the annotations, nested record and compact constructor intact; a file with a text block is unchanged; the Gradle build runs on Java 25.
- [x] 1.3 Decide Spotless or the Checkstyle fallback (D8). Proof: the two record cases of 1.2; if they fail, switch to Checkstyle check-only and record why in `design.md`.

## 2. Reformat commit (separate, nothing else in it)

- [x] 2.1 Run `./gradlew spotlessApply` and commit only the result for `backend/src/main` and `backend/src/test`. Proof: `git diff -w --stat` of that commit (the issue's proof); for every changed file the content with whitespace removed (`tr -d ' \t\r\n'`) is equal before and after (`git show <parent>:<file>` against `git show <commit>:<file>`; script and result go to the Proofs block); `./gradlew cleanTest test` is green (second check); the commit is named an owner decision in the `code-gate-reviewer` brief (D10); no file under `db/migration`, no `frontend/src` in the commit; `./gradlew spotlessCheck` passes.

## 3. CI

- [x] 3.1 `ci.yml` job `backend`: step `./gradlew spotlessCheck` (working directory `backend`) before `Test`. Proof: the CI run of the PR shows the step green, and the negative control of 1.1 (`spotlessCheck` fails on unformatted code and `check` runs it) is quoted.
- [x] 3.2 `ci.yml` job `e2e`: add `timeout-minutes: 5` to "Install browsers"; the "Run Playwright" step and job `e2e` timeouts go back to the `main` values (10 and 20 minutes) and `PROJECT_ARGS` stays as on `main` (engineer decision 7, D11 withdrawn). Proof: the quoted diff line of `timeout-minutes: 5`; `git diff origin/main -- .github/workflows/ci.yml` shows no `PROJECT_ARGS` change and no e2e timeout change.
- [x] 3.3 `ci.yml` job `coverage`: step with `git fetch --depth=1 origin +refs/heads/main:refs/remotes/origin/main` (the log prints the `origin/main` sha), `scripts/check-migration-order.sh`, `scripts/test-check-migration-order.sh`; both scripts in the shellcheck list. Proof: the CI run shows the new step green; `grep -n 'check-migration-order' .github/workflows/ci.yml` shows both scripts in the shellcheck list.

## 4. Scripts

- [x] 4.1 `scripts/check-migration-order.sh` (file pattern without leading zero and lower-case `.sql`, integer versions, duplicate check, missing or empty directory, PR check vs other events, no `origin/main` on a PR event fails, two-dot diff with `--no-renames`, messages naming files). Proof: it passes on the repo (26 migrations); `shellcheck` clean.
- [x] 4.2 `scripts/test-check-migration-order.sh` with the cases: a duplicate, a lower version, a higher version, a non-matching file name, no migration added (and a push event, `V10` after `V9`, a lower version added by rename, a PR event with no `origin/main`, a missing and an empty directory, `V01__a.sql`, `V1__a.SQL`). Proof: `scripts/test-check-migration-order.sh` passes; `shellcheck` clean.

## 5. Docs and proofs

- [x] 5.1 `CONTRIBUTING.md`: section "Backend formatting" (run `./gradlew spotlessApply` before every commit that touches Java); the migration numbering rule in "Git"; the "CI" paragraph (a format failure is not expected red; the old exception list and the new text do not contradict). Proof: the PR diff quotes the new text; the "CI" paragraph keeps the sentence that pull requests run Playwright on desktop Chromium only and `main` runs all 3 projects.
- [x] 5.2 `openspec validate ci-build-tooling --strict` passes. A pass for a change with no deltas is not assumed: run it in the code phase; if it errors on missing deltas, the proof is `openspec validate --all --strict` instead.
- [ ] 5.3 Write the proofs of groups 1-5 to the PR block "Proofs" with `scripts/flow/pr-block proofs <file>`. Proof: the block is in the PR description.
