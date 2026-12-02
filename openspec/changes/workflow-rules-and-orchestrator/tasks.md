# Tasks

Tooling change with `skip_specs: true`: no "Failing tests" section and no test review task. Each task says how it is proven; the proof of each is recorded in the PR description for the code review. Edits to `openspec/constitution.md`, `openspec/workflow.md`, `openspec/config.yaml`, `.github/CODEOWNERS` and `.agents/roles/` need the owner's approval (the PR mentions the owner at the spec gate). The whole change is files only; no product code.

## 1. Constitution and workflow split (owner approval)

- [ ] 1.1 Create `openspec/workflow.md` from the current constitution §1 text (roles, owner-approval list with `openspec/workflow.md` added, one change = one PR, 6-limit, steps 1-12, tooling-changes paragraph, gate form, range at each gate, English), with steps 7 and 10 as in `design.md` D3 and the "Delegated approval" paragraph of D5. Proof: the D3 rows for §1 checked line by line against `git show main:openspec/constitution.md` (task 5.2).
- [ ] 1.2 Edit `openspec/constitution.md`: §1 becomes a one-line pointer to `openspec/workflow.md`; §2 gains the "Red (pass 1)" list (Clarification 1); §4 and §6 shortened as in D3 with the pointers; §3, §5, §7-§10 unchanged; headings stay `## N. Title`. Proof: `grep -n '^## ' openspec/constitution.md` shows §1-§10 in order; `diff` of §3, §5, §7-§10 against `main` shows nothing.
- [ ] 1.3 Create `docs/deployment.md` with the SOPS/age, pipeline, `pg_dump`, VPS and Caddy text moved from §4 and §6 (D3 rows). Proof: each moved sentence of `git show main:openspec/constitution.md` §4 and §6 is found in `docs/deployment.md` or kept in the new §4/§6 (task 5.2).

## 2. Roles and snippets (owner approval)

- [ ] 2.1 Each role file names the sections it reads, by D2: `implementer`, `frontend-implementer`, `reviewer`, `code-gate-reviewer`, `spec-critic`, `frontend-spec-critic`, `researcher`, `frontend-researcher`, and `spec-writer` (`:15-16`, no pointer to `AGENTS.md`). Remove the Red repeat in `implementer.md:15-16`. Proof: `grep -n "constitution" .agents/roles/*.md` shows no line that says "Read `openspec/constitution.md`" without sections, and none points to the table in `AGENTS.md`.
- [ ] 2.2 `.agents/roles/snippets/triage.md`: one full text with the `visual-criteria.md` clause (D6); remove `visual-reviewer.md:60`. Proof: `grep -rn "departs from" .agents openspec/workflow.md` shows the clause in the snippet only (plus the C13 and workflow pointers, which carry no copy).
- [ ] 2.3 New snippet `.agents/roles/snippets/tooling-change.md` (D7), included in `reviewer`, `code-gate-reviewer`, `spec-critic`, `frontend-spec-critic` (update each "This file includes the snippets ..." line). Proof: `scripts/setup-agents` output files contain the text four times in total, once in each of the four roles.
- [ ] 2.4 New role `.agents/roles/orchestrator.md` (D4, D8): `access: write`, `web: true`, the class of P2; reads `openspec/workflow.md` and `.agents/orchestrator.md`; the structured return; pushing, never approving. Proof: task 6.3.
- [ ] 2.5 Pair check (`AGENTS.md` rule "X.md and frontend-X.md"): compare each edited role with its pair (`implementer`/`frontend-implementer`, `reviewer`/`code-gate-reviewer`, `researcher`/`frontend-researcher`, `spec-critic`/`frontend-spec-critic`). Proof: the PR lists the pairs compared and any difference kept on purpose.

## 3. Workflow documents (any code owner, except the owner files named)

