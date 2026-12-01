# Tasks

Frontend-only change. Land a Vitest or Playwright test for each scenario with `[<scenario ID>]` at the start of the test title. Tests and code go to the code gate together. Each group is one slice for the frontend implementer.

## 1. Menu extensions

- [x] 1.1 Extend `frontend/src/ui/Menu.tsx` as in design decision 7: `menuitemradio` items with `aria-checked`, a visible group label that names a `role="group"` through `aria-labelledby`, a custom trigger prop (the opener stays a native `<button>` as web-client R35 requires, and the shared button stays the default), a per-item `lang`, a link item that passes Cmd, Ctrl, Shift, Alt and non-primary clicks through, and the head outside `role="menu"` if the accessibility check flags it. Keep the `e2e/fixtures/menu.tsx` fixture working. Add fixture cases in `menu.spec.ts` for radios, the group label and the arrow, Home, End and Escape order across the radios, and Enter and Space on a radio. Cover web-client/R36-S5 in the fixture and keep web-client/R35-S1 through R35-S6 green.

## 2. Frame, rail and focus

- [x] 2.1 Add `useIsWide`, the `matchMedia` stub in `src/test-setup.ts` (it answers only the `(min-width: 64rem)` query, default narrow; other queries behave as without a stub, so `Tooltip`'s `(hover: hover)` logic at `Tooltip.tsx:54-58` is unaffected) and `AppFrame` as a layout route in `App.tsx` as in design decisions 1 to 4, with the `main` container wrapper. Move the logout-failure state into the frame with a `FrameBanner` context that `CabinetPage` and `ProfilePage` render under their h1 (inside `<main>`), cleared on location change and layout switch, and delete the per-page copies. Remove `AppHeader` from `CabinetPage` and `ProfilePage`; keep the outlet at a stable tree position so pages do not remount when the rail appears. Move the admin toolbar inside `<main>` above the content, right-aligned without the bar styling at 64rem and wider. Cover web-client/R36-S20, R36-S21 and R36-S2 (including widening the viewport and no duplicate controls), R36-S13, R36-S14 (1023 and 1024 px), R36-S16, R36-S17, R36-S18, R36-S19 and R36-S11.
- [x] 2.2 Build the rail: wordmark, `<nav aria-label>`, the role's item, the Profile trigger with the current look and `aria-current` on `/profile`, and the CSS from the "UI design" visual plan (sticky, `--rail-width`, wrapping labels, inset focus ring, hover under `@media (hover: hover)`). Add the keys `rail.label`, `rail.teachers` and `uiLanguage.menuLabel` to `en.json` and `ru.json`. Cover web-client/R36-S1, R36-S3 and R36-S12.
- [x] 2.3 Add the Profile menu: head with name and role, Profile link, language radios on the same list and setter as `UiLanguageSelect`, Log out. Add the focus rules, which apply at every width (the header buttons below 64rem included): `Title` with `tabIndex` and a ref, the location-based focus of the h1 in the frame (StrictMode-safe), `loggedOut` in the auth state set by `logout()` and the login page's h1 focus. Handle Log out as in design decisions 4 and 6 (focus to the trigger at once, `loggedOut` consumed once by the login page, also on the 401 path). Cover web-client/R36-S4 through R36-S10 (including R36-S15, Space on the Profile link), web-profile/R1-S8, web-auth/R3-S1 and R3-S2, web-auth/R4-S1 through R4-S3 at 64rem and wider.

## 3. Existing tests and the narrow path

- [x] 3.1 Update every test that depends on the header, so that each one states its viewport (below 64rem, or the menu opened at 64rem and wider). Unit tests default to narrow through the `matchMedia` stub and pick wide by stubbing. Scenario texts that say "header" keep their text and read through web-client R36. The tests that change:
  - web-auth/R4-S1: `auth.spec.ts:82-93`, runs at 64rem and wider through the menu and also below 64rem through the header (phone project).
  - web-auth/R5-S10: `auth.spec.ts:106-125`, the `getByText` of the name reads the opened menu's head at desktop (menu closed there today).
  - web-auth/R3-S1, R3-S2, R4-S2, R4-S3: `App.test.tsx:222-250` and `:394-455`, narrow (header) and wide (menu) runs; the `headerHas` helper at `:186` (used at `:224`, `:303`, `:349`, `:1234`, and `:651-653`) gets a layout argument.
  - web-client/R31-S2: `App.test.tsx:433`, the logout failure alert is inside `<main>` under the h1, narrow and wide.
  - `findByText(en.cabinet.*)` at `App.test.tsx:71-217` and `ProfilePage.test.tsx:120`: at wide the rail item and the h1 carry the same text, so use `getByRole('heading')` and `getByRole('link')`; narrow runs are unchanged.
  - Focus at either width (Clarification 21): web-client/R36-S9 (Back and Forward, and below 64rem the header's "Back to cabinet" and "Profile" buttons focus the h1) and R36-S10 (the header's Log out focuses the login h1 after success and after 401): new narrow lines in `App.test.tsx` and `ProfilePage.test.tsx`, narrow e2e lines in `auth.spec.ts` (phone project); web-auth/R4-S2 asserts the focus at both widths; web-client/R36-S17 and R36-S20 cover redirects, first load and signing in.
  - web-profile/R1-S1, R1-S4, R1-S8: `ProfilePage.test.tsx:112-123` (R1-S4 narrow, "Back to cabinet"; R1-S1 name in the header narrow and the menu head wide; R1-S8 wide, the rail item).
  - web-profile/R2-S1: `profile.spec.ts:5-11`, web-profile/R2-S2: `ProfilePage.test.tsx:205`, R2-S5: `:271`, R2-S6: `:319`; each reads the header's name and runs narrow (the unit helper) or reads the menu head wide.
  - web-client/R17-S6: `fieldErrors.spec.ts:51-58`, web-client/R17-S7: `:83-90`; both press the header's "Profile" at desktop, so use the menu's Profile link at desktop.
  - `profile.spec.ts:36` and `:57` (desktop menu); the 360 px test at `:81-101` is unaffected.
  - `fieldStates.spec.ts:75` and `:133` (desktop menu); `:297` at 360 px is unaffected.
  - web-client/R13-S5: `selectArrow.spec.ts:269` and `:304` (header select below 64rem, per its reworded text; the login page runs stay on both projects), and the helper lines `:57`, `:119` and `:151` that click the header's Profile or Log out.
  - web-client/R15-S4 and R36-S21: `ruPages.test.tsx:593` («Анна (учитель)» in the header, tested narrow only; the wide twin reads the open menu's head, name and role on separate lines), and the header uses at `:218` and `:475`.
  - web-client/R20-S1, R20-S3, R20-S5, R20-S7: `languageSwitch.test.tsx:91`, `:141`, `:183`, `:199` (narrow header select, plus the wide "no select" clause of R20-S1); R20-S9 (`uiLanguage.spec.ts:37`, the 360 px header) is unchanged.
- [x] 3.2 Check in the browser that `container-type: inline-size` on the main column does not break `Menu` and `Tooltip` viewport coordinates (design Risks), and that a Playwright desktop-chromium run and the phone projects pass. Result: at 1280 px (desktop-chromium) the Profile menu opens beside its trigger, top aligned (y within 1 px), also with the page scrolled 300 px; the close-button tooltip in the admin dialog sits 4 px above its anchor and is centred on it; the full Playwright suite passes on desktop-chromium, phone-chrome and phone-safari.

## 4. Design code

- [x] 4.1 Edit `.agents/design/design-code.md` as allowed by Clarification 17. List of edits: (1) the Menu section (line 295): state the language choice as decided (a visible group label, two `menuitemradio` items, Enter and Space close the menu and return focus to the trigger); (2) the "Temporary: until #201, #202 and #205 ..." note at line 303 and the temporary note at line 356: update them for the state after this change (the language select now lives in the Profile menu at 64rem and wider; the header select stays below 64rem until #202); (3) the plan step 5a wording (line 435), the new keys and that the Profile trigger sits directly under the rail item; (4) the logout banner position (inside `<main>` under the h1) and that a Log out moves focus to the trigger at once; (5) the rail's Profile trigger states on `/profile`. Change only these lines.

## 5. Screenshots and verification

- [x] 5.1 Capture the final screenshot set, English and Russian, in `frontend/screenshots/ui-desktop-rail/`: admin, teacher and student cabinets at 1280, 1024 and 1920 CSS px; the Profile page with the rail; the menu open in both languages; keyboard focus on a rail item and a menu item; the failed Log out banner; and 360 CSS px shots showing no change. Add (Clarification 24): a failed Log out chosen by keyboard (focus ring on the Profile trigger), focus on the page h1 after a keyboard view change (a rail item), the login h1 focused after Log out, and hover and pressed on a rail item, the Profile trigger and a menu item. Loading and startup error at 64rem and wider are accepted without screenshots. List any other unreachable states. Retake the set after the review fixes in section 6.
- [x] 5.2 Check the accessibility tree in Playwright (`ariaSnapshot` of the rail and the open menu): the menu named by its head, the radios with their checked state, the group label, and `aria-current="page"` on the Profile trigger on `/profile`, which also has `aria-haspopup`. Result (Playwright `ariaSnapshot`, desktop Chromium, 1280 px): nav "Main" holds the link "Teacher cabinet"; the button "Profile" follows; the open menu is `menu "Anna Smith Teacher"` (named by its head) with `menuitem "Profile"`, `group "Interface language"` holding `menuitemradio "English" [checked]` and `menuitemradio "Русский"`, `menuitem "Log out"` and `separator`s. `ariaSnapshot` does not print `aria-current` or `aria-haspopup`; read from the DOM on `/profile`, the Profile button has `aria-current=page`, `aria-haspopup=menu`, `aria-expanded` false then true and `aria-controls`. The head is exposed as plain text inside the menu. A manual VoiceOver pass by the engineer is optional. Run frontend lint, format check, unit tests, build and Playwright tests, plus `scripts/check-scenario-coverage.sh --strict`.

## 6. Review fixes

From the code-gate and visual reviews (Clarifications 22 to 30). Each is one frontend slice.

- [x] 6.1 (F1) `FrameBanner` stores the translated string at failure time, so a language switch does not change the banner by itself (web-client R20: an error already on screen SHALL NOT change language by itself), at both widths. Add the test.
- [x] 6.2 (F2) web-client/R36-S13: add a 360 CSS px run of the container check, and an automated check that the dialog's tooltip keeps its viewport position inside the container.
- [x] 6.3 (F3) The narrow web-auth/R4-S2 unit test asserts focus on the login page's h1.
- [x] 6.4 (F4) An app e2e for web-client/R36-S8 with Enter on the Profile link: `/profile` opens, its h1 is focused and `/api/me` is called once.
- [x] 6.5 (F5) Drop `min-height: 100vh` from `.frame` and keep it on `.withRail` only, so the layout below 64rem does not change.
- [x] 6.6 (F6) Mute every menu item icon, the `check` included (`--color-text-muted`, Clarification 23); cover web-client/R36-S6.
- [x] 6.7 (F7) Add the chevron to the Profile trigger as in design decision 9 (Clarification 22); cover web-client/R36-S1. Redone per Clarification 31: the chevron goes to the right of the `profile` icon in the icon row, not after the word; the word stays centred under the icon.
- [x] 6.8 (F8) Focus handover on a layout switch and the "Add teacher" dialog fallback as in design decision 11 (Clarifications 26 and 29); cover web-client/R36-S18 for each listed focus start.
- [x] 6.9 (F9) Fix the test-viewport comment in `src/test-viewport.ts` and `src/test-setup.ts` (Clarification 28): with the stub `matchMedia` exists, so `Tooltip`'s hover logic runs and sees `(hover: hover)` as false.
- [x] 6.10 Retake the final screenshot set (5.1) and run the accessibility-tree check (5.2).

## Workflow follow-up

- Comment on #202: the focus ring merges with the current rail item's accent bar and reads three-sided (a rail item and the Profile trigger on `/profile`); design the tab bar's current marker and focus ring so they do not merge (Clarification 25).
- File an issue: a Log out that fails after the person changed view while the request ran shows no banner anywhere (Clarification 27).
- Run the PR-level code and visual reviews. Request the code gate with its commit range and the final screenshot folder.
- Archive the change in the same PR after the code gate approval. Sync `web-client`, `web-auth` and `web-profile` and verify their scenario coverage.
- Mark the PR ready for final review by a code owner other than the engineer.
