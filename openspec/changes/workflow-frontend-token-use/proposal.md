# Proposal

## Clarifications

Decisions of the engineer, in the order given. The owner (Anton, antonspl) is mentioned in the PR at the spec gate.

1. Tooling change with `skip_specs: true` (constitution §1, "Tooling changes"), branch from `main`. The PR says "Refs #277", not "Closes": the issue stays open until the next comparable frontend change is measured against the baseline. `.agents/roles/` and `openspec/config.yaml` need the owner's approval (constitution §1), so the owner is mentioned in the PR at the spec gate.
2. Design sources stay mandatory for frontend changes; the way they are read changes:
   a. A section index: a new file, proposed `.agents/design/index.md`, maps a topic or component to `file#heading`. `design-code.md` (about 17k tokens, today read in full by all 5 frontend roles in every run) is read by section: the Tokens and States sections always; the Components and Layout sections only for the components and screens the change touches. Small criteria files stay read in full.
   b. The `frontend-researcher` keeps reading all sources in full, once per change, and writes a "Design rules in play" excerpt (quotes with `file#section` references) into the "UI design" section of `design.md`. Later roles (`frontend-spec-critic`, `frontend-implementer`, `code-gate-reviewer`, `visual-reviewer`) read that excerpt plus the core files (`README.md`, `product-brief.md`, `project-rules.md`, and their own small criteria files), and the full source or section on any doubt.
   c. Every frontend role's report has a mandatory "Sources used" block (files, sections, ui-ux-pro-max queries). A brief from the main agent cannot narrow a role's sources (the #214 problem); only the index selects sections.
   d. The `visual-reviewer` keeps reading its criteria in full (`visual-criteria.md`, `critique-rubric.md`) as the independent check.
   e. Not chosen: hand-written per-role digests (they drift and are a second copy of the rules); splitting `design-code.md`; any change to `scripts/setup-agents`.
3. Screenshots:
   a. Desktop only, 1280x800 viewport, one capture method (desktop Chromium, fixed viewport) for all shots.
   b. At most 10 screenshots per change in total, "before" and "after" included. A before/after pair counts as 2 (up to 5 pairs); a new screen with no "before" counts as 1. These are the 4-5 main screens the change modifies.
   c. The `frontend-researcher` proposes the shot list, each shot with a reason, in the "UI design" section of `design.md`; the engineer agrees it at the spec gate; the `frontend-implementer` takes the shots once.
   d. If the change's visual changes do not fit in the limit, the agent tells the engineer and gives a live-check plan.
   e. States not shot (hover, focus, pressed, errors, narrow widths, other locales) are covered by: code review of the CSS and markup against `design.md` and the design sources; the existing Playwright assertions (for example `frontend/e2e/focusRing.spec.ts`, `fieldStates.spec.ts`, `tooltip.spec.ts`; the 360 px phone-project assertions in web-client R7/R20/R22, web-profile and web-admin-teachers stay unchanged); and the live-check plan.
   f. The live-check plan lives in the PR description under "Live check", about 15 lines at most, filled from the `frontend-implementer`'s report: route and account (URL, role, locale); setup steps and test data; per item the state, what to look at, and the expected result with the `design.md` "UI design" reference; the widths to check (360, 768, other); and why it is not a shot (over the limit, or a state shots do not show).
   g. After a fix, retake only the affected shots: every shot of a screen the fix touched, not the whole set. The pixel diff is dropped. The `visual-reviewer` re-review gets only the retaken shots plus the earlier findings.
   h. A missing shot for a state not on the agreed list is not a visual-review finding; such states are judged from code against `design.md` and the sources.
4. No resuming agents after a pause. Re-reviews (`code-gate-reviewer`, `visual-reviewer`), `implementer` and `frontend-implementer` fix rounds and `spec-writer` fix rounds go to a fresh agent with a focused brief: earlier findings quoted verbatim, the fix diff, the whole PR range, the areas to check. Reason: the subagent prompt cache lives 5 minutes, so a resume 25-30 minutes later re-sends the whole context as fresh input.
5. The main agent starts a new session after each gate (the resume procedure is already in AGENTS.md "Sessions").
6. Re-reviews stay on the strong class (Opus); no model class changes.
7. No measuring script. The baseline is #201 per role, recorded in `design.md` and in the PR. The next frontend change is measured the same way by a researcher reading the session logs: fresh input plus cache write and output as the primary metric, per model; cache read as a secondary column.
8. Other measures:
   a. Smaller implementation slices: aim for an agent context under about 150k tokens; split by separable work (guidance in AGENTS.md and the tasks of frontend changes).
   b. Targeted Playwright specs per slice (`--project=desktop-chromium --reporter=line`), chosen from the slice's tasks and scenario IDs; the slice brief lists indirectly affected specs. The full suite on all 3 projects (desktop-chromium, phone-chrome, phone-safari) runs once before the code gate.
   c. Short tool output: `--reporter=line`, the Vitest dot reporter, Gradle quiet, `tail` on failure; keep the full output on a non-zero exit when needed.
   d. Working screenshots go to the engineer after the main UI slice, before the PR-level reviews, so design calls come before the final set and the reviews.
   e. First-pass completeness: the `frontend-implementer` reports, per state in "UI design", how it is covered (shot, Playwright assertion or live-check plan item), so reviewers do not find missing states in later rounds.

## Research

Research was done on the #201 session logs, the current role files and the Anthropic documentation on caching and image tokens. Conclusions:

- The dominant cost is turns times context size. Reviewer passes 2 and 3 each re-wrote 236-261k of context as fresh input (resumed after 25-30 minutes; the subagent cache lives 5 minutes).
- The `visual-reviewer` read 58 PNGs (about 1.6k tokens each at 1280x800, 85-90k of its context). Image cost is ceil(w/28) x ceil(h/28) tokens, so a 1280x800 shot is about 1.3k and 10 desktop shots about 13k per full read, against about 110k for #201's 84 final shots.
- Design-source reads cost about 100k fresh across the design roles in #201, and stay in context for every later turn. By file size the whole reading set is about 51k tokens, the base set (README, brief, `design-code.md`, rules, checklist) about 25k per run.
- Cache is not shared between different roles in Claude Code (the prefix differs from the first layer), so re-reading sources is always cold input.
- Playwright output itself was small (about 6k in the biggest slice); the cost is the number of full runs and the turns around them.
- Baseline table: see `design.md` "Context".

## Why

A single frontend change (#201, PR #267) used almost a whole 5-hour usage window, about 3 times the tokens of the comparable #195 and #103, mainly through repeated review rounds, full re-reads of the design sources, full screenshot retakes and re-reviews, late design calls and full e2e runs. The target is the smallest consumption that keeps the full workflow and the design and visual skills intact. [Issue #277](https://github.com/antonspl/teachdash/issues/277)

## What Changes

- A design-source index and section-wise reading of `design-code.md`; a "Design rules in play" excerpt written once by the `frontend-researcher`; a mandatory "Sources used" block in frontend role reports.
- A desktop-only screenshot set of at most 10 shots, agreed at the spec gate, taken once; partial retakes after a fix; a "Live check" block in the PR description for what shots do not cover.
- Fresh agents for re-reviews and fix rounds; a new main-agent session after each gate; smaller slices; targeted Playwright runs per slice and the full suite once before the code gate; short tool output; working screenshots early; per-state coverage in the implementer's report.
- The "UI design" heading list in `openspec/config.yaml` gains "shot list" and "design rules in play".
- A recorded baseline (#201 per role) for measuring the next comparable frontend change.

## Capabilities

This tooling change uses `skip_specs: true` under constitution §1. It adds no spec deltas and no scenarios, and archive merges nothing into `openspec/specs/`.

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

Owner approval needed (constitution §1): `.agents/roles/frontend-researcher.md`, `frontend-spec-critic.md`, `frontend-implementer.md`, `visual-reviewer.md`, `code-gate-reviewer.md` and any paired role the edit touches (`researcher.md`, `spec-critic.md`, `implementer.md`, `reviewer.md`); `openspec/config.yaml`.

Any code owner: `AGENTS.md`, `.agents/design/README.md`, new `.agents/design/index.md`, `.agents/design/design-code.md`, `.agents/design/accessibility.md`, `.agents/design/frontend-design-copy.md`, `.agents/design/refactoring-ui-patterns.md`, `.github/pull_request_template.md`, and `CONTRIBUTING.md` only if its wording breaks.

Not changed: `scripts/flow/`, `scripts/setup-agents` (re-run only), the permission files, the constitution (its "final screenshot set" wording stays valid), the product code, the Playwright specs.

## Out of Scope

- A token-measuring script; the measurement on the next comparable frontend change (the PR says "Refs #277").
- Hand-written per-role digests, splitting `design-code.md`, any change to `scripts/setup-agents`.
- Model class changes; dropping or weakening any step of the Goal list in the issue.
- Changes to the 360 px phone-project assertions in the existing Playwright specs.
