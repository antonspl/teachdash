# Proposal

## Clarifications

Decisions of the engineer (owner, 2026-12-17, issue #751):

1. Issue #718 is merged into #751 and closed. #751 has no open dependency.
2. One pull request for everything: issue points 1, 2, 4, 5, 6 and point 3 (make the slow backend tests fast). This overrides the issue text "several pull requests" and "separate issues and PRs" for point 3.
3. Docker Hub pulls in CI go through the public mirror `mirror.gcr.io` (no account, no secrets).
4. The owner approves changes to `openspec/workflow.md`, `.agents/roles/` and `scripts/flow/` for this change.
5. Research angles: A (CI infrastructure, e2e layout, red-main job), B (flow scripts and texts), and C (slow backend tests), added because of decision 2.
6. Unattended run for #751: all gates, questions and the archived tick; not the final review.

Decided by the main agent on the engineer's delegation (unattended; each is the option easiest to undo):

- Main agent's reading of decision 2: point 3 comes first. If the full backend suite then fits the target (the `Test` step at most 240 s on the PR's CI run, the median of the last 3 runs of this branch), the `slow` tag and `prTest` of point 2 are not added and every backend test keeps running on PRs. They are the fallback only if the target is missed. A test whose wait cannot be replaced without weakening what its scenario checks stays as it is (weakening is a stop-list item).
- D-a Backend image in CI: a CI-only `backend/Dockerfile.ci` plus the compose override `infra/docker-compose.ci.yml`, jar built on the runner with the Gradle cache; `Acquire::Retries` added to the shared `backend/Dockerfile` (behaviour unchanged). Undo: delete the two CI files.
- D-b e2e limits: job 35 min, step `Run Playwright` 20 min per matrix job (raised from 15: phone-safari took 12m53s on the first dispatch run, near 15).
- D-c Red main: a new script `scripts/flow/main-red` with tests in `scripts/flow/test`; one issue per failed backend test, one per failed step for everything else (Playwright included: per matrix job and step); no milestone; label `area:devops` only if it exists. `flake` is not changed.
- D-d Only `ci-ok` stays a required check; no ruleset change.
- D-e `ci-ok` on a push to `main` needs all jobs, e2e included.
- D-f #586 (e2e mail smoke job) is out of scope.
- D-g Point 3 order: (1) test heartbeat 100ms and tick-counted quiet windows (3 keepalive comments) in the group A helpers; (2) group B constants 2 s to 500 ms, 1 s to 250 ms, 5 s to 1 s; (3) `JobPollerGuardTest`; (4) `maxParallelForks = 2` only if the CI `Test` step is still over 240 s. Assertions and every THEN stay; only the wait mechanism changes (plus one added assertion). Undo: one property and the constants. Engineer must look: a shorter quiet window is a weaker "nothing came" check in practice, though no assertion changes.
- D-h Point 2 (`slow` tag, `prTest`) is not built if the CI `Test` step is at most 240 s after D-g (median of the last 3 runs of this branch, recorded in Proofs). Fallback if the target is missed or the live tests flake at 100ms: `@Tag("slow")` on `LivePresenceEventApiTest`, `LiveAnswerUpdatedApiTest`, `LiveDraftDropApiTest`, with `prTest` writing its XML where "Count tests" reads it. The texts of point 6 then speak only of e2e (and of slow tests only if the fallback is used).
- D-i The flake rate is checked before the code gate: the live package run at least 5 times locally with the new settings, counts in Proofs.
- D-j Spring context merging is out of scope (#732 keeps its own part).
- D-k Existing tests are changed in a tooling change with no tests gate: a fresh `reviewer` checks the test diff against the scenarios (no fewer assertions, no changed THEN) before the code gate.

Spec critique decisions (round 1, decided by the main agent on the engineer's delegation, unattended):

- F1: the e2e stack command is `docker compose -f compose.yaml -f infra/docker-compose.ci.yml`, the same files in the logs step; the override's build context is relative to the repo root.
- F2: the e2e job limit is 35 min (D-b: job 35, `Run Playwright` 20).
- F3: `LiveEventClosingApiTest` is pinned to `teachdash.live.heartbeat=2s` with `@TestPropertySource`, so its Retry-After assertions keep their meaning.
- F4: the only target is the `Test` step at most 240 s (median of the last 3 runs of this branch); it decides the D-h fallback.
- F5: the push-only `main-red` condition first runs for real on `main` (Risks); a test case covers a merged-PR lookup that returns nothing.
- F6: the new step names go into `ci-watch` `infra_step`, with a test in `scripts/flow/test`.
- F7: task 6.2 names the grep pattern and lists `CONTRIBUTING.md:88-89`.
- F8: the Ryuk and cache-hit proofs name the log line they read.
- F9: the step name `Test` stays under the fallback; the dropped `ci-main` intermediate run is in Risks.
- F10: Why states that Maven Central failures are fixed on the e2e path only.

Code phase decisions (decided by the main agent on the engineer's delegation, unattended):

- C-1 Target missed, fallback not built (deviation from D-h; engineer must look). The CI `Test` step on runs of this branch: 1 fork 418, 355, 357, 370 s; 2 forks 293 s; 3 forks 372, 265, 298 s; 3 forks with a tuned test Postgres (fsync off, tmpfs) 349, 309, 330 s; about 464 s before the change. The runner has 4 vCPU and is about 2x slower than a laptop; the suite is Postgres/CPU bound. The D-h fallback (`@Tag("slow")` on `LivePresenceEventApiTest`, `LiveAnswerUpdatedApiTest`, `LiveDraftDropApiTest`, and `prTest`) would save under 10 s of wall time (those classes sum to about 15 s; the slowest class, `LiveEventClosingApiTest` at 32.6 s, is pinned to heartbeat 2s by F3), so it is not built: every backend test keeps running on PRs. Final setup: `maxParallelForks = 2`, no Postgres tuning (3 forks and the tuning gave no CI gain and were reverted). Undo: set `maxParallelForks` back to 1 or remove it. The median of the final 3 runs is in the PR Proofs block.
- C-2 The pre-existing flaky test D24 (`InProcessLiveEventHubPresenceTickTest`, issues #729, #730) is fixed in this PR: Mockito `when(...).thenAnswer/thenThrow` raced with a stream writer thread on the same mock; now `doAnswer`/`doThrow`, plus a `setUp` wait for the first presence check. Assertions unchanged. Needed for the D-i flake check (it failed in 7 of 12 local live package runs). Reviewed in `reviewer-1.md` and `reviewer-2.md`.
- C-3 `Run Playwright` limit stays 20 min (as in D-b).
- C-4 The phone e2e projects fail on `main`'s code today (first finished 3-project CI runs: dispatch runs 50121413691 and 50125269188): the item editor specs (itemMatching, itemFreeText, itemNumeric) on phone-chrome and phone-safari; desktop passes. Issues #771 and #772 (created by the main-red proof run) stay open for these failures. Consequence (engineer must look): after merge `ci-ok` on `main` is red until they are fixed, because D-e makes e2e required on push, and #554 (deploy) would not deploy. Not changed in this PR. Undo option: make the phone projects non-blocking in `ci-ok`.
- C-5 `backend/Dockerfile.ci.dockerignore` is added (BuildKit per-Dockerfile ignore): `backend/.dockerignore` excludes `build/`, which the CI image needs.
- C-6 `main-red` reads a failed job's own log (`gh api --allow-escape-sequences .../actions/jobs/<id>/logs`, ANSI stripped), because the run log is not available while the run is in progress; names are sorted in C locale. `reduce_name` and `failed_tests` moved from `flake` to `lib.sh`; `flake` behaves the same.
- C-7 The main-red proof: dispatch run 50121413691 created #770 (closed: the PR's own flow-test failure, fixed), #771 and #772; run 50125269188 commented on #771 and #772 and created #773 for the forced failure (closed). The proof-only pieces were removed in afad7a49.
- C-8 Frontend Vitest flakes seen on this PR's runs (no frontend change): #774 (commented), #775 (filed).

## Why

PR checks are slow and flaky for reasons unrelated to the code: Docker Hub and Maven Central pull failures, apt 403/mirror errors while installing Playwright, a 9-minute desktop-only e2e run, a three-project e2e run on `main` that never finished, and a `Test` step of about 464 s dominated by `com.teachdash.live` (233 s of 384 s summed). A red `main` is noticed by chance. See issue #751 for the measurements. Maven Central failures are removed only on the e2e path (the CI image has no Docker-side Gradle); the shared `backend/Dockerfile` and the `backend` job's own Gradle downloads keep their behaviour.

## What Changes

- **Point 1, infrastructure failures (`.github/workflows/ci.yml`, new `.github/actions/docker-mirror`, `backend/Dockerfile.ci`, `infra/docker-compose.ci.yml`, `backend/Dockerfile`):** Docker daemon mirror `mirror.gcr.io` for the backend and e2e jobs; Ryuk disabled on the `backend` job; Playwright browser cache and split `install-deps` / `install` with apt retries; CI backend image built from a jar made on the runner (Gradle cache); `Acquire::Retries` in `backend/Dockerfile`.
- **Point 3, faster backend tests (`backend/src/test`):** test heartbeat 100ms, tick-counted quiet windows, shorter fixed windows, a non-blocking `JobPollerGuardTest`; `maxParallelForks = 2` only if still needed.
- **Point 2, fast PR backend set:** not built unless the target is missed (D-h); then `@Tag("slow")` and `prTest`.
- **Point 4, e2e after merge:** the `e2e` job becomes a matrix `project: [desktop-chromium, phone-chrome, phone-safari]` (`fail-fast: false`), runs on `push` to `main` and `workflow_dispatch`, not on `pull_request`; `ci-ok` stays green on a PR with e2e skipped and needs e2e on `push` and `workflow_dispatch`.
- **Point 5, red main:** new `scripts/flow/main-red` with tests, called by a `main-red` job on a failed `push` run: opens or comments an issue `main red: <name>`. `ci-main` concurrency group for pushes.
- **Point 6, texts:** `CONTRIBUTING.md`, `openspec/workflow.md`, `.agents/roles/implementer.md` and `frontend-implementer.md`, `.agents/roles/test-runner.md`, `.agents/roles/code-gate-reviewer.md` (and the shared parts of `visual-reviewer.md`, if any), `.agents/orchestrator.md`: PRs do not run e2e; e2e runs after merge; red main creates an issue.
- Job names `backend` and `ci-ok` and the step name `Test` do not change. `scripts/flow/ci-watch` `infra_step` gets the new step names (the mirror composite step, the split Playwright install steps) so an infrastructure failure there is rerun once, with a test in `scripts/flow/test`; no other flow script changes.

## Out of Scope

- #586 (e2e mail smoke job), #732 (Spring context merging), any ruleset change, changes to `flake`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is tooling with no product behaviour change, so `.openspec.yaml` sets `skip_specs: true`. The existing tests keep every assertion and THEN.

## Impact

- **Changed:** `.github/workflows/ci.yml`, `backend/Dockerfile` (apt retries only), `backend/src/test/resources/application-test.properties`, about 5 to 8 live test classes and helpers, `JobPollerGuardTest`, `CONTRIBUTING.md`, `openspec/workflow.md`, `.agents/roles/*` (listed above), `.agents/orchestrator.md`, `scripts/flow/test`, `scripts/flow/ci-watch`.
- **New:** `.github/actions/docker-mirror/action.yml`, `backend/Dockerfile.ci`, `infra/docker-compose.ci.yml`, `scripts/flow/main-red`.
- **Owner approval:** `openspec/workflow.md`, `.agents/roles/` and `scripts/flow/` need the owner's approval (decision 4). After role edits developers run `scripts/setup-agents`.
- C-9 `main-red` treats a cancelled job (other than `ci-ok` and `main-red`) like a failed one, because GitHub cancels a job that passes its `timeout-minutes`; a hand-cancelled push run on `main` therefore also files an issue (accepted: rare, and the `ci-main` group never cancels a running push run).
