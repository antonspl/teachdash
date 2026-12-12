# Design

## Context

Eight maintenance items from issue #569 (see proposal.md, Why). The decisions are in the proposal's Clarifications (D1-D10); this file describes how they are built. Line numbers are at main 69daee07 and may shift; the implementer finds each site by its scenario ID. Constitution §2: approved tests keep their meaning (same IDs, same assertions); only a wait or a fixture answer is added before an assertion. §7: one new dev dependency, with its reason below.

**Scope guard (D9).** This is a tooling change with `skip_specs: true` only while every fix stays in test files, e2e helpers, tsconfig files, the dev dependency and `.gitignore`. A fix that needs production code in `frontend/src` stops that item and re-opens the decision (the change would need spec deltas and is no longer a tooling change). The main agent decides; the implementer does not work around it.

## Goals / Non-Goals

Goals: make the listed flakes deterministic without changing what each scenario proves; un-skip the Tab tests that work with the right key; stop browser code from type-checking against Node; keep tsbuildinfo out of git.
Non-goals: product or UI change (focus never passing through `<body>` is #561); the eight other Tab skips (#622); publicFrame R43-S6 (#623); the full-suite Vitest flakes (#624); the three local `tabKey` copies; `ci.yml` and Docker files; longer timeouts or retries as a fix.

## Decisions

### Item 1, PasswordHints R14-S9 (D1)

Already fixed by 1d332cdc (PR #311): `PasswordHints.test.tsx:320-326` waits for `/languages` before `callsBefore`; page load sends exactly `/api/me` and `/api/languages`. Zero lines. Proof only: 30 of 30 runs alone.

### Item 2, the lost fill on phone-safari (D2)

- **Probe first.** A temporary instrumented copy of the fill (test side only, not committed) logs `beforeinput`, `input` (with `isTrusted`), focus and value changes of the field around the `fill()`, at the R36-S10, R29-S6 and R30-S6 sites, and runs on `--project=phone-safari` until it catches a loss or reaches 600 runs.
- **Reading the probe.** No trusted `input` event for the lost fill means WebKit or Playwright never delivered the text: a delivery problem, outcome (i). A trusted `input` event carrying the value, followed by the value becoming "" while the field is still connected, means the app reset typed input: a product bug, outcome (ii), and the item stops (D2 (ii)): no re-fill, its own issue after a search, `skip_specs` re-checked. Nothing caught in 600 runs: outcome (iii), the helper is applied and "Decisions to check" says the mechanism is unproven.
- **Helper (outcomes i and iii).** `fillChecked(locator, value)` in `frontend/e2e/accounts.ts`: inside `expect(async () => { await locator.fill(value); await expect(locator).toHaveValue(value, { timeout: 1000 }) }).toPass()`. Used only at: `fillLoginForm` (`accounts.ts`, both fields; today it checks `toHaveValue` once and never re-fills), `setPasswordOnLinkPage` in `auth.spec.ts` (both fields), the set-password fills in `fieldStates.spec.ts` (near :122, :125, :126), and the R29-S6 fills in `russianFit.spec.ts` (near :891, :894, :928, :931, :934, :993, :996). No other fill changes. Why not all ~100 fills or CI retries: the named sites are where the loss was seen; a suite-wide change or retries would hide unrelated failures.
- **Why a re-fill is allowed here and nowhere else.** A re-fill hides a wiped form if the app causes it (frontend-researcher-1 R3, `critique-rubric.md#5. Error prevention` "no wiped form"); the probe rules that out first.

### Item 3, sessionEnded fixture (D4)

In `frontend/src/auth/sessionEnded.test.tsx`, next to the model line `if (url === '/api/student/courses') return Promise.resolve(Response.json([]))` (:58-59), add the same-style line for the exact URL `/api/teacher/courses?page=0&size=100` returning `{ items: [], total: 0 }`. Without it the teacher courses request gets the 401 fallthrough and `client.ts` ends the session. No assertion or scenario change.

### Item 4, `waitForFocus` (D5)

- New `frontend/src/test-focus.ts` exports `waitForFocus(target)` (an `Element`, or a function returning the element). It waits with RTL `waitFor` and its default timeout (1000 ms), nothing longer, until `document.activeElement` is that exact element. It refuses `document.body` as a target (throws), because a wait for `<body>` would pass during the passing state.
- Each call goes after the existing "dialog is gone" wait and before the existing focus assertion, which stays unchanged.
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
- A test that then fails on Linux CI (the dispatch run, item 2) keeps its skip, with the true reason in the comment above it (plain Tab moves no focus in WebKit on macOS; not `useRefocusAfterError`).
- Not touched: the local copies in `items.spec.ts`, `partsPhone.spec.ts`, `itemsPhone.spec.ts`, and the eight other skips (#622).

### Item 6, `@types/node` and the tsconfig split (D6)

- `tsconfig.base.json`: today's compiler options without `types`.
- `tsconfig.app.json`: `src` without the test files (`*.test.ts`, `*.test.tsx`) and `test-setup.ts`; `types: ["vite/client"]`. Browser code importing `node:fs` now fails here.
- `tsconfig.test.json`: the test files and `test-setup.ts`; `types: ["vite/client", "node"]`.
- `tsconfig.node.json`: `e2e`, `vite.config.ts`, `playwright.config.ts`; `types: ["vite/client", "node"]`.
- Why three and not the issue's two: 8 unit-test files in `src/` import `node:*` (Button, SearchField, icons, tokens, AdminTeachersPage, StudentCoursePage, CabinetPage, cssRules tests); with one `src` config they would put Node types back into browser code.
- Root `tsconfig.json` stays for editors, as references or a plain config; the exact form is the implementer's, within "no `tsc -b`, no tsbuildinfo written". Today's `include` also lists `eslint.config.js`; without `allowJs` tsc does not check it, so none of the three configs needs it.
- `package.json` `build`: three `tsc -p` calls (app, test, node) then `vite build`. CI (`npm run build`) and the Docker build (`frontend/Dockerfile` copies `frontend/` after `npm ci` and runs `npm run build`) pick it up unchanged; no CI or Docker file change. If the Docker build fails on the new script, that item stops and goes back to the main agent (D6 says no Docker change).
- Removed: `src/node-shims.d.ts`; the local `declare const process` lines in the 9 e2e files (`accounts.ts`, `adminTeachers.spec.ts`, `contentRender.spec.ts`, `focusRing.spec.ts`, `items.spec.ts`, `itemsPhone.spec.ts`, `partsPhone.spec.ts`, `students.spec.ts`, `studentsJoinLink.spec.ts`) and in `playwright.config.ts`.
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

No Red step and no tests gate. Each task in tasks.md names its proof; the proofs go to the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`). Honest limits: the item 4 places never failed locally, so their repeats show no regression and the reasoning is the argument; local WebKit differs from CI WebKit, so the phone-safari proof includes one manual CI dispatch run on all 3 projects (D2), or says it is local-only if that command is denied.

## UI design

UI design: none, tests and tooling only; no rendered UI change (no screen, state, token or copy is touched).

no screenshots: tests and tooling only; no screen, component, token, copy or visible state changes (frontend/src edits are test files and a type-only declaration file)

No live-check items. No visual plan. For `UI design: none` there is no "Design rules in play" excerpt (frontend-researcher role; the researcher's quotes in `.agents/reports/ui-test-stability/frontend-researcher-1.md` "Design rules in play" are for the implementer and the code-gate-reviewer when they check that the helpers do not weaken an assertion). The focus helper conditions from that report are in item 4 above: wait for the exact expected element; default `waitFor` timeout, no longer; refuse `<body>` as a target (the `<body>` assertions stay synchronous); run after the existing "dialog is gone" wait. Valid for this change only; on a conflict `design-code.md` wins.

## Risks / Trade-offs

- [A re-fill hides a product bug that wipes typed input] → The probe runs first; outcome (ii) stops the item with no re-fill.
- [The probe catches nothing (rates 1/70 to 1/300)] → Outcome (iii): the helper is applied and the unproven mechanism is listed in "Decisions to check".
- [A focus wait weakens an assertion] → Exact element, default 1000 ms timeout, `<body>` refused, assertion unchanged; the code-gate-reviewer checks the diff for unchanged assertions.
- [Local repeats cannot prove the item 4 places, which never failed locally] → Said openly in "Proofs"; the argument is the effect cleanup after a request-driven close.
- [An un-skipped Tab test fails on Linux] → It keeps its skip with the true reason (D3).
- [The new `build` script is slower: three `tsc -p` runs instead of one] → Each covers a third of the files; no tsbuildinfo, so nothing to cache or ignore beyond item 7.
- [`@types/node` of a newer major than the runtime types APIs Node 26 lacks] → Pinned to the Node 26 major.

## Migration Plan

No migration, no backend, no production code. Revert the commits to restore the old tests, the shim and the single tsconfig; remove `@types/node` from `package.json` and the lock file.
