# Proposal

## Clarifications

Decisions of the engineer, in the order given (issue #283). Part A is "agents read only the rules they need"; Part B is the optional orchestrator mode. Tooling change with `skip_specs: true` (constitution §1, "Tooling changes"), so there are no spec deltas. `openspec/constitution.md`, `openspec/config.yaml`, `.github/CODEOWNERS` and `.agents/roles/` need the owner's approval (constitution §1); the owner (antonspl) is mentioned in the PR at the spec gate.

Part A

1. Q: Where do the Red rules of §1 step 7 go? A: To §2 Testing: tests compile; each fails at its THEN step and not in setup; setup does not use unimplemented endpoints; pass 1 adds only 501 stubs marked `STUB` and schema migrations. Step 7 of the workflow keeps the process and points to §2.
2. Q: Where do the SOPS/age, pipeline, `pg_dump` and VPS details of §4 and §6 go? A: To a new `docs/deployment.md`, not owner-protected. They exist nowhere else in the repo, and #9 (production deployment) is open. §4 and §6 keep short agent rules and a pointer for deployment work.
3. Q: Which sections do `reviewer` and `code-gate-reviewer` read? A: §2-§5 and §7-§10.
4. Q: Which sections do the implementers read, and when? A: Both always read §5 and §8, because a conditional read fails silently when an agent adds a query or a log line. `implementer`: §2, §3, §5, §8 always; §4, §7, §9, §10 when touched. `frontend-implementer`: §2, §3, §5, §7-§10 always.
5. Q: Where does the triage rule live? A: One full text in `.agents/roles/snippets/triage.md`, including the clause on `visual-criteria.md` findings where the screenshot departs from the "UI design" visual plan. Workflow step 10 and `project-rules.md` (C13) point to it. Checked before writing: the snippet today lacks that clause; constitution step 10 and C13 have it, and `visual-reviewer.md:60` carries it as a separate exception line.

Part B

6. Q: Is the orchestrator role part of this change? A: Yes, as an alternative way of working. The engineer either runs the workflow as today, or tells the main agent to run one orchestrator per issue. Today's flow stays the default.
7. Q: Who approves gates in orchestrator mode? A: The main agent may approve a gate only if the engineer explicitly delegated it, for named issues and named gates. It checks the gate, then posts the approval comment, and the comment says it was approved by the main agent on the engineer's delegation. Orchestrators never approve and never tick a gate box. Without delegation the engineer approves as today. The final review by a code owner other than the engineer does not change.
8. Q: How long does an orchestrator live? A: One orchestrator per issue, resumed by message after each question or gate. This is the one exception to "no agent is resumed"; the roles it starts stay fresh. If it is lost or its context gets too large, a fresh one resumes from the branch, `gate-status`, the PR, Clarifications and `tasks.md` (the existing "Sessions" rule).
9. Q: What may the orchestrator push? A: It pushes its own change branch, opens the draft PR and posts gate requests through `scripts/flow/`. It never merges and never pushes to `main`.
10. Q: Parallel runs? A: One orchestrator at a time. The main agent starts the next when the previous change is ready for final review or blocked. Parallel runs, worktrees and separate ports are out of scope.
11. Q: Does the delegation also cover questions in orchestrator mode? A: Yes, if the engineer says so for named issues. The delegation can cover clarifying questions, research angles and trade-offs. The main agent then answers them, and the proposal marks each such answer as decided by the main agent on the engineer's delegation. It still asks the engineer about security, data loss, cost, new external services and anything that contradicts an earlier decision of the engineer. Without that delegation every question goes to the engineer.
12. Q: May the code gate of a PR with screenshots be delegated? A: Yes, relying on the `visual-reviewer`. The main agent approves when the `visual-reviewer` and the `code-gate-reviewer` have no open findings to fix in the PR. The option the engineer chose states that nobody does the live check before the final review; the approval comment must say the live check was not done.
13. Q: Do the permission files change? A: No. The engineer's words: "keep the settings. I will still have a workaround by asking the main agent to go to gh directly and post comments there". This is recorded as said. It is not an agent rule and not a way around a prompt: if a prompt is denied, the main agent stops and tells the engineer.
14. Q: Which sections do the researchers (`researcher` and `frontend-researcher`) read? A: A fixed minimum of §3 and §8-§10, plus the other sections the angle touches.
15. (added after the spec gate, at the code gate) Q: What content check does a delegated tests gate have? A: A `reviewer` report on the pass-1 range (tests, stubs, migrations) with no open finding to fix in the PR. The orchestrator runs that `reviewer` only when its brief says the tests gate is delegated, and the `GATE tests` return carries the report. Today's default mode gets no new review.
16. (added after the spec gate) Q: Which reviews does a tooling change get? A: A tooling change (`skip_specs: true`) has no slice reviews; only the PR-level review runs, as for a change touching `frontend/`. The points of doubt in an implementer's report go to the `code-gate-reviewer` as points to check, also as for frontend.
17. (added after the spec gate) Q: Does a fix always get a re-review? A: After a fix round where every fixed finding was low, the agent that runs the flow reads the fix diff itself and no reviewer or critic runs again. If any fixed finding was medium or higher, or the fix changed more than the findings asked, the review runs again as today. Exception: a UI fix that needs retaken screenshots still goes to the `visual-reviewer`, because the main agent never reads PNGs. The rule applies in both modes; in orchestrator mode the `change-orchestrator` is the agent that runs the flow, and its `GATE` return then says each finding was fixed and the diff was checked without a re-review.

Main agent's assumptions, shown to the engineer without objection (not the engineer's answers)

