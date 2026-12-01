# Design

## Context

See proposal.md for motivation and the engineer's decisions (Clarifications 1-16, cited below as C1-C16). This change adds no dependency and no Flyway migration, and touches no product code.

Baseline, #201 / PR #267 (session abfd12ab, 2026-11-30 to 2026-12-01), from the session logs (`message.usage`, deduplicated by message id; fresh = input + cache creation):

| role (model) | runs | turns | peak ctx | fresh+cw | cache read | output |
|---|---|---|---|---|---|---|
| frontend-implementer (Sonnet) | 7 | 297 | 265k | 1053k | 37.4M | 235k |
| spec-writer (Sonnet) | 1 file, 9 resumes | 65 | 187k | 1069k | 7.8M | 74k |
| visual-reviewer (Opus) | 3 passes | 59 | 261k | 681k | 9.3M | 56k |
| code-gate-reviewer (Opus) | 3 passes | 60 | 253k | 673k | 9.1M | 52k |
| main agent | 1 | 131 | 282k | 376k | 22.8M | 94k |
| frontend-researcher (Sonnet) | 2 | 27 | 159k | 205k | 2.1M | 32k |
| frontend-spec-critic (Sonnet) | 2 passes | 14 | 95k | 168k | 0.8M | 23k |
| researcher (Sonnet) | 1 | 14 | 65k | 65k | 0.5M | 11k |

Total about 4.3M fresh+cw, 89.7M cache read, 578k output. For comparison #195 used 1.37M fresh+cw and #103 1.57M, so #201 was about 3 times larger.

How the next comparable frontend change is measured (C7): a researcher reads the session logs the same way, per role and per model, with fresh input + cache write and output as the primary metric and cache read as a secondary column, and compares with this table. The table also gets a per-round row (each fix round and each re-review pass, with its fresh+cw and output), so the next change is compared per round and not only in total. #201's rounds: `visual-reviewer` 3 passes and `code-gate-reviewer` 3 passes above, the 7 `frontend-implementer` runs, the 9 `spec-writer` resumes. No script is added.

Current state of the files this change edits (line references checked at spec time; the implementer re-checks them):

- `frontend-implementer.md` (about :46-91): :46-48 the Docker plus `--project=phone-chrome` command; :60-62 the final set "at desktop and at 360 px"; :69 "clear the folder" before the run; :77-82 `<desktop|360>` file names, `setViewportSize` 360 and the "longest locale" rule; :83 the run command; :88 "retake the whole set, never part of it"; the report block.
- `visual-reviewer.md` (about :9-37): :10 "retaken whole set"; :14 `<desktop|360>` file names; :16 reads PNGs at desktop and 360 px; a missing screenshot is a finding; reads all visual sources in full; its `description:` front matter.
- `code-gate-reviewer.md` (:33-34): "The look of the rendered UI is the `visual-reviewer`'s job, not yours".
- `openspec/config.yaml`: the "UI design" heading list, `rules.tasks` and `operations.apply.guidance` ("finish when all test commands pass", "full test suite is green").
- `frontend-researcher.md` (about :46-60): layout at desktop and 360 px, visual plan; reads all sources in full.
- `.agents/design/README.md` (about :7-15): per-role reading lists that duplicate the roles.
- `accessibility.md` (:13, :276), `frontend-design-copy.md` (:22), `refactoring-ui-patterns.md` (:152), `design-code.md` (:147): wording that makes desktop and 360 px shots the proof of layout.
- `AGENTS.md` (Review section, about :97-113): whole-set retake, one `visual-reviewer` run per final set; Sessions (about :119-120): "After approval, it continues in the same session".

## Goals / Non-Goals

**Goals:** the smallest token use on a frontend change that keeps every step and skill of the issue's Goal list, with each measure traceable to the step or skill it keeps (table below).

**Non-Goals:** a measuring tool; per-role digests; splitting `design-code.md`; changes to `scripts/setup-agents`, `scripts/flow/`, the permission files or the constitution; changing model classes; changing 360 px behaviour requirements in specs or existing Playwright tests.

