# teachdash

The main agent reads `.agents/orchestrator.md` and `openspec/workflow.md` before its first step and again after a context compaction, and `.agents/delegated-mode.md` too in orchestrator mode; the `change-orchestrator` reads the first two; other subagents do not.

## First rule: agent setup

Agent files are generated and not in git. If the tool's agent folder is missing
(`.claude/agents/`, `.opencode/agents/` or `.codex/agents/`), or
`scripts/setup-agents --check` prints `stale` (exit 1), run `scripts/setup-agents`
and restart the session. Roles are defined in `.agents/roles/`, skills in
`.agents/skills/`. Each developer maps model classes to models in
`.agents/models.local` (see `.agents/models.example`).

When you change `X.md` in `.agents/roles/`, check `frontend-X.md`, and the other way
round; also for `visual-reviewer` and `code-gate-reviewer`, which share parts.

## Where the rules are

`openspec/workflow.md` holds the workflow: roles, steps, gates and delegation.
`openspec/constitution.md` holds the technical rules, §2-§10; each role file names
the sections it reads, by their headings. Do not read the constitution all at once.
`openspec/config.yaml` holds the OpenSpec config.

## Rules for every agent

- Agents do not push: the main agent pushes their commits. In orchestrator mode the `change-orchestrator` pushes its own change branch (`scripts/flow/pr-draft` for the first push, a plain `git push` after), opens the draft PR, posts gate requests and marks the PR ready (`pr-ready`) through `scripts/flow/`.
- Generic OpenSpec skills (`/openspec-propose` and the others) run under the workflow's gates and stop list, not their own stops; `/openspec-propose` runs to the spec gate request (`.agents/orchestrator.md`, "Before a proposal").
- Never merge PRs, never push to `main`, never force-push a shared branch.
- Everything written to the repo (artifacts, code, comments, commit messages) is in English.
- Do not change `scripts/flow/`, `scripts/setup-agents`, `.agents/roles/`, `.agents/design/` or the
  permission files (`.claude/settings.json`, `opencode.json`, `.codex/rules/`) unless the task
  requires it. The reviewer checks this.
- Never tick a gate box in the PR description and never write an approval comment
  ("spec approved" and so on), except the engineer, and the main agent through
  `scripts/flow/gate-approve` under a delegation as `openspec/workflow.md` says. Only the engineer approves, or the main agent under a
  delegation as `openspec/workflow.md` says.
