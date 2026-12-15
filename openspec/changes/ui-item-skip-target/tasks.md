# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[web-content-items/R<n>-S<m>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice. No code or tests are written at the spec stage.

## 1. The component, the target and the strings

- [x] 1.1 Add `frontend/src/ui/SkipLink.tsx` and `SkipLink.module.css` (design.md decision 1: an `<a href="#<id>">` with `onClick` that calls `preventDefault`, then focuses the element with that id; hidden by the visually-hidden rule, shown on `:focus` as the overlay of "UI design"; no new token) with `SkipLink.test.tsx` covering the look-independent behaviour: focus moves, no URL change, no navigation. Cover web-content-items/R14-S2 at the unit level.
- [x] 1.2 Give the editor head's title `h2` an exported id constant (`ui/EditorPane.tsx`) and add `items.editor.skip` to `src/i18n/en.json` ("Go to the item editor") and `ru.json` («Перейти к редактору элемента»). Done when `i18n` tests and `copyRules.test.ts` pass.

## 2. The two call sites

- [x] 2.1 In `ui/PartOutline.tsx` give `PartList` a `before` slot, always rendered, holding the first `SkipLink` inside a wrapper with `position: relative` (the anchor of its overlay; `pages/LessonPage.tsx` passes the link), and give `ui/ItemRows.tsx` a slot that renders the second inside the selected row's `li` after its button (the `li` gets `position: relative` in `ItemRows.module.css`, the anchor of the second overlay), both only when `wide && editorView.kind === 'item'`, the target being the head's id: the link focuses the element with the exported id (the head `h2`, `tabindex="-1"`). Cover web-content-items/R14-S1, R14-S2, R14-S3, R14-S5, R14-S6, R14-S7 with Vitest tests in `LessonPage.test.tsx` and `ItemRows.test.tsx` where a component test can show them.
- [x] 2.2 Playwright in `e2e/items.spec.ts` (and `e2e/itemsPhone.spec.ts` for the phone run of R14-S6): one test per scenario R14-S1 to R14-S8, each with `[web-content-items/R14-S<m>]` first in its title. R14-S4 seeds a part of 50 items and counts the Tab presses (the first run from the top, the second from the focused row 30). R14-S8 runs in `ru` and checks the wrap and the page's horizontal scroll. R14-S1 and R14-S3 assert the bounding box of the focused link (first: within the part list's top edge and the first head's box; second: its top at or below the row button's bottom, within the list item's inline extent and above the bottom edge of what follows the row) and that no other element's box changes. The click run of R14-S2 asserts focus on the heading and no ring claim; the ring is asserted in the Enter run only.
- [x] 2.3 Edit the two existing tab-order tests (M9): `e2e/items.spec.ts` [web-content-structure/R9-S33] (near line 1101; its scenario is MODIFIED by M10) and the editor head order test (near line 503) gain the new stop where an item is selected; the R1-S27 test is checked against the reworded clause. The change adds a stop and weakens no assertion.

## 3. Verification, shots and live check

- [x] 3.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`items`, `itemsPhone`, `focusRing`, `russianFit`) on `desktop-chromium` with `--grep-invert zshots`. The `test-runner` role then runs the full suite on all 3 projects.
- [x] 3.2 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-skip-target/` by `.agents/zshots.md`, and carry out live-check items 1 to 7, recording the Tab counts of item 1 in the PR block. Item 1 repeats the #118 live-check item for the long tab path and must pass with the links.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan; a fresh `reviewer` checks the diff of the existing tests named in design.md against their scenarios.
- List in the PR block "Decisions to check" the stale text of `.agents/design/design-code.md` (Components/Builder, the Editor bullet "the tab order follows ...") with the proposed wording (M8); nothing under `.agents/design/` is edited.
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-content-items` R14, MODIFIED `web-content-items` R1, MODIFIED `web-content-structure` R9) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
