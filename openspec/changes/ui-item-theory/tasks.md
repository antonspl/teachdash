# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[web-content-items/R<n>-S<m>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `--project=desktop-chromium --grep-invert zshots`; the test-runner role runs the full suite on all 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`) after the last slice, not the implementer. Each group is one slice for one `frontend-implementer` context under about 150k and names the files it edits. `web-content-items` is already in `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`: add nothing there. The existing tests each group edits are listed in design.md "Existing tests this change edits"; an existing test outside that list is named in the slice report and the PR before it is edited. Phone scenarios run on `phone-chrome` and `phone-safari` in `e2e/itemsPhone.spec.ts`, with the Tab-walk skip for mobile WebKit as `partsPhone.spec.ts` has it; scenarios at 64rem and wider set their width and run on `desktop-chromium` only.

## 1. API, registry and strings

- [ ] 1.1 Add `updateItem` to `frontend/src/api/items.ts` (`PATCH .../items/{itemId}` with `{version, title, payload}`, the item answered) with tests in `api/items.test.ts`, and `replaceItem(partId, item)` to `pages/useItems.ts` with a test in `pages/useItems.test.tsx`. Done when the unit tests pass.
- [ ] 1.2 Add `src/items/registry.ts` (the entry type of design.md decision 1, `ITEM_TYPES`, `entryFor`, `ItemTypesContext`) and the Theory entry (names, icon, `initialPayload` in the UI language, `outlineText`, `project`, a placeholder `Editor` and `View` to be finished in groups 2 and 6). Switch `ui/ItemPicker.tsx` and `ui/ItemRows.tsx` to the registry (remove `PICKER_TYPES`, `TYPE_ICONS`, `itemTypeKey`), keeping the "Other" fallback; edit `ui/ItemPicker.test.tsx` and check `pages/LessonPage.test.tsx` (R1-S4 at :1158). Cover web-content-items/R7-S1, R7-S2, R7-S8 (type test) and R7-S9.
- [ ] 1.3 Add every key of design.md "Copy" to `en.json` and `ru.json` (U+00A0 where marked); add the `[web-content-items/R8-S34]` test of `items.editor.saving` and `errors.ITEM_LIMIT_REACHED` to `i18n/busyLabels.test.ts` (the `[web-client/R29-S5]` list stays) and the two `TOO_LONG` keys to the closed list of `i18n/copyRules.test.ts`; `parity.test.ts` stays green. Cover web-content-items/R8-S34.

## 2. The editor form: Title field, Theory editor, footer states and the lang rule

- [ ] 2.1 Add `src/ui/TextArea.tsx` and the Theory `Editor` (label "Text", 12 rows, vertical resize, no `maxlength`, `lang`); add `pages/useItemDraft.ts` (design.md decision 2); rebuild `ui/EditorPane.tsx` and its CSS in one column for a registered type: head, Title field, the entry's `Editor` with `payload`, `onChange`, `errors`, `lang`, `onBusy`, then `ui/EditorFooter.tsx` with Save, Discard and the note (saved, unsaved, busy under `onBusy(true)`); an unregistered type keeps the head alone. The page passes `targetLanguage ?? instructionLanguage` (UI language when the course request failed). Rewrite the R1-S19 and R1-S22 tests of `ui/EditorPane.test.tsx` and `e2e/items.spec.ts` (:1197, :1280). Cover web-content-items/R1-S19, R1-S22, R7-S3 to R7-S5, R7-S10, R7-S12, R8-S1, R8-S2.
- [ ] 2.2 Focus after a pick goes to the new item's Title input on desktop and in the phone editor view; edit `e2e/items.spec.ts` R2-S14 (:2173) and `e2e/itemsPhone.spec.ts` R2-S15 (:603). Cover web-content-items/R2-S14, R2-S15.
- [ ] 2.3 Add `DiscardChangesDialog` to `pages/ItemDialogs.tsx` (with `ItemDialogs.test.tsx` cases) and wire it to Discard: "Keep editing" first and focused, the danger "Discard changes", Escape, focus back to Discard or to the Title input. Cover web-content-items/R8-S10 to R8-S12.

## 3. Save and its errors

