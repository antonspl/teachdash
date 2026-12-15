# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[web-content-items/R<n>-S<m>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice for the `frontend-implementer`. `web-content-items` is already in `FRONTEND_CAPABILITIES`; nothing is added. No code or tests are written at the spec stage.

## 1. The markup parser module

- [ ] 1.1 `frontend/src/items/gapFill/markup.ts`: `parseGapMarkup(text, form)` and `toMarkup(segments, form)` for the forms `gap-fill`, `dropdown` and `word-box`, one escape table, a total parser with errors `{code, gap, index}` (design.md decision 1). No dependency. Cover web-content-items/R9-S1 with a Vitest table test (every row, every form, Cyrillic, ё and е, emoji, newlines) and R9-S2 with a seeded loop (a fixed seed, the failing seed in the message).

## 2. The check contract and the shared UI pieces

- [ ] 2.1 `items/registry.ts`: `registerCheck` joins `EditorProps`. `ui/EditorPane.tsx` (`ItemForm`) and `pages/LessonPage.tsx`: run the registered check on submit before `onSave`, for a saved item, for the first Save of a draft and for Enter in the Title field; its errors become the `errors` the Editor receives through the existing effect (first marked control focused, banner by the count rule); no request, the in-flight guard not taken, the errors cleared when the next Save starts, the registration removed when the Editor unmounts (design.md decision 3). Read the R7-S4, R7-S6, R7-S13 and R7-S14 tests and the R8-S3 and R16-S1 tests first and name any expectation that changes in the slice report. Cover web-content-items/R7-S4, R7-S8 (type test), R7-S15, R7-S16, and the "when the check finds nothing" wording of R8-S3 and R16-S1.
- [ ] 2.2 `ui/TextArea.tsx` gets `hint`, `invalid` and `describedBy`; new `ui/FieldErrors.tsx` (the list under a control) and `ui/InlineAnswerInput.tsx` (`--answer-width`, `--control-height`, spellcheck and autocorrect off), tokens only, no new token. Vitest component tests for each; no existing `TextArea` caller changes its output.

## 3. The gap-fill entry: Editor, View, outline and copy

- [ ] 3.1 `items/gapFill/entry.tsx` and `entry.module.css`: the entry (`code` `gap-fill`, names, icon `tType`, `initialPayload` `null`, `draftPayload` `{segments: []}`, `outlineText`, `project`) registered after Theory in `ITEM_TYPES`; add the keys of design.md "Copy" to `src/i18n/en.json` and `ru.json` (the bundle and copy-rule tests pass). Cover web-content-items/R9-S3, R11-S6 and R11-S7.
- [ ] 3.2 The `Editor`: the markup text area with the hint (R9-S4); local text state, no emit on mount, the resync rule (R9-S5, R9-S6); the registered check returning the syntax errors; the message list from the parse and the mapping of backend paths to gap numbers (R10-S1, R10-S2, R10-S4, R10-S5, R10-S6, R10-S7, R10-S8, R10-S9). Component tests in en and ru, over the application registry and over a stubbed save.
- [ ] 3.3 The `View`: the text and one `InlineAnswerInput` per gap, local state, the empty states (R11-S1, R11-S2, R11-S3, R11-S4 at 360 in the Playwright part of 4.1, R11-S5).
- [ ] 3.4 Existing tests (D7, D8): give the tests that name `gap-fill` as the unregistered type the code `unregistered-type`; update the tests of the picker for two entries and of the Editor props; the list is in design.md "Existing tests this change edits". Record this as a run decision in the slice report; no assertion is dropped and no THEN is changed; a fresh `reviewer` checks the test diff against the scenarios (R1-S4, R2-S2, R2-S4, R2-S8, R2-S9, R2-S19, R2-S20, R2-S21, R7-S1, R7-S3).

## 4. Real-backend Playwright, shots and live checks

- [ ] 4.1 `frontend/e2e/itemGapFill.spec.ts` against the real backend, tests titled `[web-content-items/R<n>-S<m>]`, on `desktop-chromium`, `phone-chrome` and `phone-safari` (as `itemDraft.spec.ts`): R9-S7 (pick, no `POST`, type, Save once, the one `POST` body, one row with the new id), R9-S8 (discard an edited draft, no request), R10-S3 (the untouched first Save, the message at the text area, no banner, also in ru), R11-S4 (360 px, 25 gaps and a long word, no side scroll), R9-S4 at 360.
- [ ] 4.2 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`itemGapFill`, `itemDraft`, `items`, `itemsPhone`, `focusRing`, `russianFit`) on `desktop-chromium` with `--grep-invert zshots`. The `test-runner` role then runs the full suite on all 3 projects.
- [ ] 4.3 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-gap-fill/` by `.agents/zshots.md`, and carry out the live-check items L1 to L8, recording the results in the PR block.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan; a fresh `reviewer` checks the diff of the existing tests named in design.md against their scenarios.
- List in the PR block "Decisions to check" the stale design-source lines of design.md (`design-code.md` 244, 277-281, 345, 358, 377, 418 and `product-brief.md` 43) with their proposed wording; nothing under `.agents/design/` is edited (D9).
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-content-items` R9, R10, R11; MODIFIED R1, R2, R7, R8, R16) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
