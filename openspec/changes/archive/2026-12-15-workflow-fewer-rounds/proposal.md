# Proposal

## Clarifications

Issue #679 (fewer review rounds and CI waits). The run is unattended: the engineer wrote "implement https://github.com/teachdash-org/teachdash/issues/679 unattended". The engineer is the owner and approves edits to `scripts/flow/`, `.agents/roles/`, `openspec/workflow.md`, `.agents/orchestrator.md`, `.agents/delegated-mode.md` and the permission files in the PR review.

Decisions, each decided by the main agent on the engineer's delegation:

1. **D1.** A tooling change, `skip_specs: true`: no spec deltas, no Red, no tests gate. Proposal and design go through spec-critic and the spec gate. Each script item is proven by a `scripts/flow/test` case in the existing fixture style, role and workflow text by the diff; the proofs go to the PR block "Proofs".
2. **D2.** The task requires changing `scripts/flow/`, `.agents/roles/`, `openspec/workflow.md`, `.agents/orchestrator.md`, `.agents/delegated-mode.md` and, for the new scripts (`flake`, `report-lint`), the permission files, as narrow as the existing entries. Twin role files change together. `scripts/setup-agents --check` runs after role edits.
3. **D3.** Size: the change may be split by sections; if the critic reports it too big, the largest coherent part stays and the rest goes to follow-up issues (searched first), logged as a decision to check.
4. **D4.** The proof "one unattended backend run and one frontend run after the change" is owed after the merge. It is in the design and "Proofs", not a blocker.
5. **D5.** Stacked-change force-push rules (section D): only `scripts/flow/restack`, `--force-with-lease=<branch>:<exact old head>`, own branch, after an own-diff identity proof; never `main`, never plain `--force`. Implemented here: the section D scripts and text (O13).
6. **D6.** #637 is closed by this change.
7. **D7.** E `ci-watch`: prefer following the started-for commit; fallback: drop the watch at the spec and tests gates if that is not reliable.
8. **D8.** F `gh issue create`: the orchestrator and the main agent file issues; other roles mark `issue` and return it.
9. **D9.** An unanswered point: the researcher gives options, the easiest to undo is taken, and it is logged here and in "Decisions to check".

Run decisions, each decided by the orchestrator in the unattended run (easiest to undo), logged for "Decisions to check":