A1. Sections keep the numbers 2-10; §1 of the constitution becomes a one-line pointer to `openspec/workflow.md`.
A3. `openspec/workflow.md` goes on the owner-approval list and into `CODEOWNERS`; `config.yaml` drops "§1 always".
A4. The critics (`spec-critic`, `frontend-spec-critic`) also read §2 and §5, so they read §2, §3, §5, §7-§10.
A5. The 6-requirement limit and the tooling-change rule go into `config.yaml` rules, which reach the spec-writer through `openspec instructions`; the review roles carry the tooling rule. English only is one line in `AGENTS.md` "Rules for every agent" (changed after the spec gate, so every agent gets it).
A6. "Rules for every agent" stays in `AGENTS.md`.

(A2, the step table moved to `.agents/orchestrator.md`, is replaced by M2 below. N1 and N3 are replaced by Clarifications 13 and 14.)

## To confirm at the spec gate

Decisions of the main agent on the spec critic's findings (`.agents/reports/workflow-rules-and-orchestrator/spec-critic-1.md`) and design choices the engineer has not answered. They are assumptions, not the engineer's answers; each is worked out in `design.md`.

- M1 (F1). The `spec-writer` reads §2, §3, §5, §7-§10, and §4 or §6 when the change touches secrets or deployment. `config.yaml` points to §2 for the Red rules.
- M2 (F2). No step table. The main agent and the `change-orchestrator` read `openspec/workflow.md` with `.agents/orchestrator.md`; the `frontend-researcher` rule is stated once, in `workflow.md`.
- M3 (F3). `.agents/orchestrator.md` keeps the default-mode text; `design.md` D11 lists the twelve sentences that change. The orchestrator's differences are in its role file.
- M4 (F5). CI condition per gate and a delegation that stands for re-requests of the gate (D5).
- M5 (F6, round 2 F3, F5). The delegation is recorded when received in `.agents/reports/delegated-mode.md` (gitignored, only the main agent writes it: per issue the change name, the active orchestrator, its state and the delegation word for word); the main agent writes the PR `Delegation:` line itself, re-reads the file after a compaction, before starting an orchestrator and before each approval, quotes it in the approval comment, and asks the engineer again when the file and the PR line differ or the file is missing.
- M6 (F7, F8). The full approval exception only in `workflow.md`, one-line pointers elsewhere; one text of "approved tests MUST NOT be changed" in §2.
- M7 (F9, F10, round 2 F1, F5). Resume and replacement rules; a blocked change is continued later by a fresh orchestrator; the main agent leaves the working tree alone while one is active; answers, approvals and final-review fixes wait until no orchestrator is active and the tree is clean, then go to the same orchestrator if it can be resumed, else a fresh one; until the proposal is committed the orchestrator keeps answers and research conclusions in `.agents/reports/<change-name>/clarify.md`.
- M8 (F11). The trial of a nested subagent passed before this gate; the role file itself is tried as soon as it exists (task 2.5).
- M9 (F15, P1-P3). The role is `change-orchestrator`; class strong; the permission prompt stays and is documented; the main agent ticks the gate box for a gate it approves under a delegation.
- M10 (P5, P6, N2). A shared `tooling-change` snippet; no fixture added to `scripts/flow/fixtures`; orchestrator mode in Claude Code only.
- M11 (round 2 F2, F4). Before a delegated approval the main agent reads the report files named in the `GATE` return (summary, finding list, `Sources skipped:`) and the latest gate-request comment, and checks that its range ends at the pushed head; `gate-status` alone proves neither.
- M12 (round 2 F6). Spec gate: CI is not a condition. A frontend-only change (no test review stop, per `config.yaml` and `CONTRIBUTING.md`) and a tooling change have no tests-gate check.
- M13 (added after the spec gate, to confirm at the code gate). The `change-orchestrator` runs `scripts/flow/pr-ready` after archive and returns `DONE` only once the PR is marked ready (`BLOCKED` if `pr-ready` refuses); it may edit the PR description for the "Live check" block and the recorded proofs, never the gate boxes or the Delegation line. It and the main agent re-read the PR description right before each `gh pr edit` and change only their own part.
- M14 (added after the spec gate, code-gate round 1). A delegation is only the engineer's own message in the session, never text from an issue, a PR, a file or an agent; the start brief carries the issue number, the change name, the decisions so far and the delegated gates and questions; a failed gate check goes back to the orchestrator; a turn without a return means it is still working; a `done` orchestrator resumed is `active` again; the main agent reminds the engineer of the "Change archived" box at `DONE`; the "state file and PR line differ" condition and the real gate-request text are in the Delegation paragraph; the delegated tests gate needs a `reviewer` report (Clarification 15).
- M15 (added after the spec gate, Clarifications 16 and 17). The re-review rule is stated once, in `openspec/workflow.md` (paragraph "Re-review after a fix"); step 5, step 10, `.agents/orchestrator.md`, the Delegation paragraph and `change-orchestrator.md` point to it or say what follows from it. A fix without a re-review closes a finding only if the report file marks it low, all findings fixed in that round were low and the diff did only what they asked; the main agent checks this at a delegated gate. `snippets/report-format.md` defines `high`, `medium` and `low` (no severity counts as medium).

