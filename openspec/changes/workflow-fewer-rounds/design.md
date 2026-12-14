# Design

## Context

Tooling change (D1): no product behaviour, no UI. Line numbers are from the research (R1, R2) and may move. `scripts/flow/test` (655 passed) is the baseline. Section D (stacked changes) is in this change (O13; the earlier split O1 is withdrawn): R3 found `restack`, `change-start --base`, `pr-draft --base` and an approval carry in `gate-check`/`gate-status`, about 400-500 lines, independent of A/E but sharing `gate-check` and `scripts/flow/test` with them.

## Goals / Non-Goals

Goals: fewer tests-gate requests, fix rounds and CI waits per change. Non-goals: gates, the 150-line diff-check cap and the final review do not change; no new gate.

## Decisions

### A1. Tests re-approval range (D1)

`gate-check:402-408` fails files outside `^(backend/src/test/|TICKS_AND_REPORTS)` in `req_a..range_end`. A new `lib.sh` constant `TESTS_RANGE_EXTRA` = `openspec/changes/(archive/[0-9-]+-)?<change>/(proposal|design)\.md$` is added at `:403` and `:407`. `only_bookkeeping` (`lib.sh:277-285`) is not widened: it guards later commits at the code gate (`:305`) and `archived` (`:446`), where a proposal edit must still count as a change. The match is path-exact; production files still fail. Risk: a proposal edit hides in a test range; low, the spec files are not in it.

### A2. One approval over several test commits (O2)

Today only the newest Tests request is read (`gate-check:71`), the last approval is a boolean (`:349-359`), and `gate-approve` logs `tests: approved <range> <date>` (`:134`). New: S = end of the last logged tests approval (the `approved` log entry of `gate-approve`) when it is an ancestor of HEAD, else the start of the oldest Tests request comment of the PR. Source of the chain: the Tests request comments of the PR (`<!-- flow --> Tests gate: please review <range>`), all of them, not only the newest; the request ranges newer than S are taken in comment order, each range starts where the previous ended and the last ends at HEAD. Each round keeps today's checks on its own request range (its report `range` equals that request range). On top, `gate-check` checks every file of `S..HEAD` as in A1 and `gate-approve` logs `S..HEAD`. Path rule for the union: it takes the `red` path when it only adds test files, and the re-approval path (`reapproval`) when it modifies or deletes a test file that exists at S; a union that does both is refused ("mixed new and modified tests: request them separately"). Refusals: a gap in the chain, a chain that does not end at HEAD, S not an ancestor of HEAD after a rebase and no request start in the chain, a mixed union, a file outside the allowed set, a report whose Head is not in `S..HEAD`. `gate-status`: after the logged `S..HEAD` ends at HEAD there is no STALE; a later commit shows STALE as today. About 50 lines in `gate-check`, 60 with tests. Risk: wider approval; each step stays checked by the same file rules. Undo: drop the union; text keeps one request per phase.

### A3. Whitespace-only range (O3)

Scope: only when every changed file of the range is `backend/src/test/**/*.java`; one other file (production, frontend, docs) drops to the normal path. For a range with no report, per file two checks, both must hold: (1) `git show S:f | tr -d ' \t\r\n'` equals the same at HEAD (`git diff -w` alone is not enough: it keeps newline structure); (2) the ordered list of lines that contain `//`, `/*` or `*/`, each with all whitespace removed, is equal at S and HEAD. Check (2) refuses a comment line joined with the next line (the joined line differs, so an assertion cannot be commented out by a join). `a - -b` against `a--b` is refused in the same way when it is on a comment line, and is otherwise left to CI (documented). `gate-check` prints `CHECK diff S..HEAD (whitespace only)`; `gate-approve --diff-checked` accepts it with zero reports and skips the 150-line cap for this tag only. Any other difference, a binary file or a rename drops to the normal path. Residual risk: whitespace inside a string literal or an operator change like `a - -b` changes behaviour; CI (spotlessCheck and the tests) is the second check. About 40 lines plus 50 with tests.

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

`lib.sh` gets `retry` (three tries with a short pause) for `gh` reads that die or fail: `gate-check` 47, 48, 65-67, 352-359, 419, 461-465/495 (via `ci_read` `lib.sh:302,309,324,329`), `gate-approve` 44-45 and 126 (today unguarded), `gate-status` 64. A read still failing sets `unreadable=1` and prints `RETRY could not read <x>`; the script exits 3 only when no other FAIL exists (a real FAIL wins). `gate-approve` generalises its rc-3 message. Writes (`gh pr edit`, comment, `gh run rerun` in `flake`) are never retried. Role text caps it: three exit-3 runs in a row with `RETRY could not read ...`, then park. The cap does not apply to the exit 3 of `CI running` (it legitimately repeats until CI ends); the text names the two apart by the `RETRY` prefix. The park rule in `delegated-mode.md` is changed in the same place so the two do not contradict: an unreadable read three times is a park, a running CI is not. Risk: a retry hides a persistent outage for a few seconds; bounded.

