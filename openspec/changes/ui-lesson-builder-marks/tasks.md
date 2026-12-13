# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `--project=desktop-chromium --grep-invert zshots`; the test-runner role runs the full suite on all 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`) after the last slice, not the implementer. Each slice is sized for one agent context under about 150k: group 1 is the marker, group 2 the two buttons and their flows, group 3 the final shots and the live check. `web-content-structure` is already in `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`: add nothing there.

## Existing test files

Existing test files whose existing tests are edited, each with the scenario and the reason (named at the spec stage). Every edit follows a THEN reworded by MODIFIED R9 (proposal decision 2); no assertion is dropped without a replacement that checks what the reworded THEN still says. The code phase starts a fresh `reviewer` on the diff of these existing tests against their scenarios.

- `frontend/src/pages/LessonPage.test.tsx`, `[web-content-structure/R9-S8]` (about :534-535, group 2): the assertion that the tree has no "Add lesson" button goes, because the reworded THEN no longer says it ("Add lesson" is R20). It is replaced by an assertion of the THEN that stays, "the lesson rows show no count": each lesson row of the tree holds only its chevron and its link, and its text is the lesson title only. The comment "there is no count and no 'Add lesson'" becomes "there is no count".
- `frontend/src/pages/LessonPage.test.tsx`, `[web-content-structure/R9-S12]` (the first R9-S12 test, about :766-768, group 1): its assertion stays (one tree link with `aria-current="page"`); an assertion is added that no tree link has `aria-current="true"` after the pick, the reworded THEN ("no bar or `aria-current` marks 'Quiz'").
- `frontend/e2e/partsPhone.spec.ts`, `[web-content-structure/R9-S15]` (about :155-180, group 2): the expected order gains `ru.lessons.add` after the link «На рынке» and `Переименовать: Приветствия` (`ru.lessons.rename.actionFor`) before `Удалить: Лексика`, the reworded THEN; no entry is dropped, and the loop's 40-step limit still covers the walk.

Checked at the spec stage and not expected to be edited (new tests may be added to these files; an existing test is not changed):

