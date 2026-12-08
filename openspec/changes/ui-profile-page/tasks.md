# Tasks

This is a frontend-only change. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `--project=desktop-chromium --grep-invert zshots`; the test-runner role runs the full suite on all 3 projects after the last slice. Touched existing scenarios and tests are listed in design.md.

## 1. Shared parts: toggle width and heading balance

- [ ] 1.1 Write web-client/R45-S1 and R45-S2 first (Playwright on the profile, login and set-password pages, en and ru, 1280 and 360; measure the toggle's `getBoundingClientRect().width` and the input's left edge and width in both states, and compare the toggle with an offscreen probe button holding the longer word) and run them on current main: they must fail in ru; note that run for the PR. Then generalise the `Button` stacked-labels technique into a shared option that reserves the width of the widest label (`Button.tsx`, `Button.module.css`; no new token), use it for the toggle in `PasswordInput` (no `.toggle` rule in `Field.module.css`), and cover R45-S3 (Vitest) and R45-S4 (`Button.test.tsx`); keep web-client/R29, R30-S8 and R15-S6 green (`Field.test.tsx`, `ruPages.test.tsx`).
- [ ] 1.2 Add `text-wrap: balance` to `Title.module.css` `.title` and `Section.module.css` `.heading`. Cover web-client/R46-S1 in `cssRules.test.ts` and R46-S2 in a Playwright check at 360 in ru (computed `text-wrap-style` and the shortest-to-longest line ratio against the same heading with `text-wrap: wrap`); keep web-client/R43 and R44 page layout specs green.

## 2. Profile forms: focus and empty fields

- [ ] 2.1 Focus after a request ends in `ProfileForm` and `PasswordForm`: at submit remember the focused control if it belongs to the form, else the submit button; restore it in an effect after the commit, once the fields are enabled again (in the forms or by extending `useFieldErrors`; say which in the PR), skipped when a field error is pending (R17 wins whatever the effect order) and when the element is no longer `isConnected`; after a password success focus the "Change password" button. Fields stay disabled while sending. Cover web-profile/R5-S1 to R5-S7 (Vitest for the end state, with `document.activeElement` checked as the element itself, and for R5-S7; Playwright in `e2e/profile.spec.ts` for R5-S1, R5-S2, R5-S5 on `desktop-chromium`, `phone-chrome` and `phone-safari`, and R5-S6 on `phone-safari`); keep web-client/R13-S4, R17-S3, R17-S8, R29-S3 and R29-S7 and the `useFieldErrors` tests green.
- [ ] 2.2 `noValidate` on `PasswordForm`, a `repeat` key in its `useFieldErrors`, and inline `fieldErrors.REQUIRED` under each empty field (REQUIRED ahead of the mismatch hint in the repeat slot), set before the `passwordProblem` path, the first field from the top with any error focused, an error cleared when its field is edited. Cover web-profile/R6-S1 to R6-S5 (Vitest, en and ru for R6-S1; R6-S4 reads the login and set-password forms); update any existing test that submits the password form with an empty field; keep web-profile/R3-S2 to R3-S11, web-client/R14-S12 and `PasswordHints.test.tsx` green.

## 3. Verification and evidence

- [ ] 3.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`profile`, `selectArrow`, `fieldErrors`, `russianFit`, `auth`, `publicFrame`, `busyButton`). Have the test-runner role run the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` after the last slice and record the result.
- [ ] 3.2 Capture the shot list of design.md (six shots: the four full screens and crops, the toggle row in both states in ru, and the password form after a successful change) in `frontend/screenshots/ui-profile-page/` and carry out the live-check items of design.md; record each state exercised, each not exercised and why. Include Safari for the focus pass and one long Russian h1 on a list page.
- [ ] 3.3 Update `.agents/design/design-code.md` (Accessibility "Focus after actions": after a form request ends focus returns to the control that had it, else the submit button, and a field error keeps its focus; Components/Fields: the password toggle keeps one width in both states) and `.agents/design/accessibility-patterns.md` (Error handling: the same focus rule); keep `.agents/design/index.md` in step if a heading changes.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan.
- Archive the change in the same PR after code approval; sync the deltas (web-profile R5-R6, web-client R45-R46) and verify scenario coverage. The PR closes #206 and #247; #165 stays open for login and set-password.
- Mark the PR ready for the final code owner review.
