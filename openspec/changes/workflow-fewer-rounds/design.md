# Design

## Context

Tooling change (D1): no product behaviour, no UI. Line numbers are from the research (R1, R2) and may move. `scripts/flow/test` (655 passed) is the baseline. Section D is out (O1, #683): R3 found `restack`, `change-start --base`, `pr-draft --base` and an approval carry in `gate-check`/`gate-status` (about 400-500 lines, its own design); it is independent of A/E, so it is split off.

## Goals / Non-Goals

Goals: fewer tests-gate requests, fix rounds and CI waits per change. Non-goals: gates, the 150-line diff-check cap and the final review do not change; no new gate.

## Decisions

### A1. Tests re-approval range (D1)

`gate-check:402-408` fails files outside `^(backend/src/test/|TICKS_AND_REPORTS)` in `req_a..range_end`. A new `lib.sh` constant `TESTS_RANGE_EXTRA` = `openspec/changes/(archive/[0-9-]+-)?<change>/(proposal|design)\.md$` is added at `:403` and `:407`. `only_bookkeeping` (`lib.sh:277-285`) is not widened: it guards later commits at the code gate (`:305`) and `archived` (`:446`), where a proposal edit must still count as a change. The match is path-exact; production files still fail. Risk: a proposal edit hides in a test range; low, the spec files are not in it.

### A2. One approval over several test commits (O2)

Today only the newest Tests request is read (`gate-check:71`), the last approval is a boolean (`:349-359`), and `gate-approve` logs `tests: approved <range> <date>` (`:134`). New: S = end of the last logged tests approval when it is an ancestor of HEAD, else the request start. `gate-check` chains the reviewer ranges of every round newer than S up to HEAD (each range starts where the previous ended), checks every file of `S..HEAD` as in A1, and `gate-approve` logs `S..HEAD`. Refusals: a gap in the chain, a range that is not an ancestor chain to HEAD, a file outside the allowed set, a report whose Head is not in `S..HEAD`. About 50 lines in `gate-check`, 60 with tests. Risk: wider approval; each step stays checked by the same file rules. Undo: drop the union; text keeps one request per phase.

### A3. Whitespace-only range (O3)

For a range with no report, per file: `git show S:f | tr -d ' \t\r\n'` equals the same at HEAD (`git diff -w` alone is not enough: it keeps newline structure). `gate-check` prints `CHECK diff S..HEAD (whitespace only)`; `gate-approve --diff-checked` accepts it with zero reports and skips the 150-line cap for this tag only. Any non-whitespace difference, a binary file or a rename drops to the normal path. Residual risk: whitespace inside a string literal changes behaviour; CI (spotlessCheck and the tests) is the second check. About 40 lines plus 50 with tests.

### A4. Formatter before the pass-1 commit (O8)

Role text: implementer runs `spotlessApply`, frontend-implementer the formatter, before the pass-1 commit; the reviewer records `spotlessCheck` green. No `gate-check` field.

### A5. #637 strict form (O4, O9)

`gate-check:425` sets `tests_needed` for a `backend/` diff without a `skip_specs` check. Fix (about 8 lines): read `skip_specs: true` from the change's `.openspec.yaml` (active or archived folder); waive the tests-gate demand only when the diff touches nothing under `backend/src/main`, `frontend/src` or `backend/src/main/resources/db/migration`. This change's `.openspec.yaml` gets `skip_specs: true` (O10). Risk: a tooling change smuggling production edits; the path condition blocks it.

### B. Batched fix rounds (D1)

- B1 Batch rule (`workflow.md` step 10, `orchestrator.md` 94-97, `change-orchestrator.md`, `implementer.md:27`, `frontend-implementer.md:111`, `spec-writer.md` where it fixes): a review round ends before any fix starts; the main agent or orchestrator waits for every report of the round; a hung role is stopped and the return names it. Backend order inside the batch: spec and docs first, production code, tests last; then one test re-review, one CI, one code-gate re-review.
- Frontend batch: one `frontend-implementer` fix round for the findings of `code-gate-reviewer` and `visual-reviewer` together; one `test-runner` run; one retake set per `.agents/zshots.md`; one re-review per role.
- B2 The diff check (`gate-approve --diff-checked`) is the default for low findings (`workflow.md:89`, `change-orchestrator.md:21`, `orchestrator.md`); a re-review report only above the cap or for a non-low finding.
- B3 `snippets/triage.md:1` says "everything else, are for an issue"; reword: in scope of the change = `fix-in-pr`; `issue` only outside the scope. A matching line in the fix-in-spec/issue lists of `spec-critic.md:48` and `frontend-spec-critic.md:79`.

Risk: a hung reviewer stalls the batch; the stop rule handles it. Mixed backend and frontend changes follow both batches in their own slices.

### C. Review passes (D1)

- C1 `code-gate-reviewer.md` gets a failure-mode pass (what happens on timeout, empty, concurrent, retry, partial failure) and `past-misses-code.md` gets lines for the misses found. The frontend twin has no such file; `visual-reviewer` shares parts only where it already does.
- C2 Mutation per claim: for each claim a test makes, the reviewer breaks the production line and sees the test fail (`code-gate-reviewer.md`; a pointer in `reviewer.md`).
- C3 Sibling search: after a finding, the reviewer greps for the same pattern elsewhere and lists the grep and hits in the report (`snippets/triage.md` or `report-format.md`).
- C4 Pre-review checklists: spec-writer (`spec-writer.md:37-40`): every claim has a scenario or test and proposal, design and spec agree; implementer and frontend-implementer self-critique: every THEN has an assertion that can fail, formatter run (A4).

### E1. `gh` read retry (O6)

`lib.sh` gets `retry` (three tries with a short pause) for `gh` reads that die or fail: `gate-check` 47, 48, 65-67, 352-359, 419, 461-465/495 (via `ci_read` `lib.sh:302,309,324,329`), `gate-approve` 44-45 and 126 (today unguarded), `gate-status` 64. A read still failing sets `unreadable=1` and prints `RETRY could not read <x>`; the script exits 3 only when no other FAIL exists (a real FAIL wins). `gate-approve` generalises its rc-3 message. Writes (`gh pr edit`, comment, `gh run rerun` in `flake`) are never retried. Role text caps it: three exit-3 runs in a row for an unreadable read, then park. Risk: a retry hides a persistent outage for a few seconds; bounded.

### E2. `ci-watch` at spec and tests gates (O5)

Pinning `ci-watch` to the start SHA is not reliable: `ci.yml:10-12` `cancel-in-progress` cancels the old SHA's run and a cancelled run polls to timeout. So the spec and tests gates stop starting `ci-watch` (text in `workflow.md`, `orchestrator.md`, `delegated-mode.md`, `change-orchestrator.md`); only the code gate and `archived` wait for CI. `ci-watch` code is unchanged. At the tests gate the red proof is the `red` field, so no CI read is lost.

### E3. `report-lint` (O7)

New `scripts/flow/report-lint <report-file>...`: about 15 lines over `parse_report` (`lib.sh:343-401`); prints the parse problems (UNPARSEABLE reasons) and exits 1 if any. `RED_RE` moves from `gate-check:367` to `lib.sh`. `snippets/report-format.md` gets one line telling every block-writing role to run it before returning. Permission entries in the same form as `gate-check` (`.claude/settings.json:33-34`, `opencode.json:22-23`, `.codex/rules/flow.rules:64-69`), both `scripts/flow/report-lint *` and `./scripts/flow/report-lint *` forms. The test runs the existing block cases (`scripts/flow/test:1840-1925`) through both scripts.

### E4. `check-scenario-coverage.sh`

`:258` `collect_frontend_ids || exit 1` runs before the backend loop (`:300`). Fix (about 12 lines): mark the frontend unavailable, finish the backend loop, print the backend MISSING lines and "frontend scenarios not checked", exit 1. Test about 30 lines.

### F1. No return while a role runs

`change-orchestrator.md:16`, `delegated-mode.md:44,52`, `orchestrator.md:99`: the orchestrator does not return while a role it started runs; a return names the roles it could not wait for; the main agent lists agents and stops or waits for them before starting a replacement.

### F2. "Decisions to check" in two parts

`delegated-mode.md:80`, `change-orchestrator.md:24` and the PR template comment: part one "Engineer must look" (access, API behaviour, a deviation from the issue, a changed approved test); part two "Routine". The block body is opaque to `pr-block`, so no script change.

### F3. Who files issues (D8)

No denial exists (`.claude/settings.json:51` allows `gh issue create`); the roles are silent. One rule in `orchestrator.md` and `change-orchestrator.md`: the orchestrator and the main agent file issues; every other role marks the finding `issue` and returns it.

### F4. `flake` (new script)

`scripts/flow/flake <pr>`: input a PR number (or the latest failed run of the branch). It finds the failed jobs and tests from the run's log (`gh run view --log-failed`), searches open issues for the test name, comments on a found issue with the `scripts/flow/issue-comment` mechanism or creates an issue in milestone `01 Run a lesson` (`gh issue create`, allowed for orchestrator and main agent per F3), then runs `gh run rerun <run> --failed` and prints the issue number and `RERUN`. Refusals: no failed run, a run still in progress, a failed step that is not a test (build, lint, infrastructure: no rerun), a run that is not of the PR's head, an unreadable log (exit 3 per E1). Permission entries (`gh run rerun *`) in the three files, both script forms; protected files, so the owner approves them.

### Proofs

Script items: A1, A2, A3, A5, E1, E3, E4, F4 each get named `scripts/flow/test` cases in the fixture style (bare remotes, fake `gh`): A1 proposal/design edit passes and a production file fails; A2 chain of two rounds, a gap refused; A3 whitespace-only passes, a token change, a string-literal edit by spaces caught only by CI (documented); A5 `skip_specs` waives, production path does not; E1 a failing read then success, a persistent failure exits 3 `RETRY`, a real FAIL beside it exits 1, a write is not retried; E3 the block cases through both scripts; E4 backend MISSING printed when the frontend fails; F4 each refusal and the fake `gh` log. Role and workflow text (A4, B, C, E2, F1-F3): by the diff. The post-merge proof (D4): one unattended backend run and one frontend run, counting tests-gate requests and review rounds; target at most 2 and 2. It is owed after the merge and is not a blocker. After the role edits, run `scripts/setup-agents` and `--check`.

## UI design

None, no `frontend/src` change (repository tooling and role text only).

## Risks / Trade-offs

- A2 and A3 widen what one approval covers; the file rules and CI are the checks, each refusal is tested.
- Retries (E1) slow a failing read by a few seconds.
- Dropping `ci-watch` at the spec and tests gates loses an early CI signal; the code gate still waits for CI.
- The size is about 800 lines with D split off (O1).

## Migration Plan

No migration. Rollback: revert the commits; each item undoes independently (see the O items in the proposal).
