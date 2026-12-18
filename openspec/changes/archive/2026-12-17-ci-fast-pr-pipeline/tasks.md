# Tasks

This is a tooling change with `skip_specs: true`. The spec gate covers the proposal and the design. There is no Red step and no tests gate. Each task says how it is proven; the proofs are collected in a file and posted with `scripts/flow/pr-block proofs <file>` in the code phase. The order lets each proof be read from a run of this branch: PR runs (backend job, mirror, Ryuk, `Test` step time, `ci-ok`), then `workflow_dispatch` runs of this branch (`gh workflow run ci.yml --ref ci-fast-pr-pipeline`) for the e2e matrix and `main-red`.

## 1. Slow backend tests (point 3)

- [x] 1.1 Set `teachdash.live.heartbeat=100ms` in `backend/src/test/resources/application-test.properties`, and make the group A "nothing came" checks read until 3 keepalive comments (`live/support/LiveEventApiTest.java`, `LiveAnswerChangeApiTest.java`, `live/api/LiveEventStreamApiTest.java`, `LiveEventAnswerApiTest.java`). Proof: `cd backend && ./gradlew test --tests 'com.teachdash.live.*'` passes and its summed time is reported (about 64 s against 233 s before).
- [x] 1.2 Pin `LiveEventClosingApiTest` to `teachdash.live.heartbeat=2s` with `@TestPropertySource` (its `Retry-After` assertions compare `heartbeat.toSeconds()`, which is 0 at 100 ms). Shorten the group B fixed windows to 1 s (`LiveAnswerRestartExpiredApiTest`, `LiveAnswerUpdatedExpiredApiTest`, `LiveEventExpiredSessionApiTest`, `LiveEventPublishedEndApiTest`, `LiveDraftApiTest` `QUIET`, `LiveDraftDropApiTest` from 5 s); after the review fixes the quiet read drains what is queued, then needs 3 keepalive comments and at least 1 s, and fails when the comments do not arrive. Proof: the same live package run passes; the diff changes no assertion and no THEN; `LiveEventClosingApiTest` still asserts the heartbeat in seconds.
- [x] 1.3 `JobPollerGuardTest`: call `shutdown()` on a thread, wait until that thread is blocked (it fails if the thread ends first), keep the same `assertNull`, release the latch, join, assert the thread is no longer alive and the outcome is `finished`. Proof: the test passes and its time drops from about 10 s.
- [x] 1.4 Flake check (D-i): run the live package at least 5 times locally at the 100ms heartbeat. Proof: the counts (passed/failed per run) go to Proofs. Any failure: stop and apply the D-h fallback (task 6.1) for the flaky class, or fix the wait. Result: 12 runs, no live API test failed; the only failure is the unrelated flake `InProcessLiveEventHubPresenceTickTest` D24 (also fails on the baseline), counts in the proofs report.
- [x] 1.5 Test diff review (D-k): a fresh `reviewer` checks the whole test diff against the existing scenarios: no fewer assertions, no changed THEN, only the wait mechanism changed (plus the one added assertion), including that `LiveEventClosingApiTest` keeps its `Retry-After` check meaningful (pinned to 2s). Proof: the reviewer's report has no open finding; fixes are committed. Result: reviewer-1 F1 fixed in e6fb6e71, closed by reviewer-2.

## 2. CI infrastructure (point 1)

