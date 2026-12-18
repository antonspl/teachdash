# Proposal

## Clarifications

Decisions of the engineer (owner, 2026-12-17, issue #751):

1. Issue #718 is merged into #751 and closed. #751 has no open dependency.
2. One pull request for everything: issue points 1, 2, 4, 5, 6 and point 3 (make the slow backend tests fast). This overrides the issue text "several pull requests" and "separate issues and PRs" for point 3.
3. Docker Hub pulls in CI go through the public mirror `mirror.gcr.io` (no account, no secrets).
4. The owner approves changes to `openspec/workflow.md`, `.agents/roles/` and `scripts/flow/` for this change.
5. Research angles: A (CI infrastructure, e2e layout, red-main job), B (flow scripts and texts), and C (slow backend tests), added because of decision 2.
6. Unattended run for #751: all gates, questions and the archived tick; not the final review.
7. Backend shards and the slow tag (after the archive). The engineer said, word for word: "давай 3 шарда, делай в 769". Decision: the `backend` job runs in three shards, the `slow` tag and the task `prTest` are removed, every backend test runs on pull requests; only e2e (Playwright) stays `main`-only.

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

Review round (after the archive):

- Engineer, verbatim: "сделай правки в 769ю". The review fixes land in this PR (the tasks of group 11).
- Engineer, verbatim: "ускорь бекенд как-нибудь до <5 минут, либо вынеси в только в мейн часть тестов". Decided by the main agent on the engineer's delegation: both levers, the `slow` tag with `prTest`, the `format` job, and backend shards.
- Measurements showed the same work varies 1.4 times by runner (`Test` 238 s on a fast runner, 353 s on a slow one), which is why the backend job is sharded (first in two, now in three, see tasks group 12).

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
- C-4 The phone e2e projects fail on `main`'s code today (first finished 3-project CI runs: dispatch runs 50121413691 and 50125269188): the item editor specs (itemMatching, itemFreeText, itemNumeric) on phone-chrome and phone-safari; desktop passes. Issues #771 and #772 (created by the main-red proof run) stay open for these failures. Consequence (engineer must look): after merge `ci-ok` on `main` is red until they are fixed, because D-e makes e2e required on push, and #554 (deploy) would not deploy. Not changed in this PR. Undo option: make the phone projects non-blocking in `ci-ok`. Now addressed by the subsection "Engineer's decisions after the archive" below: #771 and #772 are fixed in this PR.
- C-5 `backend/Dockerfile.ci.dockerignore` is added (BuildKit per-Dockerfile ignore): `backend/.dockerignore` excludes `build/`, which the CI image needs.
- C-6 `main-red` reads a failed job's own log (`gh api --allow-escape-sequences .../actions/jobs/<id>/logs`, ANSI stripped), because the run log is not available while the run is in progress; names are sorted in C locale. `reduce_name` and `failed_tests` moved from `flake` to `lib.sh`; `flake` behaves the same.
- C-7 The main-red proof: dispatch run 50121413691 created #770 (closed: the PR's own flow-test failure, fixed), #771 and #772; run 50125269188 commented on #771 and #772 and created #773 for the forced failure (closed). The proof-only pieces were removed in afad7a49.
- C-8 Frontend Vitest flakes seen on this PR's runs (no frontend change): #774 (commented), #775 (filed).
- C-9 `main-red` treats a cancelled job (other than `ci-ok` and `main-red`) like a failed one, because GitHub cancels a job that passes its `timeout-minutes`; a hand-cancelled push run on `main` therefore also files an issue (accepted: rare, and the `ci-main` group never cancels a running push run).

Engineer's decisions after the archive (2026-12-17, owner; word for word in `.agents/reports/ci-fast-pr-pipeline/clarify-2.md`):

- Fix #771 and #772 (phone e2e red on phone-chrome and phone-safari; groups A to E in design.md) in this PR.
- E1, where the `ItemPicker.tsx` fix goes: "В #769, исключение владельца (Recommended)". This is the owner's written exception, for this PR only, from the tooling rule in `openspec/workflow.md` ("Tooling changes": a tooling change touches nothing under `frontend/src`). The group A fix ("pick lost" on lower picker entries on phones) goes into `frontend/src/ui/ItemPicker.tsx`. It changes no product behaviour the existing scenarios do not already require (they already say the pick works), so there is no new scenario; a Vitest test covers it (an invisible frontend fix gets Vitest, not scenarios). The root cause in clarify-2.md is inferred, not reproduced: the bug is reproduced locally first and the real cause is fixed.
- E2, the 4 phone-safari tests of group C (itemNumeric R2-S11, itemTest R2-S12, itemTrueFalse R3-S16: WebKit scrolls after Save, #694; itemFreeText R3-S6: field under the footer on Tab): "Чинить в продукте сейчас". Fixed in the product in this PR (`EditorPane.tsx` or where the cause is), also under the owner's exception; no skip. If a cause cannot be fixed without a stop-list item or a design decision, the engineer is asked.
- Groups B, D, E are test-only fixes as clarify-2.md proposes. No scenario check gets weaker; a skip on a project needs the true reason and an issue number, and the scenario stays covered on another project. These are changes to existing tests, a run decision: a fresh `reviewer` checks the test diff before the code gate (as D-k).
- E3, balance the two backend forks (one idles about 48 s): "Да, выровнять форки". Done in `backend/build.gradle.kts`, measured on CI with three runs, before and after in Proofs. Superseded by E6 (no build change; Gradle gives only about 16 s).
- E4, "311 секунд на бэк это ок": 311 s for the `Test` step is acceptable; no other backend speed work.
- E5, question: the counter of itemNumeric R1-S3 wraps under "Добавить вопрос" at 360 px in ru and the THEN names no wrap case. Answer: "Дополнить THEN в спеке (Recommended)". R1-S3 now reads "`--space-group` apart in one row, `--space-inline` between wrapped lines", the same pattern as the head-button clause; the test pins both branches (wrap at 360 px in ru, one row at 1280 px). Why a `skip_specs` change edits one THEN of a main spec: this is the engineer's decision E5, and the main spec `openspec/specs/web-item-numeric/spec.md` is amended directly because the archived change cannot carry a delta. No other scenario text changes.
- E6, question: fork balance (round-robin by name, best case about 16 s, the split showed no local gain and 6 unexplained failures). Answer, typed by the engineer: "разбить и распараллелить, ваыяснитть причину падения и пофиксить." So `LiveEventClosingApiTest` is split into parts that run on both forks, the cause of the 6 failures is found and fixed (test code if isolation; a defect in `backend/src/main` goes back to the engineer as a QUESTION), every assertion and THEN is kept, and three CI runs are measured.
- Proof on CI: a `workflow_dispatch` run of `ci` on this branch with all three e2e jobs and `ci-ok` green, plus the PR's own run green; then a comment on #771, #772 (and #694 if its cause is fixed) with `scripts/flow/issue-comment`. The issues are not closed by this PR (the engineer decides).

Code phase decisions after the archive (decided by the main agent on the engineer's delegation, unattended):

- R1: the group A fix has a second guard (skip the "Add item" scroll when focus moves within the panel, `relatedTarget` inside) beside the `pressingPanel` guard; both in `onPanelFocus`, Vitest covers both.
- R5: no build change, E3 recorded as not achievable without a test change (best case about 16 s); superseded by E6.
- R6: dispatch run 50166482490 showed groups D and E (parts R9-S10, R9-S41) did not fail; they are unchanged and stay under #622 if they return.
- R7: group C cause is WebKit's own focus scroll after focus, which ignores scroll-padding; fix is a phone-only `onFocus` in `EditorPane.tsx` with `scrollIntoView({block:'nearest'})` and `scroll-margin-block: var(--space-adjacent)`.
- R9: dispatch 50170574130 showed a regression (itemTest R3-S6 at 360, row under the tab bar); fixed in cfa4e967 (`keepFieldClear` scrolls the enclosing `label` of a radio or checkbox, else the field).
- R10: flaky tests seen on CI runs are filed, not fixed here: #722 (`NumericAnswerTest` R3-S3), #777 (`FreeTextAnswerTest` R3-S4), #778 (`studentLesson` R4-S7).
- R11: all open flaky-test issues are merged into #779 (#722, #728, #777, #778, #693, #774, #775 closed; #694 stays open). From now on a flaky failure this PR could not cause is a comment on #779, no new issue; fixing them is a separate change after GATE code. Failures recorded there so far include `InProcessLiveEventHubStateTest` and `JoinLinkLowestCountDroppedTest`.
- R12: the R1-S3 wrap at 360 px in ru is pinned only when `process.platform === 'linux'` (CI). On macOS the fonts do not wrap (about 315 of 336 px), so there the test asserts only the measured branch. The engineer must look: the wrap pin is not proven on macOS.
- R13: dispatch 50182878927: all three e2e jobs green (desktop-chromium, phone-chrome, phone-safari); the Linux R1-S3 pin holds.
- R14: E6 split done in b63b08ff: `LiveEventClosingApiTest` (R6-S1 to S5 and the TICK_REVOKED log test) and `LiveEventClosingOtherApiTest` (R6-S6 to S9 and the client-closed log test), both with heartbeat 2s, shared helpers in `live/support/LiveEventApiTest.java`, assertions unchanged, parts run on different forks. The cause of the earlier 6 failures was NOT found: 36 local runs with the split had 1 unrelated failure (`JoinLinkLowestCountDroppedTest`, on #779); the six-failure run never reproduced. The engineer must look. CI numbers, `Test` step: PR run 50197680981 attempts 1 to 3: 377, 289, 340 s (median 340 s); dispatch 50197669841: 294 s; before the split 312, 311, 301 s (median 311 s). No measurable CI gain; kept because it is stable and the engineer asked for it.

## Why

PR checks are slow and flaky for reasons unrelated to the code: Docker Hub and Maven Central pull failures, apt 403/mirror errors while installing Playwright, a 9-minute desktop-only e2e run, a three-project e2e run on `main` that never finished, and a `Test` step of about 464 s dominated by `com.teachdash.live` (233 s of 384 s summed). A red `main` is noticed by chance. See issue #751 for the measurements. Maven Central failures are removed only on the e2e path (the CI image has no Docker-side Gradle); the shared `backend/Dockerfile` and the `backend` job's own Gradle downloads keep their behaviour.

## What Changes

- **Point 1, infrastructure failures (`.github/workflows/ci.yml`, new `.github/actions/docker-mirror`, `backend/Dockerfile.ci`, `infra/docker-compose.ci.yml`, `backend/Dockerfile`):** Docker daemon mirror `mirror.gcr.io` for the backend and e2e jobs; Ryuk disabled on the `backend` job; Playwright browser cache and split `install-deps` / `install` with apt retries; CI backend image built from a jar made on the runner (Gradle cache); `Acquire::Retries` in `backend/Dockerfile`.
- **Point 3, faster backend tests (`backend/src/test`):** test heartbeat 100ms, tick-counted quiet windows, shorter fixed windows, a non-blocking `JobPollerGuardTest`; `maxParallelForks = 2` only if still needed.
- **Point 2, fast PR backend set:** not built unless the target is missed (D-h); then `@Tag("slow")` and `prTest`.
- **Point 4, e2e after merge:** the `e2e` job becomes a matrix `project: [desktop-chromium, phone-chrome, phone-safari]` (`fail-fast: false`), runs on `push` to `main` and `workflow_dispatch`, not on `pull_request`; `ci-ok` stays green on a PR with e2e skipped and needs e2e on `push` and `workflow_dispatch`.
- **Point 5, red main:** new `scripts/flow/main-red` with tests, called by a `main-red` job on a failed `push` run: opens or comments an issue `main red: <name>`. `ci-main` concurrency group for pushes.
- **Point 6, texts:** `CONTRIBUTING.md`, `openspec/workflow.md`, `.agents/roles/implementer.md` and `frontend-implementer.md`, `.agents/roles/test-runner.md`, `.agents/roles/code-gate-reviewer.md` (and the shared parts of `visual-reviewer.md`, if any), `.agents/orchestrator.md`: PRs do not run e2e; e2e runs after merge; red main creates an issue.
- **After the archive (owner's decisions E1 to E6):** phone e2e fixes for #771 and #772 (`frontend/src/ui/ItemPicker.tsx`, `frontend/src/ui/EditorPane.tsx` and `EditorPane.module.css` for group C, the e2e spec files of groups B, D, E), the R1-S3 THEN edit in `openspec/specs/web-item-numeric/spec.md` (E5), and the backend split of `LiveEventClosingApiTest` into `LiveEventClosingApiTest` and `LiveEventClosingOtherApiTest` with shared helpers in `live/support/LiveEventApiTest.java` (E6); `backend/build.gradle.kts` is unchanged.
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
- **After the archive:** `frontend/src/ui/ItemPicker.tsx` and the group C editor file(s) (owner's exception E1/E2, with a Vitest test), `EditorPane.tsx` and `EditorPane.module.css`, the e2e spec files of groups A to E under `frontend/e2e`, `openspec/specs/web-item-numeric/spec.md` (R1-S3 THEN, E5), `LiveEventClosingApiTest.java`, new `LiveEventClosingOtherApiTest.java` and `live/support/LiveEventApiTest.java` (E6). `backend/build.gradle.kts` is unchanged.
- **New:** `.github/actions/docker-mirror/action.yml`, `backend/Dockerfile.ci`, `infra/docker-compose.ci.yml`, `scripts/flow/main-red`.
- **Owner approval:** `openspec/workflow.md`, `.agents/roles/` and `scripts/flow/` need the owner's approval (decision 4). After role edits developers run `scripts/setup-agents`.