- `frontend/src/pages/LessonPage.test.tsx` `[web-content-structure/R9-S3]` (about :279-280, `within(main()).queryByRole('button')` is null while loading): stays as is and guards R20-S14 ("Rename" is not rendered while loading).
- `frontend/e2e/focusRing.spec.ts` (about :164-178): each control is searched with its own 40-step limit; the walk from the chevron of "Greetings" to the first part's "Delete" passes "Add lesson" and "Rename" as two more stops, within the limit.
- `frontend/e2e/parts.spec.ts`: R9-S8 with 100 lessons (`exact: true` link name unchanged; the current lesson is still scrolled into view, "Add lesson" sits below the list), R9-S10 and R9-S11 (the drawer's Tab loop now passes "Add lesson" and stays in the dialog), `treeLink` by name.
- `frontend/e2e/items.spec.ts` R9-S33 (about :1094-1130): the walk starts in the outline, after "Rename".
- `frontend/src/ruPages.test.tsx` R9-S15 (about :975-1027): no count; no query that a new button makes ambiguous (`Добавить часть`, `Добавить элемент`, the part buttons by full name).
- `frontend/e2e/russianFit.spec.ts` web-client R15-S6 (about :375-470, the lesson page at 360 px in ru with a 200-letter title): the new "Rename" row must fit, which R20-S25 requires; the walk at about :697 slices from the first part's "Delete", after "Rename".

A test file outside these lists that needs an edit to an existing test is named in the slice report and the PR before it is edited.

## 1. The current-part marker

- [ ] 1.1 Give `LessonTree` a `currentPartId` prop and pass `selection?.kind === 'found' ? selection.partId : undefined` from `LessonPage` (in place and in the drawer); set `aria-current="true"` and the marker class on that part link under the current lesson only, with the look of design.md decision 1 in `LessonTree.module.css` (existing tokens only; the row height unchanged; `scrollCurrentIntoView` still reads `[aria-current="page"]`). Edit the first `[web-content-structure/R9-S12]` test in `LessonPage.test.tsx` as "Existing test files" says. Done when the edited test passes.
- [ ] 1.2 Tests for R19-S1 to R19-S18: Vitest in `LessonPage.test.tsx` (or a new `frontend/src/pages/LessonPageMarker.test.tsx`) for the `aria-current` states and transitions (R19-S1, R19-S3 to R19-S15, R19-S17), and the `ru` run of R19-S18 in `frontend/src/ruPages.test.tsx` or the new file; Playwright in `frontend/e2e/parts.spec.ts` or a new `frontend/e2e/lessonMarks.spec.ts` for the look (computed weight, colour and bar of R19-S1 and R19-S2, no row height change), the drawer (R19-S16), the tree's scroll position (R19-S15), the long Russian title (R19-S18) and 360 px (R19-S17). Done when the unit tests, lint, the format check, the build and the targeted Playwright runs of the touched specs on `desktop-chromium` pass.

## 2. "Add lesson" in the tree and "Rename" in the head

- [ ] 2.1 "Add lesson" (design.md decisions 5, 6): the optional `onAddLesson` button in `LessonTree` after the lesson list when the lessons are loaded; `CreateLessonDialog` in `LessonPage` with `onCreated` (insert by `position`, the hidden `lessons.created` announcement, close), `onNotFound` = `showGone`, and the focus fallback after a close when the opener is gone (R20-S10, R20-S26: "Add lesson" in place, "Show lessons", or the `h1` below 64rem). Edit the `[web-content-structure/R9-S8]` test in `LessonPage.test.tsx` as "Existing test files" says. Done when the edited test passes.
- [ ] 2.2 "Rename" (design.md decisions 7, 8): the optional action row in `BuilderHeader` (and `BuilderHeader.module.css`), the reserved empty row while the first load runs, no row on a load error, on not-found and in the phone editor view; `RenameLessonDialog` in `LessonPage` with `onRenamed` (replace the lesson in `lessons`, the visible `lessons.renamed` status in the outline's slot in place of any part status, close) and `onGone` = `showGone`. Edit the `[web-content-structure/R9-S15]` order in `frontend/e2e/partsPhone.spec.ts` as "Existing test files" says. Done when the edited test passes.
- [ ] 2.3 i18n: this change adds no key (design.md "Copy"); every string comes from the reused `lessons.*` keys. Done when `frontend/src/i18n/parity.test.ts` and `copyRules.test.ts` pass unchanged; if a key turns out to be needed, it is added in `en` and `ru` with both texts recorded in design.md "Copy" and named in the slice report.
- [ ] 2.4 Tests for R20-S1 to R20-S26: Vitest in `LessonPage.test.tsx` (or a new `frontend/src/pages/LessonPageActions.test.tsx`) for the place, names, states, dialog flows, statuses, focus and 404 and 401 runs (R20-S1 to R20-S8, R20-S12 to R20-S23), the `ru` copy of R20-S4, R20-S16 and R20-S25 in `frontend/src/ruPages.test.tsx` or the new file; Playwright for the drawer stacking and Escape (R20-S9), the width changes while the dialog is open (R20-S10, R20-S26), the phone layout (R20-S11, R20-S13), the reserved row with no jump (R20-S14), the keyboard orders (R20-S24) and the fit in Russian at 1280 and 360 px (R20-S25), in a new `frontend/e2e/lessonMarks.spec.ts` or the files named above. Done when the unit tests, lint, the format check, the build, `scripts/check-scenario-coverage.sh --strict` and the targeted Playwright runs of `lessonMarks` (if added), `parts`, `partsPhone`, `focusRing`, `items` and `russianFit` on `desktop-chromium` pass; the test-runner role then runs the full suite on the 3 projects and records the result.

## 3. Shots and live check

- [ ] 3.1 Capture the shot list of design.md "UI design" (4 full screens, 2 before crops from `main`, 8 state crops) in `frontend/screenshots/ui-lesson-builder-marks/` by `.agents/zshots.md`, and carry out the live-check items 1 to 8; record each state and item exercised, each not exercised and why. Proof: the PNGs and the results in the frontend-implementer's report and the PR block.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan; a fresh `reviewer` checks the diff of the existing tests named above against their scenarios.
- Archive the change in the same PR after code approval; sync the deltas (added `web-content-structure` R19 and R20, modified R9) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