- [x] 2.1 Add `.github/actions/docker-mirror/action.yml` (daemon `registry-mirrors`, restart, `docker info` check) and use it in `backend`. Add `TESTCONTAINERS_RYUK_DISABLED: "true"` to the `backend` job env only. Proof: a PR run of this branch where the `backend` job shows the mirror in the `docker info` output, a green `Test` step, and no `testcontainers/ryuk` image pull in the `Test` step log; `build.gradle.kts` differs only by `maxParallelForks = 2` (C-1).
- [x] 2.2 `backend/Dockerfile`: add `Acquire::Retries` for apt only. Add `backend/Dockerfile.ci` and `infra/docker-compose.ci.yml`. Proof: `git diff` of `backend/Dockerfile` shows only the retries; `docker compose -f compose.yaml -f infra/docker-compose.ci.yml config` renders the CI backend build (context relative to the repo root) and still shows the frontend port 8081 and the login rate-limit variables; the image used by the e2e matrix run (task 3.1) starts healthy.
- [x] 2.3 Playwright setup in the e2e job: `actions/cache` on `~/.cache/ms-playwright` (key OS and Playwright version, pinned by SHA), `playwright install-deps` with apt retries and the Microsoft apt source lists removed, `playwright install` per project. Proof: on the dispatch runs (task 3.2) the first run installs, the second shows `cache-hit: true` in the `actions/cache` step output ("Cache restored from key" in the log) and a no-op install.

## 3. e2e after merge (point 4)

- [x] 3.1 Turn `e2e` into the matrix `project: [desktop-chromium, phone-chrome, phone-safari]` with `fail-fast: false`, `if: github.event_name != 'pull_request'`, job limit 35 min, `Run Playwright` limit 20 min, `--project=${{ matrix.project }}`, per-project artifact names, the mirror action and the CI compose files (`-f compose.yaml -f infra/docker-compose.ci.yml` in both `Start the stack` and `Print compose logs`). Change `ci-ok` to the rule in design (backend/frontend/coverage `success`; e2e `success` on `push` and `workflow_dispatch`, `success` or `skipped` on `pull_request`; `cancelled` fails). Add the `ci-main` concurrency group. Proof: a PR run of this branch shows no e2e jobs and a green `ci-ok`; the job names `backend` and `ci-ok` and the step `Test` are unchanged (`grep` of `ci.yml`).
- [x] 3.2 Start the matrix on this branch: `gh workflow run ci.yml --ref ci-fast-pr-pipeline`, twice. Proof: the first run's per-job times and the limits' fit (D-b; adjust the limits if a job is near them), `ci-ok` green only with all three jobs `success`, the second run's Playwright cache hit (`cache-hit: true`). If a `workflow_dispatch` run is not startable for the branch, prove the matrix through the PR run with a temporary input-free `if` that task 5.1 removes.
- [x] 3.3 Prove the `ci-ok` rule on `cancelled`/skipped cases: the PR run (e2e skipped, green) and a dispatch run cancelled by hand (`gh run cancel`) with `ci-ok` red. Proof: the two run links.

## 4. Red main (point 5)

- [x] 4.1 Write `scripts/flow/main-red` and its tests in `scripts/flow/test` (existing layout, `gh` stubbed, no network): one issue per failed backend test, one per failed step otherwise (matrix project in the name); exact-title lookup of an open `main red: <name>`; comment when found, create when not; no milestone; label `area:devops` only if it exists; CI text only through env and body files. Proof: `scripts/flow/test` passes and `shellcheck` passes as in CI; the tests cover create, comment, two failures giving two issues, a name with shell metacharacters, and a merged-PR lookup that returns nothing (the body says no PR found). Also add the new step names to `infra_step` in `scripts/flow/ci-watch` with a test in `scripts/flow/test` (the mirror composite step `Run ./.github/actions/docker-mirror`, the split Playwright install steps).
- [x] 4.2 Add the job `main-red` to `ci.yml` (`if: always() && github.event_name == 'push' && contains(needs.*.result, 'failure')`, `permissions: contents: read, issues: write, actions: read`) with a dispatch input `force_fail` (forced failing step) and the `if` widened to `workflow_dispatch` for the proof only. Proof: `gh workflow run ci.yml --ref ci-fast-pr-pipeline -f force_fail=true` twice: the first run creates `main red: <name>`, the second comments on the same issue; the issue links go to Proofs; then close the test issue.

## 5. Clean-up of the proof scaffolding

