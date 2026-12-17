# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title (`[web-item-true-false/R<n>-S<m>]` or `[web-content-items/R<n>-S<m>]`); tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots` while the temporary zshots spec exists; the full suite on all 3 projects is the `test-runner` role's, after the last slice. Read design.md "UI design" and the twins `frontend/src/items/test/` (the row shell, the dialog, the check, the mapper, the resync, the View) and `frontend/src/items/free-text/` (the repeated-status trick, the registration tests) before the first group.

## 1. Shared parts, the limits, the copy and the coverage script

- [ ] 1.1 Add `web-item-true-false` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`.
- [ ] 1.2 `frontend/src/ui/Choice.tsx`: the optional prop `invalid` on `ChoiceInput` and `Choice` (design.md decision 4: `aria-invalid="true"` only when true, no attribute otherwise; no style). New cases in a new file `frontend/src/ui/ChoiceInvalid.test.tsx` (web-item-true-false/R3-S17); the existing `ui/Choice.test.tsx`, `items/test/Editor.test.tsx`, `entry.test.tsx`, `Preview.test.tsx` and `StudentPage.test.tsx` pass with no edit.
- [ ] 1.3 `frontend/src/items/true-false/limits.ts` (the numbers of item-true-false R2: 1 and 25 statements, 500 characters; used for message text, hints, the counter and the repeat rule's over-limit skip only). Vitest tests of the helper against R3-S9.
- [ ] 1.4 The keys of design.md "Copy" in `src/i18n/en.json` and `ru.json` under `items.trueFalse.*` (the bundle parity and copy-rule tests pass: no three dots, no en or em dash, U+00A0 between a number and its unit, `ё`, the curly and `«»` quotes, the plural forms `_one/_other` in en and `_one/_few/_many/_other` in ru for `resetLive`).
- [ ] 1.5 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 2. The Editor, the check, the messages, the dialog

- [ ] 2.1 `frontend/src/items/true-false/messages.ts`: `trueFalseMessages(errors, snapshot)` and the snapshot (the rows' ids and emitted values), the placement of design.md decision 6 (the paths `payload.statements[i].text|answer`, `payload.statements`; the first code per path; the fallback to `fieldErrors.<code>`; a bare `payload`, `payload.allowNotStated` and an index the snapshot lacks give no message, so the count rule gives the banner), and the check returning all errors in one pass, or `null`. Vitest tests of the mapper and the check against web-item-true-false/R3-S8 to R3-S13.
- [ ] 2.2 `frontend/src/items/true-false/RemoveStatementDialog.tsx` (the third copy of `RemoveQuestionDialog` on `ui/Dialog.tsx`, `items.trueFalse.removeDialog.*`).
- [ ] 2.3 `frontend/src/items/true-false/Editor.tsx` and its CSS module (design.md decisions 2, 3, 4, 5 and 7): the group, the setting, the rows, the radios with `invalid` and `describedBy`, the counter, "Add statement", the focus map, the status, the registered check, the messages, the resync. Vitest tests of web-item-true-false/R2-S1, R2-S3 to R2-S11 and R3-S1 to R3-S14 in en and ru over a stubbed save and the application registry (R3-S2 to R3-S6 walk the switch-off per case: no statement set, one, several, the same count twice, switching on again).
- [ ] 2.4 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 3. The entry, the View and the preview

- [ ] 3.1 `frontend/src/items/true-false/entry.tsx` and its CSS module: the entry (`code` `true-false` from `catalogueRowOf('true-false')`, `initialPayload` `null`, `draftPayload`, `outlineText`, `project` total over `null` and unknown payloads, no `answerBody`, no `AnswerResult`) and the `View` (design.md decision 8). Vitest tests of web-item-true-false/R1-S1 to R1-S3, R4-S1, R4-S3 and R4-S6 (the component part).
- [ ] 3.2 Component tests of the preview over `ItemTypesContext` with the entry (R4-S7, R4-S8), the lesson preview page over the entry (R4-S9: picks local, no request, no `data-*` answer attribute) and the student lesson page with the entry and no `AnswerResult` (R4-S10, in en and ru).
- [ ] 3.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 4. Registration and the existing tests

- [ ] 4.1 Register `trueFalseEntry` as the eighth item of `ITEM_TYPES` in `frontend/src/items/registry.ts` (index 7, after `free-text`: web-item-free-text R1 stays true; the picker's order comes from the catalogue). Cover web-item-true-false/R1-S1 and R1-S4 (the picker part) over the application's registry.
- [ ] 4.2 Edit the existing tests that count entries (design.md "Existing tests this change edits"): `ItemPicker.test.tsx` (`:163`, `:173-184`, `:207-222`, `:388-397`, `:526`, `:535-567`, `:726-733`, `:822-829`), `testOnlySetup.test.ts:21-28`, `registry.test.tsx` (`:148-157`, `:208-260`, `:266-290`, `:317-323`), `ItemEditor.test.tsx:326-383`; read `StudentLessonPage.test.tsx:363`, `LessonPreviewPage.test.tsx:559` and the R2-S4, R2-S21, R2-S30 and R12-S7 unit tests first and name any edit; keep every assertion and every THEN (no weakening). The web-content-items scenarios MODIFIED by this change are R2-S2, S4, S19, S20, S21, R7-S1, R12-S6, R12-S9 and R13-S4.
- [ ] 4.3 Edit the existing Playwright specs: `e2e/items.spec.ts` (R2-S2 `:2569-2584`, R2-S9 `:2664-2678` and R2-S20 `:2761-2780` press one more Tab, R2-S13 `:2916-2921` if it counts entries, and R2-S3, R2-S22 and R2-S23 where the eight-entry panel may be clamped: read them and apply the minimal change, naming it), `e2e/russianFit.spec.ts:507-562` (R2-S19, the eighth entry asserted and measured, the `nth` indexes shifted), `e2e/itemTest.spec.ts` web-item-test/R4-S4 (`:2019-2030`, four buttons), `e2e/itemNumeric.spec.ts` web-item-numeric/R4-S4 (`:1960-1966`, four buttons, `nth(2)`), `e2e/itemFreeText.spec.ts` web-item-free-text/R4-S4 (`:1444-1450`, four buttons, `nth(3)`); read `lessonPreview.spec.ts`, `typeCatalogueFit.spec.ts`, `itemsPhone.spec.ts`, `focusRing.spec.ts` and `studentResults.spec.ts` and name any edit.
- [ ] 4.4 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`; run `items`, `russianFit`, `itemTest`, `itemNumeric`, `itemFreeText` and `typeCatalogueFit` on `desktop-chromium` with `--grep-invert zshots`.

