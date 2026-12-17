# Tasks

This is a tooling change with `skip_specs: true`. The spec gate covers the proposal and the design. There is no Red step and no tests gate. Each task says how it is proven; the proofs are collected in a file and posted with `scripts/flow/pr-block proofs <file>` in the code phase. The order lets each proof be read from a run of this branch: PR runs (backend job, mirror, Ryuk, `Test` step time, `ci-ok`), then `workflow_dispatch` runs of this branch (`gh workflow run ci.yml --ref ci-fast-pr-pipeline`) for the e2e matrix and `main-red`.

## 1. Slow backend tests (point 3)

- [ ] 1.1 Set `teachdash.live.heartbeat=100ms` in `backend/src/test/resources/application-test.properties`, and make the group A "nothing came" checks read until 3 keepalive comments (`live/support/LiveEventApiTest.java`, `LiveAnswerChangeApiTest.java`, `live/api/LiveEventStreamApiTest.java`, `LiveEventAnswerApiTest.java`). Proof: `cd backend && ./gradlew test --tests 'com.teachdash.live.*'` passes and its summed time is reported (about 64 s against 233 s before).
- [ ] 1.2 Shorten the group B constants: 2 s to 500 ms (`LiveAnswerRestartExpiredApiTest`, `LiveAnswerUpdatedExpiredApiTest`, `LiveEventExpiredSessionApiTest`, `LiveEventPublishedEndApiTest`), 1 s to 250 ms (`LiveDraftApiTest` `QUIET`), 5 s to 1 s (`LiveDraftDropApiTest`). Proof: the same live package run passes; the diff changes no assertion and no THEN.
- [ ] 1.3 `JobPollerGuardTest`: call `shutdown()` on a thread, wait 300 ms, keep the same `assertNull`, release the latch, join, add one assertion that the outcome is `finished`. Proof: the test passes and its time drops from about 10 s.
- [ ] 1.4 Flake check (D-i): run the live package at least 5 times locally at the 100ms heartbeat. Proof: the counts (passed/failed per run) go to Proofs. Any failure: stop and apply the D-h fallback (task 6.1) for the flaky class, or fix the wait.
- [ ] 1.5 Test diff review (D-k): a fresh `reviewer` checks the whole test diff against the existing scenarios: no fewer assertions, no changed THEN, only the wait mechanism changed (plus the one added assertion). Proof: the reviewer's report has no open finding; fixes are committed.

## 2. CI infrastructure (point 1)

- [ ] 2.1 Add `.github/actions/docker-mirror/action.yml` (daemon `registry-mirrors`, restart, `docker info` check) and use it in `backend`. Add `TESTCONTAINERS_RYUK_DISABLED: "true"` to the `backend` job env only. Proof: a PR run of this branch where the `backend` job shows the mirror in the `docker info` output, a green `Test` step, and no Ryuk container; `build.gradle.kts` is unchanged.
- [ ] 2.2 `backend/Dockerfile`: add `Acquire::Retries` for apt only. Add `backend/Dockerfile.ci` and `infra/docker-compose.ci.yml`. Proof: `git diff` of `backend/Dockerfile` shows only the retries; `docker compose -f infra/docker-compose.yml -f infra/docker-compose.ci.yml config` renders the CI backend build; the image used by the e2e matrix run (task 3.1) starts healthy.
- [ ] 2.3 Playwright setup in the e2e job: `actions/cache` on `~/.cache/ms-playwright` (key OS and Playwright version, pinned by SHA), `playwright install-deps` with apt retries and the Microsoft apt source lists removed, `playwright install` per project. Proof: on the dispatch runs (task 3.2) the first run installs, the second shows a cache hit and a no-op install.

## 3. e2e after merge (point 4)