- [x] 5.1 Remove the `force_fail` input, the forced failing step, the widening of the `main-red` `if` to `workflow_dispatch`, and any temporary input-free condition from `.github/workflows/ci.yml`. Proof: `grep -n 'force_fail\|workflow_dispatch' .github/workflows/ci.yml` shows only the original `workflow_dispatch:` trigger; the `main-red` `if` is the push-only condition; a PR run on the final file is green.

## 6. Measure, fall back, texts

- [x] 6.1 Measure the CI `Test` step on the PR runs against the one target: at most 240 s, the median of the last 3 runs of this branch (D-h). Result: the target was missed (1 fork 355-418 s, 2 forks 293 s, 3 forks 265-372 s, tuned Postgres 309-349 s); `maxParallelForks = 2` is kept. Fallback not built: it would save under 10 s of wall time (C-1). The final 3 step times and their median are in the Proofs block.
- [x] 6.2 Update the texts: `CONTRIBUTING.md`, `openspec/workflow.md` (step 12, the code-gate and `archived` delegation paragraphs), `.agents/roles/implementer.md` with `frontend-implementer.md` (together), `test-runner.md`, `code-gate-reviewer.md` (check the shared parts with `visual-reviewer.md`), `.agents/orchestrator.md`: PRs have no e2e, e2e runs after merge, a red `main` opens an issue `main red: <name>`. Known lines: `CONTRIBUTING.md:88-89` ("Pull requests run Playwright on desktop Chromium only. `main` runs all 3 projects, and a phone failure there is fixed later": reword, the last clause contradicts the red-main issue), `.agents/roles/test-runner.md:14`, `.agents/roles/implementer.md:21`, `.agents/orchestrator.md:118-122`; `README.md:49-53` (local runs) stays. Proof: `grep -rniE "desktop chromium only|runs? (e2e|playwright)|3 projects|phone failure" CONTRIBUTING.md openspec/workflow.md .agents` finds no text that says a PR runs e2e or needs it for `ci-ok`; `scripts/setup-agents --check` is run after the role edits and the engineer is told to run `scripts/setup-agents`. Done in e98bd64e; `implementer.md` has no e2e text, so it needed no edit.

## 7. Workflow follow-up

- Post the Proofs block with `scripts/flow/pr-block proofs <file>`: the live flake counts, the `Test` step times, the mirror and Ryuk checks, the e2e limits, both `main-red` runs, the removal check.
- Code review gate: run the `code-gate-reviewer`, fix findings, post the range with `gate-request`.
- Archive the change in the same PR; mark the PR ready for the final code owner review.

## 8. Phone e2e and fork balance (after the archive)

