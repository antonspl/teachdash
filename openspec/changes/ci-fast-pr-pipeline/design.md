# Design

See `proposal.md` for the reasons and the decisions (D-a to D-k).

## Context

`.github/workflows/ci.yml` has jobs `backend`, `frontend`, `coverage`, `e2e` and `ci-ok`. `ci-ok` (`needs` all four, `if: always()`) fails on any result other than `success`. The ruleset `require-ci` requires only the context `ci-ok`. The flow scripts (`lib.sh ci_read`, `gate-check`, `pr-ready`, `ci-watch`) read the `ci-ok` bucket and the jobs that exist; they need no change for the names `backend`, `ci-ok` and the step `Test`. Only `ci-watch` `infra_step` names steps (`Start the stack`, `Install browsers`, `Run actions/*` and others): it gets the new step names (the mirror composite step, shown as `Run ./.github/actions/docker-mirror`, and the split Playwright install steps), with a test in `scripts/flow/test`. `flake` reads only `pull_request` runs. `main` already has `workflow_dispatch:` in `ci.yml`, so `gh workflow run ci.yml --ref ci-fast-pr-pipeline` starts a run of this branch's workflow file. The workflow file of the branch is used, so its changes act on the PR's own runs.

## Goals / Non-Goals

- Goals: PR runs without infrastructure flakes and with `Test` at most 240 s; e2e only after merge; a red `main` creates an issue.
- Non-Goals: see "Out of Scope" in the proposal. `backend/Dockerfile` keeps its production behaviour.

## Decisions

**Docker mirror.** Composite action `.github/actions/docker-mirror/action.yml`: merge `{"registry-mirrors": ["https://mirror.gcr.io"]}` into `/etc/docker/daemon.json` with `jq`, `sudo systemctl restart docker`, then `docker info` must show the mirror. Used by `backend` (Testcontainers `postgres:17-alpine`) and every e2e matrix job (compose images). An image the mirror lacks falls back to Docker Hub. No account, no secret.

**Backend job.** `env: TESTCONTAINERS_RYUK_DISABLED: "true"` on the `backend` job only; `build.gradle.kts` is not touched. Step `Test` keeps `./gradlew cleanTest test`.

**CI backend image (D-a).** `backend/Dockerfile.ci` copies a jar built on the runner (`./gradlew bootJar -x test` with the Gradle cache) into the JRE image and installs curl with `Acquire::Retries`; `infra/docker-compose.ci.yml` overrides the backend `build` to use it. The e2e jobs run `docker compose -f compose.yaml -f infra/docker-compose.ci.yml up --build --wait`: `compose.yaml` includes the dev override (frontend on 127.0.0.1:8081, login rate limits lifted, mail delivery, `infra/dev.env`), which the e2e suite needs; `infra/docker-compose.yml` alone has required variables and fails. Relative paths in the override resolve against the first `-f` file's directory, so its `build` context is relative to the repo root (`backend`, not `../backend`). The step `Print compose logs` uses the same `-f` list. `backend/Dockerfile` gets only `Acquire::Retries` for apt.

**e2e matrix.** Job `e2e`: `if: github.event_name != 'pull_request'`, `strategy: {fail-fast: false, matrix: {project: [desktop-chromium, phone-chrome, phone-safari]}}`, `timeout-minutes: 35` (the step limits sum to about 30), step `Run Playwright` `timeout-minutes: 20` (D-b; phone-safari took 12m53s on the first dispatch run), `--project=${{ matrix.project }}`, artifact names with the project, browsers installed per project. Playwright setup: `actions/cache` (pinned by SHA) on `~/.cache/ms-playwright` keyed by OS and the Playwright version; step `playwright install-deps <browsers>` (every run, `Acquire::Retries`, Microsoft apt source lists removed first, limit about 8 min), step `playwright install <browsers>` (no-op on a hit). The apt 403 cause is inferred, not seen in a log; the proof tells.

**`ci-ok` rule.** `needs: [backend, frontend, coverage, e2e]`, `if: always()`. backend, frontend, coverage must be `success`. e2e must be `success` on `push` and `workflow_dispatch`, and `success` or `skipped` on `pull_request`. Any `cancelled` or `failure` fails. The event name is read from `env:`, not from `${{ }}` inside `run:`.

**Concurrency.** Group `ci-main` for `push` to `main` with `cancel-in-progress: false` (one running, the newest pending replaces the older one); pull requests keep `ci-<pr number>` with `cancel-in-progress: true`; `workflow_dispatch` keeps `ci-<sha>`. With `cancel-in-progress: false`, a third push drops the pending run of the intermediate push (see Risks).

