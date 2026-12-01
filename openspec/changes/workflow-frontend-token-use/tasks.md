# Tasks

Proof of each task is recorded in the PR description for the code review (a tooling change with `skip_specs: true`: no "Failing tests" section and no test review task). The groups edit files only; no product code, no `scripts/flow/`, no `scripts/setup-agents`.

## 1. Design sources: index, reading order, wording

- [ ] 1.1 Add `.agents/design/index.md`: a table of topic or component to `file#heading` for the Tokens, States, Components, Layout and screens, Copy and Accessibility parts of `design-code.md` and for each small file. Proof: `grep` shows the index file and a row for every `##`/`###` heading under Tokens, States, Components and Layout in `design-code.md`.
- [ ] 1.2 Check the index against the sources with a short script or grep loop: every `file#heading` the index names exists as a heading in that file. Proof: the command and its empty "missing" output in the PR.
- [ ] 1.3 Update `.agents/design/README.md`: reading order uses the index; `design-code.md` by section (Tokens and States always, Components and Layout for touched parts); later roles read the "Design rules in play" excerpt plus the core files and the source on any doubt; the `frontend-researcher` reads all in full once; the `visual-reviewer` reads its criteria in full; a brief cannot narrow sources; a heading rename updates the index. Proof: quote the lines in the PR and check no per-role list contradicts the role files (task 2).
- [ ] 1.4 Minimal wording fixes where desktop and 360 px shots are named as the proof: `accessibility.md` (:13, :276), `frontend-design-copy.md` (:22), `refactoring-ui-patterns.md` (:152), `design-code.md` (:147 and any "final set covers every state" wording). The 360 px design requirement stays; only the "screenshot at 360 px" proof changes to phone Playwright assertions and the live check. Proof: `grep -n -i "360" ` on those files before and after, shown in the PR; the vendored files' headers and licence files unchanged.

## 2. Roles (owner approval)

- [ ] 2.1 `frontend-researcher.md`: keep reading all sources in full once; add the "Design rules in play" excerpt and the "Shot list" (at most 10 desktop shots, a pair counts 2, a reason each, the 4-5 main screens) to what it returns for "UI design"; add the "Sources used" block. Proof: `grep` for "Design rules in play", "Shot list", "Sources used" in the file.
- [ ] 2.2 `frontend-spec-critic.md`: read the excerpt, the index and its criteria files; check the shot list (at most 10, pair counts 2, reasons, matches the modified screens) and the excerpt's `file#section` references; add "Sources used". Proof: `grep` for the three items.
- [ ] 2.3 `frontend-implementer.md`: desktop only, 1280x800, one method; take the agreed shot list once; drop the 360 px run, the "retake the whole set" rule and the pixel diff; retake only the shots of screens a fix touched; tell the engineer and give a live-check plan when the changes do not fit in 10 shots; report per state in "UI design" how it is covered (shot, Playwright assertion, live-check item) and fill the "Live check" content; targeted Playwright commands (`--project=desktop-chromium --reporter=line`) per slice, full suite on 3 projects only on the main agent's request before the code gate; short output rules; read the excerpt and core files, index sections on need; "Sources used". Proof: `grep` for each rule; `grep -n "360" ` shows no 360 px shot rule left.
- [ ] 2.4 `visual-reviewer.md`: review the agreed shot list at desktop only; a missing shot for a state off the list is not a finding; a re-review gets only the retaken shots plus the earlier findings; read `visual-criteria.md` and `critique-rubric.md` in full, the excerpt and core files, other sources on doubt; "Sources used". Proof: `grep` for each rule; no "whole set" or "360" shot wording left.
- [ ] 2.5 `code-gate-reviewer.md`: read the excerpt and core files, the index sections for touched components; check the CSS and markup of unshot states against "UI design" and the sources; check the PR's "Live check" block exists for a PR with unshot states; "Sources used". Keep the shared parts with `visual-reviewer.md` consistent. Proof: `grep` for each rule.
- [ ] 2.6 Pair check (AGENTS.md rule "X.md and frontend-X.md"): compare `researcher.md`, `spec-critic.md`, `implementer.md`, `reviewer.md` with their frontend pairs and edit them only where they share a part this change changed (for example a fresh-agent re-review wording, short output). Proof: list in the PR of each pair and "no change needed" or the edit.
- [ ] 2.7 `openspec/config.yaml`: add "shot list" and "design rules in play" to the "UI design" heading list; keep "layout (desktop and 360 px)". Proof: `git diff` of that line; `npx -y @fission-ai/openspec@1.16.0 validate --all --strict` still passes.
- [ ] 2.8 Run `scripts/setup-agents`, then `scripts/setup-agents --check`. Proof: `--check` prints ok.

## 3. Workflow documents (any code owner)

- [ ] 3.1 `AGENTS.md`, Review and Sessions parts: retake only the shots a fix touched; the `visual-reviewer` re-review gets the retaken shots and earlier findings; re-reviews, implementer and spec-writer fix rounds go to a fresh agent with a focused brief (earlier findings verbatim, fix diff, whole PR range, areas to check), never a resumed one; a new main-agent session after each gate; a brief cannot narrow a role's sources; working screenshots to the engineer after the main UI slice, before the PR-level reviews; the live-check plan shown at the code gate with the folder path; slices aim for context under about 150k; targeted Playwright per slice, full suite on 3 projects once before the code gate; short tool output. Proof: `grep` for each rule; no remaining "retake the whole set" wording (`grep -rn -i "whole set\|whole screenshot set" AGENTS.md .agents openspec/constitution.md`).
- [ ] 3.2 `.github/pull_request_template.md`: add a "Live check" block (about 15 lines max: route and account; setup; per item state, what to look at, expected result with the "UI design" reference; widths; why not a shot). Proof: `git diff` of the template.
- [ ] 3.3 `CONTRIBUTING.md`: edit only if a sentence breaks. Proof: `grep -n -i "screenshot\|360" CONTRIBUTING.md` shows nothing stale, or the fix.

## 4. Proof by dry walk-through

- [ ] 4.1 Take #201's archived `design.md` (`openspec/changes/archive/2026-12-01-ui-desktop-rail/design.md`) and apply the new rules on paper: produce a shot list of at most 10 desktop shots with reasons, the "Design rules in play" excerpt headings it would need, and a live-check plan of about 15 lines for the states not shot. Proof: the three outputs in the PR description; if the list does not fit in 10, the plan says so, as the rule requires.
- [ ] 4.2 Check that the measures keep the Goal list: re-read the "What each measure keeps" table in `design.md` against the final role files and AGENTS.md. Proof: a one-line confirmation per row in the PR, or the row corrected.
- [ ] 4.3 Run `npx -y @fission-ai/openspec@1.16.0 validate workflow-frontend-token-use --strict`. Proof: output in the PR.

## Workflow follow-up

- Mention the owner (antonspl) in the PR at the spec gate: `.agents/roles/` and `openspec/config.yaml` need the owner's approval. The PR says "Refs #277", not "Closes".
- Obtain spec gate approval before editing any file outside this change folder.
- Request the code gate with the proof recorded in the PR; the measurement on the next comparable frontend change is out of this PR (the issue stays open).
- Archive the change in the same PR after code approval (nothing is merged into `openspec/specs/`) and mark it ready for the final code owner review.
