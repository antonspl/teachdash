# Design

## Context

Today every role file says only "Read `openspec/constitution.md`", so each subagent reads 240 lines, 87 of them the workflow (§1). `AGENTS.md:17-45` restates parts of §1 and holds the step table. The main agent's rules live in `.agents/orchestrator.md` and assume one session and "no agent is resumed". Issue #283 asks for the split; Part B adds an optional way to run several issues without growing the main agent's context.

Verified before design:

- `scripts/setup-agents:181-198`: for Claude Code a role with `access: write` and `web: true` gets no `tools` and no `disallowedTools` line, so it inherits every tool, Agent included. Read roles get an explicit list without Agent. So the `orchestrator` role is `access: write`, `web: true` and needs no script change. (`implementer` and `frontend-implementer` already have the same set; nothing changes for them.) The trial in task 6.3 proves it on the generated file; if it fails, this document is amended before any script change.
- `scripts/flow/gate-status:129` takes the comment author's login, and a comment counts when its lower-cased text starts with `<gate> approved` (`spec`, `tests`/`test`, `code`) and does not end with `?`. A labelled comment starting with that text is recognised. A delegated approval is posted from the engineer's `gh` login, so `gate-status` shows it as the engineer's own; only the comment text tells them apart. This is acceptable because the label is part of the required wording (D5) and the main agent shows `gate-status` output to the engineer.
- No script or CI job parses headings of the constitution or `AGENTS.md`; the numbers §2-§10 stay, so references in `product-brief.md`, `project-rules.md`, `check-scenario-coverage.sh`, `config.yaml` and two main specs stay valid.

## Goals / Non-Goals

Goals: (A) a subagent reads only the rules it needs, each rule stated once, none lost or changed in meaning except where a Clarification says so; (B) an optional orchestrator mode, today's flow the default.

Non-goals: see the proposal's Out of Scope.

## Decisions

### D1. File layout

