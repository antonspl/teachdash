# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[web-content-items/R<n>-S<m>]" at the start of the test title; tests and code are reviewed together at the code gate. Vitest component tests use a stub registry through `ItemTypesContext` (design.md decision 8); one Playwright spec runs on a fixture build under `frontend/e2e/fixtures/` (as `mountContent.ts`). No test-only entry is added to the production registry. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice. No code or tests are written at the spec stage. No tests gate: a frontend-only change.

## 1. Contract, API and error mapping

- [x] 1.1 `api/items.ts`: `createItem` gets an optional `title` argument and sends it only when it is not null, so Theory's body stays `{type, payload}` (D13). `pages/saveErrors.ts`: `saveErrorsFor` maps 409 `ITEM_LIMIT_REACHED` to `errors.ITEM_LIMIT_REACHED` (D8). Add the constant for the limit of 50. Tests: Vitest in `api/items.test.ts` and `pages/saveErrors.test.ts` for the body and the mapping, proving R2-S13's body is unchanged.
- [x] 1.2 `pages/LessonPage.tsx` `pickType`: branch on a `null` `initialPayload` after `entryFor` (no `hold()`, no request); the type test of R7-S8 already covers the entry type (read `items/registry.ts` first). Cover web-content-items/R2-S29 with a Vitest component test over a stub registry with "Stub ready" and "Stub draft".
- [x] 1.3 Mixed 400 case (D14): in `ui/EditorPane.tsx` the form's error effect counts the controls marked `[aria-invalid="true"]` inside the Editor's own region (not the Title field, not the footer, D20) against the distinct payload keys given, and adds the banner `errors.VALIDATION_FAILED` to the field marks when fewer are marked, keeping focus on the first marked control. Cover web-content-items/R7-S14 (all four runs) in `pages/ItemEditor.test.tsx`; read R7-S6 and R7-S13 tests first and name any expectation that changes in the slice report.

## 2. The draft: row, pane and the pick

- [x] 2.1 The draft state and selection: hold the draft in the page, feed `useItemDraft` the synthetic item `{id: 'new', ...}`, let `selection` find `new` only while a draft exists and drop it otherwise, give `useRevealedParts` the draft's part, and add the trailing draft row to `ui/ItemRows.tsx` (design.md decisions 1 and 2). Cover web-content-items/R1-S40, R1-S41 and R15-S6 with Vitest tests in `ui/ItemRows.test.tsx` and `pages/LessonPage.test.tsx`.
- [x] 2.2 The pick opens the draft: at 50 loaded items the picker banner and no draft, else the draft with the Title field focused and `?item=new` by replace (a push with the marker on phones); one draft, an untouched one dropped silently at the next pick. Cover web-content-items/R15-S1, R15-S3 (the history part), R15-S4 and R15-S5 with Vitest tests.
- [x] 2.3 The pane of a draft: `EditorHead` with the type's full name, the position line and no Up, Down or Delete; `EditorFooter` draft mode (the note "Not saved yet" with no icon, Discard always enabled); `ItemPreview` replaced by the heading and the muted line, no box. Add `items.draft.notSaved`, `items.draft.preview` and `items.editor.positionDraft` to `src/i18n/en.json` and `ru.json`. Cover web-content-items/R15-S2 and R15-S8 (bundle test, as R8-S34) with Vitest tests; `i18n` tests and `copyRules.test.ts` pass.
- [x] 2.4 Skip links on a draft (D10): the two links of `ui/PartOutline.tsx` and `ui/ItemRows.tsx` render for a draft as for an item. Cover web-content-items/R14-S9 with a Vitest test (the wide run) and the fixture spec (the phone run, 5.2).

## 3. The first Save