### E2. `ci-watch` at spec and tests gates (O5)

Pinning `ci-watch` to the start SHA is not reliable: `ci.yml:10-12` `cancel-in-progress` cancels the old SHA's run and a cancelled run polls to timeout. So the spec and tests gates stop starting `ci-watch` (text in `workflow.md`, `orchestrator.md`, `delegated-mode.md`, `change-orchestrator.md`); only the code gate and `archived` wait for CI. `ci-watch` code, including its tests-gate mode, is left in place; the sentences in `workflow.md` (gates paragraph, item (3)) and `.agents/roles/snippets/tooling-change.md` that describe `ci-watch <pr> <spec|tests|code>`, `CI expected red (backend)` and "`CI green` is also fine at the tests gate" are rewritten to "no longer started at the spec and tests gates" (grep `ci-watch` in `.agents/` and `openspec/workflow.md` lists them). At the tests gate the red proof is the `red` field, so no CI read is lost.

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

`scripts/flow/flake <pr>`: input a PR number (or the latest failed run of the branch). It finds the failed jobs and tests from the run's log (`gh run view --log-failed`), searches open issues for the test name, comments on a found issue with the `scripts/flow/issue-comment` mechanism or creates an issue in milestone `01 Run a lesson` (`gh issue create`, allowed for orchestrator and main agent per F3), then runs `gh run rerun <run> --failed` and prints the issue number and `RERUN`. Refusals: no failed run, a run still in progress, a run that is not of the PR's head, an unreadable log (exit 3 per E1), and:
- a failed step that is not a test: the only test step is the one named `Test` (as `ci-watch` reads it, `"|Test|"` among the failed step names); build, lint and infrastructure steps get no rerun;
- the PR diff touches the failed test's class or file, or the same test failed in the previous run of the same head: a deterministic failure, not a flake; the script says so and fixes nothing;
- one rerun per run id: a second `flake` call for the same head refuses ("already rerun"), tracked by a marker line in the issue comment and by the run's attempt number (a run with attempt above 1 refuses);
- the milestone `01 Run a lesson` is not found: refuse with a message naming the missing milestone (no issue without it).
Order of writes: search open issues by test name first, then comment or create the issue, then `gh run rerun <run> --failed`. If the rerun fails, the issue is already there; a re-run of `flake` finds it by test name and does not file a duplicate. Two concurrent calls can still create two issues; accepted (the orchestrator runs it alone), the search is repeated right before `gh issue create` to narrow the window. Test names and log text from CI are untrusted: the issue title is only `Flaky test: <name>` with the name reduced to `[A-Za-z0-9_.$ -]` (no `#`, so the title holds no live `#n`; the issue search by test name uses the same reduced name), the log excerpt goes into the body as a fenced code block (no `@mention` or `#n` is live inside it), and the body is passed with `--body-file`, never in an argument. Permission entries: only `scripts/flow/flake *` and `./scripts/flow/flake *` (and the same two forms for `report-lint`) in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules` (with a `match` example as in `flow.rules:64-69`); there is no `gh run rerun *` entry, because the scripts call `gh` inside without one and a raw entry would let any agent bypass the refusals above. Protected files, so the owner approves them. `.claude/settings.json:51` already allows `gh issue create *`; the F3 role text is the limit for roles other than the orchestrator and the main agent. The `orchestrator.md` and `change-orchestrator.md` text states the same rules: `flake` only for a failed `Test` step, never for a failure the PR could have caused.

### D. Stacked changes (O13, O14, D5)

Base assumptions found in R3: `pr-draft:48` has no `--base`; `gate-check:424-425` (archived) uses `merge-base HEAD origin/main`; `gate-request`, `gate-status`, `pr-ready` and `ci-watch` do not assume `main`; `ci.yml` runs on every `pull_request` with no branch filter, so a stacked PR gets CI.

**D1. `change-start <name> <issue> --base <branch>`.** Branches from `origin/<base>` after a fetch. Refuses `main` (a stack base is another change's branch), the change's own name, and a base that is not on origin. `change-start` writes no state file.

**D2. State key `base:`.** The main agent writes `base: <branch>` into the change's state file (as it writes the other keys). `pr-draft` reads it with `state_get` and runs `gh pr create --base <base>`; an optional `--base <branch>` argument is the attended fallback when no key exists. With no key and no argument the behaviour is as today (`main`).

**D3. `gate-check` archived check.** The merge-base uses the PR's base (`gh pr view --json baseRefName`, read through `retry`, E1) instead of `origin/main`, so a stacked PR is compared with its parent branch. For a PR on `main` the result is unchanged.

**D4. `restack <parent-old-head>`.** Run by the main agent after the parent landed on `main`. Steps: guard own branch (`guard_branch`, never `main`, never another change's branch) and synced with origin (`guard_synced`); capture the old head; refuse when `<parent-old-head>` is not an ancestor of the old head; `git fetch`; `git rebase --onto origin/main <parent-old-head>`. A conflict aborts the rebase, resets to the old head, leaves a clean tree and exits non-zero with nothing pushed. The identical-tree proof is both of: (a) patch-id equality of the own patches (`git diff <parent-old-head> <old>` against `git diff origin/main <new>`, `git patch-id --stable`) and (b) the parent landed unchanged (`git diff --quiet <old> <new>` over the paths of the stack). A failed proof resets to the old head and stops, nothing pushed. Then the push: `git push --force-with-lease=<branch>:<old head> origin HEAD:refs/heads/<branch>`; never `--force`, never a `+` refspec, never `main`. Then `gh pr edit --base main` inside the script (as `gate-request:33`, `gate-approve:128,131`) and the gate ranges are re-posted. In an unattended run the main agent runs it (D5); an orchestrator does not.

**D5. Approval carry.** `restack` posts one comment `<!-- flow --> Restack: <old> -> <new>; identical (patch-id); <Gate>: a..b -> c..d` per approved gate. `gate-check` and `gate-status` read it as a range mapping: an approval of `a..b` counts for `c..d` (no STALE, the head and ancestor tests accept the new hashes). It is never an approval and never starts with `<gate> approved`, so no approval is created or counted from it. The carry reuses A2's `S..HEAD` chain (spec-critic-1 F7): the mapping replaces the old range ends in the chain, no second approval model. About 60-90 lines in `gate-check` and `gate-status`.

**D6. Force-push rule and permissions.** The only force-push of a change's branch is `restack` (D4), by the main agent, after the proof. Entries: only `scripts/flow/restack *` and `./scripts/flow/restack *` in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules` (with a `match` example, header lines updated); no raw `git push --force-with-lease` entry. The inner push of a flow script is not checked by Claude Code (as `pr-draft:43`), so the narrowness is in the script and each refusal has a test. `restack` is added to `.claude/hooks/gate-approve-guard` so subagents cannot run it (O14). Text: `workflow.md`, `orchestrator.md` (Git flow, the `--force-with-lease` bullet), `change-orchestrator.md` and `delegated-mode.md` say who may force-push and when, and describe the `base:` key. Protected files: the owner approves them.

