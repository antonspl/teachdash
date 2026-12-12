# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section and no test review task. Each task says how it is proven; proofs go to the PR block "Proofs". A text proof quotes the new text and shows `scripts/setup-agents` and `scripts/flow/test` passing; a script proof names its `scripts/flow/test` or `scripts/test-scenario-coverage.sh` cases. Run the whole `scripts/flow/test` before group 1 as the baseline; it passes after every group. Nothing under `frontend/` or `backend/` changes.

## 1. Small script fixes

- [x] 1.1 SC2015: rewrite `guard_synced` in `scripts/flow/lib.sh` as an `if` that calls `die`. Proof: `shellcheck -x scripts/flow/lib.sh` clean; `scripts/flow/test` passes.
- [x] 1.2 Remove the dead block in `scripts/flow/test` (about lines 27-44, "jq missing and CI" branch); the branch keeps its message and `exit 1`. Proof: the diff shows only that removal; `scripts/flow/test` passes.
- [x] 1.3 `scripts/flow/pr-draft`: `gh issue edit <issue> --remove-label needs-spec` after `gh pr create` succeeds, a failure only warns; `CONTRIBUTING.md` "Pick a task" says the label means "no OpenSpec change yet" and `pr-draft` removes it. Proof: cases with the fake `gh`: the label call is made with the issue number; a failing label call does not fail the script.
- [x] 1.4 `scripts/setup-agents` `validate_roles`: snippet note check. Proof: cases in `scripts/flow/test`: a listed name without a marker, a marker not listed, a matching role; `scripts/setup-agents` passes on every current role.
- [x] 1.5 `scripts/check-scenario-coverage.sh`: a `@Disabled` under `backend/src/test` fails and names the file; update the header comment; add the FRONTEND_CAPABILITIES sentence ("Every frontend change does this for its own capability (`openspec/config.yaml`, tasks)"). Proof: a case in `scripts/test-scenario-coverage.sh` for a `@Disabled` file; the script passes on the repo.

## 2. State file rename

- [x] 2.1 Rename the 7 literal `reports/delegated-mode.md` hits to `reports/orchestrator-state.md` (`openspec/workflow.md:82`, `.agents/delegated-mode.md:7`, `.agents/roles/change-orchestrator.md:17`, `scripts/flow/lib.sh:107`, `gate-check:41`, `gate-approve:43`, `pr-draft:28`); the tracked doc `.agents/delegated-mode.md` and references to it stay. Proof: `grep -rn "reports/delegated-mode.md"` finds nothing outside `openspec/changes/archive/`; `scripts/flow/test` passes.

## 3. ci-watch and permission entries

- [x] 3.1 Add `scripts/flow/ci-watch <pr> <spec|tests|code>` (design: ci-watch, D1-D4) with `FLOW_CI_WATCH_INTERVAL` and `FLOW_CI_WATCH_LIMIT`. Proof: cases in `scripts/flow/test` with the extended fake `gh` (`run rerun`, `attempt`, steps): green, expected red (tests gate), unexpected red, one rerun after an image-pull failure and no second rerun, timeout, head moved, failed rerun call, usage error (exit 2), tests gate with backend green (`CI green`), only `ci-ok` failing (not a failed job), skipped jobs ignored, the limit counted across a rerun; head and run lookup as in design (D21); `shellcheck scripts/flow/ci-watch` clean.
- [x] 3.2 Allow entries: `Bash(scripts/flow/ci-watch *)`, `Bash(./scripts/flow/ci-watch *)`, `Bash(scripts/flow/issue-comment *)` and `Bash(./scripts/flow/issue-comment *)` in `.claude/settings.json`, `opencode.json` and `.codex/rules/flow.rules` (D5, engineer decision 4), plus the new script `scripts/flow/issue-comment <issue> <body-file>` (design: issue-comment). Proof: `jq` loads both JSON files; the diff shows only the new entries; no `ask` or `deny` entry changes; `scripts/flow/test` cases for issue-comment (a PR number is refused, a non-numeric argument is refused, a missing body file is refused, an issue number posts); a grep shows no `gh issue comment` allow entry is left in the three permission files.

## 4. Machine-readable findings (one commit)