- [ ] 3.1 Save: one `PATCH` under the item request guard, the busy state, a second press ignored, a Save with no changes, success (`replaceItem`, note, hidden status "Changes saved.", focus restore to Save or where the teacher moved it), typing during the request, moves and list reloads keeping the draft, Delete with its own dialog only, the 401 flow. Cover web-content-items/R8-S3 to R8-S9 and R8-S21 (a new test in `auth/sessionEnded.test.tsx` only if the slice names it first).
- [ ] 3.2 Errors: placement per web-client R17's rule (title, `payload.<path>` into the `Editor`'s `errors`, focus on the first invalid control), the Theory messages per code, the Title messages per code, the footer banner for unplaced 400, `MALFORMED_REQUEST`, 5xx and network, no client blank or length check. Cover web-content-items/R7-S6, R7-S11, R8-S13, R8-S14.

## 4. Version conflict and deleted item

- [ ] 4.1 409 `VERSION_CONFLICT`: the banner with "Save again" and "Load saved version", the list request after it under the guard, `base` from the listed item (head and row show the saved state), "Save again" and Save with the fresh version, "Load saved version" through the dialog, a repeated 409, the failed list request with "Try again", the item missing from the list. 404 `NOT_FOUND`: the gone banner, Save and Discard hidden, focus on "Close item", the row kept; "Close item" runs the gone path of R3-S13, R3-S23 and R3-S28. Cover web-content-items/R8-S15 to R8-S20 (`EditorPane.test.tsx` or a new `pages/ItemEditor.test.tsx`, `e2e/items.spec.ts`, `e2e/itemsPhone.spec.ts`).

## 5. Unsaved-changes guard

- [ ] 5.1 Add `ui/LeaveGuard.tsx` (provider in `ui/AppFrame.tsx`) and use it in `ui/Rail.tsx` (rail links, the menu's "Profile"), `ui/LessonTree.tsx` (links to another lesson or a part of another lesson) and the lesson page (row press, picker entry before the `POST`, the phone back button); `beforeunload` only while there are unsaved changes; no interception of browser Back and Forward. Cover web-content-items/R7-S3 (no question for "Other"), R8-S22 to R8-S28 (`e2e/items.spec.ts`, `e2e/itemsPhone.spec.ts`, a new `ui/LeaveGuard.test.tsx`). `frame.test.tsx` and `e2e/rail.spec.ts` stay green unchanged.

## 6. Preview and layout

- [ ] 6.1 The "How students see it" section: the Theory `View` (`Content` with `lang` and `headingLevel={4}`, the empty line for a blank text), the preview following the draft through `useDebouncedCallback` with a new `PREVIEW_DEBOUNCE_MS` (300), set at once on open, Discard and "Load saved version"; the phone type-name line. Cover web-content-items/R7-S7, R8-S29, R8-S30, R8-S33.
- [ ] 6.2 Layout: the `editor` container, two columns from `50rem` with the sticky preview, the sticky footer in the pane and above the tab bar with `scroll-padding-bottom`, long input without page-level horizontal scroll. Rewrite the R3-S27 test of `e2e/items.spec.ts` (:1666) for the one-column case and add R3-S31. Cover web-content-items/R3-S27, R3-S31, R8-S31, R8-S32. Run lint (with the design-token check).

## 7. Verification, shots and live check

- [ ] 7.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`items`, `itemsPhone`, `rail`, `russianFit`, `focusRing`) on `desktop-chromium` with `--grep-invert zshots`. The test-runner role then runs the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` and records the result in the PR. Every scenario of the delta (R1-S19, R1-S22, R2-S14, R2-S15, R3-S27, R3-S31, R7-S1 to R7-S12, R8-S1 to R8-S34) has a test whose title starts with its ID.
- [ ] 7.2 Capture the shot list of design.md "UI design" (S0 before from `main`, S1 to S4, crops C1 to C10, C10 pixel-compared to the #118 shots) in `frontend/screenshots/ui-item-theory/` by `.agents/zshots.md`, and carry out live-check items 1 to 11 on the routes and states design.md names; record each state and item exercised, each not exercised and why. Proof: the PNGs and the results in the frontend-implementer's report and the PR block.

## 8. Design code

- [ ] 8.1 Update `.agents/design/design-code.md` as design.md decision 12 says (the builder footer, the preview and the two columns as built, the autosave line, the focus line "built by #119", the #119 line of the open list), as `.agents/design/index.md` requires; run `scripts/check-design-index`. Proof: the diff of the file and a line in the PR description.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan; a fresh `reviewer` checks the diff of the existing tests named in design.md against their scenarios.
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-content-items` R7 and R8, MODIFIED R1, R2 and R3) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
