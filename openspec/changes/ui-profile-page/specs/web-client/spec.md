# Web client Specification

## ADDED Requirements

### Requirement: R45 The password toggle keeps its width

The Show/Hide toggle of `PasswordInput` SHALL be as wide in its "Show" state as in its "Hide" state, in `en` and `ru`, so the input beside it does not change width or position when the toggle is pressed. The page SHALL have no horizontal scroll at 360 CSS pixels in either state. The toggle SHALL keep its accessible name, `aria-pressed` and disabled behaviour (R30-S8).

#### Scenario: web-client/R45-S1 The profile password fields do not shift
- **GIVEN** a logged-in teacher on `/profile`, in `en` and in `ru`, at 1280 and at 360 CSS pixels
- **WHEN** the toggle of the new password field is pressed to show the password and pressed again
- **THEN** the toggle's width and the input's left edge and width are the same in both states, and in both states the toggle is not narrower than its longer word

#### Scenario: web-client/R45-S2 Login and set-password do not shift
- **GIVEN** the login page and the set-password page with a valid link, in `en` and in `ru`, at 1280 and at 360 CSS pixels
- **WHEN** each password toggle is pressed and pressed again
- **THEN** the same widths and positions are kept as in R45-S1 and the page has no horizontal scroll

#### Scenario: web-client/R45-S3 The toggle keeps its name, state and disabled behaviour
- **GIVEN** `PasswordInput` rendered hidden and shown, enabled and disabled (a unit test)
- **WHEN** the toggle is read by role
- **THEN** its accessible name, `aria-pressed` and `disabled` follow R30-S8, and pressing it still switches the field type between `password` and `text`

### Requirement: R46 Headings balance their lines

`Title` (the page `h1`, including the phone title bar's) and the `Section` heading SHALL use `text-wrap: balance`, so a heading that wraps, such as a long Russian title on a phone, breaks evenly.

#### Scenario: web-client/R46-S1 The heading rules balance wrapped lines
- **GIVEN** `Title.module.css` and `Section.module.css`, read as text
- **WHEN** the `.title` and `.heading` rules are read
- **THEN** each contains `text-wrap: balance;`, and no size, weight or colour declaration of either rule has changed

#### Scenario: web-client/R46-S2 A long Russian title wraps evenly on a phone
- **GIVEN** the UI language is `ru` and a page with a heading long enough to wrap at 360 CSS pixels
- **WHEN** the page is opened
- **THEN** the heading's computed `text-wrap` (`text-wrap-style`) is `balance`, its text is not truncated and the page has no horizontal scroll
