# Spec Delta

## ADDED Requirements

### Requirement: R37 Data table semantics

The shared data table SHALL be native table elements with explicit ARIA roles (`table` named by a required label, `rowgroup`, `row`, `columnheader` on `th` with `scope="col"`, `cell`). Header cells SHALL stay in the accessibility tree at every width: below 64rem the header row SHALL be visually hidden, never `display: none`; at 64rem and wider it SHALL be visible. The actions column SHALL have a consumer-supplied header text, visually hidden at every width.

#### Scenario: web-client/R37-S1 The table, its rows and its cells carry explicit roles
- **GIVEN** a data table with a label, three column headers plus an actions column with a header text, and two rows, rendered in a unit test
- **WHEN** it is rendered
- **THEN** one element with role `table` has the label as its accessible name
- **AND** the head and the body each have role `rowgroup`, the header row and each data row have role `row`
- **AND** each header cell is a `th` with `scope="col"` and role `columnheader`, named by its header text (the actions header cell too), and each data cell has role `cell`
- **AND** the number of cells in each data row matches the number of columns

#### Scenario: web-client/R37-S2 Below 64rem the header row is visually hidden and still exposed
- **GIVEN** the data table in a browser fixture, in separate runs at 360 CSS px and at 1023 px (just below 64rem)
- **WHEN** the table is rendered
- **THEN** `getByRole('columnheader')` finds every header cell
- **AND** the header row's computed `display` is not `none`, and it occupies at most 1 CSS px in each dimension and shows no visible text
- **AND** the page has no horizontal scroll

#### Scenario: web-client/R37-S3 At 64rem and wider the header row is visible
- **GIVEN** the data table in a browser fixture, in runs at 1024 px (64rem) and at 1280 px
- **WHEN** the table is rendered
- **THEN** each header cell except the visually hidden actions one shows its text, in small, muted, 600-weight type, on one row above the first divider
- **AND** each header cell sits above the data column it names

### Requirement: R38 Data table wide layout

At 64rem and wider the data table SHALL be one grid whose first and last tracks are gutters, so dividers and hover fill reach the main area's edge while content stops at 72rem. It SHALL have no outer box, dividers above (owned by the first data row), between and below rows, and surface-coloured rows. Spare width SHALL be shared 2 : 1 : 1 among the primary and two secondary columns after any fit column. The sunken fill SHALL apply only where hover is supported.

#### Scenario: web-client/R38-S1 Dividers and fill reach the main edge while content stops at the list width
- **GIVEN** the table in a browser fixture whose main column is offset by the rail width, in separate runs at 1280 px and at 1920 px, with at least three rows
- **WHEN** it is rendered
- **THEN** each row's box, its dividers and the divider above the first row and below the last row run from the left edge to the right edge of the main column
- **AND** the first header cell's and first data cell's content start at the page's left padding, and the content right edge is at most 72rem from the left content edge
- **AND** at 1920 px the content is left-aligned beside the rail, not centred
- **AND** an unhovered row's computed background is the surface colour
- **AND** the table has no border or shadow around it

#### Scenario: web-client/R38-S2 Spare width is shared 2 : 1 : 1 after the fit column
- **GIVEN** a table with a primary, two secondary and one fit-to-content column in a browser fixture at 1280 px
- **WHEN** it is rendered with rows whose content is shorter than every column
- **THEN** the primary column is twice as wide as each secondary column within 1 CSS px, and the two secondary columns have equal width
- **AND** the fit column is as wide as its widest cell, with no wrapping of an English action label beside the name

#### Scenario: web-client/R38-S3 Hover fills the whole row, to the edge, only where hover exists
- **GIVEN** the table in a browser fixture, in a run with a hovering pointer (desktop project) and in a run whose primary input has no hover (phone projects)
- **WHEN** the pointer is placed over a row, and in the second run a row is tapped
- **THEN** with a hovering pointer the whole row, its gutters included, takes the sunken fill and the other rows keep the surface fill
- **AND** without hover support no row takes the sunken fill

### Requirement: R39 Data table narrow layout