- [x] 4.1 Rewrite `parse_report` in `scripts/flow/gate-check` to read the `findings` block with `jq` and validate it (design: Findings block, D10-D14); update `scripts/flow/next-ids` and `report_max_ids` in `lib.sh` (D13); rewrite `.agents/roles/snippets/report-format.md` and the output section of every review role (`reviewer`, `code-gate-reviewer`, `spec-critic`, `frontend-spec-critic`, `visual-reviewer`); convert `gc_report` and the direct report writers in `scripts/flow/test`. Proof: new cases in `scripts/flow/test`: valid block, missing block, two fences, malformed JSON, a missing field, an unknown enum value, a prose line that looks like a finding (no effect), `next-ids` note for an invalid file; an older round in old format (UNPARSEABLE "no findings block", note in `next-ids`, a file under `old/` ignored, D19); every existing case passes on the converted fixtures. Also replace the old marker rules in `openspec/workflow.md` (l.71 `Closes:` line, l.82 `Sources skipped:`, `Closes:`, `markers: report-format.md`, the `Head:`/`Range:` first-10-lines rule, "A report without the markers", and the D19 rule for old reports), `.agents/delegated-mode.md` (l.54, 60), `.agents/orchestrator.md` (l.113-115), `.agents/roles/change-orchestrator.md` (l.21, 28; the `next-ids` note wording becomes "has no valid findings block"); check `.agents/design/design-code.md` and `CONTRIBUTING.md` hits are unrelated. Proof grep names docs and roles only, not script messages: `grep -rnE "Sources skipped:|Closes:|Head: " openspec/workflow.md .agents/delegated-mode.md .agents/orchestrator.md .agents/roles` finds no old marker rule.

## 5. Tests gate

- [x] 5.1 `gate-check` (tests gate) reads no CI; the red proof is the `red` field; the re-approval rule (D15) with the `ok   re-approval` line; `gate-approve` adds "; re-approval: tests changed after pass 2" to the comment. Proof: cases: a test-only re-request after pass 2 passes; the same range with a file outside `backend/src/test/` fails; a re-request without `reapproval` fails; a re-request with no earlier tests approval fails; a re-request with `reapproval` and an empty `red` passes, one with `reapproval` and a wrong value fails (D20); the approval comment text.
- [x] 5.2 Text: `openspec/workflow.md` gate check (3) (`ci-watch` outputs, `CI green` at tests, D21) and step 8 (such a stop is the tests gate requested again, `scripts/flow/gate-request tests`; the only owner of this text), `.agents/roles/change-orchestrator.md` and `.agents/delegated-mode.md` (no CI wait at the spec and tests gates; the code gate and `archived` wait; `ci-watch` in the background). Proof: the new text quoted in the PR.

## 6. Text items