## 5. Real-backend Playwright: the draft, the creation, the layout of the rows and the errors

- [ ] 5.1 `frontend/e2e/itemTrueFalse.spec.ts` against the real backend, tests titled `[web-item-true-false/R<n>-S<m>]`, on `desktop-chromium`, `phone-chrome` and `phone-safari` (as `itemFreeText.spec.ts` and `itemTest.spec.ts`; read them and `itemDraft.spec.ts` for the seeding and helpers first). First measure: read the width of the form column at 360, 1280, 1440, 1600 (tree shown, two-column editor) and 1920 (tree shown), and the widths of the three editor radios and of the three View boxes in en and ru, and compare with the cited 336, 551, 640, 419.5, 579.5, 289.9, 343.3, 315.1 and 411.6; a measured value that differs is reported and the scenario wording is fixed in the same PR as a stop-list item, not weakened. Then R1-S5 (the pick, the one `POST`, the address, the row), R1-S6 (Discard sends nothing), R2-S2 (the stacked row at the five widths, en and ru, the wrap of the Russian radios at 360, the rings and gaps, no horizontal scroll at 360), R2-S5 (the keys on Linux Chromium), R3-S15 (the real `TOO_LONG` with 501 letters) and R3-S16 (25 blank statements, the footer reachable).
- [ ] 5.2 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run `itemTrueFalse` on `desktop-chromium` with `--grep-invert zshots`, then on `phone-chrome` and `phone-safari` once.

## 6. Real-backend Playwright: the view and the pages

- [ ] 6.1 In the same spec (read the tests of group 5 first and use the same helpers) the layout and state claims jsdom cannot prove: R4-S2 (the keys, Tab through the groups), R4-S4 (the computed look of an option box: idle, hover, checked, focus), R4-S5 (the boxes at the preview widths 312, 527, 616, 427.5, 395.5 and 555.5, en and ru, where each wraps or not, the gaps, the 100-letter word, no horizontal scroll at 360), R4-S9 (the lesson preview page at 1280 and 360: a request log with no request for the picks, no `data-*` answer attribute; read `lessonPreview.spec.ts` first for the seeding), R4-S10 (the student page at 360 and 1280, item column 336 and 640, one row or two as the scenario says) and R1-S4 (the row at 80rem and at 360 in en and ru, the picker's four entries in "Questions").
- [ ] 6.2 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`itemTrueFalse`, `itemFreeText`, `itemNumeric`, `itemTest`, `itemMatching`, `itemDraft`, `itemDropdown`, `itemGapFill`, `items`, `itemsPhone`, `focusRing`, `russianFit`, `typeCatalogueFit`) on `desktop-chromium` with `--grep-invert zshots`. The `test-runner` role then runs the full suite on all 3 projects.

## 7. Shots, live check, review

- [ ] 7.1 Capture the shot list of design.md "UI design" (5 full screens and 6 crops: C1 to C6) in `frontend/screenshots/ui-item-true-false/` by `.agents/zshots.md`; all shots are 1280x800.
- [ ] 7.2 Write the live-check content for L1 to L10 of design.md for the PR block (L2 reads the Russian copy; L5 the screen readers on D5 and D6); run the bug hunt (`.agents/reports/bug-hunt/ui-item-true-false-1.md`), which looks for timing and cross-tab bugs (the switch-off during a Save in flight, a remove during a Save, the status after a resync).
- [ ] 7.3 Run the code review gate with `code-gate-reviewer` and `visual-reviewer` together (the review range, the screenshot folder and the live-check plan); a fresh `reviewer` checks the diff of the existing tests named in design.md against their scenarios (no assertion dropped, no THEN weakened) and that the "Must not change" tests of `ChoiceInput`'s users are untouched.

## Workflow follow-up

- Run the code review gate as 7.3 says, and the full 3-project `test-runner` run after the last slice.
- List in the PR block "Decisions to check" the stale design-source lines of design.md with their proposed wording, the Russian-draft note and D1, D2, D5, D6 and D14; nothing under `.agents/design/` is edited; the engineer decides, and the reason to list them is the same-PR rule of `.agents/design/index.md`.
- The orchestrator posts the follow-up comments of D15 on #754, #753 and #536.
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-item-true-false` R1, R2, R3, R4; MODIFIED `web-content-items` R2, R7, R12, R13; MODIFIED `web-item-numeric` R4; MODIFIED `web-item-free-text` R4) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
