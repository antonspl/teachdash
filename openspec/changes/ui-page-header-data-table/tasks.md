# Tasks

Frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with `[<scenario ID>]` at the start of the test title; tests and code are reviewed together at the code gate. Each group is one slice for the frontend implementer. Each slice runs targeted Playwright (desktop-chromium, with `--grep-invert zshots` while the temporary zshots spec exists); the test-runner runs the full suite on all 3 projects after the last slice.

## 1. Fixture, PageHeader and Title

- [x] 1.1 Add the browser harness: `frontend/e2e/fixtures/mountDataTable.ts` (Vite lib build, as `mountMenu.ts`), `dataTable.tsx` and a CSS module. It mounts a `container: main / inline-size` column offset by `--rail-width`, and lets a test choose rows (statuses, a pinned row with a badge, a follow row with `IssuedLink`), the language and the main column width. It sets `document.documentElement.lang` per run, includes the viewport meta tag and passes plain header strings, including a hidden-header text for the actions column. Verify with a smoke test in `e2e/dataTable.spec.ts` that the fixture mounts with the real `src/styles` and `src/ui` CSS and no CSP change.
- [x] 1.2 Add the optional `Title` prop that drops the bottom margin (default unchanged) and `frontend/src/ui/PageHeader.tsx` with its CSS module as in design decisions 9 and 10. Cover web-client/R42-S1 (jsdom, `PageHeader.test.tsx`) and web-client/R42-S2, R42-S3 and R42-S4 (Playwright fixture). Verify with `npm --prefix frontend run test` for the unit test and `npm --prefix frontend run test:e2e -- dataTable --project=desktop-chromium` for the others.

## 2. DataTable structure and semantics

- [x] 2.1 Add `frontend/src/ui/DataTable.tsx` (`DataTable` and `DataTableRow`, context of `columns`, `size` preset class map, `narrow` area enum, required `label` as `aria-label`, explicit roles, `th scope="col"`, badge and follow slots, the row renders its own `tr` and follow `tr`) as in design decisions 1, 2 and 6. Cover web-client/R37-S1, R41-S1 and R41-S2 in `DataTable.test.tsx` (jsdom). Verify with `npm --prefix frontend run test -- DataTable`, lint, format and the type check.

## 3. DataTable layout

- [x] 3.1 Write `DataTable.module.css` for wide (design decisions 3, 7, 8 and 10): subgrid rows, gutter tracks, `--list-width` cap, 2:1:1 fr tracks, dividers, follow row `2 / -2` with no divider above it and no hover fill, hover under `@media (hover: hover)`, visible header row. Cover web-client/R37-S3, R38-S1, R38-S2, R38-S3 and R41-S3 in `e2e/dataTable.spec.ts`. Rows own their divider above the first data row, and the follow cell renders both `colSpan` and `aria-colspan`. Verify with `npm --prefix frontend run test:e2e -- dataTable --project=desktop-chromium --grep-invert zshots`.
- [x] 3.2 Add the narrow layout and the Russian actions line (design decisions 4 and 5): fixed grid areas per `narrow` value, the visually hidden header row (copied rule, never `display: none`), `--name-min-width` basis, edge-to-edge dividers, the follow row as a block, and the `:root:lang(ru)` actions line at a container of at most 72rem. Cover web-client/R37-S2, R39-S1, R39-S2, R39-S3, R40-S1, R40-S2 and R41-S4 in `e2e/dataTable.spec.ts`. Verify with the same Playwright command at desktop-chromium; the phone projects run in the test-runner pass.

## 4. Design code

- [x] 4.1 Edit `.agents/design/design-code.md#Components/Data table` as in Clarification 11 and design decision 13: the follow row spans `2 / -2` instead of `1 / -1`, and the narrow bullet says one layout below 64rem with the time zone on the email line at every narrow width instead of "at 360". Change only these two lines (the Page header line needs no edit, see design decision 13). Verify with `git diff` showing only those lines.

## 5. Screenshots and verification

- [x] 5.1 Take the agreed shots from the "UI design" shot list (design shot list: three full screens including the 360 phone shot, four crops) into `frontend/screenshots/ui-page-header-data-table/` per `.agents/zshots.md`, using a temporary `e2e/zshots.spec.ts` with `mountDataTable`; delete the spec before committing. Verify that the folder holds exactly the seven listed files and that `zshots.spec.ts` is gone.
- [x] 5.2 Check the accessibility tree in the fixture with Playwright (`ariaSnapshot` or the accessibility tree of the table at wide and at 360: table, rows, headers, the hidden header row, the follow cell's span) and note the result in this task (the span itself is asserted by R41-S1, not by this check). Run frontend lint, format check, unit tests, build and the targeted Playwright run, plus `scripts/check-scenario-coverage.sh --strict`; every scenario R37-S1 to R42-S4 must have a test. Done: the accessibility tree (`ariaSnapshot` of `main`, fixture with a pinned and follow row) at 1280 and 360 shows the same tree: `table "Teachers"` with two `rowgroup`s, a header `row` of four `columnheader`s (Name, Status, Time zone, Actions) present also at 360 where the row is visually hidden, body `row`s with `cell`s, and the follow row as one `cell` holding the link, Copy and Close; lint, format, unit tests, build, `dataTable` Playwright (29 passed) and `check-scenario-coverage.sh --strict` (1295 scenarios) pass.

## Workflow follow-up

- Code review gate (whole-PR review and visual review of the shots).
- Archive in the same PR.
- Mark the PR ready for the final code owner review.