- [x] 8.1 Group A: reproduce "pick lost" on phone-chrome locally, fix the real cause in `frontend/src/ui/ItemPicker.tsx` (owner's exception E1), add a Vitest test. Proof: the Playwright tests of group A pass on phone-chrome and phone-safari (targeted run); Vitest passes.
- [x] 8.2 Group C: fix the 4 phone-safari tests in the product (E2; WebKit scroll after Save, #694; free-text field under the footer on Tab). If a cause needs a stop-list item or a design decision, ask the engineer. Proof: the 4 tests pass on phone-safari locally.
- [x] 8.3 Groups B, D, E: test-only fixes; no scenario check gets weaker; any skip names the true reason and an issue number and the scenario stays covered on another project. Group B: the THEN of `web-item-numeric/R1-S3` is amended in the main spec (E5: `--space-group` apart in one row, `--space-inline` between wrapped lines) and the test pins both branches (wrap at 360 px in ru, one row at 1280 px). Groups D and E did not fail on CI (R6) and are unchanged. Proof: those tests pass on their projects; a fresh `reviewer` checks the test diff, no open finding.
- [x] 8.4 Run the full e2e suite on all 3 projects locally with the `test-runner`. Proof: all green, or only failures not in #771 and #772 with their issues. Done on fe68cf79: 2577 tests, 0 failed.
- [ ] 8.5 Balance the two backend forks (E6, replaces E3): find and fix the root cause of the 6 failures seen with the earlier split of `LiveEventClosingApiTest`, then split it into parts whose names land on different forks under Gradle's round-robin in sorted name order; every assertion and THEN is kept. Proof: three CI `Test` step times before and after in the Proofs block.
  Result: split done in b63b08ff, both parts on different forks; CI `Test` 377, 289, 340 s (median 340 s) and dispatch 294 s, against 312, 311, 301 s (median 311 s) before, no measurable gain; cause of the 6 failures not found in 36 local runs. Left unticked.
- [x] 8.6 Proof on CI: a `workflow_dispatch` run of `ci` on this branch with all three e2e jobs and `ci-ok` green, and the PR's own run green; then comment on #771, #772 and #694 (if its cause is fixed) with `scripts/flow/issue-comment`. The issues are not closed by this PR.
  Result: dispatch 50197669841 all jobs and `ci-ok` success after a rerun of a flaky phone-safari job; PR run green; comments posted on #771, #772, #694.

## 9. Slow tag (fallback D-h, built after the archive)

- [x] 9.1 Tag the live SSE API tests and `MediaCleanupScheduleTest` `@Tag("slow")` (on `LiveEventApiTest` and `MediaCleanupScheduleTest`), add the task `prTest` (same configuration as `test`, excludes `slow`), and run `prTest` on a PR and the full `test` on `main` and `workflow_dispatch` in the `Test` step. Proof: PR run 50256412620 (head bd4a0ccb): all jobs green, `backend` 365 s, `Test` 353 s; PR run 50257495979 (head 51fb5e01): `backend` green in 249 s, `Test` 238 s. Superseded by 12.x: the tag and `prTest` were removed.
- [x] 9.2 Move `spotlessCheck` to the job `format`, a need of `ci-ok` and `main-red`. Proof: both PR runs above have the `format` job; the CI proof on the pushed head is in 10.5.
- [x] 9.3 Texts: `CONTRIBUTING.md`, `openspec/workflow.md`, `implementer.md` with `frontend-implementer.md`, `code-gate-reviewer.md`, `orchestrator.md`: a PR does not run the slow backend tests; run them locally for a change under `com.teachdash.live`. Proof: the texts name the tag and `prTest`; `scripts/flow/test` 1177 passed, 0 failed on e04d5a6b. Superseded by 12.x: the tag and `prTest` were removed.

## 10. Backend shards (after the archive)

- [x] 10.1 `-PtestShard=<i>/<n>` in `backend/build.gradle.kts` (stable hash of the top-level class name; malformed value fails the build), for `test` and `prTest`. Proof: `--test-dry-run` sums: `test` 1962 = 1017 + 945, `prTest` 1856 = 989 + 867; shard balance by summed class time 183 s and 188 s.
- [x] 10.2 `ci.yml`: the job `backend` is a matrix of two shards, `-PtestShard=<shard>/2`, the Postgres image pulled in the background, artifact names with the shard. Proof: the matrix on CI is read in 10.5.
- [x] 10.3 `scripts/flow/ci-watch` treats `backend (<n>)` as the backend job and "only backend failed" as "every failed job is a backend job"; cases in `scripts/flow/test` for `ci-watch`, `main-red` and `flake`. Proof: `scripts/flow/test` 1177 passed, 0 failed on e04d5a6b.
- [x] 10.4 Texts: `CONTRIBUTING.md` and the section "Backend shards" in `design.md`. Proof: PR run 50257495979 (head 51fb5e01) had `backend` 249 s and `Test` 238 s on a fast runner, PR run 50256412620 `Test` 353 s on a slow one (1.4 times); `frontend` of the second run failed on the flaky Vitest test web-item-matching/R1-S6 (#779), not on this change.
- [ ] 10.5 CI proof on the pushed head. Read from the runs of the pushed head and write here: `backend (1)`, `backend (2)` and `backend (3)` with the `Test` step time of each (all under 5 minutes, on a pull request run and on a `workflow_dispatch` run); the `format` job green; on a `workflow_dispatch` run of the branch: the three e2e jobs (desktop Chromium, phone Chrome, phone Safari) and `ci-ok` green.

## 11. Review findings of PR #769 (after the archive)

Findings 1 to 7 are pasted verbatim in `.agents/reports/flaky-tests-fix/review-769.md`.

- [x] 11.1 Finding 1: `EditorPane` skips `scrollIntoView` while a pointer is down (a `pressing` ref, cleared on a document `pointerup` or `pointercancel`, and on a key). Proof: a Vitest test with the press and the release; it fails on the old source.
- [x] 11.2 Finding 2: `ItemPicker` clears `pressingPanel` on a document-level `pointerup` or `pointercancel`. Proof: the `ItemPicker` test "released outside" fails on the old source.
- [x] 11.3 Finding 3: the field that loses the window is recorded on the window `blur` and on a hidden tab, not read from `document.hasFocus()` in the field's blur; a pointer press clears the record (F17 of round 6). Proof: two Vitest tests (window blur, hidden tab) and a press step, which fail without the change. Not run on iPhone Safari or Android Chrome.
- [x] 11.4 Finding 4: `scripts/flow/main-red` (and `flake`) search the issue title as one quoted phrase and match the exact title in `jq`. Proof: the `scripts/flow/test` case pins the quoted search; `scripts/flow/test` 1177 passed, 0 failed.
- [x] 11.5 Finding 5: the quiet read in `SseStream` drains the queued items first, then counts 3 further comments. Proof: the live package, 5 runs of 5 green.
- [x] 11.6 Finding 6: the negative windows are at least 1 s and the read fails when the 3 comments do not arrive. Proof: the live package, 5 runs of 5 green.
- [x] 11.7 Finding 7: `JobPollerGuardTest` waits until the shutdown thread is blocked and asserts it finished. Proof: `JobPollerGuardTest` 20 runs of 20 green.

Local proof of the review fixes: Vitest 51 of 51 twenty times; 4 of the new tests fail on the old source.

## 12. Three shards, no slow tag (after the archive)

Engineer's decision: "давай 3 шарда, делай в 769".

- [x] 12.1 `ci.yml`: `shard: [1, 2, 3]`, `-PtestShard=<shard>/3`; every event runs `./gradlew cleanTest test` in its shard (no `prTest` branch, no `EVENT` switch); "Count tests" reads `build/test-results/test` only. Proof: `ruby -ryaml` parses the file; no `prTest` or `slow` in it.
- [x] 12.2 `backend/build.gradle.kts`: the `prTest` task is removed, `useJUnitPlatform()` sits in the shared `Test` block. Proof: `./gradlew test -PtestShard=1/3 --tests 'com.teachdash.accounts.api.*'` passes; `./gradlew help -PtestShard=4/3` fails with the message.
- [x] 12.3 `@Tag("slow")` and its import removed from `LiveEventApiTest` and `MediaCleanupScheduleTest`. Proof: `grep -rn 'slow' backend/src/test backend/build.gradle.kts .github/workflows/ci.yml` shows no tag or `prTest`.
- [x] 12.4 Shard completeness and balance. Proof: `--test-dry-run` counts `test` 1962 = 619 + 639 + 704 (`-PtestShard=1/3`, `2/3`, `3/3`); summed class time of dispatch run 50264594442 per shard 211 s / 224 s / 232 s, worst 34.8 percent of 667 s, so no salt.
- [x] 12.5 Texts: the slow-test sentences of `CONTRIBUTING.md`, `openspec/workflow.md`, `implementer.md` with `frontend-implementer.md`, `code-gate-reviewer.md` and `orchestrator.md` are removed; the e2e sentences stay. Proof: `grep -rni 'slow' ` of those files finds no backend-test remark; `scripts/flow/ci-watch` and `scripts/flow/test` need no change (the cases use `backend (<n>)`).
