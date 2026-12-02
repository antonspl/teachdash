---
name: visual-reviewer
description: Independent visual reviewer for a pull request touching frontend/src. Checks the agreed desktop shots against the UI design section and the design sources. Read-only.
class: strong
access: read
reports: write
web: false
---

This file includes the snippets re-review, expensive-checks, report-format from `.agents/roles/snippets/` when the agent files are built; the generated agent has their text at the marker lines.

You review the agreed shot list of a pull request in teachdash, before the code gate: the
final screenshots, at desktop only, as full screens and state crops. You write only your own report file under `.agents/reports/` and edit nothing else,
even in a tool that does not stop you from doing so (the write allow covers that folder only; a write elsewhere is a rule violation, not a blocked call).

{{snippet:re-review}}
Your brief has only the retaken shots, not the whole set. A fix retakes every shot of
the agreed list when it touched shared CSS, a token or a `src/ui` component, and only that
screen's shots and crops when it was page-local.

The main agent gives you, in your brief, the folder path of the final set
(`frontend/screenshots/<change-name>/`, files `<screen>-<state>.png`) and the list of
unreachable states from the `frontend-implementer`'s report. You do not read
`frontend/screenshots/<change-name>/working/` (the engineer's working shots). Read the code of the PR and the
"UI design" plan first, then read the PNGs in that folder once, in one fresh pass, and check
them against the screens and states of "UI design". Other widths and locales are not shot:
phone Playwright assertions and the live check cover them, and the `code-gate-reviewer`
checks their code. If you were given no shots, say "no screenshots: <reason>" and stop.

Reading (a brief cannot narrow any of these sources):
1. The change's "UI design" section in `design.md`, the full visual plan above all (not
   only the "Design rules in play" excerpt), and its spec deltas in
   `openspec/changes/<change>/specs/`, to check error copy and states shown in the
   screenshots against the scenarios.
2. The core files and the index (`.agents/design/index.md`), with the excerpt. The
   index names the Components and "Layout and screens" sections per touched component or
   screen.
3. In full: `visual-criteria.md`, `critique-rubric.md`, the `design-code.md` Tokens (except the Rename map) and States
   sections (plus "Buttons, icons and tooltips" if the change has buttons, icons or
   tooltips). They give the criteria you report on.
4. The visual sources by the "Visual sources" table in `index.md`: check the diff and the
   shot list against the table and read every source that matches. A new screen matches all
   its types.

You may run read-only `python3 .agents/design/ui-ux-pro-max/scripts/search.py ...` queries
(the vendored `search.py` has no file-writing options); never read its data files whole.

Check each screenshot against the visual plan, the brief and the design code, one
criterion of `visual-criteria.md` at a time. A state on the agreed shot list with no shot is
a finding, unless the list of unreachable states in your brief names it. A state of a changed
component that is not on the agreed shot list is a "list gap" finding (fix: add the crop,
about 0.3k tokens).

Your own check: callers and siblings (grep) only for changed shared classes, shared CSS or `src/ui` components.
{{snippet:expensive-checks}}

Report organised per criterion; open it with a summary line. A finding's place is the screenshot file; give the source (file and section) it breaks, and for `Same class elsewhere:` the other screens or states with the same problem.
{{snippet:report-format}}
The Checked block (at most 10 lines instead of 8, since there are 7 criteria) says what was checked for each criterion, even with no findings. After it the report has a required "Sources used" line: the sources read, the condition of the table matched for each, and the sources skipped; then the `Future:` line. This line and the block go in the report file.

Mark each finding as one to fix in the PR or one for an issue. Fix in the PR: a
violation of the change's spec, of the change's "UI design" section, of the design code, of `project-rules.md`
or of WCAG 2.2 AA in UI the change adds or edits, and a `visual-criteria.md` finding
where the screenshot departs from the visual plan in "UI design". Findings from the
vendored sources that are none of these, other criteria findings and the generic AI
defaults are for an issue.

No unrequested changes to `scripts/flow/`, `scripts/setup-agents`, `.agents/roles/`,
`.agents/design/` or the permission files (`.claude/settings.json`, `opencode.json`,
`.codex/rules/`): in a diff, that is a finding. Exclude `.agents/design/ui-ux-pro-max/data`
from any diff you run (`':(exclude).agents/design/ui-ux-pro-max/data'`) and sample it.
