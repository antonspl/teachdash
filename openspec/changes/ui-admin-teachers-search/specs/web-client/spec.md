

#### Scenario: web-client/R24-S3 Headings use the type tokens
- **GIVEN** the CSS of Title, Section and Dialog, read as text
- **WHEN** the heading rules are read
- **THEN** the Title `font-size` is `--text-title` with no `@media (min-width: 40rem)` size step, its line height is `--line-height-tight` and its weight is `--weight-strong`
- **AND** the Section heading and the Dialog title use `--text-large`, `--line-height-large` and `--weight-strong`
- **AND** no CSS file under `src/` contains a raw `font-weight` number

#### Scenario: web-client/R24-S4 Page padding follows the space roles
- **GIVEN** the CSS of Page, read as text
- **WHEN** its padding rules are read
- **THEN** the padding is `var(--space-block) var(--space-group)`
- **AND** from `@media (min-width: 40rem)` it is `var(--space-page)`