- [ ] 3.1 Turn `e2e` into the matrix `project: [desktop-chromium, phone-chrome, phone-safari]` with `fail-fast: false`, `if: github.event_name != 'pull_request'`, job limit 25 min, `Run Playwright` limit 15 min, `--project=${{ matrix.project }}`, per-project artifact names, the mirror action and the CI compose files. Change `ci-ok` to the rule in design (backend/frontend/coverage `success`; e2e `success` on `push` and `workflow_dispatch`, `success` or `skipped` on `pull_request`; `cancelled` fails). Add the `ci-main` concurrency group. Proof: a PR run of this branch shows no e2e jobs and a green `ci-ok`; the job names `backend` and `ci-ok` and the step `Test` are unchanged (`grep` of `ci.yml`).
- [ ] 3.2 Start the matrix on this branch: `gh workflow run ci.yml --ref ci-fast-pr-pipeline`, twice. Proof: the first run's per-job times and the limits' fit (D-b; adjust the limits if a job is near them), `ci-ok` green only with all three jobs `success`, the second run's Playwright cache hit. If a `workflow_dispatch` run is not startable for the branch, prove the matrix through the PR run with a temporary input-free `if` that task 5.1 removes.
- [ ] 3.3 Prove the `ci-ok` rule on `cancelled`/skipped cases: the PR run (e2e skipped, green) and a dispatch run cancelled by hand (`gh run cancel`) with `ci-ok` red. Proof: the two run links.

## 4. Red main (point 5)

- [ ] 4.1 Write `scripts/flow/main-red` and its tests in `scripts/flow/test` (existing layout, `gh` stubbed, no network): one issue per failed backend test, one per failed step otherwise (matrix project in the name); exact-title lookup of an open `main red: <name>`; comment when found, create when not; no milestone; label `area:devops` only if it exists; CI text only through env and body files. Proof: `scripts/flow/test` passes and `shellcheck` passes as in CI; the tests cover create, comment, two failures giving two issues, and a name with shell metacharacters.
- [ ] 4.2 Add the job `main-red` to `ci.yml` (`if: always() && github.event_name == 'push' && contains(needs.*.result, 'failure')`, `permissions: contents: read, issues: write, actions: read`) with a dispatch input `force_fail` (forced failing step) and the `if` widened to `workflow_dispatch` for the proof only. Proof: `gh workflow run ci.yml --ref ci-fast-pr-pipeline -f force_fail=true` twice: the first run creates `main red: <name>`, the second comments on the same issue; the issue links go to Proofs; then close the test issue.

## 5. Clean-up of the proof scaffolding

- [ ] 5.1 Remove the `force_fail` input, the forced failing step, the widening of the `main-red` `if` to `workflow_dispatch`, and any temporary input-free condition from `.github/workflows/ci.yml`. Proof: `grep -n 'force_fail\|workflow_dispatch' .github/workflows/ci.yml` shows only the original `workflow_dispatch:` trigger; the `main-red` `if` is the push-only condition; a PR run on the final file is green.

## 6. Measure, fall back, texts

- [ ] 6.1 Measure the CI `Test` step on the PR runs against the target of about 4 minutes (D-h). Proof: the step time from at least two PR runs in Proofs. If over: add `maxParallelForks = 2` and measure again; if still over, or if task 1.4 showed flakes, build the fallback: `@Tag("slow")` on `LivePresenceEventApiTest`, `LiveAnswerUpdatedApiTest`, `LiveDraftDropApiTest`, a `prTest` task whose XML lands where "Count tests" reads it, the full `test` on `push` to `main`, and the texts say so. If within the target, record that the fallback is not built.
- [ ] 6.2 Update the texts: `CONTRIBUTING.md`, `openspec/workflow.md` (step 12, the code-gate and `archived` delegation paragraphs), `.agents/roles/implementer.md` with `frontend-implementer.md` (together), `test-runner.md`, `code-gate-reviewer.md` (check the shared parts with `visual-reviewer.md`), `.agents/orchestrator.md`: PRs have no e2e, e2e runs after merge, a red `main` opens an issue `main red: <name>`. Proof: `grep` finds no text that says a PR runs e2e or needs it for `ci-ok`; `scripts/setup-agents --check` is run after the role edits and the engineer is told to run `scripts/setup-agents`.

## 7. Workflow follow-up

- Post the Proofs block with `scripts/flow/pr-block proofs <file>`: the live flake counts, the `Test` step times, the mirror and Ryuk checks, the e2e limits, both `main-red` runs, the removal check.
- Code review gate: run the `code-gate-reviewer`, fix findings, post the range with `gate-request`.
- Archive the change in the same PR; mark the PR ready for the final code owner review.