**Red main (D-c).** Job `main-red`: `needs` all other jobs, `if: always() && github.event_name == 'push' && contains(needs.*.result, 'failure')`, `permissions: contents: read, issues: write, actions: read`. It runs `scripts/flow/main-red` with the run id, SHA and repository in `env:`. The script lists the failed jobs and steps of the run (`gh api`), derives the names (a backend test from the report or log as `flake`'s `failed_tests` and `reduce_name` do; otherwise the failed step name with the matrix project), and for each looks up an open issue with the exact title `main red: <name>`: it comments if found, else creates the issue (run link, SHA, merged PR, no milestone, label `area:devops` only if it exists). CI text is untrusted: it goes through `env:` and body files, never `${{ }}` inside `run:`. The script's tests are in `scripts/flow/test` (follow the fixture/`check` layout there, no network and no gh login: `gh` is stubbed). `flake` is not changed.

**Backend tests (D-g).** `application-test.properties`: `teachdash.live.heartbeat=100ms` (production 20s). Group A helpers (`live/support/LiveEventApiTest.java`, `LiveAnswerChangeApiTest.java`, `live/api/LiveEventStreamApiTest.java`, `LiveEventAnswerApiTest.java`) read until 3 keepalive comments instead of a `heartbeat*2` time window. Group B constants: 2 s to 500 ms (`LiveAnswerRestartExpiredApiTest`, `LiveAnswerUpdatedExpiredApiTest`, `LiveEventExpiredSessionApiTest`, `LiveEventPublishedEndApiTest`), 1 s `QUIET` to 250 ms (`LiveDraftApiTest`), 5 s to 1 s (`LiveDraftDropApiTest`). `LiveEventClosingApiTest` asserts `Retry-After` equal to `heartbeat.toSeconds()`, which is 0 at 100 ms and would pass for a hard-coded 0: it gets `@TestPropertySource(properties = "teachdash.live.heartbeat=2s")` (like `LiveEventShutdownApiTest`) and keeps its assertion. `JobPollerGuardTest`: call `shutdown()` on a thread, wait 300 ms, the same `assertNull`, release the latch, join, plus one assertion that the outcome is `finished`. Presence `GRACE` (virtual clock) is left. Every other assertion and THEN is unchanged; no strict barrier exists with test code only (the hub dispatches on a 4-thread scheduler). `maxParallelForks = 2` is added only if the CI `Test` step is still over 240 s (the median of the last 3 runs of this branch; the one target, no separate job figure).

**Fallback (D-h), built only if the target is missed or the live tests flake.** `@Tag("slow")` on `LivePresenceEventApiTest`, `LiveAnswerUpdatedApiTest`, `LiveDraftDropApiTest`; a `prTest` task excluding the tag and writing its XML to `build/test-results/test/` so "Count tests" counts it; the full `test` runs on `push` to `main`. The step name stays `Test` (only the command changes, by a condition on the event), because `flake` and `ci-watch` look for that name and `flake` counts failed steps named `Test`.

**Texts (point 6).** `CONTRIBUTING.md` (lines about CI and e2e), `openspec/workflow.md` (step 12 "with `ci-ok` green", the Delegation paragraphs on the code gate and `archived`), `.agents/roles/implementer.md` and `frontend-implementer.md` (edited together), `test-runner.md`, `code-gate-reviewer.md` (and the shared parts of `visual-reviewer.md` if they mention it), `.agents/orchestrator.md`: a PR run has no e2e; e2e runs after merge on `main`; a red `main` opens an issue `main red: <name>`. Developers run `scripts/setup-agents` after the role edits.

**Proof runs of this branch.** The Ryuk proof reads the `Test` step log: no `testcontainers/ryuk` image pull. The cache proof reads the `actions/cache` output `cache-hit: true` (log "Cache restored from key"). PR runs prove the `backend` job (mirror, Ryuk, the `Test` step time) and that `ci-ok` is green with e2e skipped. `gh workflow run ci.yml --ref ci-fast-pr-pipeline` runs prove the e2e matrix (limits, Playwright cache on a second run, the mirror in the e2e jobs) and `main-red`: a `workflow_dispatch` input `force_fail` adds a forced failing step, and the `main-red` `if` is widened to `workflow_dispatch` for the proof only. Run twice: the first creates the test issue, the second comments on it; the test issue is closed afterwards. A task removes the input, the forced step and the widened `if` before the code gate, and a final PR run shows the clean file.

## Risks / Trade-offs

- A shorter "nothing came" window is a weaker check in practice, though no assertion changes → engineer must look (D-g); the flake check (D-i) and the `reviewer` pass (D-k) cover it.
- The mirror or its lack of an image → fallback to Docker Hub; the `docker info` check shows whether the mirror is active.
- The apt 403 cause is inferred → the split step and the retries are the first fix; if it persists after the PR, `main-red` or the next run shows it.
- Test-only relaxations (forced failure, widened `if`) could reach `main` → removed in a task of their own before the code gate; the code gate reviewer checks `ci.yml` for them.
- `main` has no e2e check on a PR, so a PR can break e2e → the red-main issue is the net; `ci-ok` on `push` needs e2e and #554 deploys only a green `main`.
- The push-only `main-red` condition (`github.event_name == 'push'`, the `needs`) runs for real first on `main`: the proof run uses the widened `if`. It is checked by reading and `actionlint`-style review, and by the first red `main`; on a dispatch run the SHA belongs to no merged PR, so the script's "merged PR" field must handle "none" (test in 4.1).
- `ci-main` drops the CI of an intermediate push when a third push arrives; `main-red` never runs for that commit, and the red SHA in an issue may be the newer one. Accepted.
- The 3-project e2e run on `main` has never finished → limits set by D-b and measured on the first dispatch run.

## Open Questions

None.
