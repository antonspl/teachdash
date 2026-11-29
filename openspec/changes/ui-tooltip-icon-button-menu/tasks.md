# Tasks

Frontend-only change. Land a Vitest or Playwright test for each scenario with `[<scenario ID>]` at the start of the test title. Tests and code go to the code gate together.

## 1. Tooltip, IconButton and admin modal integration

- [ ] 1.1 Build `Tooltip`, `IconButton` and the shared positioning helper in `frontend/src/ui/`. Cover shared live i18n copy and optional accessible-name context, native activation and disablement, hover delay and cancellation, keyboard focus and Escape, touch at 360 CSS px and at 64rem or wider, and the placement fallback order. Reuse the Vite browser fixture pattern from `selectArrow.spec.ts`. Exercise the compact row sizing, visible focus ring and punctuation review items in the fixture. Cover web-client/R33-S1 through R33-S2 and R34-S1 through R34-S4.
- [ ] 1.2 Adopt the shared close button in both `/admin` dialogs and give a visible tooltip priority over native Escape. Update the idle and pending dismissal cases, including no tooltip while busy. Cover the two-Escape sequence in each dialog on keyboard focus and pointer hover, assert focus and unchanged request count, and verify positioning under the app's existing CSP. Retain initial and replacement focus and existing failure coverage. Cover web-client/R32-S1 through R32-S7 in `adminDialogs.spec.ts`.

## 2. Menu primitive and fixture

- [ ] 2.1 Build `Menu` with the shared positioning helper. Exercise it in the browser fixture at desktop and 360 CSS px. Cover its native opener and ARIA, first item focus, wrapping arrow navigation, Home and End, both directions of Tab, Escape, outside click, selection focus and tooltip suppression while the popup is open. Cover web-client/R34-S5 and R35-S1 through R35-S6.

## 3. Screenshots and verification

- [ ] 3.1 Capture the final desktop and 360 CSS px screenshot set described in the visual plan in `frontend/screenshots/ui-tooltip-icon-button-menu/`. Include the Russian tooltip and list any unreachable states.
- [ ] 3.2 Run frontend lint, format check, unit tests, build and Playwright tests, plus `scripts/check-scenario-coverage.sh --strict`.

## Workflow follow-up

- Run the PR-level code and visual reviews. Request the code gate with its commit range and the final screenshot folder.
- Archive the change in the same PR after the code gate approval. Sync `web-client` and verify its scenario coverage.
- Mark the PR ready for final review by a code owner other than the engineer.
