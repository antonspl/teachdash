# Proposal

## Clarifications

Decisions of the engineer, in the order given. The owner (Anton, antonspl) is mentioned in the PR at the spec gate.

1. Tooling change with `skip_specs: true` (constitution §1, "Tooling changes"), branch from `main`. The PR says "Refs #277", not "Closes": the issue stays open until the next comparable frontend change is measured against the baseline. `.agents/roles/` and `openspec/config.yaml` need the owner's approval (constitution §1), so the owner is mentioned in the PR at the spec gate.
   Amended by C19: owner approval also covers `openspec/constitution.md` (step 10 wording), `reviewer.md` and `spec-critic.md`; by C20a also `spec-writer.md`.
2. Design sources stay mandatory for frontend changes; the way they are read changes:
   a. A section index: a new file, proposed `.agents/design/index.md`, maps a topic or component to `file#heading`. `design-code.md` (about 17k tokens, today read in full by all 5 frontend roles in every run) is read by section: the Tokens and States sections always; the Components and Layout sections only for the components and screens the change touches. Small criteria files stay read in full.
   b. The `frontend-researcher` keeps reading all sources in full, once per change, and writes a "Design rules in play" excerpt (quotes with `file#section` references) into the "UI design" section of `design.md`. Later roles (`frontend-spec-critic`, `frontend-implementer`, `code-gate-reviewer`, `visual-reviewer`) read that excerpt plus the core files (`README.md`, `product-brief.md`, `project-rules.md`, and their own small criteria files), and the full source or section on any doubt.
   c. Every frontend role's report has a mandatory "Sources used" block (files, sections, ui-ux-pro-max queries). A brief from the main agent cannot narrow a role's sources (the #214 problem); only the index selects sections.
   d. The `visual-reviewer` keeps reading its criteria in full (`visual-criteria.md`, `critique-rubric.md`) as the independent check.
   e. Not chosen: hand-written per-role digests (they drift and are a second copy of the rules); splitting `design-code.md`; any change to `scripts/setup-agents`.
3. Screenshots:
   Amended by C21, C22 and C25 (3a, 3b superseded by C21; 3e amended by C22; 3h amended by C25); 3c, 3d, 3f, 3g stay.
   a. Desktop only, 1280x800 viewport, one capture method (desktop Chromium, fixed viewport) for all shots.
      Superseded by C21a-c.
   b. The screenshot count is a soft limit (refined by 9): as few as needed, usually up to about 10 including before and after (a pair counts as 2), covering the 4-5 main screens the change modifies; more only with a reason written in the shot list.
      Superseded by C21g (soft limit about 3-5 full screens plus state crops).
   c. The `frontend-researcher` proposes the shot list, each shot with a reason, in the "UI design" section of `design.md`; the engineer agrees it at the spec gate; the `frontend-implementer` takes the shots once.
   d. If the change's visual changes do not fit in the shot list the engineer agreed, the agent tells the engineer and gives a live-check plan.
   e. States not shot (hover, focus, pressed, errors, narrow widths, other locales) are covered by: code review of the CSS and markup against `design.md` and the design sources; the existing Playwright assertions (for example `frontend/e2e/focusRing.spec.ts`, `fieldStates.spec.ts`, `tooltip.spec.ts`; the 360 px phone-project assertions in web-client R7/R20/R22, web-profile and web-admin-teachers stay unchanged); and the live-check plan.
      Amended by C22: hover, focus, pressed, error and so on are shot as crops (C21b); only other widths and locales stay unshot.
   f. The live-check plan lives in the PR description under "Live check", about 15 lines at most, filled from the `frontend-implementer`'s report: route and account (URL, role, locale); setup steps and test data; per item the state, what to look at, and the expected result with the `design.md` "UI design" reference; the widths to check (360, 768, other); and why it is not a shot (over the limit, or a state shots do not show).
   g. After a fix, retake only the affected shots (the "touched" rule is in 13). The pixel diff is dropped. The `visual-reviewer` re-review gets only the retaken shots plus the earlier findings.
   h. Amended by C25: a state of a changed component that is not on the agreed shot list is a "list gap" finding of the `visual-reviewer`, not something judged from code; the `frontend-spec-critic` checks the list covers every such state.
4. No resuming agents after a pause. Re-reviews (`code-gate-reviewer`, `visual-reviewer`), `implementer` and `frontend-implementer` fix rounds and `spec-writer` fix rounds go to a fresh agent with a focused brief: earlier findings quoted verbatim, the fix diff, the areas to check, and permission to open any file from the PR range (refined by 14). Reason: the subagent prompt cache lives 5 minutes, so a resume 25-30 minutes later re-sends the whole context as fresh input.
   Amended by C18: no agent is resumed, in any role or change (replaces the "after a pause" wording); the re-review brief is amended by C19f.
5. The main agent starts a new session after each gate (the resume procedure is already in AGENTS.md "Sessions").
   Superseded by C20 (withdrawn): one session per change, no new session per gate.
6. Re-reviews stay on the strong class (Opus); no model class changes.
7. No measuring script. The baseline is #201 per role, recorded in `design.md` and in the PR. The next frontend change is measured the same way by a researcher reading the session logs: fresh input plus cache write and output as the primary metric, per model; cache read as a secondary column.
8. Other measures:
   Amended by C17: measures a, b and the config guidance apply to changes touching `frontend/` only; c loses "Gradle quiet"; d amended by C23.
   a. Smaller implementation slices: aim for an agent context under about 150k tokens; split by separable work (guidance in AGENTS.md and the tasks of frontend changes).
      Amended by C17: frontend flow only; the backend slice size is unchanged.
   b. Targeted Playwright specs per slice (`--project=desktop-chromium --reporter=line`), chosen from the slice's tasks and scenario IDs; the slice brief lists indirectly affected specs. The full suite on all 3 projects (desktop-chromium, phone-chrome, phone-safari) runs once before the code gate, as set in 16.
      Amended by C17: frontend flow only.
   c. Short tool output: `--reporter=line`, the Vitest dot reporter, Gradle quiet. On failure keep the tail of the output; read the full output only when the tail is not enough to find the cause.
      Amended by C17: "Gradle quiet" removed.
   d. Working screenshots go to the engineer after the main UI slice, before the PR-level reviews, so design calls come before the final set and the reviews.
      Amended by C23: the main agent gives the engineer the folder path and does not read the shots (C20d).
   e. First-pass completeness: the `frontend-implementer` reports, per state in "UI design", how it is covered (shot, Playwright assertion or live-check plan item), so reviewers do not find missing states in later rounds.
9. The screenshot count is a soft limit, not a hard cap of 10: desktop only (1280x800, one capture method), as few as needed, usually up to about 10 including before and after (a pair counts as 2) covering the 4-5 main screens the change modifies; more only with a reason written in the shot list, which the engineer agrees at the spec gate. "At most 10" is replaced by this rule everywhere (C3b, D4, tasks, proofs). Reason: an image costs about 1.3-1.6k tokens per 1280x800 shot read; the #201 cost came from scale (84 final + 48 before shots, 360 duplicates, whole-set retakes, resumed reviewers), not from a specific number; 10 against 15 shots differs by about 7k tokens per pass. Redesign-plan steps need no exemption: the cross-cutting ones (#196-#199) are merged, and the open ones (#200, #202, #203, #205, #206) restyle one or two screens. The before-set edit of `design-code.md:147` follows the same soft rule: from `main`, same method.
   Superseded by C21g (the soft limit stays in spirit; the number changes).
10. The `visual-reviewer` reads in full `visual-criteria.md`, `critique-rubric.md`, the `design-code.md` Tokens and States sections (plus "Buttons, icons and tooltips" if the change has buttons, icons or tooltips) and the "Design rules in play" excerpt. The other vendored visual sources (`refactoring-ui*`, `visual-colour|type|layout|passes`, `frontend-design-principles`) are read only on a doubt trigger (design.md D2), with the reason cited in "Sources used". Findings from those sources mostly become issues anyway (constitution §1 step 10).
11. The `visual-reviewer` checks the shots against the full "UI design" visual plan in `design.md`, not only the excerpt, so it does not inherit the researcher's omissions.
12. Recorded weakening, by the engineer's decision: states not on the shot list (hover, focus, pressed and so on) are no longer judged visually by the `visual-reviewer`. They move to the `code-gate-reviewer`'s code check against `design.md` and the sources, the Playwright assertions, and the engineer's live check. The researcher may spend shot-list slots on key states when they matter. `design.md` records this in "What is weakened, by decision".
   Superseded by C22 (the weakening shrinks to other widths and locales).
13. Retakes after a fix: a fix touching shared CSS, a token or a `src/ui` component retakes the whole (small) set; a page-local fix retakes only that screen's shots. This defines "touched" (D6, tasks 2.3 and 2.4).
14. A fresh re-reviewer's brief is: the fix diff, the earlier findings quoted verbatim, and permission to open any file from the PR range. The whole PR range is not the default reading. The claim that a fresh reviewer with the whole range is smaller is withdrawn.
   Amended by C19f: a re-review checks the fixes and the findings' `Fix touches` only.
15. Shot list ownership: the list lives in `design.md` "UI design"; the `frontend-researcher` proposes it at Clarify; the `spec-writer` updates it in every fix round when screens change; the `frontend-spec-critic` checks it; whether the set is small enough, or the overflow goes to the live check, is decided at the spec gate. The live-check plan is drafted in `design.md` at that point and copied into the PR description ("Live check") at the code gate, updated from the `frontend-implementer`'s report.
16. The full Playwright suite on all 3 projects (desktop-chromium, phone-chrome, phone-safari) is run by the `frontend-implementer` in its last slice, before the final shots; the main agent checks its report. PR CI runs desktop Chromium only (`CONTRIBUTING.md:83`), so this local run is a required step.
17. Scope. Two measures apply to ALL roles and changes, backend and frontend: fresh agents always (C18) and deeper single-pass reviews (C19). Everything else applies only to the frontend flow: changes touching `frontend/`, the frontend roles, the `visual-reviewer` and the frontend side of the `code-gate-reviewer`. The backend workflow is otherwise unchanged; the backend slice review by the `reviewer` after every slice stays as it is (only C18 and C19 reach it). Removed as backend-specific: "Gradle quiet" (C8c) and any general slice-size or full-suite wording in `openspec/config.yaml` that would apply to backend changes. The config guidance from C8a, C8b and C16 is scoped to changes touching `frontend/`; `apply.guidance` "Finish pass 2 only when the full test suite is green" stays for backend. The issue title says "frontend": C18 and C19 extend the scope by the engineer's decision and the owner's request (a better final reviewer).
18. Fresh agents always: no agent is resumed, in any role or change. Every follow-up (re-review, fix round, spec-writer fix, a second research question) is a fresh agent with a focused brief. Replaces the "after a pause" wording of C4.
19. Deeper single-pass reviews, for all review roles: `spec-critic`, `frontend-spec-critic`, `reviewer`, `code-gate-reviewer`, `visual-reviewer` (the shared parts of X.md / frontend-X.md and of `visual-reviewer` / `code-gate-reviewer` stay aligned, AGENTS.md rule). The cheap variant, chosen because a full deep pass (+30-50% on a first pass, research estimate) is too expensive for the many changes that need no re-review:
   a. No cap on findings: the "at most 25 lines" caps are removed (`reviewer.md`, `code-gate-reviewer.md`, `spec-critic.md`, `frontend-spec-critic.md`, `visual-reviewer.md`; line numbers re-checked at implementation). Each finding is at most 4 lines. Report everything found, then triage (fix in PR / issue): the triage stays, the cut goes. Constitution §1 step 10: the wording that pushes reporting less ("so rare edge cases do not add more review rounds") is replaced by a sentence saying reviewers report every finding in one pass and triage after reporting, so findings do not arrive in later rounds; the "fix in the PR / becomes an issue" triage itself stays (owner file; the full sentence is in task 2.9).
   b. Every finding carries `Fix touches:` (other files, specs, tests, shared CSS or components the fix affects, and what to re-check) and `Same class elsewhere:` (where the same problem occurs, from a grep), so the fix round is complete.
   c. A new file `.agents/review-lessons.md`, about 25 lines, read by all five review roles: the classes of real past misses, each with a one-line PR example: answer-key leakage to the student (#241, #242, #250; with a note that the adversarial pass applies when the change touches access, auth, sessions, roles, data ownership, or what a student or another teacher sees); corrupt-payload guards without a test (#238, #239, #242, #243, #249); tests that cannot fail, vacuous tests (#240, #241, #243, #248, #249); a scenario not traced through code, for example limit-error precedence (#238, #239); spec text drift across proposal, design, tasks and tests (#238, #239, #240, #248, #250); fix side effects and incomplete enumerations in fixes (#267 F6 -> task 6.11, F8 -> Clarification 32); stacked or sibling PR dependencies (#240). Updated at archive when a review missed something, kept at about 25 lines. Role files reference it by path.
   d. A short `Checked / Not applicable / Not checked` block (at most 8 lines; at most 10 for the `visual-reviewer`, which has 7 criteria) in every review report.
   e. Expensive checks only where they apply, never by default (amended by C26, C27 and by the engineer's agreement on spec-critic round 3, finding 4): an adversarial pass (student, another teacher, deactivated user: what a view, error or log reveals) only when the change touches access, auth, sessions, roles, data ownership, or what a student or another teacher sees (the `spec-critic`'s existing walk of every requirement as admin, teacher, another teacher, student and deactivated user, `spec-critic.md:14-16` and `frontend-spec-critic.md:21-22`, stays unconditional); callers and siblings grepped only for changed shared classes, shared CSS or `src/ui` components; a Bash probe only to confirm a specific suspected finding (read-only on the repo, scratch only in the scratchpad); claims about a library verified in its source, not from memory. Reviewers run no tests. Test results come from different places by role (C26, C27).
   f. A re-review checks only the fixes and the findings' `Fix touches`, with the brief from C14 (fix diff, earlier findings verbatim, may open any file from the PR range; for the `code-gate-reviewer` also the CI result, a few lines, with the "CI not available" handling of C27). Amends C14.
   g. One `Future:` line per review on what the next planned issues would trip over (cheap, from the issue list).
   Expected effect (estimate, to be measured): the first pass costs slightly more (about +5-10%), and each avoided repeat pass saves about 240k (the `code-gate-reviewer` and `visual-reviewer` passes 2-3 in #201 were 236-261k each).
20. Main agent context within one session, frontend flow only (replaces C5, which is withdrawn; no `/compact` step; one session per change):
   a. The writing roles on frontend changes (`frontend-implementer`, `spec-writer`) write their detailed report to `.agents/reports/<change-name>/<role>-<n>.md` (gitignored: `.agents/reports/` is added to `.gitignore`) and return a summary of at most about 12 lines in which every finding, failure or open question is still one line with its severity. Fresh follow-up agents get the file path. The two role files say "at most 15 lines" today (`frontend-implementer.md:90` and `:110`, `spec-writer.md:35`); the limit becomes about 12 on changes touching `frontend/`, and for the `spec-writer` stays "at most 15 lines" on other changes. The `spec-writer`'s rule "Write only files under `openspec/changes/<name>/`" (`spec-writer.md:21`) gets one exception: its report file under the gitignored `.agents/reports/`.
   b. The read-only roles (`frontend-researcher`, `frontend-spec-critic`, `code-gate-reviewer`, `visual-reviewer`) cannot write files (their tools are Read, Grep, Glob and Bash, and they are read-only by rule; changing that would touch the permission files and `scripts/setup-agents`, which stay unchanged). Their reports stay in the message: a summary line, then each finding per C19a (at most 4 lines each), then the Checked block. The `frontend-researcher`'s visual plan and "Design rules in play" excerpt keep their own sections.
   c. The main agent's briefs pass paths and decisions, not pasted text, except the findings and the visual plan and excerpt that must be quoted verbatim and the CI result (check names and pass/fail, a few lines, C27); it does not echo reports in its own text.
      Amended at the code review: the research conclusions (a short summary) are also passed as text, because read-only roles keep their reports in the message and there is no file to point to.
   d. The main agent never reads screenshots (PNGs) itself; it gives the engineer the folder path.
   e. The main agent does not `cat` large files or print full outputs (memory files, whole logs); the flow scripts already print few lines.
   AGENTS.md "Sessions" keeps "After approval, it continues in the same session"; the task that would have changed it is removed.
21. Screenshots are kept (the `visual-reviewer` needs them) and made cheap. Image token cost is ceil(w/28) x ceil(h/28) per image read, by area only (format does not matter). Replaces C3a-b, C9 and the shot rules that conflict:
   a. 3-5 full desktop screens at 1280x800 for layout: the main screens the change modifies.
   b. Element crops (`locator.screenshot()`) for the states of the changed components: hover, focus, pressed, open, error, current and so on. A 400x300 crop is about 165 tokens, a full 1280x800 screen about 1,334.
   c. Device scale factor 1 (`scale: 'css'`); never a 2x capture (2560x1600 is about 4.7k tokens).
   d. "Before" shots only where the look changes; none for new screens; state "befores" are crops too.
   e. The `visual-reviewer` reads the shots once, in one fresh pass, after the code and the "UI design" plan; a re-review gets only the retaken shots.
   f. Only the `visual-reviewer` reads the screenshot set; the `frontend-implementer` reads only its own shots for self-critique, crops where possible; the main agent never (C20d).
   g. The count is a soft limit (C9 stays in spirit): 3-5 full screens plus the state crops of the changed components; more only with a reason in the shot list agreed at the spec gate. Shot list ownership (C15), the retake rule (C13) and the 3-project Playwright run (C16) stay.
   h. Rough budget: 4 screens x 1.3k + about 10 crops x 0.3k is about 8k image tokens per review, against about 85-90k per pass in #201.
22. The `visual-reviewer` again checks states visually, from the crops (reverses most of C12). The recorded weakening shrinks to: other widths (360, 768) and other locales are not shot; they are covered by the existing phone-project Playwright assertions, the `code-gate-reviewer`'s code check and the engineer's live-check list. `visual-reviewer.md` keeps the rule that a state on the agreed shot list with no shot is a finding (extended by C25 to states of changed components that are not on the list).
23. C8d stays, path only: working screenshots after the main UI slice, the main agent gives the engineer the folder path and does not read them (C20d).
24. C6 (Opus for re-reviews and the final review), C7 (no script, #201 per-role baseline) and the C2 design-source decisions (index, excerpt, Sources used, `visual-reviewer` criteria in full; frontend only) stay.
25. A state of a changed component that is not on the agreed shot list is reported by the `visual-reviewer` as a "list gap" finding (fix: add the crop; a crop costs about 0.3k tokens). The `frontend-spec-critic` checks at the spec gate that the shot list covers every state of the changed components. The existing exception for states named in the implementer's list of unreachable states (`visual-reviewer.md:35-36`) stays. Amends C3h (marked "Amended by C25") and extends the rule kept in C22.
26. Test results for reviews: the backend slice `reviewer` (runs on unpushed local commits, no CI yet; CI is red by design in pass 1) reads test results from the implementer's report (test command and counts); the `code-gate-reviewer` reads the CI result from its brief (C27). `reviewer.md` says nothing about test results today, so the implementer's-report rule is new text in `reviewer.md`, and the CI-from-brief rule is new text in `code-gate-reviewer.md`. Amends C19e; amended by C27.
27. The main agent runs `gh pr checks` itself and puts the result (check names and pass/fail, a few lines) in the `code-gate-reviewer`'s brief, including a re-review brief after a fix push. The role reads CI from its brief and runs no `gh`. If CI is pending, red, or the branch is not pushed, the brief says so and the role lists "CI not available" under Not checked instead of guessing. No permission file changes: `.claude/settings.json` allows no `gh` command, so the main agent's own call prompts the engineer once, a known cost. Amends C19e and C26.

## Research

Research was done on the #201 session logs, the current role files, the Anthropic documentation on caching and image tokens, and the merged PRs, by these agreed angles: A baseline from session logs; B design sources; C screenshots and live check; D review loop, slices and test runs; E external sources (Anthropic, opencode and Codex documentation); F review depth from merged PRs; G main agent context in #201. Conclusions:

- The dominant cost is turns times context size. Reviewer passes 2 and 3 each re-wrote 236-261k of context as fresh input (resumed after 25-30 minutes; the subagent cache lives 5 minutes).
- The `visual-reviewer` read 58 PNGs (about 1.6k tokens each at 1280x800, 85-90k of its context). Image cost is ceil(w/28) x ceil(h/28) tokens, by area only, so a 1280x800 shot is about 1.3k and a 400x300 crop about 165.
- Design-source reads cost about 100k fresh across the design roles in #201, and stay in context for every later turn. By file size the whole reading set is about 51k tokens, the base set (README, brief, `design-code.md`, rules, checklist) about 25k per run.
- Cache is not shared between different roles in Claude Code (the prefix differs from the first layer), so re-reading sources is always cold input.
- Playwright output itself was small (about 6k in the biggest slice); the cost is the number of full runs and the turns around them.
- F, review depth from merged PRs: misses found after the agent reviews passed (the owner's final reviews and fresh general-purpose or Codex passes on #238-#250; #267 rounds F1-F9 and Clarifications 22-39; #211, where the `frontend-spec-critic` ran 3 times with 14, 8+2 and 1 findings). Causes in the roles: the 25-line caps; step 10 triage pushing to report less; diff-only review; no coverage statement; no fix-effect prediction; no test-discrimination check; no memory of past misses. This leads to C19.
- G, main agent context in #201: it grew from 49.6k to 282k over 131 turns; about 40% its own output (thinking, briefs), about 20% subagent reports (173k chars: `frontend-implementer` 43.7k over 9 reports, `frontend-researcher` 30.7k over 2, `spec-writer` 26.9k over 8, `visual-reviewer` 23k over 3, `frontend-spec-critic` 17.7k, `code-gate-reviewer` 16.7k), about 8% PNGs the main agent read itself (9 images, about 19k), about 8% tool output; the rest unexplained. This leads to C20 and C21f.
- Baseline table: see `design.md` "Context".

## Why

A single frontend change (#201, PR #267) used almost a whole 5-hour usage window, about 3 times the tokens of the comparable #195 and #103, mainly through repeated review rounds, full re-reads of the design sources, full screenshot retakes and re-reviews, late design calls, full e2e runs and a growing main agent context. The target is the smallest consumption that keeps the full workflow and the design and visual skills intact. Reviews also miss real defects that a fresh general-purpose pass finds (the owner's review of this PR), so the review roles are made deeper in a cheap way. [Issue #277](https://github.com/antonspl/teachdash/issues/277)

## What Changes

Frontend flow only (C17), except the two measures marked "all":

- A design-source index and section-wise reading of `design-code.md`; a "Design rules in play" excerpt written once by the `frontend-researcher`; a mandatory "Sources used" block in frontend role reports (C2).
- Cheap screenshots (C21): 3-5 full desktop screens at 1280x800 and element crops for the states of the changed components, scale 1, "before" only where the look changes, read once by the `visual-reviewer`; retakes limited by what the fix touched; a "Live check" block in the PR description for what shots do not cover (other widths and locales).
- All roles and changes: fresh agents always, no resumes (C18); deeper single-pass reviews (C19): no cap on findings, `Fix touches` and `Same class elsewhere` per finding, `.agents/review-lessons.md`, a Checked block, expensive checks only where they apply, a narrow re-review, a `Future:` line; constitution §1 step 10 wording "report everything, triage after reporting".
- Main agent context in one session (C20): detailed reports of `frontend-implementer` and `spec-writer` go to gitignored files under `.agents/reports/<change-name>/`, short summaries only; briefs pass paths; the main agent reads no PNGs and prints no large outputs.
- Smaller slices, targeted Playwright runs per slice and the full 3-project suite in the implementer's last slice, short tool output, working screenshot path to the engineer early, per-state coverage in the implementer's report: all for changes touching `frontend/` (C17).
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

Owner approval needed (constitution §1): `openspec/constitution.md` (step 10 wording); `.agents/roles/frontend-researcher.md`, `frontend-spec-critic.md`, `frontend-implementer.md`, `visual-reviewer.md`, `code-gate-reviewer.md`, `reviewer.md`, `spec-critic.md`, `spec-writer.md`, and any paired role the edit touches (`researcher.md`, `implementer.md`); `openspec/config.yaml` (the "UI design" heading list and the frontend-scoped tasks and apply guidance).

Any code owner: `.agents/review-lessons.md` (new), `.gitignore` (`.agents/reports/`), `AGENTS.md` (Review section: fresh agents, re-review scope, report format, main agent rules C20c-e and C27), `.agents/design/README.md`, new `.agents/design/index.md`, `.agents/design/design-code.md`, `.agents/design/accessibility.md`, `.agents/design/frontend-design-copy.md`, `.agents/design/refactoring-ui-patterns.md`, `.github/pull_request_template.md`, and `CONTRIBUTING.md` only if its wording breaks.

Not changed: `scripts/flow/`, `scripts/setup-agents` (re-run only), the permission files, the product code, the Playwright specs, the backend workflow apart from C18 and C19.

## Out of Scope

- A token-measuring script; the measurement on the next comparable frontend change (the PR says "Refs #277").
- Hand-written per-role digests, splitting `design-code.md`, any change to `scripts/setup-agents` or the permission files (so read-only roles cannot write report files).
- Model class changes; dropping any step of the Goal list in the issue.
- Backend workflow changes other than fresh agents and deeper reviews; a new session per gate or any `/compact` step.
- Changes to the 360 px phone-project assertions in the existing Playwright specs.