1. **O1. WITHDRAWN (see O13).** ~~Split (D3): section D (stacked changes) moves to a follow-up; this PR is sections A, B, C, E, F and #637. Reason: D alone is about 400-500 lines with its own approval-carry design in `gate-check` and `gate-status`; A+E about 500 and B+C+F about 300; D is functionally independent. Undo: fold D back in.~~ Withdrawn by the engineer: "bring the section b back, I want you to do everything here" (read as section D, the only split-off section). #683 was the split-off follow-up issue; it is closed as not planned, in favour of this PR.
2. **O2.** A2: the script unions the test commits since the last tests approval (option a), because the issue asks for it. Undo: drop the union code; one request per phase stays as text.
3. **O3.** A3: a whitespace-stripped per-file comparison proves a format-only change; the string-literal risk is documented, CI is the second check. The path applies only when every changed file is `backend/src/test/**/*.java`, and it refuses a comment line joined with the next line (design A3). Undo: remove the path.
4. **O4.** A5 / #637: strict form: `skip_specs: true` waives the backend tests-gate demand only when the change touches nothing under `backend/src/main`, `frontend/src` or `backend/src/main/resources/db/migration` (as `openspec/workflow.md` "Tooling changes"). Undo: drop the path condition.
5. **O5.** E2: per D7 fallback (pinning is unreliable, R1): the spec and tests gates stop starting `ci-watch`; `ci-watch` code is unchanged. Undo: restore the text.
6. **O6.** E1: `gh` reads are retried (`lib.sh` `retry`); an unreadable read exits 3 with `RETRY ...`; writes are never retried; text caps three exit-3 runs in a row, then park.
7. **O7.** E3: `report-lint` checks the findings block through `parse_report` only (no new rules); `RED_RE` moves to `lib.sh`; the report-format snippet tells every block-writing role to run it.
8. **O8.** A4: role text only, no `gate-check` field.
9. **O9.** #637 closing: `pr-draft` writes only `Closes #679`; this change closes #637 and the main agent links it.
10. **O10.** This change's `.openspec.yaml` has `skip_specs: true`.
11. **O11.** Q1 (size, spec-critic-1): keep A+B+C+E+F in one PR (the D3 default; the easiest to undo). Undo: split `flake` (F4) off into its own issue later.
12. **O12.** spec-critic-1 F1-F6 are fixed as the critic suggests (F1 A3 scope and comment rule, F2 A2 chain source and union rule, F3 `flake` refusals and write order, F4 narrow permission entries only, F5 `ci-watch` text, F6 proofs). F7 (the approval carry reuses A2's `S..HEAD` chain, no second approval model) is built in section D (O13).
13. **O13.** Section D (stacked changes) is back in this change (the engineer withdrew O1, quote at O1). It is implemented as the issue and R3 describe it: `change-start --base`, the state key `base:`, `pr-draft --base`, the `gate-check` archived check against the PR's base, `scripts/flow/restack` with the approval carry (a `Restack:` range-mapping comment read by `gate-check` and `gate-status`). D5 stands. The size is about 1300 lines in one PR (Q1 stands: the engineer asked for everything here). Undo: none needed beyond reverting the D commits; each D script item reverts alone.
14. **O14.** `restack` is added to `.claude/hooks/gate-approve-guard`: the hook stops Claude Code subagents only (a plain command word); in opencode and Codex the rule is by instruction, and the safety is the proof in the script. The main agent runs `restack` (D5). The hook cases in `scripts/flow/test` are mandatory. Permission entries for `restack` are only `scripts/flow/restack *` and `./scripts/flow/restack *`; there is no raw `git push --force-with-lease` entry. Undo (hook): remove the `restack` line from the hook.
15. **O15.** Q2 (spec-critic-3): `restack` carries all three gates (spec, tests, code), as issue #679 says ("the approvals are carried to the new hashes without new reviews"). The carried code approval's CI is checked at the `archived` check (`ci-ok` green on the head), not at a re-read of the code gate. **Engineer must look.** Alternative not taken: carry spec and tests only. Undo: drop `code` from the carried gates.
16. **O16.** F10, F11: the Restack comment holds a per-commit mapping old->new for every commit of the own range, plus the gates and ranges it re-states. `gate-check` and `gate-status` trust it only when its author is the PR author's login, its old range is a real requested or approved range of that gate and the mapped new commits chain to HEAD; otherwise it is ignored. Mapped hashes are used wherever `gate-check` reads an old hash (report heads including mid-range ones, `--diff-checked` closures, A2's S and chain, the `approved` log, `red` and `reapproval` ranges). Two restacks chain; two comments mapping one hash differently are refused. Residual risk: the trust is the PR author, as for approvals. Undo: drop the mapping reader.
17. **O17.** F21: `restack` does not re-post gate requests; the Restack comment is the re-statement of the ranges, and the carried approval covers the mapped range, so it is not STALE by its own re-statement; a request after the Restack comment is STALE as today, and a non-bookkeeping commit after the mapped range end is STALE by git (SD5, O20).
18. **O18.** F13: `restack` writes the old head and the argument to a resume file (per branch, path from `git rev-parse --git-path`) before the push; a rejected push or any failure before it resets the branch to the old head; after a successful push, a failed comment or `gh pr edit --base main` is finished by re-running `restack` with the same argument (no second push, no duplicate comment; the re-run decides by comparing `origin/<branch>` with the recorded old head and HEAD, O20). Order after the push: comment, then `pr edit`.
19. **O19.** spec-critic-3 F12, F14-F20 are fixed as the critic suggests and the orchestrator decided: F12 argument validation (one argument, 40-hex commit, `git check-ref-format --branch`, no leading `-`); F14 the "own-diff identity proof" (linear range, same pre-image at `origin/main` and the parent old head, byte-identical `--binary --full-index` diff, `git diff --quiet` over own files); F15 the own-branch criterion; F16 the archived base from the PR, unreadable is RETRY, missing is FAIL; F17 `base` precedence and the origin check in `pr-draft`; F18 O14 reworded; F19 the named cases are in design "Proofs" and the tasks; F20 design sub-decisions renamed SD1-SD6. Undo: none needed beyond reverting the D commits.
20. **O20.** spec-critic-4 F22-F27 are fixed as the critic suggests, decided by the orchestrator in the unattended run, routine, undo = revert the text: F22 the `restack` argument must equal the parent PR's head (old base tip as recorded, or the merged parent PR's `headRefOid`) and that parent PR must be merged, an earlier own commit or an unlanded parent is refused; F23 with a resume file `restack` skips the ancestor guard and the proof and decides by comparing `origin/<branch>` with the recorded old head and HEAD (pushed: finish; not pushed: reset and remove the file), the path via `git rev-parse --git-path`; F24 for a carried approval `gate-status` compares HEAD with the mapped range end by git, not by dates, and the carried code approval's CI is checked at `archived`; F25 a PR whose base is already `main` is not refused and `pr edit --base main` is skipped then; F26 map keys are full 40-hex hashes, short hashes match by unique prefix, ambiguous refused; F27 `gate-check` fetches `origin/<base>` read-only before the merge-base, a fetch failure is RETRY. Where it says resume skips guard (3) only: see O21 (the resume decision runs before guard (2)).
21. **O21.** spec-critic-5 F28-F31 (marked issue) are fixed in this PR by the main agent's decision (the engineer's rule: review follow-ups are fixed in the same PR); orchestrator's choices: (1) F28, F29: with a resume file `restack` runs the resume decision right after guard (1) and a clean-tree check, before guards (2) and (3) and the proof, same-argument check kept, cases (i)-(iii) unchanged; (2) F30: the fetch is `git fetch origin +refs/heads/<base>:refs/remotes/origin/<base>` for every PR, `main` included; (3) F31: the parent PR comes from `gh api repos/{owner}/{repo}/commits/<argument>/pulls` (through `retry`): exactly one merged PR with that head sha and, for a non-`main` base, head ref equal to `baseRefName`; zero or several refuse. Decided by the orchestrator on the engineer's delegation. Routine. Undo: revert the text and the matching script lines.
22. **O22.** Question: what does `restack` do when the parent PR got a commit after the child branched? Choice: nothing new; the limit is documented (stack only on a parent whose code gate is final, a moved parent needs the engineer, `restack` refuses), no code relaxation. Reason: the simplest safe option, and the case is rare. Undo: accept the child's base as the argument when it is an ancestor of the merged parent head (SD4 plus a test). Decided by the orchestrator on the engineer's delegation.
23. **O23.** Question: how does `gate-check` match a tests-chain link to a report when pass-1 reviewers write `head` and `red`, not `range`? Choice: a link is satisfied by a `reviewer` round whose `range` equals the link or whose `head` equals the link end; the refusal "a chain link without a report" stays. Reason: no role text change, the report format already has `head`. Undo: require `range` in every tests-gate report (`report-format.md`, `reviewer.md`, then `scripts/setup-agents`) and drop the head match. Decided by the orchestrator on the engineer's delegation.

