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
   b. The screenshot count is a soft limit (refined by 9): as few as needed, usually up to about 10 including before and after (a pair counts as 2), covering the 4-5 main screens the change modifies; more only with a reason written in the shot list.
   c. The `frontend-researcher` proposes the shot list, each shot with a reason, in the "UI design" section of `design.md`; the engineer agrees it at the spec gate; the `frontend-implementer` takes the shots once.
   d. If the change's visual changes do not fit in the shot list the engineer agreed, the agent tells the engineer and gives a live-check plan.
   e. States not shot (hover, focus, pressed, errors, narrow widths, other locales) are covered by: code review of the CSS and markup against `design.md` and the design sources; the existing Playwright assertions (for example `frontend/e2e/focusRing.spec.ts`, `fieldStates.spec.ts`, `tooltip.spec.ts`; the 360 px phone-project assertions in web-client R7/R20/R22, web-profile and web-admin-teachers stay unchanged); and the live-check plan.
   f. The live-check plan lives in the PR description under "Live check", about 15 lines at most, filled from the `frontend-implementer`'s report: route and account (URL, role, locale); setup steps and test data; per item the state, what to look at, and the expected result with the `design.md` "UI design" reference; the widths to check (360, 768, other); and why it is not a shot (over the limit, or a state shots do not show).
   g. After a fix, retake only the affected shots (the "touched" rule is in 13). The pixel diff is dropped. The `visual-reviewer` re-review gets only the retaken shots plus the earlier findings.
   h. A missing shot for a state not on the agreed list is not a visual-review finding; such states are judged from code against `design.md` and the sources.
4. No resuming agents after a pause. Re-reviews (`code-gate-reviewer`, `visual-reviewer`), `implementer` and `frontend-implementer` fix rounds and `spec-writer` fix rounds go to a fresh agent with a focused brief: earlier findings quoted verbatim, the fix diff, the areas to check, and permission to open any file from the PR range (refined by 14). Reason: the subagent prompt cache lives 5 minutes, so a resume 25-30 minutes later re-sends the whole context as fresh input.
5. The main agent starts a new session after each gate (the resume procedure is already in AGENTS.md "Sessions").
6. Re-reviews stay on the strong class (Opus); no model class changes.
7. No measuring script. The baseline is #201 per role, recorded in `design.md` and in the PR. The next frontend change is measured the same way by a researcher reading the session logs: fresh input plus cache write and output as the primary metric, per model; cache read as a secondary column.
8. Other measures:
   a. Smaller implementation slices: aim for an agent context under about 150k tokens; split by separable work (guidance in AGENTS.md and the tasks of frontend changes).
   b. Targeted Playwright specs per slice (`--project=desktop-chromium --reporter=line`), chosen from the slice's tasks and scenario IDs; the slice brief lists indirectly affected specs. The full suite on all 3 projects (desktop-chromium, phone-chrome, phone-safari) runs once before the code gate, as set in 16.
   c. Short tool output: `--reporter=line`, the Vitest dot reporter, Gradle quiet. On failure keep the tail of the output; read the full output only when the tail is not enough to find the cause.
   d. Working screenshots go to the engineer after the main UI slice, before the PR-level reviews, so design calls come before the final set and the reviews.
   e. First-pass completeness: the `frontend-implementer` reports, per state in "UI design", how it is covered (shot, Playwright assertion or live-check plan item), so reviewers do not find missing states in later rounds.
