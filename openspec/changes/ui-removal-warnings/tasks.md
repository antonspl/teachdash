# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. The group lands its own Vitest tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `--project=desktop-chromium`; the test-runner role runs the full suite on all 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`) after the last slice. One slice, well under about 150k of agent context: two strings, one edited test and one new test.

Existing test that is edited (named at the spec stage, proposal decision 7): the `[web-admin-teachers/R4-S1]` test in `frontend/src/pages/AdminTeachersPage.test.tsx`. The new `[web-admin-teachers/R4-S9]` test is added to `frontend/src/ruPages.test.tsx`; its existing tests are not edited, including the `[web-client/R15-S3]` deactivate check (ru regex `/Вера больше не сможет войти/` at :616), which still matches because the ru text keeps that opening. Checked and not edited, because they read the dialog by i18n key or test only the busy label and the fit: `frontend/e2e/adminDialogs.spec.ts`, `frontend/e2e/russianFit.spec.ts`, `frontend/e2e/rail.spec.ts`, `frontend/src/i18n/busyLabels.test.ts`. No other existing test file is edited without a new decision.

## 1. The deactivate warning

- [ ] 1.1 Change `adminTeachers.deactivate.body` in place in `frontend/src/i18n/en.json` and `frontend/src/i18n/ru.json` to the texts of design.md "Copy"; nothing else in the dialog changes (`AdminTeachersPage.tsx` is not expected to change). Done when `parity.test.ts` and `copyRules.test.ts` pass.
- [ ] 1.2 Update the one existing test to the new copy: in `frontend/src/pages/AdminTeachersPage.test.tsx` the `[web-admin-teachers/R4-S1]` test (the regex "students will be released" at :763) asserts the full new `en` warning text with the teacher's name. Do not edit the `[web-client/R15-S3]` test in `frontend/src/ruPages.test.tsx` (:512, ru regex at :616 still matches). Add a new Vitest test `[web-admin-teachers/R4-S9]` in `frontend/src/ruPages.test.tsx` (it already renders the admin list in `ru`) that asserts the full `ru` text, the button labels and that no request was sent. The code phase starts a fresh `reviewer` on the test diff of the one edited existing test against R4-S1; it checks that the test asserts the full new `en` warning text, and its report closes its findings or has none. Done when the R4-S1, R4-S9 and the unchanged R15-S3 tests pass.
- [ ] 1.3 Run lint, the format check, the unit tests, the build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs `adminDialogs`, `russianFit` and `rail` on `desktop-chromium`. Done when all pass; the test-runner role then runs the full Playwright suite on the 3 projects and records the result.

## 2. Shots and live check

- [ ] 2.1 Capture the shot list of design.md "UI design" (1 full screen and 1 crop, plus the before shot from `main`) in `frontend/screenshots/ui-removal-warnings/` by `.agents/zshots.md`, and carry out the live-check items 1 to 4; record each state and item exercised, each not exercised and why. Proof: the PNGs and the results in the frontend-implementer's report and the PR block.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan.
- Archive the change in the same PR after code approval; sync the delta (modified `web-admin-teachers` R4) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
