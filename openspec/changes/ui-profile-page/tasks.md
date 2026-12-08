# Tasks

This is a frontend-only change. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `--project=desktop-chromium --grep-invert zshots`; the test-runner role runs the full suite on all 3 projects after the last slice. Touched existing scenarios and tests are listed in design.md.

## 1. Shared parts: toggle width and heading balance

- [ ] 1.1 Reproduce the Show/Hide shift (#247) on current main in en and ru at 1280 and 360 and note the result for the PR. Make the `PasswordInput` toggle keep one width in both states (the stacked-label technique of the `Button` from #197, or an equivalent; no new token). Cover web-client/R45-S1 to R45-S3 (Vitest for R45-S3, a Playwright spec for R45-S1 and R45-S2 on the profile, login and set-password pages, en and ru, 1280 and 360); keep web-client/R30-S8 and R15-S6 green. If the shift does not reproduce, the tests still land.
- [ ] 1.2 Add `text-wrap: balance` to `Title.module.css` `.title` and `Section.module.css` `.heading`. Cover web-client/R46-S1 in `cssRules.test.ts` and R46-S2 in a Playwright check at 360 in ru; keep web-client/R43 and R44 page layout specs green.

## 2. Profile forms: focus and empty fields

- [ ] 2.1 Focus after a request ends in `ProfileForm` and `PasswordForm`: remember the focused control at submit; restore it in the `finally` once the fields are enabled, only when `document.activeElement` is `body`; after a password success focus the "Change password" button. Fields stay disabled while sending. Cover web-profile/R5-S1 to R5-S5 (Vitest for the end state, a Chromium Playwright spec in `e2e/profile.spec.ts` for R5-S1, R5-S2 and R5-S4); keep web-client/R13-S4, R17-S3, R17-S8, R29-S3 and R29-S7 green.
- [ ] 2.2 `noValidate` on `PasswordForm` and inline `fieldErrors.REQUIRED` under each empty field, set before the `passwordProblem` path, the first empty field focused, an error cleared when its field is edited. Cover web-profile/R6-S1 to R6-S4 (Vitest, en and ru for R6-S1; R6-S4 reads the login and set-password forms); update any existing test that submits the password form with an empty field; keep web-profile/R3-S2 to R3-S11 and web-client/R14-S12 green.

## 3. Verification and evidence

- [ ] 3.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`profile`, `selectArrow`, `fieldErrors`, `russianFit`, `auth`, `publicFrame`, `busyButton`). Have the test-runner role run the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` after the last slice and record the result.
- [ ] 3.2 Capture the shot list of design.md (four shots) in `frontend/screenshots/ui-profile-page/` and carry out the live-check items of design.md; record each state exercised, each not exercised and why. Include Safari for the focus pass and one long Russian h1 on a list page.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan.
- Archive the change in the same PR after code approval; sync the deltas (web-profile R5-R6, web-client R45-R46) and verify scenario coverage. The PR closes #206 and #247; #165 stays open for login and set-password.
- Mark the PR ready for the final code owner review.
