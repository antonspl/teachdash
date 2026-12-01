# Design

## Context

See proposal.md for motivation and the engineer's decisions (Clarifications 1-8, cited below as C1-C8). This change adds no dependency and no Flyway migration, and touches no product code.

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

How the next comparable frontend change is measured (C7): a researcher reads the session logs the same way, per role and per model, with fresh input + cache write and output as the primary metric and cache read as a secondary column, and compares with this table. No script is added.

Current state of the files this change edits (line references checked at spec time; the implementer re-checks them):

- `frontend-implementer.md` (about :46-91): final set at desktop and 360 px, a before set, "retake the whole set, never part of it", run commands, report block.
- `visual-reviewer.md` (about :9-37): reviews the whole set at desktop and 360 px; a missing screenshot is a finding; reads all visual sources in full.
- `frontend-researcher.md` (about :46-60): layout at desktop and 360 px, visual plan; reads all sources in full.
- `.agents/design/README.md` (about :7-15): per-role reading lists that duplicate the roles.
- `accessibility.md` (:13, :276), `frontend-design-copy.md` (:22), `refactoring-ui-patterns.md` (:152), `design-code.md` (:147): wording that makes desktop and 360 px shots the proof of layout.
- `AGENTS.md` (Review section, about :97-113): whole-set retake, one `visual-reviewer` run per final set.

## Goals / Non-Goals

**Goals:** the smallest token use on a frontend change that keeps every step and skill of the issue's Goal list, with each measure traceable to the step or skill it keeps (table below).

**Non-Goals:** a measuring tool; per-role digests; splitting `design-code.md`; changes to `scripts/setup-agents`, `scripts/flow/`, the permission files or the constitution; changing model classes; changing 360 px behaviour requirements in specs or existing Playwright tests.

## Decisions

### D1. Section index instead of full reads (C2a)

New `.agents/design/index.md`: a table of topic or component to `file#heading`, covering `design-code.md` (Tokens, States, Components, Layout and screens, Copy, Accessibility) and the small files. `design-code.md` is read by section: Tokens and States always; Components and Layout only for the components and screens the change touches. `README.md` reading order points to the index. The index is our own file, so it is edited in one place. Alternatives: per-role digests (C2e, drift and a second copy of the rules) and splitting `design-code.md` (breaks existing references). A heading renamed in `design-code.md` breaks the index: the PR proof checks every index heading exists in its file (task 1.2), and the README says a change that renames a heading updates the index.

### D2. Excerpt written once, read by later roles (C2b, C2d)

The `frontend-researcher` still reads all sources in full once per change and writes "Design rules in play" in "UI design": quotes with `file#section` references, only the rules that bear on the touched screens. `frontend-spec-critic`, `frontend-implementer`, `code-gate-reviewer` and `visual-reviewer` read the excerpt, the core files (`README.md`, `product-brief.md`, `project-rules.md`) and their own small criteria files in full; any doubt sends them to the full source or section by the index. The `visual-reviewer` reads `visual-criteria.md` and `critique-rubric.md` in full as the independent check; it no longer reads the other vendored visual sources by default, only on doubt. The excerpt is quotes with references, not paraphrase, so it is a view of the sources, not a second rule set: on a conflict the source wins (precedence in the README stays).

### D3. Sources used block; briefs cannot narrow sources (C2c)

Each frontend role's report ends with "Sources used": files, sections and ui-ux-pro-max queries. This makes skipped reading visible to the main agent and to reviewers. Role files and AGENTS.md state that a brief from the main agent cannot narrow the sources; only the index selects sections.

### D4. Desktop-only shot list of at most 10 (C3a-C3d, C3h)

Shots are 1280x800, desktop Chromium, one method. The `frontend-researcher` proposes the list with a reason per shot in a new "Shot list" part of "UI design"; the `frontend-spec-critic` checks it (at most 10, a pair counts 2, reasons given, matches the screens the change modifies); the engineer agrees it at the spec gate. The `frontend-implementer` takes it once, with no 360 px run. When the changes do not fit in 10, the agent tells the engineer and gives a live-check plan. The `visual-reviewer` checks the agreed list only; a missing shot for a state off the list is judged from code (C3h). The `openspec/config.yaml` heading list gains "shot list" and "design rules in play" and keeps "layout (desktop and 360 px)": 360 px stays a design requirement, proven by code review and the phone-project assertions instead of shots.

### D5. Coverage of states that are not shot (C3e, C3f, C8e)