## Decisions

### D1. Section index instead of full reads (C2a)

New `.agents/design/index.md`: a table of topic or component to `file#heading`, covering `design-code.md` and the small files. The index names the `design-code.md` sections it means: Tokens (including its Layout subsection, about :100), States (about :187), "Buttons, icons and tooltips" (about :200-268), Components (about :270), "Layout and screens" (about :358), Copy and languages, Accessibility. Always read by the implementer, spec critic and both reviewers: Tokens and States, plus "Buttons, icons and tooltips" when the change has buttons, icons or tooltips; Components and "Layout and screens" only for the components and screens the change touches. `README.md` reading order points to the index. The index is our own file, so it is edited in one place. Alternatives: per-role digests (C2e, drift and a second copy of the rules) and splitting `design-code.md` (breaks existing references). A heading renamed in `design-code.md` breaks the index: the PR proof checks every index heading exists in its file (task 1.2), and the README says a change that renames a heading updates the index.

### D2. Excerpt written once, read by later roles (C2b, C2d)

The `frontend-researcher` still reads all sources in full once per change and writes "Design rules in play" in "UI design": quotes with `file#section` references, only the rules that bear on the touched screens, at most about 60 lines. Author: the first `frontend-researcher` of the change (once per change; later researchers add only for new screens). The researcher's report has a 40-line limit; the excerpt, like the visual plan, is its own section outside those 40 lines. The main agent passes it word for word to the `spec-writer`, who writes it into `design.md` "UI design" and updates it when engineer answers or fixes change the design. For `UI design: none` there is no excerpt and roles read the core files only. `frontend-spec-critic`, `frontend-implementer`, `code-gate-reviewer` and `visual-reviewer` read the excerpt, the core files (`README.md`, `product-brief.md`, `project-rules.md`) and their own small criteria files in full; a doubt trigger sends them to the full source or section by the index. The doubt triggers are: a rule needed for the work is not in the excerpt; the excerpt conflicts with a screenshot, the code or the visual plan; a component or screen is not covered by the excerpt; the role's checklist points to a source section. Every full-source read gives its trigger as the reason in "Sources used". The `visual-reviewer` reads in full `visual-criteria.md`, `critique-rubric.md`, the `design-code.md` Tokens and States sections (plus "Buttons, icons and tooltips" if the change has buttons, icons or tooltips) and the excerpt (C10); it checks the shots against the full "UI design" visual plan, not only the excerpt (C11). It no longer reads the other vendored visual sources (`refactoring-ui*`, `visual-colour|type|layout|passes`, `frontend-design-principles`) by default, only on a doubt trigger. Findings from those sources mostly become issues anyway (constitution §1 step 10). The excerpt is quotes with references, not paraphrase, so it is a view of the sources, not a second rule set: on a conflict the source wins (precedence in the README stays).

### D3. Sources used block; briefs cannot narrow sources (C2c)

Each frontend role's report ends with "Sources used": files, sections and ui-ux-pro-max queries. This makes skipped reading visible to the main agent and to reviewers. Role files and AGENTS.md state that a brief from the main agent cannot narrow the sources; only the index selects sections.

### D4. Desktop-only shot list with a soft limit (C3a-C3d, C3h, C9, C15)

