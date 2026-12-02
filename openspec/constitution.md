# teachdash Constitution

Non-negotiable principles for every change. Proposals, designs, tasks and code
MUST comply. Changing this file requires explicit approval from the project owner.

## 1. Workflow

Roles:

- **Engineer** — the team member who took the task. The engineer answers the
  clarifying questions, agrees the research angles, decides trade-offs and approves
  the gates: at each gate the engineer checks what the agent produced, helped by the
  spec-critic, or the frontend-spec-critic for a change touching `frontend/src`
  (spec gate), and the code-gate review (code gate), where the visual-reviewer runs
  alongside the code-gate-reviewer when the PR has a final screenshot set.
- **Code owner** — a team member listed in `.github/CODEOWNERS`. A code owner other
  than the engineer gives the final approval.
- **Owner** — the project owner. The only one who may merge into `main` without an
  approval. Changes to this file, `openspec/config.yaml`, `.github/CODEOWNERS`, the
  permission files (`.claude/settings.json`, `opencode.json`, `.codex/rules/`) and
  the scripts they allow without asking (`scripts/flow/`, `scripts/setup-agents`)
  and the role definitions (`.agents/roles/`) need the owner's approval. Any
  engineer may improve the rest of the workflow (`AGENTS.md`, `CLAUDE.md`,
  `CONTRIBUTING.md`, the other files in `.agents/`, the PR template) through a
  normal PR.

One change = one branch = one pull request. The PR goes through three review gates
approved by the engineer, then a code owner other than the engineer approves the
whole PR. Then anyone on the team merges it.

A change has at most 6 requirements, and fewer is better, so one person can review
it. The number of scenarios is not limited. A larger feature is split into several changes, each
with its own issue, spec and PR.

1. **Explore** (optional) — discuss the idea; no artifacts. The engineer decides
   whether it is needed: skip it when the issue already has the exploration.
2. **Clarify** — before writing a proposal, restate the task in plain words, list
   open questions and ambiguities, and propose research angles. Get the engineer's
   answers and agreement on the angles, or, except for a change touching
   `frontend/src`, agreement that a small task needs none. A change touching
   `frontend/src` always gets at least one frontend-researcher at Clarify (`.agents/orchestrator.md`).
   Record the answers in the proposal. Keep it short: ask only what the issue and
   the exploration do not already answer.
3. **Research** — one researcher agent per agreed angle; angles about the UI go to
   the frontend-researcher. If the findings raise new
   decisions, ask the engineer before proposing.
4. **Propose** — proposal, spec deltas, design, tasks. Every requirement has at
   least one Given/When/Then scenario. No code. Push the branch, open a draft PR.
5. **Spec critique** — the spec-critic agent attacks the draft, on every change.
   For a change touching `frontend/src`, the frontend-spec-critic runs instead.
   Fix what has a clear answer, ask the engineer about real trade-offs, and turn
   findings outside the change into issues. Run it again if a fix was non-trivial.
   Its report is not an approval; the gate request summarises what it found.
6. **Spec review gate** — STOP. The engineer approves the spec in the PR. No tests
   until approved.
7. **Red** — write backend tests for every scenario; they MUST compile and fail
   for the right reason: each test fails at its THEN step because the behaviour is
   missing — not in setup, not because classes are missing. Test setup MUST NOT
   depend on endpoints that are not implemented yet (create data and sessions
   directly). Pass 1 may add only:
   - **stubs** that return 501, each marked with a `STUB` comment; pass 2 rewrites them;
   - **schema migrations** — permanent production code; the engineer reviews them
     as production code at the test review gate.
8. **Test review gate** — STOP. The engineer approves the tests in the PR. No
   production code until approved.
9. **Green** — implement until all tests pass. Approved tests MUST NOT be changed;
   if a test looks wrong, stop and ask the engineer.
