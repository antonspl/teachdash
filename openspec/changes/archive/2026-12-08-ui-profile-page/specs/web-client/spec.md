# Web client Specification

## ADDED Requirements

### Requirement: R45 The password toggle keeps its width

The Show/Hide toggle of `PasswordInput` SHALL be as wide in "Show" as in "Hide", in `en` and `ru`, so the input beside it keeps its width and position, with no horizontal scroll at 360 CSS pixels. The width SHALL come from a shared `Button` option that reserves the widest label, not from a `.toggle` rule (R30-S8). The toggle SHALL keep its accessible name, `aria-pressed` and disabled behaviour; a `Button` without the option SHALL render as before.

#### Scenario: web-client/R45-S1 The profile password fields do not shift
- **GIVEN** a logged-in teacher on `/profile`, in `en` and in `ru`, at 1280 and at 360 CSS pixels
- **WHEN** the toggle of the new password field is pressed to show the password and pressed again
- **THEN** the toggle's `getBoundingClientRect().width` and the input's left edge and width are the same in both states, and in both states the toggle is not narrower than an offscreen probe button with the toggle's classes and font that holds the longer word
- **AND** the test fails on current main in `ru` (the toggle is narrower in «Скрыть» than in «Показать» and the input changes width); that failing run is the red-before proof, noted in the PR

#### Scenario: web-client/R45-S2 Login and set-password do not shift
- **GIVEN** the login page and the set-password page with a valid link, in `en` and in `ru`, at 1280 and at 360 CSS pixels
- **WHEN** each password toggle is pressed and pressed again
- **THEN** the same widths and positions are kept as in R45-S1 (measured the same way), and the page has no horizontal scroll
- **AND** the test fails on current main in `ru`, as R45-S1 does

#### Scenario: web-client/R45-S3 The toggle keeps its name, state and disabled behaviour
- **GIVEN** `PasswordInput` rendered hidden and shown, enabled and disabled (a unit test)
- **WHEN** the toggle is read by role
- **THEN** its accessible name, `aria-pressed` and `disabled` follow R30-S8, and pressing it still switches the field type between `password` and `text`

#### Scenario: web-client/R45-S4 Button reserves the width of its widest label
- **GIVEN** a `Button` rendered with the reserve option and two labels of different length (a unit test in `Button.test.tsx`), and one rendered without the option
- **WHEN** each is read
- **THEN** the button with the option holds both labels in one cell, the shown one visible and the other hidden from the accessibility tree (`aria-hidden`, `visibility: hidden`), its accessible name is the `ariaLabel` or the shown label only, and the button without the option renders exactly its label as before (web-client R29 stays green)
- **AND** with the option and `busy` with a `busyLabel`, the busy grid is the only one rendered; with `busy` and no `busyLabel` the reserve grid is still rendered and the button is disabled; with the option and `rowAction`, the `rowAction` branch wins (one test line each)

### Requirement: R46 Headings balance their lines

`Title` (the page `h1`, including the phone title bar's) and the `Section` heading SHALL use `text-wrap: balance`, so a heading that wraps, such as a long Russian title on a phone, breaks evenly.

#### Scenario: web-client/R46-S1 The heading rules balance wrapped lines
- **GIVEN** `Title.module.css` and `Section.module.css`, read as text
- **WHEN** the `.title` and `.heading` rules are read
- **THEN** each contains `text-wrap: balance;`

#### Scenario: web-client/R46-S2 A long Russian title wraps evenly on a phone
- **GIVEN** the UI language is `ru` and a page with a long title at the natural 360 CSS pixel width
- **WHEN** the page is opened
- **THEN** the heading's computed `text-wrap-style` is `balance`, the page has no horizontal scroll and the heading is not truncated (its `scrollWidth` does not exceed its `clientWidth`)
- **AND** in a heading whose text the test sets to a phrase of short words of its own choosing and narrows to a width where `text-wrap: wrap` gives an uneven wrap of exactly 2 lines, the balanced lines are strictly more even than with `text-wrap: wrap` set by the test, that is the ratio of the shortest line to the longest line (measured with a `Range` over the heading's text) is greater