- [x] 6.1 Size targets and one layer per change: `openspec/workflow.md`, `openspec/config.yaml` (proposal rule, end of the specs rule, "Exception for a frontend-only change" becomes the rule for every frontend change, "Failing tests" holds backend scenarios only), `.agents/roles/spec-critic.md`, `.agents/roles/frontend-spec-critic.md`. Proof: new text quoted; no old limit text remains (`grep -rniE "6 requirements|6-requirement" openspec/workflow.md openspec/config.yaml .agents/roles` shows only the new text).
- [x] 6.2 Frontend capability registration (`openspec/config.yaml` tasks rules). Proof: new text quoted.
- [x] 6.3 Shared requirements (`openspec/workflow.md`, after the size paragraph). Proof: new text quoted.
- [x] 6.4 Queue rule: `.agents/delegated-mode.md` "Unattended runs" and one sentence in `openspec/workflow.md` "Unattended runs". Proof: new text quoted.
- [x] 6.5 Test changes after the first test review: `openspec/config.yaml` tasks rules (section 2 is "Engineer approves tests in the PR"; later test changes get their own approval task in the group that needs them) and `openspec/workflow.md` step 8 stays with 5.2. Proof: new text quoted.
- [x] 6.6 Approved-test change in an unattended run: `openspec/constitution.md` section 2 "Approved tests", `openspec/workflow.md` and `.agents/delegated-mode.md` "Unattended runs" (including: a fresh `reviewer` checks the test diff against the scenario; its report has a `Closes` entry in `closes` or no findings), `.agents/roles/frontend-implementer.md` Rules, `.agents/roles/change-orchestrator.md`. Proof: new text quoted.
- [x] 6.7 Re-review rules (a)-(d): `openspec/workflow.md` "Re-review after a fix", `.agents/roles/snippets/re-review.md`, `.agents/roles/snippets/triage.md`; re-review end point (`workflow.md`, "A commit made between the reviewed head and the gate request for any other reason ..."). Proof: new text quoted.
- [x] 6.8 Hook stays: `.claude/hooks/gate-approve-guard` is not changed. Proof: `git diff --stat` shows no change to it.
- [x] 6.9 Orchestrator and critic text: `.agents/roles/change-orchestrator.md` (check implementer claims with `git show --stat`), `.agents/roles/spec-critic.md` and `frontend-spec-critic.md` (closed list for renderers and parsers). Proof: new text quoted.
- [x] 6.10 `AGENTS.md` "Rules for every agent": tick and approval ban exception, orchestrator push path; `openspec/workflow.md` "Questions" additions (C16, C5, new identity). Proof: new text quoted.
- [x] 6.11 Reviewers: `.agents/roles/code-gate-reviewer.md` (`git diff origin/main...HEAD`, design index rule; `reviewer.md` names no base and is not edited, D6), `.agents/roles/visual-reviewer.md` Reading list (two accessibility sections). Proof: new text quoted.
- [x] 6.12 Design index: `.agents/design/index.md` (two row labels, local note on viewports). Proof: `python3 -I scripts/check-design-index` passes.
- [x] 6.13 Tooling rules: `openspec/workflow.md` "Tooling changes" (guard, research tasks), `.agents/roles/snippets/tooling-change.md` (high finding). Proof: new text quoted.
- [x] 6.14 Templates: `.github/ISSUE_TEMPLATE/task.yml` (fields as in the issue), `.github/pull_request_template.md` (gate line wording, first words kept), `CONTRIBUTING.md` "How a change is done". Proof: `python3 -c "import yaml,sys; yaml.safe_load(open('.github/ISSUE_TEMPLATE/task.yml'))"` loads; `scripts/flow/test` passes (it matches the gate line first words).
- [x] 6.15 `openspec/constitution.md` section 3 code layout (`dto/` versus `domain/`). Proof: new text quoted.
- [x] 6.16 `.agents/roles/spec-writer.md` long requirements rule; then run `scripts/setup-agents`. Proof: new text quoted; `scripts/setup-agents --check` prints no `stale`.
- [x] 6.17 Follow-up issues: search before creating, comment on a fitting issue (`openspec/workflow.md` new paragraph "Follow-up issues", `.agents/delegated-mode.md` "Standing permissions"; step 5 of `openspec/workflow.md` gets a pointer to the paragraph; the re-review rule's root-cause issue is covered; D22, D23). Proof: new text quoted; `grep -n "Follow-up issues" openspec/workflow.md .agents/delegated-mode.md` shows the paragraph, the step-5 pointer and the Standing permissions reference; `git diff --stat origin/main -- .agents/roles/snippets/triage.md` shows no 6.17 edit to triage.md (triage.md is edited for 6.7 only).

## 7. Proofs

- [x] 7.1 Run `scripts/setup-agents` (then `--check`), the whole `scripts/flow/test`, `scripts/test-scenario-coverage.sh`, `shellcheck` on every file in `scripts/flow` and `scripts/setup-agents`, `python3 -I scripts/check-design-index`, and the proof grep for the state file name. Proof: outputs recorded next to the baseline.
- [x] 7.2 Write the PR "Proofs" block (`scripts/flow/pr-block proofs <file>`): the quoted text of every text item and the case names of every script item. Proof: the block is in the PR description; `openspec validate workflow-rules --strict` passes.

## Done when

- every one of the 36 Scope items (the 35 of the issue plus the follow-up issues item, engineer decision 3) of #574 is done or recorded as no edit (6.8, D6) and has its proof in the PR block;
- `scripts/flow/test` is green and the baseline cases are unchanged except the converted fixtures.

## Workflow follow-up

- Request the code gate after the independent review (every report of it is a JSON block; the GATE return tells the main agent to copy the state file to the new name before `gate-approve`).
- Archive the change in the same PR after code approval.
- Mark the PR ready for the owner's final review of the owner-file edits.