10. **Code review** — the code-gate review runs (for a PR with a final screenshot set, the visual-reviewer runs alongside the code-gate-reviewer), then the engineer approves the code in the PR. Security problems,
   data loss and spec violations are fixed in the PR. In UI the change adds or edits
   (its markup, CSS, copy or behaviour), violations of the change's "UI design"
   section, the design code (#171), `project-rules.md` and WCAG 2.2 AA are fixed in
   the PR too, and so are `visual-criteria.md` findings where the screenshot departs
   from the "UI design" visual plan. Findings from the vendored sources become
   issues, and so does every other finding. Reviewers report every finding in one pass
   and triage after reporting, so findings do not arrive in later review rounds.
11. **Archive** — merge spec deltas into `openspec/specs/`, in the same PR. If a review missed something that was found later, add it as a lesson to the "Past misses to look for" snippet of the matching role in `.agents/roles/snippets/`, in the same PR that finds the miss.
12. **Final review** — mark the PR ready. A code owner other than the engineer
    reviews spec, tests and code together and approves the PR on GitHub. Then anyone on
    the team merges it (with `ci-ok` green). Only the owner may merge without an
    approval.

**Tooling changes.** A change that does not change product behaviour (CI, scripts, repository tooling) may set `skip_specs: true`. It has no spec deltas or scenarios. The spec critique and spec review gate (steps 5 and 6) apply to its proposal and design. It has no Red step or test review gate. Its tasks say how each part is proven, and the proof is recorded in the PR for the code review. Archive merges nothing into `openspec/specs/`.

A gate is approved by a PR comment naming it (e.g. "tests approved") plus the
matching box ticked in the PR description. A GitHub review "Approve" is used only
for the final review: it does not say which gate it is for, and it stays on
the PR when the next phase is pushed.

At each gate the agent stops and posts the commit range of that phase
(e.g. `abc123..def456`), so the engineer reads only what is new.

All artifacts, code, comments and commit messages are in English.

## 2. Testing (backend)

- JUnit 5 + Testcontainers (real Postgres, never H2) + RestAssured.
- One test per spec scenario. `@DisplayName` starts with the scenario ID, e.g.
  `@DisplayName("[accounts/R4-S2] Teacher cannot call admin endpoints")`.
- Test body is structured with `// given`, `// when`, `// then` comments.
- Every spec scenario has a matching test. CI runs `scripts/check-scenario-coverage.sh`
  and fails on a missing test.
- Frontend: Vitest for logic, Playwright E2E for key user flows. No review gate.

## 3. Architecture

Monorepo:

```
backend/    Spring Boot (Java, Gradle) — REST + WebSocket
frontend/   React + TypeScript + Vite
infra/      docker-compose, Caddyfile, Grafana Alloy config, encrypted secrets
openspec/   specs and changes
```

- **Database:** PostgreSQL. Schema changes only via Flyway migrations in `backend/`.
  Migrations are forward-only; never edit an applied migration.
- **Frontend** is static files served by Caddy. One domain: `/api/*` and `/ws/*`
  are proxied to the backend — no CORS.
- **Whiteboard:** Excalidraw on the frontend, Spring WebSocket relay on the backend.
- **Terms:** a *lesson* is content inside a course. A *class* is a scheduled call
  with a student. "Lesson" never means a class.
- **Video:** external provider (LiveKit Cloud); no custom WebRTC. Until it is built,
  a class holds a meeting link.
- **Roles:** admin, teacher, student. Authorization is checked on the backend for
  every endpoint; the frontend only hides UI.

### Code layout (backend)

Package by feature first, then by role inside the feature:

```
com/teachdash/
  <feature>/          e.g. accounts
    api/              controllers
      dto/            request/response records
    domain/           entities, enums, services
    persistence/      repositories
  common/             cross-feature code: security, errors, clock
```

Classes used across subpackages are `public`. Tests mirror the main packages;
test helpers shared across features live in `com.teachdash.support`, helpers
for one feature in `com.teachdash.<feature>.support`.

## 4. Secrets

- Never commit plaintext secrets. Local: `.env` (gitignored), `.env.example` is
  committed and lists every variable.
- Production: SOPS + age encrypted file in `infra/`, decrypted by CI at deploy time
  into `.env` on the server (mode 600). The age key lives only with the owner and
  in GitHub Actions secrets.
- Config comes from environment variables; no secrets in `application.yml`.

## 5. Observability

- Backend logs structured JSON to stdout (Spring Boot structured logging). No log
  files. Never log secrets, passwords, tokens or full personal data.
- Never put text a user selects, students' answers, or LLM prompts and replies into
  logs, traces or metrics. Record IDs, sizes and outcomes instead.
- Metrics: Actuator + Micrometer (Prometheus format). Traces: OpenTelemetry Java agent.
- Grafana Alloy on the server ships logs, metrics and traces to Grafana Cloud.

## 6. Deployment

- One VPS, Docker Compose, Caddy (automatic HTTPS).
- GitHub Actions on push to `main`: tests → build images → push to GHCR → SSH to
  server → `docker compose pull && docker compose up -d`.
- Flyway runs on application start.
- Nightly `pg_dump` to off-server storage; restore is tested before real users join.
- Environments: local and prod. No staging for now.

## 7. Simplicity

- Prefer boring, well-known libraries. Add a dependency only with a stated reason
  in `design.md`.

## 8. Multiple teachers

- The platform serves several teachers from day one (about 1000 teachers).
- One shared database. Teacher-owned data (students' enrolments, courses, lessons
  and their content, classes, share links, materials) carries an owning `teacher_id`.
- A teacher sees and changes only their own data. Every backend query on
  teacher-owned data is scoped by the current teacher; tests cover access to
  another teacher's data.
- Exception: sharing by link. A teacher may create a link to their own course or
  lesson. Another teacher who opens it gets a read-only preview and may copy it.
  Without a link, other teachers see nothing. A copy is an independent record owned
  by the copying teacher; later edits to the original or the copy do not affect the
  other.
- Student data, answers, homework results and progress are never shared and stay
  private to the teacher.
- A student has at most one teacher.
- Admin manages accounts and can read all data, including any teacher's courses
  and lessons, except what students produce (answers, homework results).

## 9. Subjects and languages

- A course may teach any subject. The core (courses, lessons, classes) MUST NOT
  depend on the subject.
- Every course has an instruction language (the language it is taught in). A course
  MAY also have a target language (the language it teaches). Both are ISO 639-1
  codes from a configured list of supported languages, initially `en` and `ru`;
  other languages are added on request. Code MUST NOT hard-code specific languages;
  language-specific behaviour (answer normalisation, LLM prompts) comes from
  per-language settings.
- A course's languages never change after it is created.
- A lesson joins or is copied only into a course with the same (instruction,
  target) pair. A course without a target language matches only courses with the
  same instruction language and no target language.
- A course does not record who takes it: students with different native languages
  may take the same course. Every student and every teacher has a native language
  from a configured list of native languages (ISO 639-1 codes). A student's is set by
  their teacher or chosen by the student when joining through a link, and is student
  data (section 8); a teacher's is set by the admin when creating the account and
  changed by the teacher. The supported course languages are a subset of that list.
- Language features (translation, vocabulary) apply only to courses with a target
  language. Translation goes from the course's target language into the reader's
  native language (a student's or a teacher's), so every language in the list of
  native languages MUST be supported as a translation target. A reader whose native language is the target
  language gets no translation.
- Features that handle learning content MUST work for every supported language,
  including Cyrillic text; specs include scenarios for `en` and `ru`.
- The UI language is separate from course languages. The first release ships the UI
  in English and Russian; every UI string goes through i18n.

## 10. Access from Russia and the EU

- The platform MUST be usable on fixed-line internet from both Russia and the EU.
  Mobile internet in Russia is not required.
- The browser reaches the app and its files only through the app's own domain. Direct
  links to third-party storage or CDNs are not used, because they can be throttled or
  blocked in Russia.
- Any other external service the browser must reach, such as video, is checked for
  access from both places before it is chosen.
- Exception: YouTube videos. A teacher may add a YouTube video to a lesson; the
  browser loads it directly from YouTube in an embedded player. YouTube is throttled
  in Russia, so a teacher who chooses it accepts that students there may not be able
  to watch. YouTube is the only embedded video host; any other video URL is shown
  as a plain link.
- A hosting provider is tested from inside Russia before it is chosen.