- [x] 3.1 `onSave` draft branch: `items.hold()`, `createItem(..., title)`, one state change and one replace on 201 (the `itemEntry` marker kept on phones, D12), `focusItem` on the heading, the announcement `items.created` (D7); no competing replace from the unknown-id effect. `useItemDraft` re-keying from `new` to the id carries the values typed while the POST is held (D19). Cover web-content-items/R16-S1, R16-S2, R16-S3 (Vitest part: the replace and the marker; the history part is in 5.2), R16-S4 and R16-S12.
- [x] 3.2 Failures: a 400 to the fields as for a `PATCH` (`saveErrorsFor`), a 409 limit, 5xx and network banners, a 404 that reloads the parts and takes the draft to the gone state with `lastShown` holding the synthetic item (D9), a 401 to the session-ended flow. a 404 where the reloaded list still holds the part shows the `errors.generic` banner (D21). Cover web-content-items/R16-S5, R16-S6, R16-S7, R16-S8, R16-S9 and R16-S13.
- [x] 3.3 The guard: the first Save holds the one in-flight guard and the draft counts as unsaved until the answer; a late answer after a leave only appends the row. Cover web-content-items/R16-S10 and R16-S11.

## 4. Discarding and leaving

- [x] 4.1 Discard: untouched drops at once with focus on the part's "Add item"; edited asks "Discard changes?"; the question on every guarded exit (another row, "Add item", links, profile, log out, phone back) with the existing `ask`; `beforeunload`; the draft's part deleted; a part found gone by a part action or a reload takes an edited draft to the gone state (D22; the `keepGoneOfPart` path in `LessonPage` reads the draft's part). Cover web-content-items/R17-S1 to R17-S5, R17-S7 (the dialog and focus parts), R17-S9 and R17-S10 with Vitest tests.
- [x] 4.2 Reload and history: `?item=new` with no draft dropped (R1-S41), and the unguarded browser Back and Forward (R17-S8). Cover web-content-items/R17-S6 (the `beforeunload` part in Vitest) and R17-S8 in the fixture spec (5.2); nothing in production code was needed for them: R1-S41 was built in slice 2 and the browser Back and Forward were never guarded.

## 5. Fixture build, shots and verification

- [ ] 5.1 Add the fixture under `frontend/e2e/fixtures/` (an in-memory Vite build of `App` with a stub registry holding "Stub ready" and "Stub draft" with a two-control `Editor`, and `page.route` mocks for `/api/me`, the lesson, its parts and items): one folder, test-only, deletable as a unit (D15). Record the cost of the mocks in the slice report. Fallback (D15 update): if the fixture build cannot mount `App` (auth, CSRF, router, `page.route`), the frontend-implementer stops and reports; R15-S3, R15-S7, R16-S3, R17-S6 to R17-S8 and R14-S9 (the phone and history ones) then go to a named alternative or back to the engineer.
- [ ] 5.2 One Playwright spec `frontend/e2e/itemDraft.spec.ts` on the fixture build, tests titled `[web-content-items/R<n>-S<m>]`: R15-S3 and R15-S7 (360 px and `ru`: no horizontal scroll, wrapping), R16-S3 (the phone history entry), R14-S9 (phone run), R17-S6 (reload), R17-S7 and R17-S8 (Back and Forward).
- [ ] 5.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`itemDraft`, `items`, `itemsPhone`, `focusRing`, `russianFit`) on `desktop-chromium` with `--grep-invert zshots`. The `test-runner` role then runs the full suite on all 3 projects.
- [ ] 5.4 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-draft-create/` by `.agents/zshots.md` from the fixture build, and carry out live-check items L2 to L8 (L1 waits for the first draft type, #120), recording the results in the PR block.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan; a fresh `reviewer` checks the diff of the existing tests named in design.md against their scenarios.
- List in the PR block "Decisions to check" the five stale lines of `.agents/design/design-code.md` (345, 346, 347, 351, 401) with the proposed wording of design.md; nothing under `.agents/design/` is edited (D18).
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-content-items` R15, R16, R17; MODIFIED R1, R2, R7, R8, R14) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
