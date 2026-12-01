# Design

## Context

See proposal.md for motivation and the engineer's decisions (Clarifications 1-24, cited below as C1-C24; the current decisions are those not marked superseded). This change adds no dependency and no Flyway migration, and touches no product code.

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
- `AGENTS.md` (Review section, about :97-113): whole-set retake, one `visual-reviewer` run per final set; Sessions (about :119-120): "After approval, it continues in the same session" stays unchanged.
- Review roles, caps to remove (C19a; re-check the lines): `reviewer.md` :28, `code-gate-reviewer.md` :40, `spec-critic.md` :32, `frontend-spec-critic.md` :54, `visual-reviewer.md` :38 ("at most 25 lines"); `openspec/constitution.md` :74 (step 10: "so rare edge cases do not add more review rounds"). `.gitignore` gains `.agents/reports/`.

## Goals / Non-Goals

**Goals:** the smallest token use on a frontend change that keeps every step and skill of the issue's Goal list, with each measure traceable to the step or skill it keeps (table below); deeper reviews at a small first-pass cost.

**Non-Goals:** a measuring tool; per-role digests; splitting `design-code.md`; changes to `scripts/setup-agents`, `scripts/flow/` or the permission files; changing model classes; changing the backend workflow beyond C18 and C19; changing 360 px behaviour requirements in specs or existing Playwright tests.

Scope (C17): the measures D1-D6, D8 and D9 apply to the frontend flow only. D7 (fresh agents) and D10 (deeper reviews) apply to all roles and changes, by the engineer's decision and the owner's request, although the issue title says "frontend".

## Decisions

### D1. Section index instead of full reads (C2a)

New `.agents/design/index.md`: a table of topic or component to `file#heading`, covering `design-code.md` and the small files. The index names the `design-code.md` sections it means: Tokens (including its Layout subsection, about :100), States (about :187), "Buttons, icons and tooltips" (about :200-268), Components (about :270), "Layout and screens" (about :358), Copy and languages, Accessibility. Always read by the implementer, spec critic and both reviewers: Tokens and States, plus "Buttons, icons and tooltips" when the change has buttons, icons or tooltips; Components and "Layout and screens" only for the components and screens the change touches. `README.md` reading order points to the index. The index is our own file, so it is edited in one place. Alternatives: per-role digests (C2e, drift and a second copy of the rules) and splitting `design-code.md` (breaks existing references). A heading renamed in `design-code.md` breaks the index: the PR proof checks every index heading exists in its file (task 1.2), and the README says a change that renames a heading updates the index.

### D2. Excerpt written once, read by later roles (C2b, C2d)

The `frontend-researcher` still reads all sources in full once per change and writes "Design rules in play" in "UI design": quotes with `file#section` references, only the rules that bear on the touched screens, at most about 60 lines. Author: the first `frontend-researcher` of the change (once per change; later researchers add only for new screens). The researcher's report has a 40-line limit; the excerpt, like the visual plan, is its own section outside those 40 lines (C20b). The main agent passes it word for word to the `spec-writer`, who writes it into `design.md` "UI design" and updates it when engineer answers or fixes change the design. For `UI design: none` there is no excerpt and roles read the core files only. `frontend-spec-critic`, `frontend-implementer`, `code-gate-reviewer` and `visual-reviewer` read the excerpt, the core files (`README.md`, `product-brief.md`, `project-rules.md`) and their own small criteria files in full; a doubt trigger sends them to the full source or section by the index. The doubt triggers are: a rule needed for the work is not in the excerpt; the excerpt conflicts with a screenshot, the code or the visual plan; a component or screen is not covered by the excerpt; the role's checklist points to a source section. Every full-source read gives its trigger as the reason in "Sources used". The `visual-reviewer` reads in full `visual-criteria.md`, `critique-rubric.md`, the `design-code.md` Tokens and States sections (plus "Buttons, icons and tooltips" if the change has buttons, icons or tooltips) and the excerpt (C10); it checks the shots against the full "UI design" visual plan, not only the excerpt (C11). It reads the other vendored visual sources (`refactoring-ui*`, `visual-colour|type|layout|passes`, `frontend-design-principles`) only on a doubt trigger. Findings from those sources mostly become issues anyway (constitution §1 step 10). The excerpt is quotes with references, not paraphrase, so it is a view of the sources, not a second rule set: on a conflict the source wins (precedence in the README stays).

### D3. Sources used block; briefs cannot narrow sources (C2c)