9. The screenshot count is a soft limit, not a hard cap of 10: desktop only (1280x800, one capture method), as few as needed, usually up to about 10 including before and after (a pair counts as 2) covering the 4-5 main screens the change modifies; more only with a reason written in the shot list, which the engineer agrees at the spec gate. "At most 10" is replaced by this rule everywhere (C3b, D4, tasks, proofs). Reason: an image costs about 1.3-1.6k tokens per 1280x800 shot read; the #201 cost came from scale (84 final + 48 before shots, 360 duplicates, whole-set retakes, resumed reviewers), not from a specific number; 10 against 15 shots differs by about 7k tokens per pass. Redesign-plan steps need no exemption: the cross-cutting ones (#196-#199) are merged, and the open ones (#200, #202, #203, #205, #206) restyle one or two screens. The before-set edit of `design-code.md:147` follows the same soft rule: from `main`, same method.
10. The `visual-reviewer` reads in full `visual-criteria.md`, `critique-rubric.md`, the `design-code.md` Tokens and States sections (plus "Buttons, icons and tooltips" if the change has buttons, icons or tooltips) and the "Design rules in play" excerpt. The other vendored visual sources (`refactoring-ui*`, `visual-colour|type|layout|passes`, `frontend-design-principles`) are read only on a doubt trigger (design.md D2), with the reason cited in "Sources used". Findings from those sources mostly become issues anyway (constitution §1 step 10).
11. The `visual-reviewer` checks the shots against the full "UI design" visual plan in `design.md`, not only the excerpt, so it does not inherit the researcher's omissions.
12. Recorded weakening, by the engineer's decision: states not on the shot list (hover, focus, pressed and so on) are no longer judged visually by the `visual-reviewer`. They move to the `code-gate-reviewer`'s code check against `design.md` and the sources, the Playwright assertions, and the engineer's live check. The researcher may spend shot-list slots on key states when they matter. `design.md` records this in "What is weakened, by decision".
13. Retakes after a fix: a fix touching shared CSS, a token or a `src/ui` component retakes the whole (small) set; a page-local fix retakes only that screen's shots. This defines "touched" (D6, tasks 2.3 and 2.4).
14. A fresh re-reviewer's brief is: the fix diff, the earlier findings quoted verbatim, and permission to open any file from the PR range. The whole PR range is not the default reading. The claim that a fresh reviewer with the whole range is smaller is withdrawn.
15. Shot list ownership: the list lives in `design.md` "UI design"; the `frontend-researcher` proposes it at Clarify; the `spec-writer` updates it in every fix round when screens change; the `frontend-spec-critic` checks it; whether the set is small enough, or the overflow goes to the live check, is decided at the spec gate. The live-check plan is drafted in `design.md` at that point and copied into the PR description ("Live check") at the code gate, updated from the `frontend-implementer`'s report.
16. The full Playwright suite on all 3 projects (desktop-chromium, phone-chrome, phone-safari) is run by the `frontend-implementer` in its last slice, before the final shots; the main agent checks its report. PR CI runs desktop Chromium only (`CONTRIBUTING.md:83`), so this local run is a required step.

## Research

Research was done on the #201 session logs, the current role files and the Anthropic documentation on caching and image tokens, by these agreed angles: A baseline from session logs; B design sources; C screenshots and live check; D review loop, slices and test runs; E external sources (Anthropic, opencode and Codex documentation). Conclusions:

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
- A desktop-only screenshot set, soft limit about 10 shots including before and after, agreed at the spec gate, taken once; retakes after a fix limited by what the fix touched; a "Live check" block in the PR description for what shots do not cover.
- Fresh agents for re-reviews and fix rounds; a new main-agent session after each gate; smaller slices; targeted Playwright runs per slice and the full 3-project suite in the implementer's last slice; short tool output; working screenshots early; per-state coverage in the implementer's report.
- The "UI design" heading list in `openspec/config.yaml` gains "shot list" and "design rules in play".
- A recorded baseline (#201 per role) for measuring the next comparable frontend change, with a per-round row.
- The temporary `frontend/e2e/zshots.spec.ts` approach stays as the capture method (no new capture script).

## Capabilities

This tooling change uses `skip_specs: true` under constitution §1. It adds no spec deltas and no scenarios, and archive merges nothing into `openspec/specs/`.

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

Owner approval needed (constitution §1): `.agents/roles/frontend-researcher.md`, `frontend-spec-critic.md`, `frontend-implementer.md`, `visual-reviewer.md`, `code-gate-reviewer.md` and any paired role the edit touches (`researcher.md`, `spec-critic.md`, `implementer.md`, `reviewer.md`); `openspec/config.yaml` (the "UI design" heading list and the tasks and apply guidance).

Any code owner: `AGENTS.md`, `.agents/design/README.md`, new `.agents/design/index.md`, `.agents/design/design-code.md`, `.agents/design/accessibility.md`, `.agents/design/frontend-design-copy.md`, `.agents/design/refactoring-ui-patterns.md`, `.github/pull_request_template.md`, and `CONTRIBUTING.md` only if its wording breaks.

Not changed: `scripts/flow/`, `scripts/setup-agents` (re-run only), the permission files, the constitution (its "final screenshot set" wording stays valid), the product code, the Playwright specs.

## Out of Scope

- A token-measuring script; the measurement on the next comparable frontend change (the PR says "Refs #277").
- Hand-written per-role digests, splitting `design-code.md`, any change to `scripts/setup-agents`.
- Model class changes; dropping or weakening any step of the Goal list in the issue.
- Changes to the 360 px phone-project assertions in the existing Playwright specs.
