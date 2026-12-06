# Tasks

This is a frontend-only change. Keep one Vitest or Playwright test per scenario and start each test title with its scenario ID in brackets. Land tests and code together in each slice. Scenario IDs below refer to the delta unless a regression is named explicitly.

## 1. Responsive frame, titles and account controls

- [ ] 1.1 Reuse the role link and Profile menu across widths. Mount narrow navigation after page content and desktop navigation before it. Replace the old header, keep the public selects and resolved-route guards, and preserve the main size container, menu semantics and coordinated focus handoff. Cover web-client/R36-S1–S3, S5–S9, S12–S15, S17–S18, S20–S21 and S27 in the frame, rail, shared menu and route tests. Check native Profile link gestures, navigation heading focus and both directions at the 64rem breakpoint.
- [ ] 1.2 Add the in-flow title treatment and localized Profile Back from the design. Use the persistent page h1 and existing Add teacher button. Keep the Teachers count and action immediately below the narrow title and verify the existing list states and dialog opener and return focus on resize. Cover web-client/R36-S19 and S22 and web-profile/R1-S1–S8. Keep web-client/R42-S1–S4 and web-admin-teachers/R1 green.
- [ ] 1.3 Route logout and language through the common menu at every width and retain the existing session, error and focus handling. Cover web-client/R36-S10–S11 and S16, web-client/R20-S1–S9, web-auth/R3-S1–S2 and R4-S1–S3. Verify a held request, success and 401, network/500 retry, and the existing view-local banner. Check the account name and language from the open menu and public select geometry in web-client/R13-S1–S6.
- [ ] 1.4 Update old-header interactions in `App.test.tsx`, `frame.test.tsx`, `ProfilePage.test.tsx`, `languageSwitch.test.tsx`, `ruPages.test.tsx` and the `auth`, `rail`, `profile`, `uiLanguage`, `selectArrow`, `fieldErrors` and `fieldStates` e2e specs. Use distinct heading, role link and Profile menu locators. Preserve web-auth/R5-S10 (teacher name after replacing the session), web-profile/R2 (returned or unchanged name and feedback), web-client/R15-S3–S4 (Back and Russian role/name), web-client/R17-S6–S7 (field errors) and web-client/R31-S2 (logout banner).
- [ ] 1.5 Run the affected Vitest suites, scenario coverage and targeted Playwright `auth.spec.ts rail.spec.ts profile.spec.ts uiLanguage.spec.ts selectArrow.spec.ts fieldErrors.spec.ts fieldStates.spec.ts adminTeachers.spec.ts --project=desktop-chromium --grep-invert zshots`, including explicit narrow viewports. Capture the working shots for the main UI slice using the shared screenshot procedure.

## 2. Overlay geometry, scroll clearance and navigation states

- [ ] 2.1 Keep narrow menu placement inside the viewport inset and above the bar, with internal scrolling on short screens and right-edge alignment where space permits. Make the long account name and all actions reachable. Cover web-client/R36-S4 and S23, preserving the shared menu and desktop placement regressions.
- [ ] 2.2 Scope scroll padding and end clearance to the occupied phone bar height, including a browser-exposed bottom safe-area inset. Verify actual Tab traversal and scroll-end activation on long Teachers and Profile pages in web-client/R36-S24. Keep the native modal above the fixed chrome.
- [ ] 2.3 Give the current item's focus outline a visible gap from its marker on phone and desktop. Add the approved `--color-tabbar-pressed` token and verify held press, release without sticky hover, and reduced motion. Cover web-client/R36-S25 and S26.
- [ ] 2.4 Run scenario coverage and targeted Playwright `rail.spec.ts profile.spec.ts adminDialogs.spec.ts menu.spec.ts focusRing.spec.ts --project=desktop-chromium --grep-invert zshots` with short and 360 CSS px viewports. Exercise touch cases in the affected specifications on the phone projects.

## 3. Integration evidence

- [ ] 3.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`. Have the test-runner run the full Playwright suite across `desktop-chromium`, `phone-chrome` and `phone-safari` after the final implementation slice and record results.
- [ ] 3.2 Capture the agreed desktop set in `frontend/screenshots/ui-phone-navigation/` and the 360 CSS px English and Russian evidence for #202. Check the navigation and menu accessibility tree and document live-check coverage and any unreachable states for the PR.

## Workflow follow-up

- Run the PR-level code and visual reviews. Request the code gate with the review range, screenshot folder and live-check plan.
- Archive the change in the same PR after code approval. Sync the three capability deltas and verify scenario coverage.
- Mark the PR ready for final review by another code owner.
