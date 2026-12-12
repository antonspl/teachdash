# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section, no Red step, no test review task and no tests gate. Each task ends with "Proof: ...": the exact command and count; the proofs go to the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`). Every slice goes to the `frontend-implementer`; all groups touch only `frontend/` and the root `.gitignore`. Commands run in `frontend/` unless a path says otherwise. Slices run targeted Playwright; the full suite on 3 projects is left to the `test-runner` after the last slice (group 9).

Order and independence: groups follow the issue's order. Groups 1, 3 and 7 are independent of every other group. Group 8 needs the helper of group 4. Groups 2 and 5 both touch the shared e2e helpers, and group 6 removes the `declare const process` lines from the same e2e files, so 6 runs after 2 and 5. Suggested slices: (A) groups 1, 3, 4, 8 (Vitest); (B) groups 2, 5 (e2e); (C) groups 6, 7 (tooling).

If any item needs production code in `frontend/src`, stop that item and report to the main agent: it re-opens `skip_specs` (design.md, scope guard).

## 1. Item 1: PasswordHints R14-S9 (verify only)

- [ ] 1.1 Confirm `[web-client/R14-S9]` is fixed on main by 1d332cdc (PR #311; `PasswordHints.test.tsx` waits for `/languages` before `callsBefore`); no code change. Proof: `for i in $(seq 30); do npx vitest run src/pages/PasswordHints.test.tsx || break; done` passes 30 of 30; "Proofs" points to 1d332cdc.

## 2. Item 2: the lost fill on phone-safari (e2e)

- [ ] 2.1 Probe first: a temporary instrumented copy of the fill (test side only, never committed) logs `beforeinput`, `input` (with `isTrusted`), focus and value changes of the field around `fill()` at the R36-S10, R29-S6 and R30-S6 sites; run it on phone-safari until it catches a loss or reaches 600 runs. Classify: (i) no trusted `input` event, (ii) a trusted `input` event with the value, then a reset to "" while the field is connected, (iii) nothing caught. Proof: the probe log of the caught loss (or the run count) in the implementer report and in "Proofs"; `git diff` shows no probe code.
- [ ] 2.2 Outcome (ii) only: stop the item. Add no re-fill; search open and closed issues for the same point, then file the product bug as its own issue (or comment on the match); report to the main agent so the change is checked again against `skip_specs`. Proof: the issue link in the report and in "Proofs".
- [ ] 2.3 Outcome (i) or (iii): add `fillChecked(locator, value)` to `frontend/e2e/accounts.ts` (fill, then `toHaveValue(value, { timeout: 1000 })`, inside `expect(...).toPass()`) and use it only at: `fillLoginForm` (both fields), `setPasswordOnLinkPage` in `auth.spec.ts` (both fields), the set-password fills in `fieldStates.spec.ts` (near :122, :125, :126), the R29-S6 fills in `russianFit.spec.ts` (near :891, :894, :928, :931, :934, :993, :996). No assertion changes. Under (iii), write the unproven mechanism into `.agents/reports/ui-test-stability/decisions.md` for "Decisions to check". Proof: `npx playwright test e2e/auth.spec.ts e2e/fieldStates.spec.ts e2e/russianFit.spec.ts --project=desktop-chromium` green; `npx playwright test --project=phone-safari --repeat-each=100 --grep "R36-S10|R29-S6|R30-S6"` green (100 of 100 for each test).
- [ ] 2.4 One manual dispatch on the branch head after group 5 is pushed: `gh workflow run ci.yml --ref ui-test-stability` (all 3 projects on Linux; pull requests run only desktop-chromium). If the command is denied or prompts, no workaround: the proof is local-only and "Proofs" says so. Proof: the run link and its result for R36-S10, R29-S6, R30-S6 and the three un-skipped Tab tests in "Proofs".

## 3. Item 3: sessionEnded fixture (Vitest)

- [ ] 3.1 In `src/auth/sessionEnded.test.tsx`, next to the `/api/student/courses` line, answer the exact URL `/api/teacher/courses?page=0&size=100` with `{ items: [], total: 0 }` in the same style; no assertion or scenario change. Proof: before the edit, `for i in $(seq 20); do npx vitest run src/auth/sessionEnded.test.tsx; done` fails some runs (4 of 20 at research); after it, 20 of 20 pass.

## 4. Item 4: `waitForFocus` for the dialog tests (Vitest)

- [ ] 4.1 Add `src/test-focus.ts` with `waitForFocus(target)` (an `Element` or a function returning one): RTL `waitFor` with its default timeout until `document.activeElement` is that exact element; throws when the target is `document.body`. Proof: `npm run lint` and `npx tsc -p` of the config that holds it (or `npx tsc --noEmit` before group 6) pass.
- [ ] 4.2 Call `waitForFocus` after the existing "dialog is gone" wait and before the existing focus assertion at the 15 places in 12 tests (design.md, item 4): `CoursesPage.test.tsx` :373 to :384 (R2-S2), :664; `StudentsPage.test.tsx` :809 to :822 (R2-S1), :1076; `frame.test.tsx` :928; `AdminTeachersPage.test.tsx` :585, :957, :1410; `CourseStudents.test.tsx` :434, :438, :1082, :1171, :1176, :1184, :1229. Leave `focusIs` in `PartDialogs.test.tsx`, the PR #321 inline wait in CoursesPage R3-S2 and the AdminTeachersPage `body` checks as they are; no assertion changes. Proof: each touched file 20 of 20 alone (`for i in $(seq 20); do npx vitest run <file> || break; done`); `npm test` 5 times green; the report says these never failed locally, so the repeats show no regression and the reasoning (effect cleanup after a request-driven close) is the argument.

## 5. Item 5: the Tab skips (e2e)

- [ ] 5.1 Add one shared `tabKey(browserName)` to a shared e2e helper file (`'Alt+Tab'` for WebKit on macOS, else `'Tab'`, like the local copies); use it in `courses.spec.ts` and `lessons.spec.ts`; remove the 3 skips (`[web-content-structure/R4-S3]` near courses :394, the skip-link test near courses :495, `[web-content-structure/R8-S3]` near lessons :383); no assertion changes. Do not touch the copies in `items.spec.ts`, `partsPhone.spec.ts`, `itemsPhone.spec.ts` or the eight other skips (#622). Proof: `npx playwright test e2e/courses.spec.ts e2e/lessons.spec.ts --project=desktop-chromium` green; the three tests on `--project=phone-safari --repeat-each=30` 30 of 30; on Linux, the dispatch run of 2.4. A test that fails on Linux keeps its skip with the true reason in the comment (plain Tab moves no focus in WebKit on macOS; unrelated to `useRefocusAfterError`), and "Proofs" names it.

## 6. Item 6: `@types/node` and three tsconfigs (tooling)

- [ ] 6.1 Install `@types/node` pinned exactly (`npm install --save-dev --save-exact @types/node@<version>`): the registry's latest of the Node 26 major (26.6.12 at research time; if the latest does not match major 26, the latest patch of major 26, logged in the report). Proof: `package.json` has the exact version; `npm ls @types/node undici-types` shows only these two new packages.
- [ ] 6.2 Split the config: `tsconfig.base.json` (today's options without `types`), `tsconfig.app.json` (src without test files and `test-setup.ts`, `types: ["vite/client"]`), `tsconfig.test.json` (test files and `test-setup.ts`, plus `node`), `tsconfig.node.json` (`e2e`, `vite.config.ts`, `playwright.config.ts`, plus `node`); root `tsconfig.json` kept for editors (references or plain), with no `tsc -b` and no tsbuildinfo written. `build` = `tsc -p tsconfig.app.json && tsc -p tsconfig.test.json && tsc -p tsconfig.node.json && vite build`. No CI or Docker file change. Proof: `npx tsc -p tsconfig.app.json`, `npx tsc -p tsconfig.test.json`, `npx tsc -p tsconfig.node.json` each pass; `npm run build` passes and `git status` shows no `*.tsbuildinfo`.
- [ ] 6.3 Delete `src/node-shims.d.ts` and the local `declare const process` lines in the 9 e2e files and `playwright.config.ts`; fix `e2e/fixtures/mountContent.ts:152` (TS2322) with a one-line type fix and no runtime change. Proof: a probe file `src/probeNode.ts` with `import 'node:fs'` makes `npx tsc -p tsconfig.app.json` fail (TS2591), then the probe is deleted (never committed); `npm run lint`, `npm run format:check`, `npm test`, `npm run build` and `npx tsc -p tsconfig.node.json` pass; `grep -rn "declare const process" e2e playwright.config.ts` is empty.

## 7. Item 7: `*.tsbuildinfo` in `.gitignore`

- [ ] 7.1 Add `*.tsbuildinfo` to the root `.gitignore`. Proof: `touch frontend/tsconfig.tsbuildinfo && git check-ignore -v frontend/tsconfig.tsbuildinfo` names `.gitignore` (then remove the file); `git ls-files '*.tsbuildinfo'` is empty. "Proofs" notes the removal commit is c4d8bc9b (the issue's 962ad46 does not exist here).

## 8. Item 8: PartDialogs R12-S8 and LessonPage R9-S1 (Vitest)

- [ ] 8.1 `[web-content-structure/R12-S8]` in `src/pages/PartDialogs.test.tsx`: one `waitForFocus` (group 4) for the "Quiz" head before the unchanged focus assertion (near :1243). Proof: `for i in $(seq 20); do npx vitest run src/pages/PartDialogs.test.tsx || break; done` 20 of 20.
- [ ] 8.2 `[web-content-structure/R9-S1]` in `src/pages/LessonPage.test.tsx`: one line `await screen.findByRole('link', { name: 'Greetings' })` after the h1 wait (near :224), before the fixture swap; no assertion changes. Proof: before the edit the file fails some of 70 runs alone (3 of 70 at research); after it, `for i in $(seq 60); do npx vitest run src/pages/LessonPage.test.tsx || break; done` 60 of 60.

## 9. Checks

- [ ] 9.1 After the last slice: `npm run lint`, `npm run format:check`, `npm test`, `npm run build` and `npx tsc -p tsconfig.node.json` all pass. Proof: the command output summary in "Proofs".
- [ ] 9.2 The `test-runner` runs the full Playwright suite on all 3 projects locally. Proof: its summary in "Proofs"; any failure outside this change's tests is listed with its issue (for example #623) or a new one after a search.
- [ ] 9.3 The diff has no production file under `frontend/src` (only `*.test.ts(x)`, `test-*.ts` and the deleted `node-shims.d.ts`) and no changed assertion. Proof: `git diff --stat main...HEAD -- frontend/src` and the code-gate-reviewer's check.

## 10. Proofs (PR block "Proofs")

- [ ] 10.1 Write the proofs of groups 1-9 (commands, counts, before and after rates, the dispatch run link or "local-only", the probe outcome) to a file and publish it with `scripts/flow/pr-block proofs <file>`. State openly that the item 4 places never failed locally. Proof: the PR description shows the "Proofs" block.
- [ ] 10.2 Publish `.agents/reports/ui-test-stability/decisions.md` as the PR block "Decisions to check" with `scripts/flow/pr-block decisions <file>` (with the probe outcome added under item 2). Proof: the block is in the PR description.

## Workflow follow-up

- Request the code review gate after the independent review, with the proofs in the PR.
- Archive the change in the same PR after code approval (`skip_specs`: nothing merges into `openspec/specs/`).
- Mark the PR ready for the final code owner review.
