# Tasks

Frontend-only change. Land a Vitest or Playwright test for each scenario with `[<scenario ID>]` at the start of the test title. Tests and code go to the code gate together. Each group is one slice for the frontend implementer.

## 1. Menu extensions

- [ ] 1.1 Extend `frontend/src/ui/Menu.tsx` as in design decision 7: `menuitemradio` items with `aria-checked`, a visible group label that names a `role="group"` through `aria-labelledby`, a custom trigger prop (the shared button stays the default), a per-item `lang`, a link item that passes Cmd, Ctrl, Shift, Alt and non-primary clicks through, and the head outside `role="menu"` if the accessibility check flags it. Keep the `e2e/fixtures/menu.tsx` fixture working. Add fixture cases in `menu.spec.ts` for radios, the group label and the arrow, Home, End and Escape order across the radios, and Enter and Space on a radio. Cover web-client/R36-S5 in the fixture and keep web-client/R35-S1 through R35-S6 green.

## 2. Frame, rail and focus

- [ ] 2.1 Add `useIsWide`, the `matchMedia` stub in `src/test-setup.ts` (default narrow) and `AppFrame` as a layout route in `App.tsx` as in design decisions 1 to 4, with the `main` container wrapper. Move the logout-failure state and banner into the frame and delete the per-page copies. Remove `AppHeader` from `CabinetPage` and `ProfilePage`; the admin toolbar stays in the page content. Cover web-client/R36-S2 (including widening the viewport and no duplicate controls), web-client/R36-S13 and web-client/R36-S11.
- [ ] 2.2 Build the rail: wordmark, `<nav aria-label>`, the role's item, the Profile trigger with the current look and `aria-current` on `/profile`, and the CSS from the "UI design" visual plan (sticky, `--rail-width`, wrapping labels, inset focus ring, hover under `@media (hover: hover)`). Add the keys `rail.label`, `rail.teachers` and `uiLanguage.menuLabel` to `en.json` and `ru.json`. Cover web-client/R36-S1, R36-S3 and R36-S12.
- [ ] 2.3 Add the Profile menu: head with name and role, Profile link, language radios on the same list and setter as `UiLanguageSelect`, Log out. Add the focus rules: `Title` with `tabIndex` and a ref, the location-based focus of the h1 in the frame (StrictMode-safe), `loggedOut` in the auth state set by `logout()` and the login page's h1 focus. Cover web-client/R36-S4 through R36-S10, web-profile/R1-S8, web-auth/R3-S1 and R3-S2, web-auth/R4-S1 through R4-S3 at 64rem and wider.

## 3. Existing tests and the narrow path

- [ ] 3.1 Update the tests that depend on the header, so each exercises the layout its scenario names: e2e `auth.spec.ts` (R4-S1; R5-S10 reads the name from the opened menu), `profile.spec.ts` (the Profile and Log out clicks; the 360 px test stays), `fieldErrors.spec.ts`, `fieldStates.spec.ts` (the 360 px test stays), `selectArrow.spec.ts` (the header select cases, including R13-S5, move to below 64rem or to the menu); unit `App.test.tsx` (R3-S1, R3-S2, R4-S2, R4-S3, R31-S2 and the `findByText(en.cabinet.*)` calls, which now find the rail item as well as the h1, and `headerHas`), `ProfilePage.test.tsx` (R1-S4 below 64rem, the new R1-S8, the `findByText` at line ~120), `languageSwitch.test.tsx` (R20-S1, R20-S3, R20-S5, R20-S7 through the header below 64rem) and `ruPages.test.tsx`. Keep web-auth/R5-S10, web-profile/R2, web-client/R17-S7, R13-S5, R15-S4 and R31-S2 passing with their text unchanged. Cover web-profile/R1-S1, R1-S4 and web-client/R20-S1 through R20-S9.
- [ ] 3.2 Check in the browser that `container-type: inline-size` on the main column does not break `Menu` and `Tooltip` viewport coordinates (design Risks), and that a Playwright desktop-chromium run and the phone projects pass.

## 4. Design code

- [ ] 4.1 Record in `.agents/design/design-code.md` what this change settled: the language choice in the Profile menu (visible group label, two `menuitemradio` items, Enter and Space close the menu and return focus to the trigger), the new keys, and that the Profile trigger is directly under the rail item with the current look on `/profile`. Replace the "decided in the app frame issue" wording where it now states the decision.

## 5. Screenshots and verification

- [ ] 5.1 Capture the final screenshot set, English and Russian, in `frontend/screenshots/ui-desktop-rail/`: admin, teacher and student cabinets at 1280, 1024 and 1920 CSS px; the Profile page with the rail; the menu open in both languages; keyboard focus on a rail item and a menu item; the failed Log out banner; and 360 CSS px shots showing no change. List any unreachable states.
- [ ] 5.2 Run frontend lint, format check, unit tests, build and Playwright tests, plus `scripts/check-scenario-coverage.sh --strict`.

## Workflow follow-up

- Run the PR-level code and visual reviews. Request the code gate with its commit range and the final screenshot folder.
- Archive the change in the same PR after the code gate approval. Sync `web-client`, `web-auth` and `web-profile` and verify their scenario coverage.
- Mark the PR ready for final review by a code owner other than the engineer.
