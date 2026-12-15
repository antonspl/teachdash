# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section and no test review task. Each task says how it is proven; the proofs go to the PR block "Proofs". Script groups and text groups are separate slices. Before group 1 run the whole `scripts/flow/test` as the baseline (655 passed).

## 1. Gate scripts: A1, A2, A3, A5, E1 (scripts/flow)

- [x] 1.1 `TESTS_RANGE_EXTRA` in `lib.sh` and its use in `gate-check` (A1). Proof: `scripts/flow/test` cases "tests re-approval allows proposal/design edit" and "production file still fails", "archived path form passes", "another change's proposal edit still fails".
- [x] 1.2 Union of test ranges since the last approval; `gate-approve` logs `S..HEAD` (A2). Proof: cases "tests re-approval chains two rounds", "gap in the chain refused", "no earlier approval starts the chain at the oldest Tests request comment", "S not an ancestor falls back", "FR6: one modified and one added test over two requests passes with re-approval", "gate-status shows no STALE after the union". The chain source is the Tests request comments (design A2).
- [x] 1.3 Whitespace-only proof and `--diff-checked` with zero reports (A3). Proof: cases "whitespace-only range passes", "token change falls to the normal path", "comment line joined with the next line is refused", "production file in the range falls to the normal path", "150-line cap skipped only for the whitespace tag".
- [x] 1.4 `skip_specs` waives the tests-gate demand under the path condition (A5, #637). Proof: cases "skip_specs tooling change with backend test edit needs no tests gate", "skip_specs with backend/src/main still needs it", "archived folder read".
- [x] 1.5 `retry`, `RETRY`, exit 3 in `gate-check`, `gate-approve`, `gate-status` (E1). Proof: cases "gh read fails once then passes", "persistent failure exits 3 RETRY", "real FAIL wins over RETRY", "write is not retried" (a fake `gh pr edit` fails once, the call count is 1), "CI running exit 3 is not counted by the three-run cap" (text check).

## 2. New scripts and coverage check: E3, E4, F4 (scripts)

- [x] 2.1 `report-lint`, `RED_RE` in `lib.sh`, permission entries in `.claude/settings.json`, `opencode.json`, `.codex/rules/flow.rules` (E3). Proof: the block cases run through `gate-check` and `report-lint` ("report-lint matches parse_report"); JSON files stay valid (`jq`); a check that each new pattern ends in the script name in both forms (`scripts/flow/x *`, `./scripts/flow/x *`) and that no `gh run rerun` entry exists.
- [x] 2.2 `scripts/check-scenario-coverage.sh` finishes the backend when the frontend is unavailable (E4). Proof: case "frontend unavailable still reports backend MISSING".
- [x] 2.3 `flake` and its permission entries (F4). Proof: cases "flake finds the test and comments", "flake creates an issue in the milestone", "flake reruns failed jobs", and each refusal (no run, in progress, not a `Test` step, other head, unreadable log, PR diff touches the test, second call for the same head, milestone not found), "rerun failure then re-run finds the issue, no duplicate", "title (no `#`, same reduced name as the search) and body hold CI text as a code block via a body file"; the permission-pattern check of 2.1 covers `flake`.

## 3. Stacked changes: D (scripts/flow, permissions, hook)

- [x] 3.1 `change-start --base`, state key `base:`, `pr-draft --base`, `gate-check` archived check with the PR's base (SD1-SD3). Proof: cases "change-start --base branches from origin/base", "change-start --base main refused", "change-start --base own name refused", "change-start --base not on origin refused", "change-start --base -x refused", "change-start wrong usage exits 2", "pr-draft --base from the state key", "pr-draft key and --base both present and different refused", "pr-draft base missing on origin refused before any push", "pr-draft without base still opens against main", "archived check with a non-main base", "archived check: base branch gone -> FAIL, not pass", "archived check: unreadable baseRefName -> RETRY", "archived check: base fetched before the merge-base", "archived check: failing fetch -> RETRY", "archived check: fetch uses the explicit refspec".
- [x] 3.2 `scripts/flow/restack` (SD4). Proof: cases "restack identical passes and pushes with the exact lease" (push log: `HEAD:refs/heads/<branch>`, the exact old hash, no `--force`, no `+` refspec), "restack squash with an edit to an own file refused", "restack binary change compared", "restack merge commit in the own range refused", "restack main commit on another file passes", "restack failed proof pushes nothing and posts no comment", "restack conflict aborts and resets to the old head", "restack lease rejected resets to the old head, tree clean", "restack failed comment then re-run finishes without a second push (resume; the retarget moved before the push by FR4)", refusals: "restack refuses main", "restack refuses another branch", "restack refuses upstream name differs", "restack on the parent branch refused", "restack refuses an earlier own commit as the argument", "restack refuses the parent PR not merged", "restack with the PR base already main (retargeted by GitHub) passes and skips pr edit", "restack re-run after a kill before the push resets and removes the resume file" (local branch rebased, origin at the old head, unsynced; not refused by guard (2)), "restack resume with origin at a third head refused, nothing changes", "restack refuses an ambiguous parent PR", "restack resume refuses a different argument", "restack refuses PR not open", "restack refuses unsynced", "restack refuses a parent that is not an ancestor", "restack rejects a non-hex or option-like argument", "restack rejects two arguments"; the fake `gh` log shows `pr edit --base main` and one Restack comment with the per-commit map, none for an unapproved gate.
- [x] 3.3 Approval carry in `gate-check` and `gate-status` (SD5, O15-O17). Proof: cases per gate (spec, tests, code) "a report written at an old head passes after restack" (including a mid-range head, `--diff-checked` closures and A2's chain), "carried approval shows no STALE in gate-status", "carried approval passes gate-check", "code gate carry still needs ci-ok on the head at the archived check", "a Restack comment by another user is ignored", "a mapping that does not start at an approved range is ignored", "two restacks chain", "two Restack comments mapping one hash differently refused", "request after the Restack comment makes the gate STALE again", "a non-bookkeeping commit after the mapped range end is STALE by git, not by dates", "a short report head maps by unique prefix", "an ambiguous short hash is refused", "a Restack comment is not counted as an approval".
- [x] 3.4 Permission entries for `restack` in `.claude/settings.json`, `opencode.json`, `.codex/rules/flow.rules` (with a match example), and `restack` in `.claude/hooks/gate-approve-guard` with its header comment updated (SD6, O14). Proof: the permission-pattern check of 2.1 covers `restack` (both forms, no raw `git push --force-with-lease` entry); mandatory hook cases in `scripts/flow/test` near the `gate-approve-guard` cases: "subagent restack blocked", "main agent restack passes", "grep restack passes".

## 4. Role and workflow text: A4, B, C, D, E2, F1-F3

- [x] 4.1 B1-B3 and the frontend batch: `openspec/workflow.md`, `.agents/orchestrator.md`, `.agents/roles/change-orchestrator.md`, `implementer.md`, `frontend-implementer.md`, `spec-writer.md`, `snippets/triage.md`, `spec-critic.md`, `frontend-spec-critic.md`. Proof: by the diff.
- [x] 4.2 C1-C4 and A4: `code-gate-reviewer.md`, `snippets/past-misses-code.md`, `reviewer.md`, `snippets/report-format.md` (sibling grep, `report-lint` line), `spec-writer.md`, `implementer.md`, `frontend-implementer.md` (twins together). Proof: by the diff.
- [x] 4.3 E2, F1, F2, F3: `workflow.md` (including the `ci-watch` sentences of the gates paragraph, item (3): the tests-gate `CI expected red (backend)` and "`CI green` is also fine" lines), `orchestrator.md`, `delegated-mode.md` (the park rule agrees with the E1 cap), `change-orchestrator.md`, `.agents/roles/snippets/tooling-change.md` (not needed: it holds no `ci-watch` sentence, checked by grep), `.github/pull_request_template.md`. Proof: by the diff.
- [x] 4.4 D text: `workflow.md`, `orchestrator.md` (Git flow, the `--force-with-lease` bullet), `change-orchestrator.md`, `delegated-mode.md`: only `restack`, by the main agent, may force-push a change's branch; the `base:` state key (set to `main` by the main agent after a restack); who may force-push and when (SD6). Proof: by the diff.

## 5. Proofs (PR block "Proofs")

- [x] 5.1 Run `scripts/setup-agents`, then `scripts/setup-agents --check`. Proof: no `stale`.
- [x] 5.2 Run the whole `scripts/flow/test` (and `shellcheck` on changed scripts if used) and `openspec validate workflow-fewer-rounds --strict`. Proof: output next to the baseline.

## 6. Final review 1: FR1-FR8 (O24)

- [x] 6.1 Design text the fixes make wrong (A2, D/SD4-SD5, F4, Proofs) corrected first.
- [x] 6.2 FR1 tests union from the newest request back; FR6 newer request covering the span replaces older ones (`gate-check`). Proof: cases from PR #674 and #642 request histories; one modified and one added test over two requests.
- [x] 6.3 FR2 commits-after rule only for the code gate in the carry (`gate-status`, and `gate-check` if it has the same loop). Proof: case with spec, tests and code ranges ending at different commits.
- [x] 6.4 FR7 archived check and `pr-ready` FAIL when `baseRefName` is not `main`. Proof: case with a non-`main` base.
- [x] 6.5 FR3 `flake` captures everything between `Class > ` and ` FAILED`. Proof: case with the real line of run 49487214795.
- [x] 6.6 FR4 `restack` retargets before the push and checks a CI run exists for the new head; FR5 a trap before the push that keeps the resume file and the rebased head. Proof: call order with the fake `gh` and `git` (GitHub behaviour not run); interrupt after the remote took the ref, then a re-run finishes.
- [x] 6.7 FR8 `restack` on `ask` in `opencode.json` and `.codex/rules/flow.rules`. Proof: the permission-pattern check.
- [x] 6.8 Same-class search over the other flow scripts (CI-log regexes, per-gate loops applying a code-gate rule, push traps, checks only for two or more requests, base assumed `main`); list what was looked at and fix what is found. Then the whole `scripts/flow/test` and shellcheck green.

## 7. Final review 2: FR9-FR15 (O25)

- [ ] 7.1 Text the fixes make wrong (design A3 and D, `openspec/workflow.md` Delegation, role files, twins together) corrected first.
- [ ] 7.2 FR9, FR10 whitespace-only path (`gate-check`). Proof: cases `assertEquals("hello world", x)` to `"helloworld"`, `new Foo()` to `newFoo()`, a real test change then a formatting commit with only the last commit requested.
- [ ] 7.3 FR11 `restack` restores the PR base on a rejected or failed push. Proof: case with a rejected push after the retarget, and a failed restore.
- [ ] 7.4 FR15 `gate-status` carry only on the PR's branch. Proof: case `gate-status <B>` from a child branch.
- [ ] 7.5 FR12-FR14 `flake`. Proof: cases `FooTest.saves` versus `FooTest.savesDraft`, `OuterTest$Inner`, a test failed in runs 1 and 3 with run 2 failing elsewhere.
- [ ] 7.6 Same-class search over all flow scripts; what was looked at and found is listed in the PR "Proofs" block.

## Done when

- every item A1-A5, B, C, D, E1-E4, F1-F4 is proven by a named case or the diff;
- `scripts/flow/test` is green and baseline cases are unchanged except where the items change them.

## Workflow follow-up

- Request the code review gate after independent review and record the proofs in the PR.
- Archive the change in the same PR after code approval.
- Mark the PR ready for the final code owner review.
- After the merge: one unattended backend run and one frontend run, counting tests-gate requests and review rounds (proposal D4).