Research angles, decided by the orchestrator on the delegation, with conclusions:

- **R1 (scripts A, E, #637).** The tests re-approval fails every file outside `backend/src/test/` and bookkeeping (`gate-check:402-408`); only the newest Tests request and a boolean last approval are read; `gate-check:425` sets `tests_needed` for any `backend/` diff without a `skip_specs` check (the cause of #637); several `gh` reads die without a retry; pinning `ci-watch` to the start SHA fails because `ci.yml:10-12` `cancel-in-progress` cancels the old run and a cancelled run polls to timeout; `check-scenario-coverage.sh:258` exits on the frontend before the backend loop. Baseline `scripts/flow/test`: 655 passed.
- **R2 (roles B, C, F).** About 12 existing files (~90 lines) and a new `flake` script (~120 lines with permission entries). The triage line "everything else, are for an issue" is the cause of in-scope low findings going to issues.
- **R3 (stacking D).** `restack`, `change-start --base`, `pr-draft --base` and an approval carry in `gate-check`/`gate-status` come to about 400-500 lines and are independent of A/E; section D is brought back into this change (O13).

## Why

Issue #679: one run needed many tests-gate requests (a retry of a format-only commit meant a new gate), many separate fix rounds (one per finding), `gh` read failures that looked like gate failures, and late review findings (failure modes, claims without a mutation, missed siblings). Issue #637: the archived gate asks a tooling change with backend test edits for a tests gate.

## What Changes

- **A. Tests re-approval.** A1: proposal and design edits of the change do not break the re-approval range. A2: one approval over several test commits since the last approval. A3: a format-only range is proven by a whitespace-only check and needs no report. A4: formatter before the pass-1 commit (role text). A5: `skip_specs` waives the tests-gate demand (#637).
- **B. Batched fix rounds.** A review round ends before any fix starts; one fix round, one test re-review, one CI, one code-gate re-review (backend); one frontend fix round, one test-runner run, one retake set (frontend). The diff check is the default for low findings. The triage snippet puts in-scope findings in `fix-in-pr`.
- **C. Review passes.** A failure-mode pass, a mutation per claim, a sibling grep listed in the report, pre-review checklists.
- **E. Scripts.** E1 `gh` read retry and exit 3; E2 spec and tests gates stop starting `ci-watch`; E3 new `report-lint`; E4 `check-scenario-coverage.sh` finishes the backend when the frontend is unavailable.
- **F. Orchestrator rules.** F1 no return while a started role runs; F2 "Decisions to check" in two parts; F3 who files issues; F4 new `flake` script for flaky CI tests.
- **D. Stacked changes.** `change-start --base <branch>`; the state key `base:`; `pr-draft` opens the PR against the base; `gate-check` archived check uses the PR's base; new `restack <parent-old-head>` (rebase onto `origin/main`, own-diff identity proof, exact-lease push, retarget to `main`); approvals of all three gates carry through a `Restack:` comment with a per-commit mapping, trusted only from the PR author (D5, O13-O18).
- **#637.** This change closes #637 through A5. The PR `Closes` line names only #679 (O9); the main agent links #637.

## Out of scope

- Flaky frontend tests (#633, #669, #675, #612): `flake` only handles the CI-failed-test flow (F4).
- The gates, the size limits (150-line diff check) and the final code owner review do not change.

## Capabilities

### New Capabilities

None. No spec deltas (`skip_specs: true`).

### Modified Capabilities

None.

## Impact

- Scripts: `scripts/flow/lib.sh`, `gate-check`, `gate-approve`, `gate-status`, `change-start`, `pr-draft`, new `report-lint`, `flake` and `restack`, `.claude/hooks/gate-approve-guard`, `scripts/check-scenario-coverage.sh`, `scripts/flow/test`.
- Text: `openspec/workflow.md`, `.agents/orchestrator.md`, `.agents/delegated-mode.md`, `.agents/roles/` (`change-orchestrator`, `implementer`, `frontend-implementer`, `code-gate-reviewer`, `visual-reviewer`, `reviewer`, `spec-writer`, `spec-critic`, `frontend-spec-critic`, snippets `triage.md`, `report-format.md`, `past-misses-code.md`), `.github/pull_request_template.md`.
- Permissions: `.claude/settings.json`, `opencode.json`, `.codex/rules/flow.rules` (new `scripts/flow/report-lint *`, `scripts/flow/flake *` and `scripts/flow/restack *` only, each in both the `scripts/flow/x` and `./scripts/flow/x` forms; no raw `gh run rerun` and no raw `git push --force-with-lease` entry, the scripts run them inside).
- Owner approval is needed for the final review because the change edits `scripts/flow/`, `.agents/roles/`, `openspec/workflow.md` and the permission files.
- After the role edits, `scripts/setup-agents --check` must be clean (generated agent files are not in git). The PR block "Decisions to check" uses the two-part form this change introduces (F2).