- [ ] 3.1 `.agents/orchestrator.md`: write "the agent running the flow" for the main agent and the orchestrator; add the step table moved from `AGENTS.md` (§1 rows pointing to `openspec/workflow.md`); fix `:3` (who reads it), `:60`, `:78`, `:155` (§1 references now point to `workflow.md`); change the "no agent is resumed" rule (D4); remove the repeat of which critic runs and when the frontend-researcher runs (D3). Proof: the stale-reference grep of task 5.3.
- [ ] 3.2 New `.agents/orchestrator-mode.md` (D5 procedure, D9, Clarifications 6-10): starting and resuming an orchestrator, relaying its return, delegated approval, one at a time, Claude Code only.
- [ ] 3.3 `AGENTS.md`: delete "Read the constitution by section" (`:17-45`); add the short "where the rules are" pointer; fix `:3`; new "Rules for every agent" text (D8). `.agents/design/project-rules.md:61` C13 points to the `triage` snippet. `CONTRIBUTING.md` `:31`, `:58-63`, `:94` fixed (workflow is `openspec/workflow.md`; owner list gains it).
- [ ] 3.4 `openspec/config.yaml` and `.github/CODEOWNERS` (owner approval): `config.yaml:11` drops "and §1 always"; rules gain the 6-requirement limit, English only and the tooling-change rule; the Red text in `tasks.apply` points to §2 (`:29`, `:41-43`). `CODEOWNERS`: header `:2`, `:6-20` fixed and `/openspec/workflow.md @antonspl` added. Proof: `openspec instructions proposal|specs|tasks --change <name> --json` for this change prints the new rules; `git diff main -- .github/CODEOWNERS` shows the added line.

## 4. Check references and setup

- [ ] 4.1 Run `scripts/setup-agents`, then `scripts/setup-agents --check`. Proof: `--check` prints `ok`; the orchestrator agent file exists in `.claude/agents/`.
- [ ] 4.2 Existing script tests: `scripts/flow/test` and `scripts/test-scenario-coverage.sh`, and `scripts/check-design-index`. Proof: all pass.

## 5. Proof of the move

- [ ] 5.1 Measure lines per role before and after: for each role, the lines of the generated agent file plus the lines of the constitution sections it reads (always, and the conditional ones separately), on `main` (`git show main:...`) and on the branch. Record the table in the PR next to the `design.md` D2 estimates, and say which roles are above 110.
- [ ] 5.2 Rule mapping checked line by line: for every row of `design.md` D3, quote the old text from `main` and the new place; also read the `AGENTS.md:17-45` text and the §1, §3, §4, §6 text of `main` once more for any rule that has no row. Proof: the table with "found at" file and line is in the PR; any rule without a home is fixed before the code gate.
- [ ] 5.3 Stale-reference grep: `grep -rn "constitution.md\|constitution §1\|§1" .agents AGENTS.md CONTRIBUTING.md openspec/config.yaml .github .codex scripts --include='*' | grep -v ui-ux-pro-max`, and a grep for "Read the constitution by section" and "table in `AGENTS.md`". Proof: every hit is valid (points to a section that exists, or to `workflow.md`); the list of the lines that were stale in the proposal Research now shows fixed.
- [ ] 5.4 `openspec validate workflow-rules-and-orchestrator --strict` passes.

## 6. Proof of orchestrator mode

- [ ] 6.1 Dry walk: with the final files, the main agent's steps for one issue in orchestrator mode (start the orchestrator, relay `QUESTION`, relay `GATE`, resume by message, approve a delegated gate, `DONE`) each find their rule in `orchestrator-mode.md`, `workflow.md` or `orchestrator.md` without contradiction. Proof: the walk, one line per step with the file and line, is in the PR.
- [ ] 6.2 Labelled approval is recognised: run `scripts/flow/gate-status` with `FLOW_GH_JSON` on a temporary fixture (made from `scripts/flow/fixtures/approval-by-other-user.json`, with the comment body set to the D5 wording for `spec`, `tests` and `code`, outside the repo). Proof: each of the three gates prints `approved by ...`, with the box state reported as usual; the output is pasted in the PR. No change to `scripts/flow/` (P6).
- [ ] 6.3 Trial of the generated role: after task 4.1, check `.claude/agents/orchestrator.md` has no `tools:` line and no `disallowedTools` that removes Agent; start the `orchestrator` with a throwaway brief (no repository changes: "start the `researcher` role on a one-line question, return its answer in the structured return, then wait"), confirm it started the role, then resume it with `SendMessage` and confirm it continued with its earlier context. Proof: the result is recorded in the PR. If the Agent tool is missing, stop and report; `scripts/setup-agents` is then amended with the owner's approval and `design.md` is updated first.

## Workflow follow-up

- [ ] Code review gate: `code-gate-reviewer` on the whole PR range, findings triaged by the `triage` snippet, the proof of sections 4-6 in the PR description
- [ ] Archive in the same PR (`skip_specs: true`: nothing is merged into `openspec/specs/`)
- [ ] Mark the PR ready for the final code owner review