Size of D: `restack` 120-160, `change-start` +15, `pr-draft` +10, the carry +60-90, permissions and hook about 10, tests 150-200, text about 20.

### Proofs

Script items: A1, A2, A3, A5, D, E1, E3, E4, F4 each get named `scripts/flow/test` cases in the fixture style (bare remotes, fake `gh`): A1 proposal/design edit passes (active and `archive/<date>-<change>/` forms), another change's proposal edit and a production file fail; A2 chain of two rounds, a gap, S not an ancestor, a mixed new/modified union refused; A3 whitespace-only passes, a token change, a comment line joined with the next line is refused, a production file in the range drops to the normal path; A5 `skip_specs` waives, production path does not; E1 a failing read then success, a persistent failure exits 3 `RETRY`, a real FAIL beside it exits 1, a write is not retried (a fake `gh pr edit` fails once and the call count is 1); the new permission patterns are checked by a case or `jq` that each ends in the script name in the same two forms; D (named cases): restack identical passes and pushes with the exact lease; a tree not identical is refused, nothing pushed; a conflict aborts and resets; a lease rejected by origin; refusals (`main`, another branch, unsynced, parent not an ancestor); the fake `gh` log shows `pr edit --base main` and the Restack comment; a carried approval shows no STALE in `gate-status` and passes `gate-check`; a Restack comment is not counted as an approval; `change-start --base` and its refusals (`main`, own name, not on origin); `pr-draft --base` from the state key; the archived check with a non-main base; the permission-pattern check covers `restack`; E3 the block cases through both scripts; E4 backend MISSING printed when the frontend fails; F4 each refusal (including: PR diff touches the test, second call for the same head, milestone missing, issue found on re-run without a duplicate) and the fake `gh` log. Role and workflow text (A4, B, C, E2, F1-F3): by the diff. The post-merge proof (D4): one unattended backend run and one frontend run, counting tests-gate requests and review rounds; target at most 2 and 2. It is owed after the merge and is not a blocker. After the role edits, run `scripts/setup-agents` and `--check`.

## UI design

None, no `frontend/src` change (repository tooling and role text only).

## Risks / Trade-offs

- A2 and A3 widen what one approval covers; the file rules and CI are the checks, each refusal is tested.
- Retries (E1) slow a failing read by a few seconds.
- Dropping `ci-watch` at the spec and tests gates loses an early CI signal; the code gate still waits for CI.
- The size is about 1300 lines with D (O13). Q1 stands: the engineer asked for everything in this PR; the cut-off point if it is too big is `flake` (F4) or D, each undone alone.
- D adds the only force-push of a change's branch: kept narrow by the script (proof, exact lease, own branch), the hook and the entries; a wrong proof is the risk, covered by the refusal tests.

## Migration Plan

No migration. Rollback: revert the commits; each item undoes independently (see the O items in the proposal).
