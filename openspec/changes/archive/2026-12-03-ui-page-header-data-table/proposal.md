# Proposal

## Clarifications

Decisions of the engineer (Andrei), recorded as given. Numbers 19 to 29 record the fixes after frontend-spec-critic round 1 (F1 to F11). Numbers 5 to 13 answer the frontend-researcher's design questions Q1 to Q9 (the recommended option of each).

1. **Components only.** 4b builds the components; it does not switch `AdminTeachersPage` onto them. Wiring them in and the `web-admin-teachers` spec changes are 6a (#203). Search and paging are out (6b).
2. **Generic follow row and badge.** The issued-link row and the "Just added" badge are generic table features: a full-width follow-up row after any row and a badge slot on the name line. The teacher-specific content stays in 6a.
3. **Name.** The change and the branch are named `ui-page-header-data-table`.
4. **Research angles agreed.** A (frontend-researcher: component design) and B (researcher: test and screenshot harness).
5. **Column widths (Q1).** A per-column `size` preset (primary 2fr, secondary 1fr, fit auto) picks a CSS-module preset class; each new column shape is one CSS rule. The 2:1:1 share is expressed as fr tracks.
6. **Composition (Q2).** A `columns` prop on the table plus `cells`, `badge` and `follow` slots on each row. The row renders its own `tr` and its follow `tr` together, so the parent row drops its divider without `:has()`.
7. **Narrow layout (Q3).** An enum `narrow` placement per column maps to fixed grid areas, with no `display: contents`. There is one narrow layout at every width below 64rem: the time zone sits on the email line at all narrow widths, not only at 360.
8. **Russian actions line (Q4).** The rule "in Russian, when the container is at most 72rem, the actions drop under the name" is built in 4b's grid.
9. **PageHeader (Q5).** (a) An additive optional prop on `Title` drops its bottom margin inside the page header's flex row. (b) Below 64rem PageHeader keeps rendering the h1 (with `tabIndex=-1`) until 5b (#202). (c) The count is a muted span beside the h1, not inside it, at `--text-base`.
10. **`Page` (Q6).** 4b does not change `Page`; it assumes a full-bleed parent. 6a adds the `Page` variant that lifts the 40rem cap.
11. **Follow row (Q7).** The follow row spans grid lines `2 / -2` (the same look as the source's `1 / -1`, with no padding arithmetic), keeps the `IssuedLink` box, has no hover fill, and its colspan is rendered both natively and as `aria-colspan` (Clarification 21 replaces the browser check). This differs from the `design-code.md#Components/Data table` text, and so does decision 7's "one narrow layout below 64rem" against "(time zone on the email line at 360)"; the change updates both lines in `.agents/design/design-code.md` in the same PR (`.agents/design/index.md` counts such an edit as requested).
12. **Table name (Q8).** A required `label` prop rendered as `aria-label`.
13. **Secondary text (Q9).** Email and time zone are muted at `--text-base`.
14. **Visually hidden rule.** It is copied into the DataTable CSS module; `Field` is not touched.
15. **Scenarios.** They live in the `web-client` capability. The roles and `scope` scenario (jsdom) is separate from the phone header row scenario (Playwright), each with one test type.
16. **Shots.** Desktop 1280x800 per `.agents/zshots.md`, plus a phone shot at 360 wide. No Russian shot at 1280: the 72rem cap and the Russian actions line are live-check items.
17. **Confirmed from the sources.** Native table elements with explicit roles and `th scope="col"`; the header row is visually hidden on narrow, never `display: none`; wide is `@media (min-width: 64rem)` with gutter tracks, dividers and hover edge to edge, content capped at `--list-width`; hover only under `@media (hover: hover)`; `--name-min-width` is the narrow name basis; loading, empty and error stay outside the table.
18. **Reuse unchanged.** `StatusBadge` (neutral with `check` is "Just added"), `Button` and `IssuedLink`; no new token, badge or i18n key. 4b does not touch `Page`, `AppFrame`, `Rail`, `IssuedLink` or `StatusBadge`; `Title` only as in decision 9. `List`/`ListItem` and `Toolbar` are replaced later (6a), not in 4b.
19. **Narrow primary cell (frontend-spec-critic-1 F1, engineer).** On narrow the primary cell spans 2 rows of the row grid and is itself `grid-template-rows: subgrid`, so its name line and its detail line are those two rows; the email line and the time zone align even when the name or the badge wraps. No `display: contents`.
20. **Actions header (F2, engineer).** The actions column requires a visually hidden header text, supplied by the consumer through `columns` (no new i18n key in the component; the fixture supplies one), so its `th` has an accessible name; the Russian rule at 72rem and below places that `th` explicitly; R40-S1 asserts no overflow.
21. **Follow row span (F3, engineer).** The follow cell always renders both `colSpan` and `aria-colspan`; jsdom asserts both; the "whichever the browser shows" fallback is dropped.
22. **Page header below 64rem (F4, engineer).** The h1 is on its own line; on the next line the count, then the action, which wraps under the count when long (matches design-code "the action sits under the title bar next to the count"; 5b will move the h1 into the title bar). One structure, one assertion on box tops (R42-S3).
23. **Narrow inline padding (F5, engineer).** The page header and the rows (and the follow row) all use `--space-group` inline padding at every width below 64rem, as `design-code.md#Layout and screens` says; R42-S3 asserts the header's left content edge equals the row text edge at 600 px. 6a brings `Page` in line (4b does not touch `Page`).
24. **Space below the header (F6, engineer).** The space below the page header is PageHeader's own `padding-block-end: var(--space-block)`, with no outer margin.
25. **Grid chain (F7, engineer).** The table grid, then `thead` and `tbody` (`display: grid; grid-column: 1 / -1; grid-template-columns: subgrid`, no padding), then the row subgrid. The divider above the first row belongs to the first data row (`border-block-start`, at wide and at narrow, where the header row is hidden).
26. **Bounded time zone track (F8, engineer).** The narrow `end` track is `minmax(auto, 50%)` with `overflow-wrap: anywhere` on its cells, so a long time zone cannot push the primary cell below `--name-min-width`.
27. **Shots (F9, engineer).** Shot 3 (360 phone) includes the page header, the pinned row with the badge and the follow row; a seventh shot is a crop of a PageHeader without count and action.
28. **Requirement text (F10, engineer).** The R37 sentence on loading, empty and error states is dropped as a consumer rule (it stays in design); the surface fill of rows is asserted in R38-S1.
29. **Fixture setup (F11, engineer).** The fixture sets `documentElement.lang` per run and includes the viewport meta tag; the live check opens the fixture in a headed, uncommitted Playwright run.
30. **PageHeader action centring (implementation, decided by the main agent on the engineer's delegation).** The action keeps a negative block margin computed from tokens (`--text-title`, `--line-height-tight`, `--control-height`) so it centres on the title line, as R42-S2 asks; plain `align-self: center` centred it on the taller row. Design decision 9 describes the margin; the spec is unchanged.
31. **Status badge width at 360 (implementation, decided by the main agent on the engineer's delegation).** A long status badge (en "Waiting for password") may make the narrow end track a few px wider than half the row, with no overflow; the name still keeps at least `--name-min-width`, which is the intent of the bound. R39-S3 gets a waiting-badge run that checks no overflow, no clipping and no horizontal scroll, without the half-row check. The shared Badge is not changed.
32. **Russian badges at 360 with wide fonts (implementation, decided by the main agent on the engineer's delegation).** With wide system fonts (Linux, likely Android Roboto), a row with "Just added" («Только что добавлена») and a long status badge («Деактивирована», «Ожидает пароля») is wider than the 336px row at 360 in Russian and overflows. Accepted in 4b: badges keep "no wrapping" (design-code#Components/Badge), and the Russian 360 admin status badge position is 6a's (#203) per the Redesign plan; no page uses DataTable before 6a. The R39-S3 Russian long row uses an active status (its subject is the long time zone). The spec is unchanged.

## Why

Redesign step 4b ([#200](https://github.com/antonspl/teachdash/issues/200)). The redesigned admin list needs two shared components that the design code describes and the app does not have: a page header (title, muted count, one page action) and a data table (native table semantics, gutters that carry dividers and hover to the edge of the main area, a block layout on phones, a full-width follow row, a badge slot). Building them first, in a test fixture, lets 6a (#203) swap the Teachers page onto them without designing layout at the same time. Nothing a user sees changes in this change.

## Research

Agreed angles and their conclusions:

- **A. Component design (frontend-researcher).** The tokens `--list-width`, `--list-gutter`, `--name-min-width`, `--size-visually-hidden` and `container: main` on `.column` already exist, and `StatusBadge` already is the neutral check badge, so no new token, badge or i18n key is needed. Pages cannot set `className` or inline styles and custom properties live in `tokens.css`, so column tracks, narrow placement and the Russian actions line are CSS presets chosen by enum props. Nine design questions came back; the engineer's answers are Clarifications 5 to 13. Risks carried into the design: native colspan may not survive `display: grid` with explicit roles, `display: contents` on `role="cell"` can drop it from the accessibility tree (not used), and a 1280 shot never shows the 72rem cap or the Russian actions line (live-check items).
- **B. Test and screenshot harness (researcher).** Roles and `th scope="col"` are proven in jsdom unit tests next to the components. The phone header-row behaviour (visually hidden, still in the accessibility tree, not `display: none`, checked just below 64rem and at 64rem) and every layout scenario are proven in a Playwright spec that mounts a test-built fixture through `page.setContent`, the pattern of `frontend/e2e/fixtures/mountMenu.ts`, `menu.tsx` and `menu.spec.ts` (a Vite lib build inside the test, the real `src/styles` and `src/ui` CSS, not in the production build, no CSP change, all 3 Playwright projects). The fixture mounts a `container: main / inline-size` column offset by the rail width. No new route, dependency or Playwright config. Screenshots use a temporary `e2e/zshots.spec.ts` with the same mount helper, deleted before the commit.

## What Changes

- Add `PageHeader` and `DataTable` (with `DataTableRow`) in `frontend/src/ui/`, with their CSS modules and unit tests.
- Add an optional prop to `Title` that drops its bottom margin; the default is unchanged.
- Add a Playwright fixture (`frontend/e2e/fixtures/`) and spec that mount both components in a main-column stand-in, for the layout scenarios.
- Update two lines of `.agents/design/design-code.md#Components/Data table` (Clarification 11).
- No page uses the components yet, so no screen changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: new R37 (data table semantics and phone header row), R38 (wide table layout), R39 (narrow table layout), R40 (Russian actions line), R41 (follow row and badge slot), R42 (page header).

## Impact

Frontend only: `frontend/src/ui` (two new components, `Title`), `frontend/e2e` (fixture and spec) and one design-code edit. No backend change, no new dependency, no new token, no i18n key, no Flyway migration. `AdminTeachersPage`, `List`, `Toolbar` and `Page` are unchanged.

## Scope

Out of scope: switching `AdminTeachersPage` onto the components and the `web-admin-teachers` spec changes (6a, #203); search and paging (6b); the `Page` variant that lifts the 40rem cap (6a); removing `List`, `ListItem` and `Toolbar` (6a); the phone title bar and moving the h1 into it (5b, #202); row-action look (icon plus word, small), which is a 6a decision; changing `scripts/flow/`, `.agents/roles/` or the permission files.