Each frontend role's report ends with "Sources used": files, sections and ui-ux-pro-max queries. This makes skipped reading visible to the main agent and to reviewers. Role files and AGENTS.md state that a brief from the main agent cannot narrow the sources; only the index selects sections.

### D4. Cheap screenshots: a few full screens plus state crops (C21, C22, C3c-d, C13, C15)

Image cost is ceil(w/28) x ceil(h/28) tokens per read, by area (format does not matter). So the shot set is: 3-5 full desktop screens at 1280x800 (about 1.3k tokens each) for layout, the main screens the change modifies; and element crops (`locator.screenshot()`) for the states of the changed components (hover, focus, pressed, open, error, current), a 400x300 crop being about 165 tokens. Device scale factor 1 (`scale: 'css'`), never 2x (about 4.7k per full screen). "Before" shots only where the look changes, none for new screens, state "befores" are crops. One capture method: the temporary `frontend/e2e/zshots.spec.ts`; no new script. The count is a soft limit: 3-5 full screens plus the state crops of the changed components; more only with a reason in the shot list agreed at the spec gate. Rough budget: 4 x 1.3k + about 10 x 0.3k is about 8k image tokens per review, against about 85-90k per pass in #201. Ownership (C15): the list lives in "UI design"; the `frontend-researcher` proposes it at Clarify with a reason per shot; the `spec-writer` updates it in every fix round when screens change; the `frontend-spec-critic` checks it (count against the soft limit, reasons for each shot and for any excess, matches the screens and states the change modifies); the engineer decides at the spec gate whether the set is right or the overflow goes to the live check. The `frontend-implementer` takes the list once, reads only its own shots for self-critique (crops where possible), and tells the engineer with a live-check plan when the changes do not fit the agreed list. Only the `visual-reviewer` reads the whole set, once, in one fresh pass after the code and the "UI design" plan; the main agent never reads shots (C20d). A state on the agreed list with no shot is a `visual-reviewer` finding; a missing shot for a state off the list is judged from code (C3h). Retakes (C13): a fix touching shared CSS, a token or a `src/ui` component retakes the whole (small) set; a page-local fix retakes only that screen's shots; no pixel diff; a re-review gets only the retaken shots, the earlier findings and the fix diff. The `openspec/config.yaml` heading list gains "shot list" and "design rules in play" and keeps "layout (desktop and 360 px)": 360 px stays a design requirement, proven by the phone-project assertions and the live check instead of shots.

### D5. Coverage of what is not shot (C22, C3e-f, C8e)

