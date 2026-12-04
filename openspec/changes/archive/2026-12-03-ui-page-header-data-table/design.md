# Design

## Context

See proposal.md (Why and Clarifications). Nothing in the app uses the components yet: `AdminTeachersPage` still uses `List`, `ListItem` and `Toolbar` until 6a. The tokens `--list-width`, `--list-gutter`, `--name-min-width`, `--size-visually-hidden`, `--rail-width` and `container: main / inline-size` on `AppFrame`'s `.column` already exist. `Page` caps `main` at 40rem and pads it, so a full-width table needs a parent without that cap; 4b assumes one (Clarification 10).

Constraints: pages set no `className` or inline style; custom properties live only in `tokens.css`; components carry no outer margins (parents use `gap`); the app focuses the new page's h1 after a view change (`AppFrame`).

## Goals / Non-Goals

Goals: `PageHeader`, `DataTable` and `DataTableRow` in `frontend/src/ui/`, proven in jsdom and in a browser fixture.

Non-goals: using them in a page, the `Page` variant, search, paging, row-action look, new copy. No new dependency, token, badge, i18n key, route, Playwright config or Flyway migration (frontend only).

## Decisions

1. **API (Clarifications 5, 6, 12).** `DataTable({ label, columns, children })` renders `table role="table" aria-label={label}`. A column is `{ header, size: 'primary' | 'secondary' | 'fit', narrow: 'primary' | 'end-top' | 'end-bottom' | 'full', kind?: 'actions' }`. `header` is a required string for every column; for the actions column it is rendered visually hidden at every width (the consumer supplies it, so the component has no copy and the `th` has an accessible name). `DataTableRow({ cells, badge?, follow?, title? ... })` takes the cells in column order; the primary cell has its own slots (name, badge, detail/email line). The row reads `columns` from a context, renders its own `tr` and, when `follow` is given, the follow `tr` next to it in one fragment. The row knows it has a follow row, so it drops its own bottom divider with a class, not `:has()`. Rejected: compound `DataTableCell` children (header and cells can drift apart), a table fixed to the teachers' four columns (contradicts Clarification 2).
2. **Tracks without inline style (Clarification 5).** `size` per column; the table joins the sizes (for example `primary-secondary-secondary-fit`) and picks a class from a CSS-module preset map, typed so only the defined shapes compile. Tracks: gutter, `minmax(0, 2fr)`, `minmax(0, 1fr)`, `minmax(0, 1fr)`, `auto`, gutter. fr tracks share the free width after the `fit` track; "spare beyond content" is not exactly expressible in pure grid, so the spec says "spare width" and the test uses short content (R38-S2). Rejected: runtime `style.setProperty` (a new departure from the project rules).
3. **Rows are a subgrid (Clarification 25).** On wide the chain is table grid, then `thead` and `tbody` (`display: grid; grid-column: 1 / -1; grid-template-columns: subgrid`, no padding or border), then each row (`display: grid; grid-column: 1 / -1; grid-template-columns: subgrid`), so the header row and the data rows share the table's tracks and the gutter tracks carry each row's divider and fill. Each row owns its divider below, and the header row has no divider of its own (the divider above the first data row is the only one between the header and the first row); the first data row (`tbody > tr:first-child`) also owns the divider above it (`border-block-start`), so it exists at narrow, where the header row is visually hidden and has nothing to carry a divider. Explicit roles keep the table exposed despite the display change (design-code Semantics). No `display: contents` anywhere, since it can drop `role="cell"` from the accessibility tree.
4. **Narrow layout (Clarification 7).** One layout at every width below `64rem` (`@media (max-width: 63.999rem)`): each row is a 2-column, 3-row grid `minmax(min-content, 1fr) minmax(min-content, 50%)` (Clarification 26 wrote `minmax(0, 1fr) minmax(auto, 50%)`; the min-content minimums keep a non-wrapping badge inside its track, Clarification 31) with fixed areas picked by `narrow`: `primary` spans rows 1 and 2 of the first track and is itself `grid-template-rows: subgrid` (Clarification 19), so its name line (with the badge slot) is row 1 and its detail line (the email) is row 2; `end-top` is the status in row 1 of the second track, `end-bottom` is the time zone in row 2 of the second track, so the time zone stays on the email line even when the name or the badge wraps; `full` spans both tracks in row 3 (the actions). The second track is bounded at 50% and its cells have `overflow-wrap: anywhere`, so a long time zone wraps inside it and the first track keeps at least `--name-min-width`. The primary cell has `min-inline-size: var(--name-min-width)` as the flex basis of its name line, so the badge wraps under the name. Inline padding is `--space-group` at every width below 64rem (Clarification 23). Header row: the visually hidden rule (design decision 7). Dividers edge to edge, `--space-group` inline padding, content wraps, no truncation.
5. **Russian actions line (Clarification 8).** `:root:lang(ru)` with `@container main (max-width: 72rem)` and at 64rem and wider: the actions track is removed from the template and the actions cell moves to a second grid line under the name, spanning from the name column to the end. English is untouched. The actions `th` is visually hidden at every width (decision 1), hence out of the grid flow; the same rule places it explicitly (`grid-column: 1 / -1`) so that removing the actions track leaves no implicit column. The condition is fixed per language, with no measuring.
6. **Follow row (Clarification 11).** Its own `tr role="row"` with one `td role="cell"` and `colspan` set to the number of columns; `grid-column: 2 / -2` on wide (inside both gutters, so the content lines up with the name column with no padding arithmetic), a block on narrow with the rows' inline padding (`--space-group`). The parent's divider is dropped when a follow row exists; the follow row has the divider below. No hover rule on the follow row. Because the grid changes the display, the cell always renders both `colSpan={n}` and `aria-colspan={n}` (valid on a `role="cell"` in a `role="table"`, harmless when both agree); jsdom asserts both (R41-S1; Clarification 21).
7. **Hover.** Only inside `@media (hover: hover)`, `--color-surface-sunken` on the row, transition `background-color` with `--duration-fast`. The focus ring on a row action stays the global one (`outline: none` is never used); the row does not clip it (`overflow` stays visible).
8. **Visually hidden (Clarification 14).** The rule (`position: absolute; inline-size and block-size: var(--size-visually-hidden); margin: calc(-1 * var(--size-visually-hidden)); overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap`, plus `padding: 0` so a hidden `th` keeps no cell padding) is copied into `DataTable.module.css`. `Field.module.css` is not touched. At 64rem and wider the header row is a normal grid row.
9. **PageHeader (Clarification 9).** `PageHeader({ title, count?, action? })` renders one wrapping flex row of two children in DOM order: the h1 and a wrapper holding the count and then the action (no wrapper around the h1, no `display: contents`; code-gate-reviewer-1 F3: the h1 keeps its text width so its focus ring hugs the text, R36-S9). From 64rem the wrapper is a flex item that fills the rest of the row (`flex: 1`, baseline-aligned), with a zero-width `::before` strut of the title's line so its baseline is the h1's. On wide the count is baseline-aligned to the h1, and the action has `margin-inline-start: auto`, `align-self: center` and a negative block margin computed from tokens (`--text-title`, `--line-height-tight`, `--control-height`), so it centres on the title line rather than on the taller row and overflows it evenly (Clarification 30). The row has `padding-block-end: var(--space-block)` as the space below it (no outer margin; Clarification 24): the `Title` (the h1, `tabIndex={-1}`, so `AppFrame`'s focus rule finds it) with a muted count `span` beside it (`--text-base`), and the `action` on the right, centred on the row, capped like the table (`--list-width`, left `--space-page`, right `--list-gutter` from 64rem). `Title` gets an optional prop (like `Toolbar`'s `inMain`) that drops its bottom margin; its default is unchanged, so no other page moves. Below 64rem the row wraps with one structure (Clarification 22): the wrapper takes the full line under the h1 (`flex-basis: 100%`), so the next line holds the count and then the action, centred on each other (visual-reviewer-1 F3), and a long action wraps under the count; inline padding is `--space-group` at every width below 64rem, the same as the rows (Clarification 23); the h1 stays until 5b (which moves it into the title bar). `Page` still pads `--space-page` from 40rem; 6a brings it in line, 4b does not touch it. The count is a string built by the consumer (plural forms in ru are 6a's), so the component has no copy.
10. **Cells.** Email and time zone: `--color-text-muted`, `--text-base` (Clarification 13). Header cells: `--text-small`, muted, 600; numbers in columns `tabular-nums`. Name: 600, text colour. Cells carry no outer margins.
11. **Test and fixture harness.** Roles, `scope` and the follow row's structure are jsdom unit tests (Vitest, next to the components, titles `[web-client/Rn-Sm] ...`). Every layout scenario is a Playwright spec on all 3 projects, mounting a test-built fixture through `page.setContent`: `frontend/e2e/fixtures/mountDataTable.ts` (a Vite lib build, as `mountMenu.ts`), `dataTable.tsx` and a CSS module. The real `src/styles` and `src/ui` CSS are used; the fixture is not in the production build and needs no CSP change. It sets `document.documentElement.lang` per run (so `:root:lang(ru)` matches), includes the viewport meta tag (needed by the phone projects) and supplies plain header strings, including a hidden-header text for the actions column. It mounts a `container: main / inline-size` column offset by `--rail-width` and lets a test choose rows (statuses, a pinned row with a badge, a follow row with `IssuedLink`), the language and the container width. Phone-header behaviour is checked with `getByRole('columnheader')`, computed style (not `display: none`) and the box size, just below 64rem and at 64rem.
12. **Scenario types.** One test type each. Jsdom: R37-S1, R41-S1, R41-S2, R42-S1. Playwright fixture: R37-S2, R37-S3, R38-S1 to S3, R39-S1 to S3, R40-S1 to S2, R41-S3 to S4, R42-S2 to S4. R38-S3 needs a hover and a no-hover run; the desktop project runs the first and the phone projects the second (the test branches on `matchMedia('(hover: hover)')`).
13. **Design code.** Task 4.1 edits two lines of `.agents/design/design-code.md#Components/Data table`: the follow row spans `2 / -2` (not `1 / -1`), and the narrow layout is one layout below 64rem with the time zone on the email line at every narrow width (not "at 360"). The Page header line already says the action sits under the title bar next to the count and wraps under it, so it needs no edit; the h1 on its own line above it is the interim state until 5b.

## Risks / Trade-offs

- [Native colspan may not be exposed under `display: grid` with explicit roles] → the cell renders both `colSpan` and `aria-colspan` (decision 6); asserted in jsdom.
- [`display: contents` drops roles] → never used (decision 3, 4).
- [The 1280 shot never shows the 72rem cap or the Russian actions line] → R38-S1 (1920) and R40-S1 prove them; live-check items cover the rest.
- [`IssuedLink` input fill equals the hover fill] → no hover on the follow row.
- [`IssuedLink` is wide in a 72rem content column] → visible in shot 2; a width cap is a 6a decision about the link content.
- [Zero-row `tbody` breaks `role="rowgroup"`] → the table is never rendered without rows; the consumer shows the empty text (documented in a code comment).
- [fr tracks are not exactly "spare beyond content"] → fit column kept auto; the spec uses short content.
- [A long status badge (en "Waiting for password") does not wrap, so at 360 its min-content can make the narrow end track a few px wider than half the row] → accepted, no overflow; the name keeps at least `--name-min-width`; R39-S3 checks that badge for no overflow, clipping or horizontal scroll (Clarification 31).
- [At 360 in Russian with wide system fonts (Linux, likely Android Roboto), "Just added" («Только что добавлена») plus a long status badge («Деактивирована», «Ожидает пароля») is wider than the row and overflows] → accepted in 4b, solved in 6a (#203) per the Redesign plan; no page uses DataTable before 6a; the R39-S3 Russian long row uses an active status (Clarification 32).
- [The fixture is a stand-in for `AppFrame`] → it uses the real `container: main` rule, so the cqi tokens resolve as in the app; 6a re-checks on the real page.

## UI design

### Screens touched

None in the app: no page uses the components until 6a. The components are shown in the e2e fixture (the stand-in for `/admin` after 6a), at 1280x800 and at 360 wide.

### Layout (desktop and 360 px)

Desktop (64rem and wider; the main column is offset by the 5rem rail; gutters left `--space-page`, right `--list-gutter`; content capped at 72rem):

```text
 rail |  Teachers  12                                    [+ Add teacher]
      |--------------------------------------------------------------------
      |  Name (2fr)            Status (1fr)  Time zone (1fr)   (actions)
      |--------------------------------------------------------------------
      |  Anna Smith [Just added]   Active    Europe/Berlin   Reset  Deactivate
      |  anna@example.com
      |  +----------------------------------------------------------------+
      |  | https://.../set-password?token=...       [Copy] [Close]        |
      |  +----------------------------------------------------------------+
      |--------------------------------------------------------------------
      |  Ben Jones                 Waiting     Asia/Tokyo      Reset  Deactivate
      |  ben@example.com
      |--------------------------------------------------------------------
```

360 px (no header row visible; the edge of the screen is the table's edge; the h1 on its own line, then the count and the action, which wraps under the count when long; `--space-group` inline padding for header and rows):

```text
 Teachers
 12  [+ Add teacher]
 ----------------------------------
 Anna Smith [Just added]   Active
 anna@example.com    Europe/Berlin
 Reset  Deactivate
 | https://.../set-password... |
 [Copy] [Close]
 ----------------------------------
 Ben Jones                 Waiting
 ben@example.com      Asia/Tokyo
 Reset  Deactivate
 ----------------------------------
```

Russian at 64rem and wider with the container at most 72rem: the actions move to a second line under the name, from the name column to the end.

### States per screen (empty, error, loading, disabled, success)

- Empty, loading and error: not part of the components. The consumer renders the text in the page body (`Text`, `ErrorWithRetry`) and does not render the table with no rows.
- Disabled and busy: owned by the consumer's buttons in the actions cell and the follow row.
- Success (rows shown): header row (visible from 64rem, visually hidden below), rows, optional follow row and badge.
- Row: default, hover (only under `hover: hover`), focus (the ring on an action), a row with a follow row (no divider between them). Header: default only.
- PageHeader: with and without a count; with and without an action (shot 7 shows the one without both).

### Copy (i18n keys and text)

None. The components render no copy of their own: the header texts, the table label, the count, the badge text and the actions come from props. The fixture uses the existing keys: `StatusBadge` text for "Just added" and the `issuedLink.*` strings. No key is added, so no `en.json` or `ru.json` change.

### A11y (focus order, keyboard, aria-*)

- Table: `role="table"` with `aria-label` from the required `label`; `thead` and `tbody` have `role="rowgroup"`, each `tr` `role="row"`, header cells `th scope="col"` with `role="columnheader"`, data cells `role="cell"`. Below 64rem the header row is visually hidden, not `display: none`, so the header cells stay announced.
- The follow cell spans all columns: it renders both `colspan` and `aria-colspan`. The actions column's `th` has a visually hidden header text from the consumer, so every header cell has an accessible name.
- Focus order equals DOM order equals visual order: a row's actions, then the follow row's controls (input, Copy, Close), then the next row. No tab stop is added by the table. The focus ring is the global one and is not clipped by the next row.
- PageHeader: one h1 with `tabindex="-1"` (programmatic focus target of `AppFrame`), the count outside it, the action a native button last in the DOM order.
- Reduced motion: only `background-color` transitions, so the hover change stays visible.

### Components and tokens

- Reused unchanged: `StatusBadge` (neutral with `check` is "Just added"), `Button`, `IssuedLink`, `Text`, the `container: main` rule of `AppFrame`.
- Changed: `Title` (one additive optional prop that drops the bottom margin; default unchanged).
- New: `PageHeader`, `DataTable`, `DataTableRow` (and their CSS modules).
- Tokens used: `--list-width`, `--list-gutter`, `--name-min-width`, `--size-visually-hidden`, `--rail-width` (fixture only), `--space-page`, `--space-group`, `--space-block`, `--space-inline`, `--color-surface`, `--color-surface-sunken`, `--color-divider`, `--color-text-muted`, `--text-title`, `--text-base`, `--text-small`, `--weight-strong`, `--duration-fast`. New tokens: none, since none was needed.

### Visual plan

PageHeader, wide (1280)
- Hierarchy: title (primary: `--text-title`, 600, tight) > action (the one accent primary, `Button icon="plus"`) > count (tertiary: muted, `--text-base`).
- Tokens: `--text-title`, `--weight-strong`, `--color-text-muted`, `--space-inline` between title and count, `padding-block-end: var(--space-block)` below (PageHeader's own, no outer margin), `--space-page` left, `--list-gutter` right (cap `--list-width`). No new tokens.
- Layout: flex row, space-between, the h1 and a wrapper holding the count and the action (decision 9), the count baseline-aligned to the h1 and the action centred; the left edge equals the table's content edge. Density: one row, no box, no divider.

PageHeader, narrow (360)
- One structure: the h1 on its own line (until 5b), then the count and the action on the next line; the action wraps under the count when long; `--space-group` inline padding (the rows' value), `--space-block` below as padding-block-end.

DataTable, wide, default rows
- Hierarchy: name (600, text colour) > email and time zone (muted, base) > header cells (muted, small, 600); the status badge carries tone, icon and word.
- Tokens: `--color-surface` rows, `--color-divider` above, below and between rows, `--color-surface-sunken` hover, `--space-group` row padding, `--space-page` and `--list-gutter` gutter tracks, `--list-width` cap, `--text-small`, `--weight-strong`.
- Layout: tracks gutter | name 2fr | status 1fr | time zone 1fr | actions auto | gutter; rows full width, content capped at 72rem, no outer box; the header row above the first divider.
- Density: row height from the name and email lines plus `--space-group` padding; actions never wrap beside the name in English.

DataTable, wide, pinned row with badge and follow row
- Hierarchy: the pinned row first; the "Just added" neutral badge after the name (tertiary); the follow row's `IssuedLink` box (secondary) with Copy as the primary inside it.
- Tokens: `StatusBadge` neutral pair; `IssuedLink` unchanged; the follow cell spans `2 / -2`, aligned with the name column; no divider between the pinned row and its follow row, divider below the follow row; no hover fill on the follow row.
- Density: the follow row adds one block; the wide input is long (a 6a decision).

DataTable, hover and focus (crops)
- Hover: the whole row, gutters included, takes `--color-surface-sunken`. Focus: the global ring on an action, inside the row, not clipped by the next row.

DataTable, narrow (360)
- The header row visually hidden; each row a block: line 1 name (basis `--name-min-width`) and status, line 2 email and time zone (the primary cell is a subgrid over both lines, the second track is bounded at 50%), line 3 actions; the badge wraps under the name; a divider above the first row; dividers edge to edge, `--space-group` inline padding; the follow row is a block with the same inline padding.

DataTable, Russian, container 72rem or less
- Actions on their own line under the name (icon and word); the grid template drops the actions track; the visually hidden actions `th` is placed explicitly; the follow row is unchanged.

### Live-check items

The components have no route and no account is needed (account: none). Each item below is checked in a headed, uncommitted Playwright run that mounts the fixture with `mountDataTable` (a temporary `frontend/e2e/livecheck.spec.ts` with `--headed` and `page.pause()`; the language and the width come from the item), and again on `/admin` after 6a.
1. 360 px, en (fixture, no route): long action label in the page header wraps under the count; a wrapped name with a wrapped badge keeps the email and the time zone on one line; no horizontal scroll. Reason: the phone shot covers the default width of the badge and the follow row, not the long-label wraps.
2. 360 px, ru (fixture, `lang=ru`): the same with «Только что добавлена», «Деактивирована», a long email, a long time zone name and long action labels; badges keep icon and word together. Reason: other locales are not shot.
3. 1024 px (container 59rem; fixture): the actions sit beside the name and do not wrap; ru: the actions on their own line under the name. Reason: width and locale.
4. 1232 px and 1233 px viewport (the 72rem container boundary with the rail; fixture, `lang=ru`): the actions line appears at most 72rem and goes back above it. Reason: container-query boundary.
5. 1920 px, en (fixture): content capped at 72rem and left-aligned beside the rail, the header lines up with the table's first column, dividers and hover run to the main edge. Reason: wider than the shot size.
6. Screen reader (VoiceOver with Safari and the Chromium accessibility tree): table, rows, headers and cells are exposed at wide and narrow, the follow cell's span, the hidden header row still announced. Reason: not a visual state.
7. Keyboard: Tab order through row actions and the follow row (input, Copy, Close); focus ring not clipped; reduced motion keeps the hover change visible. Reason: interaction, not a shot.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Components/Page header`: "A flex row: the title and the count (muted) on the left, the page action on the right, `--space-block` below. The action is the accent primary ("Add teacher"). Below `64rem` the action sits under the title bar next to the count and wraps under it when long. The header is capped to the same width as its list."
- `design-code.md#Components/Data table` (Semantics): "the table always carries explicit ARIA roles ... `role="table"` on the table, `role="rowgroup"` on `thead` and `tbody`, `role="row"` on each `tr`, `role="columnheader"` on header cells, `role="cell"` on data cells. Header cells stay `th` with `scope="col"`."
- `#Components/Data table` (Wide): "one grid whose first and last tracks are the gutters, so a row's divider and hover fill run to the edge of the main area while the content stops at `--list-width`; no outer box, a divider above and below the table and between rows, `--color-surface` rows, hover `--color-surface-sunken`. Spare width is shared name 2 : status 1 : time zone 1. Header cells are `--text-small`, muted, 600. The left edge lines up with the page header."
- `#Components/Data table` (Issued link and Just added): "the issued-link box sits in its own row directly after the teacher's row, one cell spanning all columns (`grid-column: 1 / -1` on wide; a block on narrow), with the row and cell roles; its content is aligned with the name column and there is no divider between the teacher's row and its link row. 'Just added' is a neutral badge with the `check` icon ... on the name line after the name (it wraps under the name when narrow), on the pinned row at the top." This change spans `2 / -2` for the same look (Clarification 11) and edits the line.
- `#Components/Data table` (Narrow): "the header row is visually hidden ... (never `display: none`), so its cells stay in the accessibility tree; each row is a block with the name and status on the first line, the email and the time zone on the second (time zone on the email line at 360), the actions below; dividers between rows, the table edge to edge." This change makes it one layout at every width below 64rem (Clarification 7) and edits the line.
- `#Components/Badge`: "Icon (`--icon-size-small`) + word, `--text-small`, weight 600, padding `--space-adjacent` by `--space-inline`, `--radius`, no wrapping."
- `#Tokens/Layout`: `--list-width` 72rem "admin list rows and page header"; `--list-gutter` "right gutter of a full-width list row"; `--name-min-width` 8rem "admin name on phones"; wide is `@media (min-width: 64rem)`, narrow `@media (max-width: 63.999rem)`; `container: main / inline-size` on the main area; "`--list-gutter` ... must not be read inside `editor` or any other nested container, and the `main` element must not read them itself."
- `#Buttons, icons and tooltips/Button roles`: "in Russian, when the main container is `72rem` or less, the actions take their own line under the name, still icon + word. On narrow screens they always sit under the name. The width is fixed per language, no measuring script."
- `#Layout and screens`: "a data table's rows reach the edge of the main area and their content is capped at `--list-width`"; "left-aligned beside the rail at 1920"; "At 360 every page fits without horizontal scroll"; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ..., not by truncating."
- `#States`: Hover "applied only under `@media (hover: hover)`"; Focus "`outline: none` is never used"; Loading "Page loading is the text "Loading…" in the page body ... no spinner or skeleton"; Empty "text that says what is missing and ... a `src/ui/` action".
- `#Space and shape`: "Rows in a data table have no outer box"; "Parents lay children out with `gap`; components do not carry outer margins."; "Transitions: background-color, border-color, color and opacity only, `--duration-fast`."
- `#Type`: "Page title: `--text-title`, weight 600, `--line-height-tight`. A page with a count puts it beside the title in muted text"; "Numbers in columns ... `font-variant-numeric: tabular-nums`"; "Never below `--text-small`."
- `#Accessibility`: "When the pressed control disappears, focus moves to a named target, never to `<body>`"; "a view change focuses the new view's heading" (the h1, `tabindex="-1"`).
- `project-rules.md` base rules and C3, C9: tokens only; "pages ... import no CSS and set no `className`"; ".ts and .tsx files have no inline styles"; custom properties only in `tokens.css`; controls at `--control-height`.
- `accessibility.md#Perceivable` (Visually hidden class): `position: absolute; width/height var(--size-visually-hidden); margin: calc(-1 * ...); overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap` in a `src/ui` component.
- `checklist.md#Rules/Content Handling`: "Handle empty states ... an empty state is text plus a `src/ui/` action"; "Flex children need `min-width: 0`"; `#Performance`: "Large lists (>50 items): `content-visibility: auto` on the rows, or paging" (about 1000 teachers: 6b paging; no list library).
- `visual-criteria.md#6 Density` and `#5 Alignment`: "Do elements share clear left edges and a consistent column or grid?"; "Do empty, loading and error states keep the layout steady, with no jumps?"
- `refactoring-ui.md#1 Visual hierarchy`: "Tables: De-emphasise headers, emphasise data"; "Labels are secondary: ... table headers ... never all-caps."

### Shot list

Desktop 1280x800, `scale: 'css'`, method per `.agents/zshots.md` item 4 (viewport screenshot, no `fullPage`; crops with `locator.screenshot()`, except crop 4, a `page.screenshot({ clip })` grown upward so the action that overflows the header box is whole), plus one phone shot at 360 wide (seven files in all). A temporary `frontend/e2e/zshots.spec.ts` uses the same mount helper (`mountDataTable`) and is deleted before the commit. No "before" shots: the look changes nowhere in the app. No Russian shot at 1280 (Clarification 16): the 72rem cap and the Russian actions line are live-check items 4 and 5.

Full screens (3):
1. `page-header-data-table-default.png`: PageHeader and DataTable with active, waiting and deactivated rows. Reason: hierarchy, gutters, divider and header alignment.
2. `data-table-pinned-follow.png`: the pinned row with "Just added" and the follow row with `IssuedLink`. Reason: the generic follow row and badge slot, no divider between the pinned row and its follow row.
3. `data-table-phone-360.png` (360x800 viewport): the page header (count and action), the pinned row with "Just added" and the follow row, and the default rows, at 360 wide. Reason: the one phone shot, for the block layout, the hidden header row, the badge wrap, the narrow follow row and the narrow page header.

Crops (4):
4. `page-header-crop.png`: PageHeader (title, count, action). Reason: the one new header component.
5. `data-table-row-hover.png`: a row in hover (gutters filled). Reason: hover reaches the edge.
6. `data-table-row-focus.png`: a row action with the focus ring. Reason: the ring is not clipped by neighbouring rows.
7. `page-header-minimal-crop.png`: a PageHeader with a title only (no count, no action). Reason: the states with and without count and action.