Shots are 1280x800, desktop Chromium, one method (the temporary `frontend/e2e/zshots.spec.ts`; no new script). The count is a soft limit (C9): as few as needed, usually up to about 10 including before and after (a pair counts 2), covering the 4-5 main screens the change modifies; more only with a reason written in the shot list. Reason: an image costs about 1.3-1.6k tokens per 1280x800 shot read, and the #201 cost came from scale (84 final + 48 before, 360 duplicates, whole-set retakes, resumed reviewers); 10 against 15 shots differs by about 7k tokens per pass. Redesign-plan steps need no exemption: the cross-cutting ones (#196-#199) are merged, and the open ones (#200, #202, #203, #205, #206) restyle one or two screens. Ownership (C15): the list lives in "UI design"; the `frontend-researcher` proposes it at Clarify with a reason per shot; the `spec-writer` updates it in every fix round when screens change; the `frontend-spec-critic` checks it (count against the soft limit, a pair counts 2, reasons for each shot and for any excess, matches the screens the change modifies); the engineer decides at the spec gate whether the set is small enough or the overflow goes to the live check. The researcher may spend slots on key states when they matter (C12). The `frontend-implementer` takes the list once, with no 360 px run. When the changes do not fit the agreed list, the agent tells the engineer and gives a live-check plan. The `visual-reviewer` checks the agreed list only; a missing shot for a state off the list is judged from code (C3h, C12). The `openspec/config.yaml` heading list gains "shot list" and "design rules in play" and keeps "layout (desktop and 360 px)": 360 px stays a design requirement, proven by code review and the phone-project assertions instead of shots.

### D5. Coverage of states that are not shot (C3e, C3f, C8e)

