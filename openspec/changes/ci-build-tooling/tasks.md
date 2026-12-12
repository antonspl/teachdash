# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section and no test review task. Each task says how it is proven; proofs go to the PR block "Proofs". Commit order: group 1, then group 2 as its own commit with nothing else, then groups 3-5.

## 1. Plugin and config

- [ ] 1.1 Add the Spotless plugin `com.diffplug.spotless` `8.12.0` and the `spotless` block (`eclipse("4.41")`, `src/main` and `src/test`) to `backend/build.gradle.kts`. Proof: `./gradlew spotlessCheck` runs on Java 25.
- [ ] 1.2 Add `backend/config/eclipse-formatter.xml` (full profile, tabs, record components one per line, D5 and D6). Proof: `./gradlew spotlessApply` leaves a copy of a short record (`LoginRequest`) and a long record (`Course`) with one component per line, last component with `) {`; the Gradle build runs on Java 25.
- [ ] 1.3 Decide Spotless or the Checkstyle fallback (D8). Proof: the two record cases of 1.2; if they fail, switch to Checkstyle check-only and record why in `design.md`.

## 2. Reformat commit (separate, nothing else in it)

- [ ] 2.1 Run `./gradlew spotlessApply` and commit only the result for `backend/src/main` and `backend/src/test`. Proof: `git diff -w --stat` of that commit shows only whitespace and line-wrap changes; `./gradlew cleanTest test` is green; no file under `db/migration`, no `frontend/src` in the commit; `./gradlew spotlessCheck` passes.

## 3. CI

- [ ] 3.1 `ci.yml` job `backend`: step `./gradlew spotlessCheck` (working directory `backend`) before `Test`. Proof: the CI run of the PR shows the step green.
- [ ] 3.2 `ci.yml` job `e2e`: delete `PROJECT_ARGS`, its `env` block and comment, and the argument; add `timeout-minutes: 5` to "Install browsers". Proof: the CI run of the PR shows all 3 Playwright projects.
- [ ] 3.3 `ci.yml` job `coverage`: step with `git fetch --depth=1 origin main`, `scripts/check-migration-order.sh`, `scripts/test-check-migration-order.sh`; both scripts in the shellcheck list. Proof: the CI run shows the new step green.

## 4. Scripts

- [ ] 4.1 `scripts/check-migration-order.sh` (file pattern, integer versions, duplicate check, PR check vs other events, two-dot diff, messages naming files). Proof: it passes on the repo (26 migrations); `shellcheck` clean.
- [ ] 4.2 `scripts/test-check-migration-order.sh` with the cases: a duplicate, a lower version, a higher version, a non-matching file name, no migration added (and a push event, `V10` after `V9`). Proof: `scripts/test-check-migration-order.sh` passes; `shellcheck` clean.

## 5. Docs and proofs

- [ ] 5.1 `CONTRIBUTING.md`: section "Backend formatting"; the migration numbering rule in "Git"; the "CI" paragraph. Proof: the PR diff quotes the new text; no stale "desktop Chromium only" text is left (`grep` in `CONTRIBUTING.md` and `ci.yml`).
- [ ] 5.2 `openspec validate ci-build-tooling --strict` passes.
- [ ] 5.3 Write the proofs of groups 1-5 to the PR block "Proofs" with `scripts/flow/pr-block proofs <file>`. Proof: the block is in the PR description.