Below 64rem each row SHALL be one block layout at every width: the name then the email, the status, the time zone on the email line, and the actions below. The primary cell SHALL span two rows as a subgrid, so the time zone stays on the email line when the name or badge wraps, and keep the name basis width; the track beside it is bounded. Rows and the follow row SHALL have `--space-group` inline padding and edge-to-edge dividers; content SHALL wrap, with no horizontal scroll at 360 CSS px.

#### Scenario: web-client/R39-S1 At 360 px each row is a block with the name, email, status, time zone and actions in their lines
- **GIVEN** the table in a browser fixture at 360 CSS px with rows holding a name, an email, a status badge, a time zone and two actions
- **WHEN** it is rendered
- **THEN** in each row the name and the status badge share the first line, the email and the time zone share the second line, and the actions sit below on their own line, in that vertical order
- **AND** the dividers above the first row, between rows and below the last row run from the left to the right edge of the main column, the one above the first row also with the header row hidden
- **AND** with a name that wraps to two lines and with a badge wrapped under the name, the email's and the time zone's box tops (and vertical centres) still align
- **AND** the document has no horizontal scroll

#### Scenario: web-client/R39-S2 The same narrow layout holds at every width below 64rem
- **GIVEN** the table in a browser fixture, in separate runs at 360, 600 and 1023 CSS px
- **WHEN** it is rendered
- **THEN** the time zone stays on the email line, the status stays on the name line and the actions stay below, in each run
- **AND** the table's content is not capped at 72rem and no gutter track is used
- **AND** the row text's left edge is `--space-group` from the main column's left edge in each run

#### Scenario: web-client/R39-S3 Long content wraps and keeps icon and word together
- **GIVEN** the table in a browser fixture at 360 CSS px, in English and in Russian, with a long name, a long email, a long time zone name, the "Just added" badge in the name's badge slot, a status badge and long action labels
- **WHEN** it is rendered
- **THEN** no text is truncated or clipped and nothing overflows the column
- **AND** the name cell keeps at least the name basis width (8rem) with the long time zone `America/Argentina/ComodRivadavia`, which wraps inside its track of at most half the row, and the badge wraps under the name when the name leaves no room
- **AND** each badge keeps its icon and its word on one line
- **AND** the document has no horizontal scroll

### Requirement: R40 Russian actions line

In Russian, when the main container is 72rem wide or narrower, the actions of a row at 64rem and wider SHALL take their own line under the name, spanning from the name column to the end, still with icon and word. Above 72rem, and in English at every container width, the actions SHALL stay beside the name. The width is fixed per language, with no measuring script.

#### Scenario: web-client/R40-S1 Russian actions drop under the name at 72rem and go back above it
- **GIVEN** the table in a browser fixture with Russian copy and long Russian action labels, with the main column exactly 72rem wide and then 1 CSS px wider, at 64rem and wider
- **WHEN** it is rendered
- **THEN** at 72rem the actions of a row sit on a second line directly under the name, starting at the name column's left edge, and the actions track no longer takes width beside the name
- **AND** at 1 CSS px wider the actions sit beside the name again on the same line
- **AND** in no run is any label truncated or clipped
- **AND** in every run the header row has no overflow: the visible header cells do not overflow the table and the table's `scrollWidth` equals its `clientWidth` (the visually hidden actions `th` is excluded from the box check)

#### Scenario: web-client/R40-S2 English actions stay beside the name
- **GIVEN** the table in a browser fixture with English copy and the same long action labels, in separate runs with a main column of 64rem, 72rem and 90rem
- **WHEN** it is rendered
- **THEN** the actions sit on the name's line, beside it, in every run

### Requirement: R41 Follow row and badge slot

A data table row SHALL accept an optional follow row: its own row with one cell, directly after the row, spanning every column. A row SHALL also accept a badge that renders on the name line after the name. A row that has a follow row SHALL have no divider between it and the follow row. The follow row's content SHALL line up with the name column and the follow row SHALL show no hover fill.

