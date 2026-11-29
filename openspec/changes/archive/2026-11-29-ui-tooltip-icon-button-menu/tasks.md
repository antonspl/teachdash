# Tasks

Frontend-only change. Land a Vitest or Playwright test for each scenario with `[<scenario ID>]` at the start of the test title. Tests and code go to the code gate together.

## 1. Tooltip, IconButton and admin modal integration

- [x] 1.1 Build `Tooltip`, `IconButton` and the shared positioning helper in `frontend/src/ui/`. Cover shared live i18n copy and optional accessible-name context, native activation and disablement, hover delay and cancellation, keyboard focus and Escape, touch at 360 CSS px and at 64rem or wider, and the placement fallback order. After Escape during hover, keep the pointer stationary beyond 400 ms and check the tooltip stays hidden, then leave and re-enter to check it shows again after the delay. Reuse the Vite browser fixture pattern from `selectArrow.spec.ts`. Exercise the compact row sizing, visible focus ring and punctuation review items in the fixture. Move the trigger after reveal through fixture scrolling and viewport resizing and assert valid updated placement or hiding, with keyboard focus preserved. Cover web-client/R33-S1 through R33-S2 and the fixture cases of R34-S1 through R34-S4.
- [x] 1.2 Adopt the shared close button in both `/admin` dialogs and give a visible tooltip priority over native Escape. Update the idle and pending dismissal cases, including no tooltip while busy. In `adminDialogs.spec.ts`, cover the two-Escape sequence in each dialog on keyboard focus and pointer hover and assert focus and unchanged request count. Assert visible, safe tooltip geometry on actual pointer hover and cover the native Escape sequence in Chromium and a scoped hover-capable WebKit context. Attribute known native-select diagnostics separately and assert the tooltip causes no CSP violation under the existing app policy. Keep the global Playwright projects unchanged. Scroll the actual modal after reveal and assert valid updated placement or hiding with keyboard focus preserved. Retain initial and replacement focus and existing failure coverage. Cover web-client/R32-S1 through R32-S7 and the real modal case of R34-S4.

## 2. Menu primitive and fixture

- [x] 2.1 Build `Menu` with the shared positioning helper. Cover its native opener and ARIA, first item focus, wrapping arrow navigation, Home and End, both directions of Tab, Escape, outside click and tooltip suppression while the popup is open. Select both fixture actions by pointer and native keyboard activation (Enter, plus Space for buttons). Assert exactly one invocation and the respective caller-defined focus target. Cover web-client/R34-S5 and R35-S1 through R35-S6.
- [x] 2.2 Add browser geometry assertions for the menu in the fixture. Check the right-of-trigger placement at desktop and the above-trigger placement with aligned end edges at 360 CSS px. Assert full viewport containment at both sizes and verify long localized labels wrap without clipping or horizontal overflow.

## 3. Design code

- [x] 3.1 Record the settled tooltip timing and dismissal, viewport positioning and fallback, suppression on wide touch devices, and Escape order inside a modal in `.agents/design/design-code.md`.

## 4. Screenshots and verification

- [x] 4.1 Capture the final desktop and 360 CSS px screenshot set described in the visual plan in `frontend/screenshots/ui-tooltip-icon-button-menu/`. Include the Russian tooltip and list any unreachable states.
- [x] 4.2 Run frontend lint, format check, unit tests, build and Playwright tests, plus `scripts/check-scenario-coverage.sh --strict`.

## Workflow follow-up

- Run the PR-level code and visual reviews. Request the code gate with its commit range and the final screenshot folder.
- Archive the change in the same PR after the code gate approval. Sync `web-client` and verify its scenario coverage.
- Mark the PR ready for final review by a code owner other than the engineer.