Hover, focus, pressed, errors, narrow widths and other locales are covered by three means: (1) the `code-gate-reviewer` checks, for the components the diff touches, the CSS and markup of each state not on the shot list against "UI design" and the sources (its role file's sentence "The look of the rendered UI is the `visual-reviewer`'s job, not yours" is replaced by this check), and that the PR description has a "Live check" block when `design.md` lists live-check items; (2) the existing Playwright assertions stay (`focusRing.spec.ts`, `fieldStates.spec.ts`, `tooltip.spec.ts`; the 360 px phone-project assertions in web-client R7/R20/R22, web-profile, web-admin-teachers stay unchanged); (3) the live-check plan. The `frontend-implementer` reports per state in "UI design" which of shot, assertion or live-check item covers it. The live-check plan goes into the PR description under "Live check" (about 15 lines): route and account (URL, role, locale); setup and test data; per item the state, what to look at, the expected result with the "UI design" reference; widths (360, 768, other); why it is not a shot. The live-check plan is drafted in `design.md` at the spec gate (C15), copied into the PR description at the code gate and updated from the `frontend-implementer`'s report. The PR template gains the block; the engineer does the live check at the code gate.

### D6. Retakes by what the fix touches, no pixel diff (C3g, C13)

"Touched" is defined by the kind of fix: a fix that touches shared CSS, a token or a `src/ui` component retakes the whole (small) set; a page-local fix retakes only that screen's shots. The pixel diff is dropped (it needed the full set and one method). The `visual-reviewer` re-review gets the retaken shots, the earlier findings quoted verbatim, and the fix diff; it may open any file from the PR range (C14).

### D7. Fresh agents, no resumes; new session per gate (C4, C5, C6)

Re-reviews and fix rounds go to a new agent with a focused brief (C14): the fix diff, the earlier findings quoted verbatim, the areas to check, and permission to open any file from the PR range; the whole PR range is not the default reading. With the 5-minute subagent cache, a resumed agent re-sends its whole context as fresh input. A fresh agent avoids that, but it is not automatically smaller: it re-reads what it needs, so the focused brief is what keeps it small. Re-reviews stay on the strong class. AGENTS.md "Sessions": the existing sentence "After approval, it continues in the same session" is edited (not duplicated) so that the main agent starts a new session after each gate, using the existing resume procedure.

### D8. Smaller slices, targeted tests, short output, early shots (C8)

AGENTS.md and the slice guidance for frontend tasks aim for an agent context under about 150k, split by separable work. The same slice-size and targeted-run guidance goes into `openspec/config.yaml` (`rules.tasks` and `operations.apply.guidance`, which today say "finish when all test commands pass" and "full test suite is green"), not only AGENTS.md. Per slice: targeted Playwright specs (`--project=desktop-chromium --reporter=line`) chosen from the slice's tasks and scenario IDs, with indirectly affected specs listed in the slice brief. The full suite on all three projects (desktop-chromium, phone-chrome, phone-safari) is run by the `frontend-implementer` in its last slice, before the final shots, and the main agent checks its report (C16); PR CI runs desktop Chromium only (`CONTRIBUTING.md:83`), so this local run is required. Tool output stays short (`--reporter=line`, Vitest dot reporter, Gradle quiet); on failure keep the tail, and read the full output only when the tail is not enough to find the cause (C8c). After the main UI slice, working screenshots go to the engineer before the PR-level reviews.

### What each measure keeps

| Measure | Step or skill it keeps |
|---|---|
| Index and section reads (C2a) | design sources mandatory for every frontend role; Components/Layout still read for touched parts; Clarify research reads all in full |
| Excerpt by the researcher (C2b) | design sources: read in full once; later roles check against quoted rules and sources on any doubt; spec critique design pass |
| Sources used block (C2c) | design sources: reading is visible and checkable; ui-ux-pro-max queries are reported |
| Visual-reviewer criteria in full (C2d) | the independent visual review and the rubric |
| Desktop shot list, soft limit (C3a-c, C9) | the screenshot set, self-critique against the rubric, the visual review of the main screens |
| Unshot states covered by code review, assertions, live check (C3e-f, C8e, C12) | 360 px requirements (specs and phone Playwright), the engineer's live check at the code gate; the visual review of these states is weakened, see below |
| Retakes by what the fix touches (C3g, C13) | the visual review loop after fixes |
| Fresh agents (C4, C6, C14) | PR-level reviews on the strong class; the same checks without re-sent resumed context |
| New session per gate (C5) | the three gates and the final review |
| Smaller slices, targeted tests (C8a-c, C16) | implementation with tests; the full suite on all 3 projects in the last slice before the final shots |
| Working shots early (C8d) | design decisions before the final set and the reviews |
| Baseline and measurement (C7) | the issue's "Done when" check on the next comparable change |

### What is weakened, by decision

By the engineer's decision (C12), two checks are weaker than before. (1) States not on the shot list (hover, focus, pressed, error, narrow widths, other locales) are no longer judged visually by the `visual-reviewer`: before, every state in "UI design" had a shot at desktop and 360 px and a missing one was a finding. They are now judged only from code by the `code-gate-reviewer` against "UI design" and the sources, by the Playwright assertions, and by the engineer's live check. A CSS rule that reads right but renders wrong in an unshot state can reach the code gate. (2) Of the vendored visual sources, only `visual-criteria.md` and `critique-rubric.md` plus Tokens and States are read by default (C10); the rest are read on a doubt trigger, so a finding that only those sources would raise may be missed. The researcher may spend shot-list slots on key states when they matter, and the live-check plan covers what stays off the list.

## Risks / Trade-offs

- Excerpt misses a rule that matters -> later roles read the source on any doubt, the researcher's "Sources used" shows what it read, and the `code-gate-reviewer` still checks against `design-code.md` sections for the touched components.
- Index drifts from `design-code.md` -> task 1.2 checks every heading; the README says a rename updates the index.
- Fewer shots mean a visual regression is found later -> the engineer agrees the list at the spec gate, and the soft limit allows more shots with a written reason; code review, assertions and the live-check plan cover the rest; the live check is done at the code gate.
- 360 px layout is no longer shot -> the 360 px design requirement stays in "UI design" and in the phone-project assertions; the live-check plan lists 360 where it matters.
- Edits to vendored files under `.agents/design/` -> limited to the minimal wording fix in `accessibility.md`, `frontend-design-copy.md` and `refactoring-ui-patterns.md` (all MIT; their licence files stay unchanged and the "modified by teachdash" header already covers it). If a wording fix is not enough, the implementer reports it instead of rewriting a vendored file.
- Measurement depends on a manual log reading -> the method is fixed in the Context section (with its per-round row) and C7; the issue stays open (Refs #277) until it is done.

## Open Questions

None blocking. The exact file name `.agents/design/index.md` is the engineer's proposal and may be renamed in review.