Hover, focus, pressed, errors, narrow widths and other locales are covered by three means: (1) the `code-gate-reviewer` checks the CSS and markup of each unshot state against "UI design" and the sources; (2) the existing Playwright assertions stay (`focusRing.spec.ts`, `fieldStates.spec.ts`, `tooltip.spec.ts`; the 360 px phone-project assertions in web-client R7/R20/R22, web-profile, web-admin-teachers stay unchanged); (3) the live-check plan. The `frontend-implementer` reports per state in "UI design" which of shot, assertion or live-check item covers it. The live-check plan goes into the PR description under "Live check" (about 15 lines): route and account (URL, role, locale); setup and test data; per item the state, what to look at, the expected result with the "UI design" reference; widths (360, 768, other); why it is not a shot. The PR template gains the block; the engineer does the live check at the code gate.

### D6. Partial retakes, no pixel diff (C3g)

After a fix the implementer retakes every shot of a screen the fix touched, not the whole set. The pixel diff is dropped (it needed the full set and one method). The `visual-reviewer` re-review gets the retaken shots and the earlier findings, quoted verbatim, and the whole PR range.

### D7. Fresh agents, no resumes; new session per gate (C4, C5, C6)

Re-reviews and fix rounds go to a new agent with a focused brief (earlier findings verbatim, fix diff, whole PR range, areas to check). With the 5-minute subagent cache, a resumed agent re-sends its whole context as fresh input, and a fresh agent with a focused brief is smaller. Re-reviews stay on the strong class. AGENTS.md adds that the main agent starts a new session after each gate, using the existing "Sessions" resume procedure.

### D8. Smaller slices, targeted tests, short output, early shots (C8)

AGENTS.md and the slice guidance for frontend tasks aim for an agent context under about 150k, split by separable work. Per slice: targeted Playwright specs (`--project=desktop-chromium --reporter=line`) chosen from the slice's tasks and scenario IDs, with indirectly affected specs listed in the slice brief; the full suite on all three projects once before the code gate. Tool output stays short (`--reporter=line`, Vitest dot reporter, Gradle quiet, `tail` on failure, with the full output kept on a non-zero exit when needed). After the main UI slice, working screenshots go to the engineer before the PR-level reviews.

### What each measure keeps

| Measure | Step or skill it keeps |
|---|---|
| Index and section reads (C2a) | design sources mandatory for every frontend role; Components/Layout still read for touched parts; Clarify research reads all in full |
| Excerpt by the researcher (C2b) | design sources: read in full once; later roles check against quoted rules and sources on any doubt; spec critique design pass |
| Sources used block (C2c) | design sources: reading is visible and checkable; ui-ux-pro-max queries are reported |
| Visual-reviewer criteria in full (C2d) | the independent visual review and the rubric |
| Desktop shot list of at most 10 (C3a-c) | the screenshot set, self-critique against the rubric, the visual review of the main screens |
| Unshot states covered by code review, assertions, live check (C3e-f, C8e) | PR-level code-gate review, 360 px requirements (specs and phone Playwright), engineer's judgement at the code gate |
| Partial retakes (C3g) | the visual review loop after fixes |
| Fresh agents (C4, C6) | PR-level reviews on the strong class; the same checks with less re-sent context |
| New session per gate (C5) | the three gates and the final review |
| Smaller slices, targeted tests (C8a-c) | implementation with tests; the full suite on all projects before the code gate |
| Working shots early (C8d) | design decisions before the final set and the reviews |
| Baseline and measurement (C7) | the issue's "Done when" check on the next comparable change |

## Risks / Trade-offs

- Excerpt misses a rule that matters -> later roles read the source on any doubt, the researcher's "Sources used" shows what it read, and the `code-gate-reviewer` still checks against `design-code.md` sections for the touched components.
- Index drifts from `design-code.md` -> task 1.2 checks every heading; the README says a rename updates the index.
- Fewer shots mean a visual regression is found later -> the engineer agrees the list at the spec gate; code review, assertions and the live-check plan cover the rest; the live check is done at the code gate.
- 360 px layout is no longer shot -> the 360 px design requirement stays in "UI design" and in the phone-project assertions; the live-check plan lists 360 where it matters.
- Edits to vendored files under `.agents/design/` -> limited to the minimal wording fix in `accessibility.md`, `frontend-design-copy.md` and `refactoring-ui-patterns.md` (all MIT; their licence files stay unchanged and the "modified by teachdash" header already covers it). If a wording fix is not enough, the implementer reports it instead of rewriting a vendored file.
- Measurement depends on a manual log reading -> the method is fixed in D-Context and C7; the issue stays open (Refs #277) until it is done.

## Open Questions

None blocking. The exact file name `.agents/design/index.md` is the engineer's proposal and may be renamed in review.