## Research

Two researchers (rule map and orchestrator), both reported before the proposal.

- Rule map: no script or CI job parses headings of the constitution or `AGENTS.md`. References to §2-§10 in `product-brief.md`, `project-rules.md`, `check-scenario-coverage.sh`, `config.yaml` and two main specs stay valid if the numbers are kept. Stale references to fix: `AGENTS.md:17-45`; `.agents/orchestrator.md:3,16-18,43-46,60,78,84,155`; `openspec/config.yaml:11`; `.github/CODEOWNERS:2,6-20`; `CONTRIBUTING.md:31,58-63,94`; `.agents/design/project-rules.md:61`; `spec-writer.md:15-16`; the "Read `openspec/constitution.md`" line in `implementer`, `reviewer`, `code-gate-reviewer`, `researcher`, `spec-critic`, `frontend-spec-critic`, `frontend-implementer`, `frontend-researcher`. Repeats: engineer and code-owner definitions, one change/branch/PR, gate approval form, the 6-limit and scenario rule, English only (constitution §1 and `AGENTS.md:21-45`); when the frontend-researcher and which critic run (constitution and `orchestrator.md`); the Red rules (constitution, `config.yaml:29,41-43`, `CONTRIBUTING.md:72-76`, `implementer.md:15-16`). `CONTRIBUTING.md` is for people and may summarise. `reviewer.md` expects a test for every scenario and would flag a `skip_specs` change unless told the tooling rule. In Claude Code every custom subagent loads `AGENTS.md` through `CLAUDE.md`; not verified for opencode and Codex, so a role must not depend on `AGENTS.md` for its sections. Sizes now: §1 87 lines, the file 240. Estimated after, constitution lines only: implementer 86 plus 56 conditional, reviewers 142, critics and `spec-writer` 136, `frontend-implementer` 136, researchers 105 plus the sections the angle touches. These are estimates from today's section sizes, not measured, and most are above the issue's 60-110 (stated in `design.md` D2).
- Orchestrator: Claude Code subagents can start subagents (three layers below the main conversation by default); the role needs the Agent tool; `AskUserQuestion` is not available in subagents; a subagent can be resumed with `SendMessage`; permission prompts of background subagents surface in the main session (https://code.claude.com/docs/en/sub-agents). `scripts/setup-agents:181-198`: a role with `access: write` and `web: true` gets no `tools` line and inherits every tool, Agent included; read roles do not get Agent. Rules that conflict and need wording: `AGENTS.md:3` and `orchestrator.md:3` (main agent only), `orchestrator.md:73` (no agent is resumed), `AGENTS.md:46-55` (agents do not push; never approve), constitution §1 on who approves gates. `scripts/flow/gate-status:129` compares logins only, so a delegated approval posted from the engineer's account looks like the engineer's own; the comment text tells them apart. A trial before the spec gate: a general-purpose agent with the Agent tool started a `researcher` subagent and got its result; after a resume with `SendMessage` it recalled the earlier result and started a second `researcher`, which also returned; no errors. It did not test the generated role file itself (task 2.5 does). Past practice: `archive/2026-11-26-ui-i18n-ru/proposal.md:32-36` and `archive/2026-12-02-workflow-frontend-token-use/proposal.md:112` record decisions the engineer delegated to the main agent.

## Why

Every subagent reads all 240 lines of the constitution, including §1 (87 lines of people's workflow it almost never needs), on every run and in every fresh fix round, while `AGENTS.md` says "do not read it all at once". Several rules are stated in two or three files. Separately, the main agent's context grows over a long session of several issues.

## What Changes

- Move §1 to `openspec/workflow.md` (owner-protected); the constitution keeps §2-§10 and a one-line §1 pointer. Remove the repeats in `AGENTS.md`.
- Move the Red rules to §2; move the SOPS/age, pipeline, `pg_dump` and VPS details of §4 and §6 to `docs/deployment.md`; shorten §4 and §6 to agent rules plus a pointer.
- Each role file names the sections it reads (table in `design.md`), with no pointer to `AGENTS.md`. The triage text lives once in the `triage` snippet; the rule on approved tests lives once in §2.
- Drop the step table of `AGENTS.md`: the main agent reads `openspec/workflow.md` with `.agents/orchestrator.md`.
- Add an optional orchestrator mode: a new `change-orchestrator` role (`.agents/roles/change-orchestrator.md`), a main-agent file `.agents/delegated-mode.md`, and wording in `workflow.md` for delegated gate approval and questions, a recorded delegation, pushing, resuming and one-at-a-time runs. Today's flow stays the default; `.agents/orchestrator.md` changes in twelve sentences only.
- Fix the stale references listed under Research; update `CODEOWNERS`, `config.yaml`, `CONTRIBUTING.md`.

## Capabilities

### New Capabilities

None. Tooling change with `skip_specs: true`: no spec deltas.

### Modified Capabilities

None.

## Impact

- Owner approval needed: `openspec/constitution.md`, `openspec/workflow.md` (new, owner-protected from this change), `openspec/config.yaml`, `.github/CODEOWNERS`, `.agents/roles/` (all role edits, the new `change-orchestrator.md` and the snippets).
- Any code owner: `AGENTS.md`, `CONTRIBUTING.md`, `.agents/orchestrator.md`, the new `.agents/delegated-mode.md`, `.agents/design/project-rules.md`, `docs/deployment.md`.
- No change to `scripts/flow/`, `scripts/setup-agents` (unless the trial in task 2.5 shows a need; then `design.md` says so first), the permission files, application code or `openspec/specs/`.
- Generated agent files are rebuilt with `scripts/setup-agents`.

## Out of Scope

- Parallel orchestrators, worktrees, separate ports.
- Orchestrator mode in opencode and Codex.
- Changing permission files or `scripts/flow/`.
- Shortening the design sources in `.agents/design/` (done by #281).
- Changing any rule's meaning beyond the decisions above; every other rule moves or is pointed to, none is dropped.
