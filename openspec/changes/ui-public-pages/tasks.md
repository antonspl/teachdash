# Tasks

This is a frontend-only change. Keep one Vitest or Playwright test per scenario and start each test title with its scenario ID in brackets. Land tests and code together in each slice. Scenario IDs refer to the delta (`web-client/`).

## 1. Public frame, login and set-password

- [ ] 1.1 Add the `PublicFrame` layout route around `/login` and `/set-password` in `App.tsx`: a `<header>` band (wordmark `app.name` as plain text with `translate="no"`, then the `UiLanguageSelect`; `--color-rail`, `--color-divider` below, `flex-wrap`, `padding-block: var(--space-adjacent)`, height exactly `--topbar-height` at touch size) before the outlet, kept during the `AnonymousOnly` loading and startup error states. Delete `LanguageRow`. Cover R43-S1, R43-S2, R20-S1, R20-S3 and R20-S10; verify with the unit tests and the browser measurement of the band at 1280, 360 and 320.
- [ ] 1.2 Add the form layout to `Page` (`width: min(var(--form-width), 100% - 2 * var(--space-group))`, centred, `padding-block-start: var(--login-top-offset)` from `@media (min-width: 40rem)` and `--space-section` below) and use it in `LoginPage` and `SetPasswordPage`. Leave `.page` untouched (web-client/R24-S4) and add the new class to the `Page.module.css` banner-gap selector. Add `text-wrap: pretty` to `Text`. Cover R43-S3 to R43-S7 (R43-S4 measures at 1280 and 600 wide, 640 px is the breakpoint); verify with `cssRules.test.ts` rule reading and Playwright measurements (banner bottom to label top at least `--space-block`, title top from the band, no horizontal scroll, ru help line).
- [ ] 1.3 Update the tests the move touches: `languageSwitch.test.tsx` (R20-S1 to S3), `selectArrow.spec.ts` (R13-S5, R13-S6 wording; the geometry is unchanged), `uiLanguage.spec.ts` (R20-S8, R20-S9), `skeleton.spec.ts` (R7-S1, R11-S2, R12), `russianFit.spec.ts` (R15-S6), `focusRing.spec.ts` (R27 login rings; the select stays first in Tab order; R27-S9 submit width unchanged), and check that `pages.test.tsx`, `ruPages.test.tsx`, `App.test.tsx` and `fieldStates`, `busyButton`, `fieldErrors` specs stay green on the narrower form.
- [ ] 1.4 Run the affected Vitest suites, `scripts/check-scenario-coverage.sh` and targeted Playwright `uiLanguage.spec.ts selectArrow.spec.ts skeleton.spec.ts russianFit.spec.ts focusRing.spec.ts fieldErrors.spec.ts fieldStates.spec.ts busyButton.spec.ts --project=desktop-chromium --grep-invert zshots`. Capture the working shots for the slice (shot list in design.md) with `.agents/zshots.md`.

## 2. Not found

- [ ] 2.1 Move the `*` route inside the `AppFrame` route and let `NotFoundPage` branch on auth: loading shows `ui.loading` in plain text; a signed-in user gets the framed page (`TitleBar` h1, message, link, `--content-width`, `FrameBanner` for a failed Log out, focus on the h1 after in-app navigation); anonymous and startup error show the bare `Page`, with no band or select and no backend call. Cover R44-S1 to R44-S5, R36-S27 and R20-S2; `NotFoundPage` (or the `*` route) redirects to `/login` with replace when a signed-in user logs out or the session ends, and a test reaches a dead path by a history push and `popstate`; verify with `frame.test.tsx` (R36-S27 clause, signed-in not-found), `App.test.tsx`, `ruPages.test.tsx` (not found in ru) and a Playwright run of `/no-such-page` signed in and signed out at 1280 and 360.
- [ ] 2.2 Update the not-found link focus-ring test in `focusRing.spec.ts` and the not-found cases of `skeleton.spec.ts` and `russianFit.spec.ts` for the framed page; run the targeted Playwright specs above plus `rail.spec.ts auth.spec.ts --project=desktop-chromium --grep-invert zshots`.

## 3. Design rules and evidence

- [ ] 3.1 In the same PR, update `.agents/design/design-code.md`: in Login and set-password replace the sentence "Until #205, the public language select stays inside `<main>` ..." with the band-above-`<main>` rule and note that not found follows the frame; change the `--login-top-offset` row to record decision 3 (measured from the band's bottom edge from 40rem, `--space-section` below); mark Redesign plan item 7 and "Small review items: 7" done. Update `.agents/design/index.md` only if a heading changes. Verify with a grep that no sentence still says the select stays in `<main>`.
- [ ] 3.2 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`. Have the test-runner run the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` after the last slice and record the result.
- [ ] 3.3 Capture the final desktop shots in `frontend/screenshots/ui-public-pages/` (with a `before/` set from `main`) and carry out the live-check items of design.md; record the states exercised and any not reachable for the PR.

## Workflow follow-up

- Run the PR-level code and visual reviews. Request the code gate with the review range, screenshot folder and live-check plan.
- Archive the change in the same PR after code approval. Sync the web-client delta: add R43 and R44 and replace R20, R13 and R36 with the modified text. Check that the main spec's other wording agrees (for example any mention of the select "in `<main>`") and keep scenario IDs; verify scenario coverage.
- Mark the PR ready for final review by another code owner.