#### Scenario: web-client/R41-S1 The follow row is its own row with one cell spanning all columns
- **GIVEN** a data table with three columns and one row with a follow row holding a text and a button, in a unit test, and a row without one
- **WHEN** it is rendered
- **THEN** the row with a follow row is followed by a separate element with role `row`, holding one element with role `cell`
- **AND** that cell spans all three columns: it has both `colspan="3"` and `aria-colspan="3"`
- **AND** the row without one has no follow row, and the number of rows in the body equals the number of rows plus follow rows

#### Scenario: web-client/R41-S2 The badge sits on the name line after the name
- **GIVEN** a row with a name and a badge in the badge slot, in a unit test
- **WHEN** it is rendered
- **THEN** the badge's text follows the name's text in the first cell, in DOM order, and the badge is inside the name line, not in a separate cell or under the email

#### Scenario: web-client/R41-S3 On wide screens the follow row has no divider above it and its content lines up with the name
- **GIVEN** the table in a browser fixture at 1280 px with a pinned row holding a badge and a follow row holding the issued link, and a normal row after it
- **WHEN** it is rendered
- **THEN** there is no divider between the pinned row and its follow row, and a divider below the follow row
- **AND** the follow cell's left content edge equals the name column's left content edge and it ends at the last content column's right edge, inside both gutters
- **AND** hovering the pinned row fills only the pinned row, and hovering the follow row leaves its fill as the surface colour

#### Scenario: web-client/R41-S4 On narrow screens the follow row is a block with the row's inline padding
- **GIVEN** the same table in a browser fixture at 360 CSS px
- **WHEN** it is rendered
- **THEN** the follow row is a block directly under its row, with the same inline padding as the rows, no divider between them and a divider below, and no horizontal scroll

### Requirement: R42 Page header

The page header SHALL be one row: the title and a muted count on the left, the action on the right, capped to the list width. The title SHALL be the page's `h1` with `tabindex="-1"`, the count a separate element. Below 64rem the `h1` SHALL be on its own line, then the count and the action (wrapping under the count), with `--space-group` inline padding. Its `padding-block-end` SHALL be the block space token, with no outer margin; the title's default margin stays elsewhere, none in the header.

#### Scenario: web-client/R42-S1 The header renders the h1, the count beside it and the action
- **GIVEN** a page header with a title, a count text and an action button, in a unit test
- **WHEN** it is rendered
- **THEN** there is one `h1` with `tabindex="-1"` and the title as its accessible name, which does not contain the count text
- **AND** the count text is in a separate element after the `h1`, and the action is a button that is the last item in the header

#### Scenario: web-client/R42-S2 On wide screens the header lines up with the table and is capped
- **GIVEN** the page header above the table in a browser fixture whose main column is offset by the rail width, in separate runs at 1280 px and at 1920 px
- **WHEN** it is rendered
- **THEN** the title and the count are on one line at the left, and the action is at the right end of the capped header, vertically centred with the title
- **AND** the title's left edge equals the table's first content edge
- **AND** the header's right edge is at most 72rem from its left edge, and at 1920 px it is left-aligned beside the rail
- **AND** the count is muted, in base-size type, and aligned to the title's baseline

#### Scenario: web-client/R42-S3 Below 64rem the header keeps the h1 and the action wraps
- **GIVEN** the page header above the table in a browser fixture at 360 CSS px with a long action label, in English and in Russian, and with a short action, and a run at 600 CSS px
- **WHEN** it is rendered
- **THEN** the `h1` is rendered and visible and its box bottom is above the count's box top (the `h1` is on its own line)
- **AND** with a short action the action's box top is above the count's box bottom (the action is on the count's line, after it), and with the long action the action's box top is at or below the count's box bottom (it wrapped under the count)
- **AND** the header's left content edge equals the table rows' text left edge at 360 and at 600 px, both being `--space-group` from the main column's edge
- **AND** the document has no horizontal scroll

#### Scenario: web-client/R42-S4 A title without the new option keeps its bottom margin
- **GIVEN** a title rendered without the option that drops its margin, and the title inside the page header, in a browser fixture
- **WHEN** their computed styles are read
- **THEN** the plain title's bottom margin equals the block space token
- **AND** the title inside the page header has no bottom margin
- **AND** the page header itself has a computed bottom margin of 0 and a bottom padding equal to the block space token
