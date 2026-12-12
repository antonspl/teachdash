# Tasks

This is a frontend-only change. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Scenario IDs refer to the deltas unless a regression is named explicitly. Targeted Playwright runs use `--project=desktop-chromium --grep-invert zshots`; the test-runner role runs the full suite on all 3 projects after the last slice. Every slice is sized for an agent context under about 150k: it touches one separable piece (listed in its group) and names the files it edits.

Test files. New: `frontend/src/api/items.test.ts`, `frontend/src/pages/useItems.test.tsx`, `frontend/src/pages/ItemDialogs.test.tsx`, `frontend/src/ui/ItemPicker.test.tsx`, `frontend/src/ui/pickerPlacement.test.ts`, `frontend/src/ui/EditorPane.test.tsx`, `frontend/src/ui/useRevealedParts.test.tsx`, `frontend/e2e/items.spec.ts`, `frontend/e2e/itemsPhone.spec.ts` (phone and Safari checks, if `items.spec.ts` grows too large), and a shared real-backend helper `frontend/e2e/itemSetup.ts` (`realLesson`, `post` items, as `parts.spec.ts` has them in-file). Existing files that are edited (named here at the spec stage, engineer decision 5(a); no other existing test file is edited without a new decision):

- `frontend/src/pages/LessonPage.test.tsx`: every `/parts` mock needs the items route for each part (an unknown URL answers 500); `parts.empty` is asserted at :250-258 and now comes with `items.empty` and counts; the reveal rule changes the "every head shows all four buttons" assertions (modified R9-S2, R9-S15).
- `frontend/src/pages/PartDialogs.test.tsx`: `parts.empty` at :366, :374 and :1081, and buttons found by name that are now not rendered when a part's head is hidden; the mocks gain the items routes.
- `frontend/src/ruPages.test.tsx`: the Russian page checks, `backend()` at :909-1180 answers 500 for unknown URLs (:157), so it gets the items routes, and the new Russian strings are checked for no English (modified R9-S15, R1-S27).
- `frontend/src/pages/pages.test.tsx`: the shared page checks (:625-640) cover the lesson page's builder layout; the third pane and the item rows must keep one `h1`, the landmarks and the skip target.
- `frontend/src/frame.test.tsx`: the rail and the lesson route (:290-310); its lesson page mock needs the items routes.
- `frontend/src/auth/sessionEnded.test.tsx`: the 401 flow per request (:165-300); the items requests and the item create, move and delete are added (R1-S28, R2-S18, R3-S25).
- `frontend/src/App.test.tsx`: the route table and role guard; the lesson route's mocks need the items routes.
- `frontend/src/i18n/translations.test.tsx`: the language resources (:85-125); the lesson page mocks in it need the items routes.
- `frontend/src/i18n/copyRules.test.ts`: the neutral-tone and ru typography rules over the bundles; the `items.*` keys are covered, a line only if it lists groups.
- `frontend/src/i18n/busyLabels.test.ts`: an exact `BUSY_KEYS` count (:6-16); `items.adding` and `items.delete.confirming` raise it.
- `frontend/src/i18n/parity.test.ts`: automatic; a line only if it lists key groups.
- `frontend/e2e/parts.spec.ts`: `mockLessonPage` needs an items route per part; R9-S14 at 360 px (:318) runs with items; the real-backend tests use `en.parts.empty` (:444, :548) and `partTitles()` over `h2` (:432), which stay valid only while item headings are not `h2` in the part list.
- `frontend/e2e/partsPhone.spec.ts`: the Russian Tab walk (:154-169) now meets rows and "Add item"; the 640 px clip scan (:172-188) and `mockLesson` need the items routes.
- `frontend/e2e/focusRing.spec.ts`: the list of controls checked for a focus ring (:116-178) gains the rows, "Add item", the picker entries and the editor head's buttons.
- `frontend/e2e/russianFit.spec.ts`: the Russian fit of pages and dialogs (:395-431) gains the items, the picker and the delete dialog.
- `frontend/e2e/rail.spec.ts`: the rail's current item on sub-routes (:1633); its lesson mock needs the items routes (low risk).
- Checked and not edited: `frontend/e2e/courseStudentsFit.spec.ts` and `frontend/e2e/lessons.spec.ts` walk the course page only (the latter asserts the title link's `href` and never opens the lesson page), so they do not cross the lesson page; `frontend/e2e/dataTable.spec.ts` mounts its own fixture; `frontend/src/pages/CoursePage.test.tsx` renders the course page only. No test of `ui/Menu`, `ui/Dialog`, `ui/Button` or `ui/Content` is edited: the change adds `ui/pickerPlacement.ts` instead of changing `ui/overlayPosition.ts` or `ui/Menu.tsx`, and shared components keep their props. If a slice finds it must change a shared component with a test (`Dialog.test.tsx`, `Button.test.tsx`, `StatusMessage.test.tsx`, `Content.test.tsx`), it names the test file in the slice's report and the PR before editing it.

## 1. Items API client, strings and token

- [ ] 1.1 Add `api/items.ts` (`listItems`, `createItem`, `moveItem`, `deleteItem`; ids stay strings) next to `api/parts.ts`; `api/items.test.ts` covers the client at unit level. Add every `items.*` key of design.md, `errors.ITEM_LIMIT_REACHED` and the Russian plural forms in `en.json` and `ru.json`; keep `parity.test.ts`, `copyRules.test.ts` and `busyLabels.test.ts` green (the last gets `items.adding` and `items.delete.confirming`). Add `--editor-title-min: 20rem` to `tokens.css`. Files: `api/items.ts`, `api/items.test.ts`, `i18n/en.json`, `i18n/ru.json`, `i18n/busyLabels.test.ts`, `styles/tokens.css`, `i18n/copyRules.test.ts` if needed.

## 2. Items in the outline

- [ ] 2.1 Add `pages/useItems.ts` and wire it into `LessonPage.tsx`: one items request per part in parallel after the parts load, per-part loading, failed and ready states with "Try again", the late-answer guard, the 401 flow; every `navigate(...)` of the page keeps the search string. Add the items routes to the mocks of the existing tests named above that render the lesson page (`LessonPage.test.tsx`, `PartDialogs.test.tsx`, `frame.test.tsx`, `App.test.tsx`, `translations.test.tsx`, `ruPages.test.tsx`, `pages.test.tsx`, `sessionEnded.test.tsx`, `e2e/parts.spec.ts`, `e2e/partsPhone.spec.ts`, `e2e/rail.spec.ts`). Cover web-content-items/R1-S5, R1-S6, R1-S28.
- [ ] 2.2 The rows and the part body: the list named "Items in “{{title}}”", the row button (type icon, short name, first non-blank line, wrapping, unknown type), the count beside the part name, the empty text and the quiet "Add item" button (not yet opening anything), and every row state of the closed list (default, hover, pressed, selected from 64rem, focus, selected plus focus, no selected row on phones). Cover web-content-items/R1-S1 to R1-S4, R1-S7 to R1-S14.
- [ ] 2.3 Selection in `?item=<id>`: choose a row (replace from 64rem, push below it), deep link, unknown id dropped only after every part answered, focus stays on the row from 64rem. Cover web-content-items/R1-S15 to R1-S17.

## 3. The reveal rule

- [ ] 3.1 `useRevealedParts` and `PartOutline.tsx`: the three sources (selected from 64rem, keyboard focus by `:focus-visible`, last action), the always-shown cases (empty, loading, failed, phones), hidden buttons not rendered, the limit of three, the mouse-down rule. Cover web-content-structure/R9-S16 to R9-S29 and the modified R9-S2 (`LessonPage.test.tsx`, `PartDialogs.test.tsx`, `useRevealedParts.test.tsx`, `e2e/parts.spec.ts`, `e2e/items.spec.ts`).
- [ ] 3.2 Scroll compensation after layout and before paint for a click and for a Tab into a hidden part, and the tab order across parts. Cover web-content-structure/R9-S30 to R9-S33 (Playwright, `e2e/items.spec.ts`).

## 4. The editor pane

- [ ] 4.1 The third pane in `ui/Page.tsx` and its CSS (`--outline-width` returns, the sticky editor pane, the drawer band), the editor pane's states (prompt, loading while `?item` is set, the unknown id), the head's identity block (icon, heading `h2` with `tabindex="-1"`, position line, no-title heading, long title) and the read-only `Content` body in the course language. Cover web-content-items/R1-S18 to R1-S23.
- [ ] 4.2 The editor head's buttons and their closed list of placements from 64rem: EH1 and EH2 with `--editor-title-min`, "Up", "Down", "Delete" in the visual order, the accessible names, "Up" and "Down" disabled at the ends. The buttons act in groups 8 and 9. Cover web-content-items/R3-S1, R3-S2, R3-S5.

## 5. Phones: two views

- [ ] 5.1 The outline and editor views below 64rem chosen by `?item`, the title bar's back button to the outline named "Back: {lesson}", focus on the editor heading after a tap and on the open row after back (button and browser Back), the phone head EV1 and EV2 ("Delete" on the title line, "Up" and "Down" below, order Delete, Up, Down). Cover web-content-items/R1-S24 to R1-S26 and R3-S3, R3-S4 (`e2e/itemsPhone.spec.ts`, `e2e/partsPhone.spec.ts`).

## 6. The type picker

- [ ] 6.1 `ui/pickerPlacement.ts` (the pure placement function) and `ui/ItemPicker.tsx`: the disclosure, the popover placements PK1 to PK5, the inline panel PK6, Escape, Tab out, an outside press, a second press, one picker at a time, focus on open. Cover web-content-items/R2-S1 to R2-S12 and R2-S20 (`pickerPlacement.test.ts` for R2-S5, `ItemPicker.test.tsx`, `e2e/items.spec.ts`).

## 7. Add an item

- [ ] 7.1 Pick Theory: the create request with the placeholder in the UI language, the busy state, the appended and selected item, the count, the hidden status, focus on the editor heading, the failure banner with focus on the pressed entry, the 409 limit (a real-backend run with 50 `POST`s), the 401 flow, Russian and 360 px. Cover web-content-items/R2-S13 to R2-S19 (`e2e/items.spec.ts`, `e2e/itemSetup.ts`, `sessionEnded.test.tsx`, `russianFit.spec.ts`).

## 8. Move

- [ ] 8.1 "Up" and "Down" in the editor head: the move target from the shown index, the reload, the position line and the hidden status, focus on the pressed button or the other one, repeated presses ignored, the failed move alert under the head, the failed reload with "Try again", the gone item (404). Cover web-content-items/R3-S6 to R3-S13.

## 9. Delete

- [ ] 9.1 `pages/ItemDialogs.tsx` (`DeleteItemDialog`: "Keep item" first, the danger "Delete item", busy and failed states), the local removal and reload, focus on the next row, else the previous, else "Add item", Keep and Escape back to "Delete", the 404 rule, the failed reload, the phone return to the outline, Russian, 401. Cover web-content-items/R3-S14 to R3-S25 (`ItemDialogs.test.tsx`, `e2e/items.spec.ts`, `e2e/itemsPhone.spec.ts`).

## 10. Russian, phone and keyboard

- [ ] 10.1 Check the Russian copy and the 360 px layout of the lesson page with items, the picker, the editor view and the delete dialog, the keyboard order (rows, "Add item", editor pane), Escape and focus return, 200% zoom, and the modified R9-S15. Cover the Russian, phone and keyboard scenarios (R1-S27, R2-S19, R3-S24, R9-S15, R9-S21), and add the items to `russianFit.spec.ts`, `focusRing.spec.ts`, `ruPages.test.tsx` and `pages.test.tsx`.

## 11. Verification and evidence

- [ ] 11.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`items`, `itemsPhone`, `parts`, `partsPhone`, `rail`, `russianFit`, `focusRing`) on `desktop-chromium` with `--grep-invert zshots`. The test-runner role runs the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` after the last slice and records the result.
- [ ] 11.2 Capture the shot list of design.md "UI design" (4 full screens and the crops: rows, part heads, editor head and pane, picker, messages and dialog, phone crops, the before crop) in `frontend/screenshots/ui-item-list/` by `.agents/zshots.md`, one shot or crop per state of every closed list and of every state named in "UI design" (PK4 and PK5 are named as without a picture), and carry out the live-check items; record each state exercised, each not exercised and why.

## 12. Design code

- [ ] 12.1 The frontend-implementer updates `.agents/design/design-code.md` in the code phase: record the picker's roles and keyboard ("Open, decided in #118"), the phone editor head and back button, the three-pane decisions (`--outline-width` returns), the reveal rule as built, the closed list of states and the new token, as `.agents/design/index.md` requires; autosave stays open (#119). Run `scripts/check-design-index`. Proof: the diff of the file and a line in the PR description.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan.
- Archive the change in the same PR after code approval; sync the deltas (new `web-content-items` R1-R3, modified `web-content-structure` R9) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
