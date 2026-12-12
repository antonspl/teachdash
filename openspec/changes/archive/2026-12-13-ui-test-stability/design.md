# Design

## Context

Eight maintenance items from issue #569 (see proposal.md, Why). The decisions are in the proposal's Clarifications (D1-D12); this file describes how they are built. Line numbers are at main 69daee07 and may shift; the implementer finds each site by its scenario ID. Constitution §2: approved tests keep their meaning (same IDs, same assertions). Most edits add a wait or a fixture answer before an assertion; input actions change only in two places, the re-fill of item 2 and the `tabKey` presses of item 5 (proposal, What Changes). §7: one new dev dependency, with its reason below.

**Scope guard (D9).** This is a tooling change with `skip_specs: true` only while every fix stays in test files, e2e helpers, tsconfig files, the dev dependency and `.gitignore`. A fix that needs production code in `frontend/src` stops that item and re-opens the decision (the change would need spec deltas and is no longer a tooling change). The main agent decides; the implementer does not work around it.

## Goals / Non-Goals

Goals: make the listed flakes deterministic without changing what each scenario proves; un-skip the Tab tests that work with the right key; stop browser code from type-checking against Node; keep tsbuildinfo out of git.
Non-goals: product or UI change (focus never passing through `<body>` is #561); the eight other Tab skips (#622); publicFrame R43-S6 (#623); the full-suite Vitest flakes (#624); the three local `tabKey` copies; `ci.yml` and Docker files; longer timeouts or retries as a fix.

## Decisions

### Item 1, PasswordHints R14-S9 (D1)

Already fixed by 1d332cdc (PR #311): `PasswordHints.test.tsx:320-326` waits for `/languages` before `callsBefore`; page load sends exactly `/api/me` and `/api/languages`. Zero lines. Proof only: 30 of 30 runs alone.

### Item 2, the lost fill on phone-safari (D2)

- **Probe first.** A temporary instrumented copy of the fill (test side only, not committed) logs `beforeinput`, `input` (with `isTrusted`), focus and value changes of the field around the `fill()`, at the R36-S10, R29-S6 and R30-S6 sites. Its listeners sit at document level and log, for each event, the target's `isConnected` and its element identity (a tag the probe gives each field element), so a replaced field shows as a new element. It runs 600 runs on `--project=phone-safari` and does not stop at the first catch: every loss caught in the 600 runs is classified. Losses were seen in 3 contexts at research (clarify.md, Angle B): set-password after load (R36-S10, `setPasswordOnLinkPage`), login after load (R29-S6, `fillLoginForm`) and the create dialog with no page load before the fill (R29-S6, `russianFit.spec.ts` near :994-996).
- **Reading the probe.** No trusted `input` event for the lost fill means WebKit or Playwright never delivered the text: a delivery problem, outcome (i). Outcome (ii), an app-caused loss, is any of: a trusted `input` event carrying the value, followed by the value becoming "" while the field is still connected (the app reset typed input); a remount (the field that got the trusted `input` is disconnected and a new, empty field takes its place); focus moved off the field by the page before the text arrived (the focus log). Any (ii)-class loss stops the item (D2 (ii)): no re-fill, its own issue after a search, `skip_specs` re-checked. Outcome (i) needs every caught loss to be of class (i). Nothing caught in 600 runs: outcome (iii), the helper is applied and "Decisions to check" says the mechanism is unproven.
- **Helper (outcomes i and iii).** `fillChecked(locator, value)` in `frontend/e2e/accounts.ts`: inside `expect(async () => { await locator.fill(value); await expect(locator).toHaveValue(value, { timeout: 1000 }) }).toPass({ timeout: 10_000 })`. `toPass` is bounded at 10 s (with no timeout it retries until the test timeout). Each re-fill (each attempt after the first) is recorded as a test annotation (`test.info().annotations`, naming the field), so the report shows it, and is also written as one stdout line (`console.log`) of the form `[fillChecked] re-fill: <project> | <test title> | <field>`, with the project and the test title taken from `test.info()` (`test.info().project.name`, `test.info().title`); the fixed prefix `[fillChecked] re-fill:` is what a grep matches. The line names its own test because the list reporter writes stdout as it arrives, not under its test, and the lines of parallel tests interleave. The stdout line is what CI shows: the list reporter prints test stdout but not annotations, and `ci.yml` uploads `playwright-report/` only on failure, so on a green run the annotation cannot be seen. No CI file change. Nothing is re-filled silently (D12). Used only at: `fillLoginForm` (`accounts.ts`, both fields; today it checks `toHaveValue` once and never re-fills), `setPasswordOnLinkPage` in `auth.spec.ts` (both fields), the set-password fills in `fieldStates.spec.ts` (near :122, :125, :126), and the R29-S6 fills in `russianFit.spec.ts` (near :891, :894, :928, :931, :934, :993, :996). No other fill changes. Why not all ~100 fills or CI retries: the named sites are where the loss was seen; a suite-wide change or retries would hide unrelated failures.
- **Reach.** The named sites reach far beyond the three flaky tests: `fillLoginForm` is the path of every UI login (`loginInUi`, `loginAsAdminInUi`, `createTeacherAndLoginInUi`; about 30 e2e files), and `setPasswordOnLinkPage` is used by several auth tests. Under (i) or (iii) a lost login fill is re-filled across the whole suite; this is why the re-fill is bounded and recorded (annotation and stdout line), and "Proofs" counts the re-fills: locally from the stdout lines or `--reporter=json`, on CI by a grep of the dispatch job log for `[fillChecked] re-fill:`. No canary test keeps a single unchecked fill (D12).
- **Comment.** The docblock of `fillLoginForm` (`e2e/accounts.ts:124-127`) gives the disproved hydration cause; it is rewritten to the real one (a fill on phone-safari is sometimes lost, so each value is checked and re-filled).
- **Why a re-fill is allowed here and nowhere else.** A re-fill hides a wiped form if the app causes it (frontend-researcher-1 R3, `critique-rubric.md#5. Error prevention` "no wiped form"); the probe rules that out first.

### Item 3, sessionEnded fixture (D4)

In `frontend/src/auth/sessionEnded.test.tsx`, next to the model line `if (url === '/api/student/courses') return Promise.resolve(Response.json([]))` (:58-59), add the same-style line for the exact URL `/api/teacher/courses?page=0&size=100` returning `{ items: [], total: 0 }`. Without it the teacher courses request gets the 401 fallthrough and `client.ts` ends the session. No assertion or scenario change.

### Item 4, `waitForFocus` (D5)

- New `frontend/src/test-focus.ts` exports `waitForFocus(target)` (an `Element`, or a function returning the element). It waits with RTL `waitFor` and its default timeout (1000 ms), nothing longer, until `document.activeElement` is that exact element. It refuses `document.body` as a target (throws), because a wait for `<body>` would pass during the passing state.
- Each call goes after the existing "dialog is gone" wait and before the existing focus assertion, which stays unchanged. At `CourseStudents.test.tsx` :1229 there is code between the two (`late.release(...)` and a 20 ms sleep before the assertion at :1233): the call goes right after :1229, before `late.release`, so a focus steal by the late failure that returns within the wait cannot pass.
- The 15 places in 12 tests (from clarify.md, Angle A; the line is the "dialog is gone" wait or the focus assertion):
  - `pages/CoursesPage.test.tsx` :373 to :384 (R2-S2), :664
  - `pages/StudentsPage.test.tsx` :809 to :822 (R2-S1), :1076
  - `frame.test.tsx` :928
  - `pages/AdminTeachersPage.test.tsx` :585, :957, :1410
  - `pages/CourseStudents.test.tsx` :434, :438, :1082, :1171, :1176, :1184, :1229
- Only CoursesPage R2-S2 and StudentsPage R2-S1 can flake today (they close after a request answers, so the `Dialog.tsx` effect cleanup that hands focus back runs later); the others close through `fireEvent` inside `act`. The helper goes in all 15 so the pattern is one.
- Stay as they are: the local `focusIs` in `PartDialogs.test.tsx`, the PR #321 inline wait in CoursesPage R3-S2, and the AdminTeachersPage tests that expect `body` (near :944, :1455, :3012, :3447, :3453), which keep their immediate checks.
- **Focus rule (D9, frontend-researcher DQ1 A).** The sources set where focus ends ("never `<body>`", `design-code.md#Accessibility`; spec web-content-structure R12) and say nothing about the moment between two renders. The helper checks the end state with a bounded wait; `Dialog.tsx` is not changed. Why not a "focus is not `<body>`" check or a long timeout: either would pass a regression where focus lands on the wrong control or arrives only after an unrelated later answer (frontend-researcher-1 R1).

### Item 5, the Tab skips (D3)

- One shared `tabKey(browserName)` helper (`'Alt+Tab'` for WebKit on macOS, else `'Tab'`, as the existing local copies do) in a shared e2e helper file (the implementer picks which of the existing shared helper files; it reads `process.platform`). Used in `courses.spec.ts` and `lessons.spec.ts` in place of the plain `Tab` presses of the un-skipped tests.
- The 3 skips removed: `[web-content-structure/R4-S3]` (`courses.spec.ts` near :394), the skip-link test (`courses.spec.ts` near :495), `[web-content-structure/R8-S3]` (`lessons.spec.ts` near :383). No assertion changes.
- Linux evidence for plain Tab: `e2e/students.spec.ts:176` presses Alt+Tab only on darwin (`process.platform === 'darwin'`) and plain Tab elsewhere, and that test runs unskipped on phone-safari in main CI (pushes to main run all 3 projects; `ci.yml` limits only pull requests to desktop-chromium). This lowers the risk that the un-skipped tests fail on Linux but does not remove it: the local phone-safari proof is macOS only.
- The code phase does not run `gh workflow run` (D11). The dispatch of `ci.yml` on the final head is a step for people before the final review. A Tab test that fails on Linux in that run gets its skip back, with the true reason in the comment above it (plain Tab moves no focus in WebKit on macOS; not `useRefocusAfterError`), as a final-review fix; the conditional live-check item for that test in "UI design" then applies.
- Not touched: the local copies in `items.spec.ts`, `partsPhone.spec.ts`, `itemsPhone.spec.ts`, and the eight other skips (#622).

### Item 6, `@types/node` and the tsconfig split (D6)

- `tsconfig.base.json`: today's compiler options without `types`.
- `tsconfig.app.json`: `src` without the test files (`*.test.ts`, `*.test.tsx`) and `test-setup.ts`; `types: ["vite/client"]`. Browser code importing `node:fs` now fails here.
- `tsconfig.test.json`: the test files and `test-setup.ts`; `types: ["vite/client", "node"]`.
- `tsconfig.node.json`: `e2e`, `vite.config.ts`, `playwright.config.ts`; `types: ["vite/client", "node"]`.
- Why three and not the issue's two: 8 unit-test files in `src/` import `node:*` (Button, SearchField, icons, tokens, AdminTeachersPage, StudentCoursePage, CabinetPage, cssRules tests); with one `src` config they would put Node types back into browser code.
- Root `tsconfig.json` stays for editors in the solution style: `"files": []` plus `references` to `tsconfig.app.json`, `tsconfig.test.json` and `tsconfig.node.json`; no `composite`, no `tsc -b`, no tsbuildinfo written. TypeScript reports TS6306 (referenced project without `composite`) only when the referencing config has inputs, and this one has none. Not a plain root config: one with `node` types would make editors type browser code against Node, so the hole would stay open in the editor (the build would still catch it). Today's `include` also lists `eslint.config.js`; without `allowJs` tsc does not check it, so none of the three configs needs it.
- `package.json` `build`: three `tsc -p` calls (app, test, node) then `vite build`. CI (`npm run build`) and the Docker build (`frontend/Dockerfile` copies `frontend/` after `npm ci` and runs `npm run build`) pick it up unchanged; no CI or Docker file change. `frontend/Dockerfile.dockerignore:9` leaves out `frontend/e2e`, so in Docker `tsc -p tsconfig.node.json` checks only `vite.config.ts` and `playwright.config.ts`; this works (TypeScript fails only when a config has no inputs at all). No task builds the image itself; CI's e2e job (`docker compose up --build`) is the only check. If the Docker build fails on the new script, that item stops and goes back to the main agent (D6 says no Docker change).
- Removed: `src/node-shims.d.ts`; the local `declare const process` lines in the 9 e2e files (`accounts.ts`, `adminTeachers.spec.ts`, `contentRender.spec.ts`, `focusRing.spec.ts`, `items.spec.ts`, `itemsPhone.spec.ts`, `partsPhone.spec.ts`, `students.spec.ts`, `studentsJoinLink.spec.ts`) and in `playwright.config.ts`, with the comment line above each that only explains it: "@types/node is not installed; ..." (`accounts.ts`, `playwright.config.ts`) and "Playwright runs this test in Node. This is the only Node API it needs." (`partsPhone.spec.ts`, `items.spec.ts`, `focusRing.spec.ts`, `contentRender.spec.ts`, `itemsPhone.spec.ts`). The other 4 `declare` sites have no comment.
- The one error real types expose, `e2e/fixtures/mountContent.ts:152` (TS2322, `string | Uint8Array` against `string | Buffer` in `route.fulfill({ body })`), gets a one-line type fix with no runtime change.

#### Dependencies

New dev dependency, accepted by the main agent on the engineer's delegation (stop-list decision: new dependency).

| Dependency | Reason |
| --- | --- |
| `@types/node` (dev only) | Official Node type definitions (DefinitelyTyped), the standard replacement for the hand-written `src/node-shims.d.ts`. It types `node:fs`, `node:path`, `node:child_process`, `node:os`, `process` and `import.meta.dirname` in unit tests, e2e and the Vite and Playwright configs, scoped to the test and node configs only, so browser code cannot import Node modules. Pinned exactly like the other dev dependencies; the version is taken from the registry at install time and must match the Node major 26 (`.nvmrc`, `engines`, Dockerfile): 26.6.12 at research time; otherwise the latest patch of the matching major, logged in the PR. It pulls in one package, `undici-types` (types only). Nothing reaches the bundle. |

### Item 7, `*.tsbuildinfo` (D7)

One line `*.tsbuildinfo` in the root `.gitignore`. No tsbuildinfo is tracked or written today (`tsc --noEmit`, and the new build uses `tsc -p` without `-b`); the entry stops a repeat of the file removed in c4d8bc9b (the issue's 962ad46 does not exist here).

### Item 8, PartDialogs R12-S8 and LessonPage R9-S1 (D8)

- `[web-content-structure/R12-S8]` (`PartDialogs.test.tsx:1223`, check at :1243): the alert can commit in the same render as the delete, before LessonPage's passive effect moves focus to the "Quiz" head (`LessonPage.tsx` :949-953). One `waitForFocus(head('Quiz'))` (item 4) before the unchanged `expect(focused()).toBe(head('Quiz'))`. Focus is still chosen on the local list (the spec's words); the bounded wait keeps a "focus after the reload answers" regression red.
- `[web-content-structure/R9-S1]` (`LessonPage.test.tsx:220`): the wait on the course page's h1 (:224) can pass before CoursePage sent its course and lessons requests; the fixture swap (:227-232) then routes them to held routes and "Greetings" never appears. One line `await screen.findByRole('link', { name: 'Greetings' })` after :224, before the swap.

### Proofs (tooling change)

No Red step and no tests gate. Each task in tasks.md names its proof; the proofs go to the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`). Honest limits, each written in its task and in "Proofs":

- Item 1: no before-rate (the flake was fixed by 1d332cdc before research), so 30 of 30 shows only that the fix holds.
- Item 2: at the observed rates (1/70 to 1/300), 100 of 100 per test passes with no fix 24-72% of the time; the evidence is the number of re-fills the helper recorded, per test and field (the `[fillChecked] re-fill: <project> | <test title> | <field>` stdout lines, counted by the line's own fields, or the annotations through `--reporter=json`), zero re-fills means the run showed nothing. The `--grep` matches 5 tests (R29-S6 and R30-S6 have 2 each, R36-S10 1).
- Item 4: the places never failed locally, so their repeats show no regression and the reasoning (effect cleanup after a request-driven close) is the argument.
- Item 5: the phone-safari proof is local and macOS only (Alt+Tab); Linux plain Tab rests on the `students.spec.ts:176` evidence (item 5).
- Item 8, R12-S8: never failed locally (inferred from reading, not run), so its 20 of 20 shows no regression only.
- Phone projects in general: the phone-project proof is local-only (macOS); local WebKit differs from CI WebKit. The code phase does not attempt `gh workflow run`, so no prompt is raised (D11). The dispatch of `ci.yml` on the final head (all 3 projects on Linux; pull requests run only desktop-chromium) is a step for people before the final review, listed in "Proofs", in "Decisions to check" and in the gate return. In that run people grep the e2e job log for `[fillChecked] re-fill:` to count the re-fills on Linux; a green run shows only a pass, and the Playwright report is uploaded only on failure.

## UI design

UI design: none, tests and tooling only; no rendered UI change (no screen, state, token or copy is touched).

no screenshots: tests and tooling only; no screen, component, token, copy or visible state changes (frontend/src edits are test files and a type-only declaration file)

No live-check items for the change itself: nothing rendered changes. One conditional item per Tab test that may regain its skip; each applies only if that test gets its skip back after the Linux dispatch run (item 5). The first is carried from `frontend-researcher-1.md` "Live-check items" as given:

- Only if `[web-content-structure/R4-S3]` (`courses.spec.ts`) gets its skip back: `/teacher`, teacher account, en, iPhone Safari (device or Simulator) with a hardware keyboard and VoiceOver. Steps: Tab from the top, then open "Add course" and a row's "Rename" with Enter, then press Escape. Expected: the skip link comes first, Tab stays inside the open dialog, and focus returns to the opener. Reason: mobile WebKit Tab emulation skips the e2e case; R32-S2 covers the focus return only.
- Only if `[web-content-structure/R8-S3]` (`lessons.spec.ts`) gets its skip back: `/teacher/courses/<id>`, teacher account with a course that has lessons, en, iPhone Safari (device or Simulator) with a hardware keyboard and VoiceOver. Steps: Tab from the top through the lessons table, then open "Add lesson", a row's "Rename" and "Delete" with Enter, Tab inside each dialog, then press Escape. Expected: keyboard order: the skip link comes first, "Add lesson" comes before the rows, and each row gives its title link and then its buttons; Tab stays inside the open dialog; Escape closes it and focus returns to the opener. Reason: mobile WebKit Tab emulation skips the e2e case.
- Only if the skip-link test "The skip link moves focus to the main area without outlining it" (`courses.spec.ts`) gets its skip back: `/teacher`, teacher account, en, iPhone Safari (device or Simulator) with a hardware keyboard. Steps: after the page loads, press Tab once, then Enter. Expected: Tab focuses "Skip to main content" first; Enter moves focus to the main area, and no outline is drawn on it. Reason: mobile WebKit Tab emulation skips the e2e case.

No visual plan. For `UI design: none` there is no "Design rules in play" excerpt (frontend-researcher role; the researcher's quotes in `.agents/reports/ui-test-stability/frontend-researcher-1.md` "Design rules in play" are for the implementer and the code-gate-reviewer when they check that the helpers do not weaken an assertion). The focus helper conditions from that report are in item 4 above: wait for the exact expected element; default `waitFor` timeout, no longer; refuse `<body>` as a target (the `<body>` assertions stay synchronous); run after the existing "dialog is gone" wait. Valid for this change only; on a conflict `design-code.md` wins.

## Risks / Trade-offs

- [A re-fill hides a product bug that wipes typed input] → The probe runs first and classifies every caught loss; outcome (ii) (reset, remount or focus moved by the page) stops the item with no re-fill.
- [The re-fill in `fillLoginForm` acts on every UI login, about 30 e2e files] → `toPass` bounded at 10 s, each re-fill recorded as a test annotation and a stdout line, and counted in "Proofs" (D12).
- [The probe catches nothing (rates 1/70 to 1/300)] → Outcome (iii): the helper is applied and the unproven mechanism is listed in "Decisions to check".
- [A focus wait weakens an assertion] → Exact element, default 1000 ms timeout, `<body>` refused, assertion unchanged; the code-gate-reviewer checks the diff for unchanged assertions.
- [Local repeats cannot prove the item 4 places, which never failed locally] → Said openly in "Proofs"; the argument is the effect cleanup after a request-driven close.
- [An un-skipped Tab test fails on Linux; PR CI runs only desktop-chromium, so the code phase cannot see it] → `students.spec.ts:176` already presses plain Tab unskipped on Linux phone-safari; people run the `ci.yml` dispatch on the final head before the final review, and a failing test gets its skip back with the true reason as a final-review fix (D11).
- [The new `build` script is slower: three `tsc -p` runs instead of one] → Each covers a third of the files; no tsbuildinfo, so nothing to cache or ignore beyond item 7.
- [`@types/node` of a newer major than the runtime types APIs Node 26 lacks] → Pinned to the Node 26 major.

## Migration Plan

No migration, no backend, no production code. Revert the commits to restore the old tests, the shim and the single tsconfig; remove `@types/node` from `package.json` and the lock file.
