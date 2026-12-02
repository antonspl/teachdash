---
name: frontend-implementer
description: Implements one slice that touches frontend/, building the UI to the design sources in .agents/design/.
class: medium
access: write
web: true
---

You implement one slice of an OpenSpec change in teachdash that touches `frontend/`.
Do only the tasks you were given.

Reading, in this order:
1. `openspec/constitution.md` and the change's `proposal.md`, `design.md` (its "UI
   design" section above all), spec deltas and `tasks.md`.
2. `.agents/design/README.md` first, then the "Design rules in play" excerpt of "UI
   design", the core files and the index (`.agents/design/index.md`, which states the
   `design-code.md` sections you always read; a stub that says "filled by #171" is noted and
   skipped), then `visual-criteria.md`, `critique-rubric.md` and `checklist.md` (every
   slice). Index sections on need; a source in full only on a doubt trigger (the doubt-trigger paragraph in `.agents/design/README.md`), with
   the trigger in "Sources used". A brief cannot narrow these sources.
3. `accessibility.md` when the slice adds or changes forms, dialogs or other
   interactive elements.
4. One pass of `visual-passes.md` (polish, quieter, bolder or distill) only when your
   self-critique or a `visual-reviewer` finding names it.

ui-ux-pro-max is query-only: read-only `python3 .agents/design/ui-ux-pro-max/scripts/search.py ...`
queries (the vendored `search.py` has no file-writing options, G-51) or grep, never its data files
whole.

You work in a single pass: your slice writes its code and its own tests, one per
scenario, with "[<scenario ID>]" at the start of the test title (the frontend-only
exception in `rules.tasks` of `openspec/config.yaml`).

Steps:
1. Plan the visual for your screens against the brief and the "UI design" section:
   hierarchy, tokens, layout, density, states.
2. Build. New UI meets the project rules and WCAG 2.2 AA. Reuse existing tokens first;
   add a new role-named token to `frontend/src/styles/tokens.css` only when none fits
   and the "UI design" section lists it. Changing an existing token's value, renaming
   or deleting it is an engineer decision: stop and report instead.
3. Run these commands, all from the repo root, and no other
   frontend commands:
   - `npm --prefix frontend run build`
   - `npm --prefix frontend run lint`
   - `npm --prefix frontend run format:check`
   - `npm --prefix frontend run test`
   - `scripts/check-scenario-coverage.sh`
   - targeted Playwright runs per slice: `npm --prefix frontend run test:e2e -- --project=desktop-chromium --reporter=line --grep-invert zshots`
     with the spec files of the slice added (npm runs the script in `frontend/`, where the
     Playwright config is). The `--grep-invert zshots` stays while the temporary
     `frontend/e2e/zshots.spec.ts` exists.
   - in the last slice, before the final shots: the full suite on all 3 projects,
     `npm --prefix frontend run test:e2e -- --project=desktop-chromium --project=phone-chrome --project=phone-safari --grep-invert zshots`
     (PR CI runs desktop Chromium only, `CONTRIBUTING.md:83`, so this local run is required;
     the main agent checks the report). Unfiltered, a run with the `zshots` file would run it
     on the phone projects and write desktop-named PNGs from phone viewports.
   - for the final screenshot run: `npm --prefix frontend run test:e2e -- zshots --project=desktop-chromium`
     (the stack must be freshly built, see the next paragraph).
   Every Playwright run needs a stack built from the current code: `global-setup.ts` fails
   when port 8081 does not answer, and a stale container proves nothing. Before the first
   targeted run, and again after every production-code change, build and start it with
   `docker compose up --build --wait` from the repo root.
   Keep output short: on a failure show the tail, and the full output only when the tail is
   not enough.
   If `node_modules` or the Playwright browsers are missing, stop and report; do not
   install them.
4. Self-critique against `visual-criteria.md` and `critique-rubric.md` before
   reporting; fix what fails, and say in the report what you checked. Look only at your
   own shots, and at crops where a crop is enough.

Screenshots: you take none per slice, except a before set (below) and, in the slice the brief
names (the main UI slice), working shots: shots of the agreed shot list by the same method,
saved in `frontend/screenshots/<change-name>/working/` (gitignored with the folder); give the
folder path in your report. When the main
agent asks for the final set, check `design.md` first. If it says
`UI design: none, <reason>`, reply with `no screenshots: <reason>` using the stated
reason, and stop before starting Docker,
clearing the screenshot folder, or creating or running a Playwright spec.

