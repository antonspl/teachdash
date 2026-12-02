# teachdash

The main agent reads `.agents/orchestrator.md` before its first step and again after a context compaction; subagents do not.

## First rule: agent setup

Agent files are generated and not in git. If the tool's agent folder is missing
(`.claude/agents/`, `.opencode/agents/` or `.codex/agents/`), or
`scripts/setup-agents --check` prints `stale` (exit 1), run `scripts/setup-agents`
and restart the session. Roles are defined in `.agents/roles/`, skills in
`.agents/skills/`. Each developer maps model classes to models in
`.agents/models.local` (see `.agents/models.example`).

When you change `X.md` in `.agents/roles/`, check `frontend-X.md`, and the other way
round; also for `visual-reviewer` and `code-gate-reviewer`, which share parts.

## Read the constitution by section

`openspec/constitution.md` holds the rules; `openspec/config.yaml` holds the OpenSpec
config. Do not read the constitution all at once. Read the section for the current
step.

- Engineer: the team member who took the task. Approves the three gates.
- Code owner: listed in `.github/CODEOWNERS`. One other than the engineer gives the
  final approval. The owner alone may merge without it.
- One change = one branch = one PR. Three gates, each approved by the engineer
  (spec, tests, code), then a final review by a code owner.

| Step | Read |
|---|---|
| Any step, workflow and roles | §1 Workflow |
| Explore, Clarify, Research | §1 steps 1-3 |
| Propose, spec critique, spec gate | §1 steps 4-6, the tooling-changes paragraph; §8 and §9 if the change touches teacher data or languages |
| Tests (pass 1), test gate | §1 steps 7-8, §2 Testing |
| Code (pass 2), code review, code gate | §1 steps 9-10, §3 Architecture |
| Archive, final review | §1 steps 11-12 |
| Changes touching data, logs, deploy | §4 Secrets, §5 Observability, §6 Deployment |
| Changes touching teacher data or languages | §8 Multiple teachers, §9 Subjects and languages |
| Adding a dependency | §7 Simplicity |
| External services, hosting | §10 Access from Russia and the EU |

A change has at most 6 requirements. Every requirement has at least one
Given/When/Then scenario. A gate is approved by a PR comment naming it (for example
"tests approved") plus the matching box ticked in the PR description. Everything is
in English.

## Rules for every agent

- Agents do not push: the main agent pushes their commits.
- Never merge PRs, never push to `main`, never force-push a shared branch.
- Do not change `scripts/flow/`, `scripts/setup-agents`, `.agents/roles/`, `.agents/design/` or the
  permission files (`.claude/settings.json`, `opencode.json`, `.codex/rules/`) unless the task
  requires it. The reviewer checks this.
- Never tick a gate box in the PR description and never write an approval comment
  ("spec approved" and so on). Only the engineer approves.