Only other widths (360, 768) and other locales are not shot. They are covered by three means: (1) the `code-gate-reviewer` checks, for the components the diff touches, the CSS and markup for widths and locales not shot against "UI design" and the sources (its role file's sentence "The look of the rendered UI is the `visual-reviewer`'s job, not yours" is replaced by this check), and that the PR description has a "Live check" block when `design.md` lists live-check items; (2) the existing Playwright assertions stay (`focusRing.spec.ts`, `fieldStates.spec.ts`, `tooltip.spec.ts`; the 360 px phone-project assertions in web-client R7/R20/R22, web-profile, web-admin-teachers stay unchanged); (3) the live-check plan. The `frontend-implementer` reports per state in "UI design" which of shot, assertion or live-check item covers it. The live-check plan goes into the PR description under "Live check" (about 15 lines): route and account (URL, role, locale); setup and test data; per item what to look at, the expected result with the "UI design" reference; widths (360, 768, other); why it is not a shot. It is drafted in `design.md` at the spec gate (C15), copied into the PR description at the code gate and updated from the `frontend-implementer`'s report. The PR template gains the block; the engineer does the live check at the code gate.

### D6. Smaller slices, targeted tests, short output, early shots, frontend only (C8a-e, C16, C17, C23)

For changes touching `frontend/` only (the backend slices are small enough and unchanged): AGENTS.md and the slice guidance for frontend tasks aim for an agent context under about 150k, split by separable work. The same slice-size and targeted-run guidance goes into `openspec/config.yaml` (`rules.tasks` and `operations.apply.guidance`) worded for changes touching `frontend/`; the lines for backend changes ("Finish pass 2 only when the full test suite is green") stay as they are, and the frontend-only line (`config.yaml:45`) is adjusted so it does not contradict the new guidance. Per slice: targeted Playwright specs (`--project=desktop-chromium --reporter=line`) chosen from the slice's tasks and scenario IDs, with indirectly affected specs listed in the slice brief. The full suite on all three projects (desktop-chromium, phone-chrome, phone-safari) is run by the `frontend-implementer` in its last slice, before the final shots, and the main agent checks its report (C16); PR CI runs desktop Chromium only (`CONTRIBUTING.md:83`), so this local run is required. Tool output stays short (`--reporter=line`, Vitest dot reporter); on failure keep the tail, and read the full output only when the tail is not enough to find the cause. No Gradle wording. After the main UI slice, the main agent gives the engineer the folder path of the working screenshots before the PR-level reviews; it does not read them (C23).

### D7. Fresh agents always, no resumes; one session per change (C4, C18, C6, C14)

All roles and changes (C17, C18): no agent is resumed. Every follow-up (re-review, fix round, spec-writer fix, a second research question) is a fresh agent with a focused brief: the fix diff, the earlier findings quoted verbatim, the areas to check, and permission to open any file from the PR range; the whole PR range is not the default reading. With the 5-minute subagent cache, a resumed agent re-sends its whole context as fresh input. A fresh agent avoids that, but it is not automatically smaller: the focused brief is what keeps it small. Fresh follow-up agents of the writing roles get the path of the earlier report file (D9). Re-reviews stay on the strong class (C6). The work stays in one session per change: AGENTS.md "Sessions" keeps "After approval, it continues in the same session" unchanged; the resume procedure there stays only for a session that ended.

### D8. Frontend roles read the design sources once (C2, C24)

The design-source decisions D1-D3 apply to the frontend roles only; the `visual-reviewer` keeps its criteria in full as the independent check (C2d, C24).

### D9. Main agent context stays small in one session (C20)

Measured in #201 (angle G): the main agent grew from 49.6k to 282k over 131 turns; about 40% its own output, 20% subagent reports, 8% PNGs it read itself, 8% tool output. Measures, frontend flow only: (a) the `frontend-implementer` and `spec-writer` write the detailed report to `.agents/reports/<change-name>/<role>-<n>.md` (`.agents/reports/` in `.gitignore`) and return a summary of at most about 12 lines with every finding, failure or open question still one line with its severity; (b) the read-only roles (`frontend-researcher`, `frontend-spec-critic`, `code-gate-reviewer`, `visual-reviewer`) cannot write files (Read/Grep/Glob/Bash and read-only by rule; changing that would touch the permission files and `scripts/setup-agents`), so their reports stay in the message: a summary line, each finding at most 4 lines (C19a), the Checked block; the visual plan and excerpt keep their own sections; (c) the main agent's briefs pass paths and decisions, not pasted text, except the findings and the visual plan and excerpt that must be quoted verbatim, and it does not echo reports; (d) the main agent never reads PNGs, it gives the engineer the folder path; (e) it does not `cat` large files or print full outputs. There is no new session per gate and no `/compact` step.

### D10. Deeper single-pass reviews, all roles (C19)

Cheap variant, because a full deep pass (+30-50% per first pass, research estimate) is too expensive for the many changes that need no re-review. For `spec-critic`, `frontend-spec-critic`, `reviewer`, `code-gate-reviewer`, `visual-reviewer` (shared parts of X.md / frontend-X.md and of `visual-reviewer` / `code-gate-reviewer` kept aligned): (a) the 25-line caps are removed; each finding is at most 4 lines; everything found is reported, then triaged (fix in PR / issue); constitution §1 step 10 changes "so rare edge cases do not add more review rounds" to "report everything, triage after reporting"; (b) each finding has `Fix touches:` and `Same class elsewhere:` (from a grep); (c) `.agents/review-lessons.md`, about 25 lines, read by all five roles, lists the classes of real past misses with one-line PR examples (answer-key leakage #241, #242, #250; corrupt-payload guards without a test #238, #239, #242, #243, #249; vacuous tests #240, #241, #243, #248, #249; a scenario not traced through code, such as limit-error precedence #238, #239; spec text drift #238, #239, #240, #248, #250; fix side effects and incomplete enumerations #267 F6 -> task 6.11, F8 -> Clarification 32; stacked or sibling PR dependencies #240), updated at archive when a review missed something and kept at about 25 lines, referenced by path in the role files; (d) a `Checked / Not applicable / Not checked` block of at most 8 lines in every report; (e) expensive checks only where they apply: an adversarial pass only when the change touches what a student or another teacher sees, callers and siblings grepped only for changed shared classes, shared CSS or `src/ui` components, a Bash probe only to confirm a specific suspected finding (read-only on the repo, scratch in the scratchpad), library claims verified in source, and no test runs (reviewers read `gh pr checks` and the implementer's report); (f) a re-review checks only the fixes and the findings' `Fix touches` (amends C14); (g) one `Future:` line per review. Expected effect (estimate, to be measured): the first pass about +5-10%; each avoided repeat pass saves about 240k (passes 2-3 of the two PR-level reviewers in #201 cost 236-261k each).

### What each measure keeps

| Measure | Step or skill it keeps |
|---|---|
| Index and section reads (C2a), frontend | design sources mandatory for every frontend role; Components/Layout still read for touched parts; Clarify research reads all in full |
| Excerpt by the researcher (C2b), frontend | design sources: read in full once; later roles check against quoted rules and sources on any doubt; spec critique design pass |
| Sources used block (C2c), frontend | design sources: reading is visible and checkable; ui-ux-pro-max queries are reported |
| Visual-reviewer criteria in full (C2d) | the independent visual review and the rubric |
| 3-5 full screens plus state crops (C21, C22) | the screenshot set, self-critique against the rubric, the visual review of the main screens and of the states of changed components |
| Other widths and locales by code check, assertions, live check (C22, C8e) | 360 px requirements (specs and phone Playwright), the engineer's live check at the code gate |
| Retakes by what the fix touches (C13) | the visual review loop after fixes |
| Fresh agents always (C18, C6, C14), all roles | PR-level reviews on the strong class; the same checks without re-sent resumed context |
| One session per change, report files, no PNG reads by the main agent (C20), frontend | the three gates and the final review in one session with a small main context |
| Smaller slices, targeted tests (C8a-c, C16, C17), frontend | implementation with tests; the full suite on all 3 projects in the last slice before the final shots; the backend slice review unchanged |
| Working shots early, path only (C23) | design decisions before the final set and the reviews |
| Deeper single-pass reviews (C19), all review roles | the spec critique, slice review, code gate and visual review at their full scope, now without the cut and with fix-effect checks; triage stays |
| Baseline and measurement (C7) | the issue's "Done when" check on the next comparable change |

### What is weakened, by decision

By the engineer's decisions (C22, C2), these checks are weaker than before. (1) Other widths (360, 768) and other locales are not shot: before, every state in "UI design" had a shot at desktop and 360 px. They are covered by the existing phone-project Playwright assertions, the `code-gate-reviewer`'s code check and the engineer's live-check list; a CSS rule that reads right but renders wrong at another width or locale can reach the code gate. (2) Of the vendored visual sources, only `visual-criteria.md` and `critique-rubric.md` plus Tokens and States are read by default (C10); the rest are read on a doubt trigger, so a finding that only those sources would raise may be missed. (3) The shot set is a few full screens plus crops, so a layout effect on a screen outside the agreed list is judged from code. States of changed components are visual again (from crops), and a state on the agreed list with no shot is a finding.

## Risks / Trade-offs

- Excerpt misses a rule that matters -> later roles read the source on any doubt, the researcher's "Sources used" shows what it read, and the `code-gate-reviewer` still checks against `design-code.md` sections for the touched components.
- Index drifts from `design-code.md` -> task 1.2 checks every heading; the README says a rename updates the index.
- Fewer full screens mean a layout regression is found later -> the engineer agrees the list at the spec gate, the soft limit allows more with a written reason; crops cover the states; code review, assertions and the live-check plan cover the rest.
- 360 px layout is not shot -> the 360 px design requirement stays in "UI design" and in the phone-project assertions; the live-check plan lists 360 where it matters.
- Removing the finding cap makes reports longer and triage heavier -> each finding is at most 4 lines, the Checked block is at most 8 lines, and expensive checks run only where they apply; the first-pass cost is estimated at +5-10% and is measured on the next change.
- `.agents/review-lessons.md` grows or goes stale -> kept at about 25 lines, updated at archive only when a review missed something.
- Report files for writing roles could leak into git -> `.agents/reports/` is gitignored (task 3.1) and the proof checks `git status` stays clean after a role writes one; the read-only roles do not write files.
- Fresh agents re-read what they need -> the focused brief and the report file path keep the context small; the saving is measured on the next change.
- Edits to vendored files under `.agents/design/` -> limited to the minimal wording fix in `accessibility.md`, `frontend-design-copy.md` and `refactoring-ui-patterns.md` (all MIT; their licence files stay unchanged and the "modified by teachdash" header already covers it). If a wording fix is not enough, the implementer reports it instead of rewriting a vendored file.
- Measurement depends on a manual log reading -> the method is fixed in the Context section (with its per-round row) and C7; the issue stays open (Refs #277) until it is done.

## Open Questions

None blocking. The exact file name `.agents/design/index.md` is the engineer's proposal and may be renamed in review.