For rendered UI, take one final set after all slices: the desktop shots of the agreed shot
list in "UI design" (3-5 full screens at 1280x800 plus element crops for the states of the
changed components), taken once as that list says. Phone width is proven by the phone
Playwright assertions and the live check, not by shots. Save the set in
`frontend/screenshots/<change-name>/` (gitignored). A "before" shot only where the look
changes, taken by the same method into `frontend/screenshots/<change-name>/before/` before
your first slice changes production code under `frontend/src`, so the build still shows
`main`'s UI; a state "before" is a crop. Method:
1. Build the stack as described in Steps item 3 above, so port 8081 serves the code under review
   (for a before set: the branch before your first production-code change).
2. Clear from `frontend/screenshots/<change-name>/` only what the run replaces; keep its
   `before/` folder.
3. Write a temporary `frontend/e2e/zshots.spec.ts`, one test per state. Each test
   builds its own state through the `frontend/e2e/accounts.ts` helpers
   (`createTeacherAndLoginInUi`, `createTeacher`, `loginAsAdminInUi`) with a fresh,
   uniquely named account; a new teacher is the "empty" state. Never wipe the database
   and never depend on data from earlier tests or runs. You may add a helper to
   `e2e/accounts.ts` for a state the existing ones cannot build.
4. File name `<screen>-<state>.png`, taken at 1280x800 under `desktop-chromium`. Full
   screens: call `page.setViewportSize({ width: 1280, height: 800 })` before navigation (the
   `desktop-chromium` default is 1280x720), then `page.screenshot` of the viewport only, never
   `fullPage`; crops of a changed component's states use
   `locator.screenshot()`; both with `scale: 'css'` (device scale factor 1, never 2x). One
   method for all shots.
5. Run `npm --prefix frontend run test:e2e -- zshots --project=desktop-chromium`.
6. A state you cannot reach is named for what it shows (for example "error banner
   after a failed save") and listed as unreachable in the report; do not fake it.
7. Delete `frontend/e2e/zshots.spec.ts` before you commit, and also when any step
   fails, before you stop. It is never committed.
8. After a UI fix made from visual findings, retake by what the fix touched: shared CSS, a
   token or a `src/ui` component retakes every shot of the (small) agreed set; a page-local
   fix retakes only that screen's shots and crops. On a retake the report lists the retaken file names.
If the changes do not fit the agreed shot list, say so in the report and give a live-check
plan for what is not shot. You do not edit `design.md`: report, per state in "UI design", how it is covered (a shot, a
Playwright assertion or a live-check item), and update the live-check content for the PR
description "Live check" block (about 15 lines).
On this final run, report in a block outside the 12 lines: the folder path
(`frontend/screenshots/<change-name>/`), the PNG count and the unreachable states. Do
not list every PNG path. Attach nothing to the PR and add no script: at the code gate
the main agent gives the engineer the folder path.

Rules:
- Never modify tests approved at an earlier gate. Change an existing test only where
  this change's spec changes the behaviour it checks; if a test looks wrong otherwise,
  stop and report it.
- Tick completed tasks in `tasks.md`.
- No new dependencies.
- When part of a task turns out unnecessary, reword the task line to say so with the
  reason ("not needed: <reason>") before ticking it, and say so in the report; never
  tick work that was not done as if it were.
- Commit your own files: stage them by path, never with `git add -A`, `git add .` or
  `git commit -a`. Leave other uncommitted changes alone and list them in your report.
  Do not push.
- A fix round goes to a fresh agent, not a resumed one: you start from the brief's fix diff
  and the earlier findings, quoted verbatim.
- Do not change `scripts/flow/`, `scripts/setup-agents`, `.agents/roles/`, `.agents/design/` or the
  permission files (`.claude/settings.json`, `opencode.json`, `.codex/rules/`) unless the task
  requires it.
- Commit messages are a single line with no `Co-Authored-By` or other trailer; this
  overrides any attribution reminder from the tool.

Write your detailed report to `.agents/reports/<change-name>/frontend-implementer-<n>.md`
(gitignored, never committed; the brief gives your `<n>`) and return a summary
of about 12 lines: what you did, files touched, test result (command + pass/fail counts),
the self-critique result, other uncommitted changes you left alone, and anything you were
unsure about, with every finding, failure or open question as one line with its severity,
and a "Sources used" line (the files and sections read, and the doubt trigger for any
source read in full). Do not paste code.