| File | Holds | Read by | Owner approval |
|---|---|---|---|
| `openspec/constitution.md` | Header, a one-line §1 pointer to `workflow.md`, §2 Testing (with the Red rules), §3 Architecture, §4 Secrets, §5 Observability, §6 Deployment, §7 Simplicity, §8 Multiple teachers, §9 Subjects and languages, §10 Access. Headings stay `## N. Title`. | Subagents, by section (D2) | yes |
| `openspec/workflow.md` (new) | What §1 holds today: roles, owner-approval list, one change = one branch = one PR, the 6-requirement limit, steps 1-12, the tooling-changes paragraph, gate approval form, "stop and post the range", English only; plus "Delegated approval" (D5). Step 7 points to §2 for the Red rules; step 10 points to the `triage` snippet. | The main agent, the orchestrator, people | yes (added to `CODEOWNERS`) |
| `.agents/orchestrator.md` (kept) | How the agent that runs the flow works: keep context small, delegate, briefs, review flow, fresh agents, review reports, frontend flow, Sessions, Git flow, per-tool notes, and the step table moved from `AGENTS.md` (step -> files to read; §1 becomes `workflow.md`). Written for "the agent running the flow", which is the main agent in today's mode and the orchestrator in orchestrator mode. One shared copy. | The main agent; the `orchestrator` role | no |
| `.agents/orchestrator-mode.md` (new) | Only what the main agent does when the engineer asks for orchestrator mode: starting and resuming one orchestrator per issue, relaying its return, delegated gate approval (procedure), one at a time, Claude Code only. | The main agent, only in that mode | no |
| `.agents/roles/orchestrator.md` (new) | The role: run one issue's flow with the shared rules, return a structured result (D4), push its own change branch, never approve. | The `orchestrator` | yes |
| `.agents/roles/snippets/triage.md` | The one full triage text (D6). | Review roles, at build time | yes |
| `.agents/roles/snippets/tooling-change.md` (new) | The review-side tooling rule (D7), included in `reviewer`, `code-gate-reviewer`, `spec-critic`, `frontend-spec-critic`. | the four review roles, at build time | yes |
| `docs/deployment.md` (new) | The SOPS/age, pipeline, `pg_dump` and VPS details moved from §4 and §6, text unchanged in meaning. | People and agents doing deployment work (#9) | no |
| `AGENTS.md` | Agent setup; a short "where the rules are" (the main agent and orchestrator read `.agents/orchestrator.md`; the rules are in `openspec/workflow.md` and `openspec/constitution.md`, and each role file names its sections); "Rules for every agent" (D8). The engineer and code-owner definitions, the one-change rule, the 6-limit, the gate form and the step table are removed (they have one home each, see D3). | Claude Code loads it for every agent through `CLAUDE.md`; no role depends on it for its sections | no |
| `openspec/config.yaml` | Context drops "and §1 always"; rules gain the 6-requirement limit, English only and the tooling-change rule (A5); the Red text of the `tasks` rule and of `apply.guidance` points to §2 instead of restating it. | The spec-writer through `openspec instructions`; the implementer through apply | yes |
| `.github/CODEOWNERS` | Header comment fixed (step 12 is in `workflow.md`); `/openspec/workflow.md @antonspl`, `/.agents/roles/` already covers the new role and snippets. | GitHub | yes |
| `CONTRIBUTING.md` | For people; may summarise. Fix stale lines :31, :58-63, :94 (workflow is `openspec/workflow.md`; the owner list gains `workflow.md`). | People | no |
| `.agents/design/project-rules.md` | C13 keeps its design-specific definition of "UI the change adds or edits" and points to the `triage` snippet for the triage text; :61 no longer says "§1 step 10". | Frontend roles | no |

The `orchestrator` role and `orchestrator-mode.md` names are chosen so that `.agents/orchestrator.md` keeps its path (it is referenced from `.codex/rules/flow.rules:148`, the PR template and the roles). This is open point P1.

### D2. Role to sections

"Always" means read every run; "when touched" means read when the slice or change touches that area. A role file names its sections itself and does not point to `AGENTS.md`.

| Role | Always | When touched |
|---|---|---|
| `implementer` | §2, §3, §5, §8 | §4, §7, §9, §10 |
| `frontend-implementer` | §2, §3, §5, §7, §8, §9, §10 | none (§4 is not read) |
| `reviewer`, `code-gate-reviewer` | §2-§5, §7-§10 | none |
| `spec-critic`, `frontend-spec-critic` (A4) | §2, §3, §5, §7-§10 | none |
| `spec-writer` | none | §8, §9 when the change touches teacher data or languages (as today); the workflow rules come through `openspec instructions` (config rules, A5) |
| `researcher`, `frontend-researcher` (N3) | only the sections the angle touches | the angle decides |
| `visual-reviewer`, `test-runner` | none | none |
| `orchestrator` | none of §2-§10 | reads `openspec/workflow.md` and `.agents/orchestrator.md`; the roles it starts read their own sections |
| main agent | `openspec/workflow.md`, `.agents/orchestrator.md` | `.agents/orchestrator-mode.md` in orchestrator mode |

Expected size after, in lines, estimated and not measured (task 5.1 measures): implementer about 70 plus the conditional sections; reviewers and critics about 125; researchers 15-60. The reviewers and critics are above the issue's 60-110 because the engineer chose §2-§5 and §7-§10 for them (Clarification 3, A4); this is a known result of those decisions, not a gap.

### D3. Rule mapping (also the proof checklist, task 5.2)

Every rule of today's §1, §3, §4, §6 and of `AGENTS.md:17-45`, with its one new home. "Pointer" means the old place keeps a short pointer and no copy of the text.

| Today | New home |
|---|---|
| §1 Engineer role (answers questions, agrees angles, decides trade-offs, approves gates; helped by critics and the code-gate review, with the visual-reviewer alongside when a final screenshot set exists) | `workflow.md` Roles. `AGENTS.md:23` deleted |
| §1 Code owner (listed in `CODEOWNERS`; one other than the engineer gives the final approval) | `workflow.md` Roles. `AGENTS.md:24-25` deleted |
| §1 Owner (only one who merges without approval; the list of files needing owner approval, plus `openspec/workflow.md` from this change) | `workflow.md` Roles; `CODEOWNERS` and `CONTRIBUTING.md` keep their own lists, updated |
| §1 One change = one branch = one PR; three gates approved by the engineer; then a code owner other than the engineer; then anyone merges | `workflow.md`. `AGENTS.md:26-27` deleted; PR template comment unchanged |
| §1 At most 6 requirements; scenarios unlimited; larger feature split into changes | `workflow.md`; also a `config.yaml` rule (A5). `AGENTS.md:42-45` deleted |
| §1 Every requirement has a Given/When/Then scenario | `workflow.md` step 4; already a `config.yaml` rule (`specs`) |
| §1 steps 1-3 Explore, Clarify, Research (including "a change touching `frontend/src` always gets at least one frontend-researcher") | `workflow.md`; the frontend-researcher-at-Clarify rule is stated in `.agents/orchestrator.md` ("Before a proposal") and `workflow.md` step 2 points there instead of restating it |
| §1 steps 4-6 Propose, spec critique (which critic runs), spec gate | `workflow.md`; "which critic runs on a change touching `frontend/src`" stated in `workflow.md` step 5 and not again in `.agents/orchestrator.md` ("Spec critique" says "the critic of step 5") |
| §1 step 7 Red process (write a backend test per scenario; Red) | `workflow.md` step 7, process only, points to §2 |
| §1 step 7 Red rules (compile; fail at THEN not in setup; setup does not use unimplemented endpoints; pass 1 adds only 501 stubs marked `STUB` and schema migrations, reviewed as production code at the test gate) | §2 Testing, new "Red (pass 1)" list (Clarification 1). Repeats removed from `config.yaml:29,41-43` (point to §2) and `implementer.md:15-16` (the role reads §2) |
| §1 step 8 Test review gate (stop; no production code until approved) | `workflow.md` |
| §1 step 9 Green (implement until all pass; approved tests MUST NOT be changed; if wrong, stop and ask) | `workflow.md` keeps the process; the binding sentence stays in `implementer.md:17` and `frontend-implementer.md:99` (the roles that obey it) |
| §1 step 10 Code review and triage (fix in the PR: security, data loss, spec violations, UI violations of "UI design", design code, `project-rules.md`, WCAG 2.2 AA, `visual-criteria.md` departures from the visual plan; vendored findings and every other finding become issues; report every finding in one pass, triage after) | The triage text: `triage` snippet (D6). `workflow.md` step 10 keeps the review process and the "one pass, triage after" sentence and points to the snippet; `project-rules.md` C13 points to it |
| §1 step 11 Archive (merge deltas into `openspec/specs/` in the same PR; add a lesson to "Past misses to look for" snippets) | `workflow.md` |
| §1 step 12 Final review (mark ready; another code owner approves; `ci-ok` green; owner may merge without) | `workflow.md` |
| §1 Tooling changes paragraph (`skip_specs: true`; no deltas or scenarios; critique and spec gate apply; no Red or test gate; proof in the PR; archive merges nothing) | `workflow.md` (process); `config.yaml` rule (A5); review-side check in the `tooling-change` snippet (D7) |
| §1 Gate approval form (PR comment naming the gate plus ticked box; GitHub "Approve" only for the final review) | `workflow.md`; `CONTRIBUTING.md` and the PR template keep their short people-facing form. `AGENTS.md:42-45` deleted |
| §1 At each gate: stop and post the commit range | `workflow.md`; `.agents/orchestrator.md` Sessions and Git flow keep the mechanics (`gate-request`) |
| §1 All artifacts, code, comments and commit messages in English | `workflow.md`; `config.yaml` context already says it; `AGENTS.md:42-45` deleted |
| `AGENTS.md:17-21` "Read the constitution by section ... do not read it all at once" | Replaced by each role file naming its sections (D2) and the main agent's step table in `.agents/orchestrator.md` |
| `AGENTS.md:29-40` step table | `.agents/orchestrator.md`, "Step table", with §1 rows pointing to `workflow.md` steps |
| §3 Monorepo layout, Database, Frontend, Whiteboard, Terms, Video, Roles, Code layout | Unchanged in §3 (the Whiteboard and Video bullets are already one line each) |
| §4 No plaintext secrets; `.env` gitignored; `.env.example` committed and lists every variable | §4, kept |
| §4 Config from environment variables; no secrets in `application.yml` | §4, kept |
| §4 Production: SOPS + age file in `infra/`, decrypted by CI at deploy into `.env` on the server (mode 600); the age key only with the owner and in GitHub Actions secrets | `docs/deployment.md`; §4 gets a one-line pointer for deployment work |
| §6 One VPS, Docker Compose, Caddy with automatic HTTPS | `docs/deployment.md` |
| §6 GitHub Actions on push to `main`: tests, build, GHCR, SSH, `docker compose pull && up -d` | `docs/deployment.md` |
| §6 Flyway runs on application start | §6, kept |
| §6 Nightly `pg_dump` off-server; restore tested before real users join | `docs/deployment.md` |
| §6 Environments: local and prod; no staging for now | §6, kept |

New §4 (about 5 lines): never commit plaintext secrets; local `.env` is gitignored and `.env.example` is committed and lists every variable; config comes from environment variables, no secrets in `application.yml`; one line "Production secrets and deploy: `docs/deployment.md` (deployment work only)." New §6 (about 4 lines): Flyway runs on application start; environments are local and prod, no staging for now; one line "Pipeline, server and backups: `docs/deployment.md` (deployment work only)."

### D4. The orchestrator role and its return

`.agents/roles/orchestrator.md`: `class` is open point P2 (assumed medium, like the writing roles it directs); `access: write`; `web: true` (so the generated Claude Code agent keeps the Agent tool). It reads `openspec/workflow.md` and `.agents/orchestrator.md` and runs one issue's flow with the rules there, starting the other roles with the Agent tool as fresh agents. It cannot ask the engineer (`AskUserQuestion` is not available in subagents), so it ends each turn with one structured return of at most about 12 lines, the size of the existing role summaries:

- `QUESTION`: numbered questions with the options and its recommendation;
- `GATE <spec|tests|code>`: the range and the summary the gate request posts;
- `BLOCKED`: the reason and what it needs;
- `DONE`: the change is archived and every gate is approved, ready for the final review.

The main agent relays the return, and resumes the same orchestrator with `SendMessage` carrying the answer or the approval (Clarification 8). The orchestrator pushes its own change branch, opens the draft PR (`pr-draft`) and posts gate requests (`gate-request`); it never merges, never pushes to `main`, never approves a gate and never ticks a gate box (Clarifications 7, 9). Permission prompts of a background subagent surface in the main session; they stay as the backstop (N1).

In `.agents/orchestrator.md`, "Fresh agents: no agent is resumed" becomes: no agent is resumed, except an orchestrator, resumed by the main agent by message after each question or gate; the roles it starts are always fresh. Its other agent-start rules are unchanged. A lost or oversized orchestrator is replaced by a fresh one that resumes from the branch, `scripts/flow/gate-status`, the PR, Clarifications and `tasks.md` (the existing Sessions rule).

### D5. Delegated approval: wording and record

In `openspec/workflow.md`, after the gate approval form:

> **Delegated approval (orchestrator mode only).** The engineer may delegate a gate to the main agent, for named issues and named gates, in a message that names both (for example: "for #284 you may approve the spec and tests gates"). The delegation covers approving the gate only; every decision and question still goes to the engineer, and it does not cover other issues, other gates or the final review. The main agent approves such a gate only after it has checked it as the engineer would: `scripts/flow/gate-status` shows the latest request for that gate and no STALE line, the critic or code-gate report has no open fix-in-the-PR finding and no unanswered question to the engineer, and CI is as the gate needs. It then posts the approval comment and ticks the gate box. The comment starts with the gate name and says who approved:
>
> `<gate> approved by the main agent on the engineer's delegation (issue #<n>, gate <gate>; engineer's words: "<quote of the delegating message>")`
>
> where `<gate>` is `spec`, `tests` or `code`. Orchestrators and every other role never approve a gate and never tick a gate box. Without a delegation the engineer approves as above. The final review by a code owner other than the engineer is never delegated.

Why this form: the comment starts with `<gate> approved`, so `gate-status` counts it (proof task 6.2), and it contains the label and the engineer's words, so a reader can tell it from the engineer's own comment (the login is the engineer's). It ends with `)`, so `gate-status` does not treat it as a question.

Record of the delegation: the approval comment quotes it (above), which is the durable record on the PR. When the engineer gives the delegation before the proposal is written, the main agent also passes it in the spec-writer brief as a decision and the proposal's Clarifications records it. This is open point P4. In `.agents/orchestrator-mode.md` the main agent's procedure is: check the gate as above, post the comment, tick the box, then resume the orchestrator by message with "gate <g> approved" so it continues; with no delegation it relays `GATE` to the engineer and waits.

### D6. Triage text, once

`.agents/roles/snippets/triage.md` becomes the one full text. Compared with today's snippet it adds the clause "and `visual-criteria.md` findings where the screenshot departs from the visual plan in the change's 'UI design'" to the fix-in-the-PR list. `visual-reviewer.md:60` (the separate exception line, which also says generic AI defaults are for an issue) is removed: a generic default is a finding that does not depart from the plan, so it falls under "everything else, for an issue" in the snippet; the meaning is unchanged. `workflow.md` step 10 and `project-rules.md` C13 point to the snippet and keep no copy. The "UI the change adds or edits" definition stays in C13 (frontend roles read it there); the snippet already carries the short form.

### D7. Tooling rule for the review roles

`reviewer.md` expects a test for every scenario and would flag a `skip_specs` change. The new `tooling-change` snippet is one short text for `reviewer`, `code-gate-reviewer`, `spec-critic` and `frontend-spec-critic`: a change with `skip_specs: true` has no spec deltas, scenarios or tests; do not report their absence; check instead that each task says how it is proven, that the proof is recorded in the PR, and that the proof proves it. The process rule is in `workflow.md`; the snippet is the check, so the text is not repeated (P5).

### D8. "Rules for every agent" (new text in `AGENTS.md`)

- Agents do not push: the main agent pushes their commits. In orchestrator mode the orchestrator does that for its change branch (it pushes its own branch, opens the draft PR and posts gate requests through `scripts/flow/`).
- Never merge PRs, never push to `main`, never force-push a shared branch.
- Do not change `scripts/flow/`, `scripts/setup-agents`, `.agents/roles/`, `.agents/design/` or the permission files (`.claude/settings.json`, `opencode.json`, `.codex/rules/`) unless the task requires it. The reviewer checks this. (Unchanged.)
- Never tick a gate box in the PR description and never write an approval comment ("spec approved" and so on). Only the engineer approves, except a gate the engineer delegated to the main agent for a named issue (`openspec/workflow.md`, "Delegated approval"); then only the main agent approves it. Orchestrators and all other roles never approve and never tick.

`AGENTS.md:3` ("the main agent reads `.agents/orchestrator.md` ...; subagents do not") becomes: the main agent and the `orchestrator` role read `.agents/orchestrator.md`; other subagents do not.

### D9. One at a time, Claude Code only

`.agents/orchestrator-mode.md` says: one orchestrator is active at a time; the main agent starts the next issue's orchestrator when the previous change is ready for final review or blocked (Clarification 10). The mode is supported in Claude Code only (N2); the `orchestrator` role is still generated for opencode and Codex by `setup-agents`, and the file says not to use it there. If the engineer wants it skipped for those tools, that is a `scripts/setup-agents` change, not made here.

### D10. Role-file edits (one pattern)

Each role replaces the "Read `openspec/constitution.md`" line by "Read these sections of `openspec/constitution.md`, by their headings: ..." with the table row of D2, keeping the rest of the line (the change's artifacts, specs). `spec-writer.md:15-16` loses the pointer to the `AGENTS.md` table and says the workflow rules come through `openspec instructions`, and the constitution sections are §8 and §9 when touched. The generated agent files are rebuilt with `scripts/setup-agents`.

## Risks / Trade-offs

- A role forgets a conditional section. Mitigation: Clarification 4 makes §5 and §8 unconditional for both implementers; the reviewers read everything they check.
- A rule is lost in the move. Mitigation: D3 is the checklist; task 5.2 walks it line by line against `git show main:` text.
- Delegated approval looks like the engineer's own. Mitigation: required label and quote in the comment (D5), `gate-status` shown to the engineer, permission prompts stay (N1).
- Resuming a long-lived orchestrator grows its context. Mitigation: a fresh one resumes from the branch and PR (Clarification 8).
- The reviewers and critics stay above the issue's 60-110 lines (D2).

## Open points (decisions the spec-writer did not take; confirm at the spec gate)

- P1. New main-agent file name `.agents/orchestrator-mode.md` and the split of `.agents/orchestrator.md` (shared) from it (main agent only). The brief fixed the split but not the names.
- P2. The `orchestrator` role's model class (assumed medium).
- P3. The main agent also ticks the gate box when it approves under a delegation (the box is part of the approval form; `gate-status` flags "comment without a ticked box" otherwise). This is the only case where an agent ticks a box.
- P4. The delegation is recorded in the approval comment and, when given early, in Clarifications.
- P5. The shared `tooling-change` snippet instead of one line in each of four review roles.
- P6. Whether to add a labelled-comment fixture to `scripts/flow/fixtures` (owner-protected, so not done here); the proof in task 6.2 uses a temporary fixture.
