# Web client Specification

## MODIFIED Requirements

### Requirement: R43 Public frame and form layout

The login, set-password and join pages SHALL share one public frame: a banner-landmark band above `<main>` with the wordmark and the interface language select (R20), and below it a centred `--form-width` form column that starts `--login-top-offset` under the band from 40rem and `--space-section` under it below 40rem. The band SHALL stay while `/login` shows its loading text or startup error. The form SHALL NOT be vertically centred, so a banner grows it downward only.

#### Scenario: web-client/R43-S1 The band is a banner landmark before main with a plain wordmark
- **GIVEN** an anonymous user on `/login` and on `/set-password` in `en` and in `ru`
- **WHEN** the page is rendered
- **THEN** one top-level `<header>` with the banner role, filled with `--color-rail`, comes before the one `<main>` in the DOM, and holds the wordmark "teachdash" as plain text with `translate="no"` that is not a link, and the language select
- **AND** the band holds no heading and the page's only heading is the title in `<main>`
- **AND** the Tab order starts with the select, then the email field, the password field, its Show button and the submit button on `/login`

#### Scenario: web-client/R43-S2 The band keeps its look and height
- **GIVEN** the local stack is running, `/login` and `/set-password` at 1280 and at 360 CSS pixels, in `en` and in `ru`
- **WHEN** the band is measured and its rules are read
- **THEN** its fill is `--color-rail`, it has a `--color-divider` line below it and no shadow, and its height equals `--topbar-height` at 360 and at 1280 (at least that when the content wraps)
- **AND** the wordmark is at the start and the select at the end, both inside the viewport, and the document has no horizontal scrolling
- **AND** at 320 CSS pixels or with large text the select drops below the wordmark inside the band, with no overflow or clipped focus ring

#### Scenario: web-client/R43-S3 The form column is narrow and centred
- **GIVEN** `/login` at 1280 and at 360 CSS pixels, and `/set-password` at 1280
- **WHEN** the form's fields are measured
- **THEN** at 1280 the form column is `--form-width` wide and centred, and each input is `--form-width` wide, never wider than the screen minus `--space-group` on each side
- **AND** at 360 each input is the screen width minus `--space-group` on each side
- **AND** the submit button width follows R27-S9

#### Scenario: web-client/R43-S4 The form top is measured from the band and does not move
- **GIVEN** `/login` at 1280x800, at 600 CSS pixels wide, and in a 1280x400 window, in separate runs
- **WHEN** the top of the title is measured from the bottom edge of the band
- **THEN** at 1280 wide it equals `--login-top-offset`, and at 600 wide, below 40rem (640 CSS pixels), it equals `--space-section`; in the 400-pixel-high window it is still below the band and the submit button can be reached by scrolling
- **AND** after a failed login, or with the unreachable or session-ended banner shown, the title's top is at the same position and only the content below it moves down
- **AND** the page is not vertically centred

#### Scenario: web-client/R43-S5 Set-password uses the same frame and offset
- **GIVEN** `/set-password` with a link token, one with a rejected password hint and a form-level error, and one without a token, at 1280 and at 360 CSS pixels
- **WHEN** each page is rendered
- **THEN** each has the band, and the title is at the same offset from the band as on `/login` at the same width
- **AND** with a hint and a form-level error the form grows downward and the page scrolls on a short window, with the submit button reachable
- **AND** without a token the title and its alert show in the same frame and no form is shown

#### Scenario: web-client/R43-S6 The banner under the title keeps its gap above the first field
- **GIVEN** `/login` with the unreachable banner, then with the session-ended banner, then with both, at 1280 and at 360 CSS pixels, in `en` and in `ru`, and `Page.module.css` read as text
- **WHEN** the banners and the first field's label are measured
- **THEN** the bottom of each banner is at least `--space-block` above the top of the next banner or of the label, and the banners come directly after the title
- **AND** the rule that sets that gap in `Page.module.css` lists the new form layout's class as well as the existing ones, so login leaving the reading layout does not remove it

#### Scenario: web-client/R43-S7 The login help line wraps without a lone last word
- **GIVEN** `/login` at 1280 and at 360 CSS pixels in `ru`, and in `en`, and `Text.module.css` read as text
- **WHEN** the help line under the form is rendered
- **THEN** the shared `Text` rule has `text-wrap: pretty` and the help line text is unchanged
- **AND** where the browser supports it, the last line of the Russian line at 360 holds more than one word

#### Scenario: web-client/R43-S8 The join page uses the same frame and offset
- **GIVEN** `/join#token=abc` for an anonymous visitor, in its checking state, with the visitor form and with the invalid-link banner, at 1280 and at 360 CSS pixels, in `en` and in `ru`
- **WHEN** each state is rendered
- **THEN** each has the band as in R43-S1 and the one heading in `<main>` is the title, at the same offset from the band as on `/login` at the same width
- **AND** the language select is the first tab stop, before the form's fields
- **AND** the visitor form is `--form-width` wide and centred (R43-S3), grows downward only, and the page scrolls on a short window with the submit button reachable
- **AND** for a signed-in student, teacher and admin on `/join#token=abc` the band and the language select are the same (R20), and the select is the first tab stop
- **AND** the document has no horizontal scrolling at 360

### Requirement: R20 UI language switch

The login, set-password and join pages SHALL show a native language select with a visually hidden label ("English", "Русский", each with its own `lang`) in the public band (R43), also while `/login` waits or fails to start. `/join` SHALL show it to a signed-in person too, as it has no Profile menu; other logged-in pages SHALL offer the language only in the Profile menu at every width (R36). The not-found page, guard states and `HomeRedirect` SHALL NOT show it. A choice SHALL re-render at once, keep focus on the select or return it to the Profile button when chosen in the menu, be stored and set `<html lang>`, with no reload or toast; an error on screen keeps its language (R20-S7). The select SHALL fit 360 pixels.

#### Scenario: web-client/R20-S1 The switch is on the pages that should have it
- **GIVEN** an anonymous user, a logged-in teacher, student and admin
- **WHEN** the routes `/login`, `/set-password`, `/join#token=abc`, `/admin`, `/teacher`, `/student` and `/profile` are rendered for the users that may open them (`/join` for the anonymous user and for each logged-in role)
- **THEN** `/login` and `/set-password` show the language select in the band at every width
- **AND** `/join` shows the language select in the band at every width for the anonymous user and for the signed-in student, teacher and admin
- **AND** each signed-in page other than `/join` offers the language choices in the Profile menu and has no interface language select at either width

#### Scenario: web-client/R20-S2 The switch is absent where it should not be
- **GIVEN** the app is rendered
- **WHEN** the not-found route (`*`) for an anonymous and for a signed-in user, the loading and error states of the signed-in guards and the `HomeRedirect` state are shown
- **THEN** none of them shows the language select

#### Scenario: web-client/R20-S3 The switch sits at its place on the page
- **GIVEN** an anonymous user on `/login` and on `/set-password`, and an anonymous user and a signed-in student on `/join#token=abc`
- **WHEN** the pages are rendered
- **THEN** the select is inside the banner landmark (the band), which comes before `<main>` in the DOM; the select is outside `<main>` and outside the form
- **AND** the select is the first tab stop, before the page title's controls and the form

#### Scenario: web-client/R20-S4 The select shows endonyms with their own language
- **GIVEN** the UI language is `en`
- **WHEN** the login page is rendered
- **THEN** the select has the accessible name "Language" and the options "English" and "Русский"
- **AND** the option "English" has `lang` `en` and the option "Русский" has `lang` `ru`
- **AND** the option texts are the same when the UI language is `ru`, where the accessible name is "Язык"

#### Scenario: web-client/R20-S5 Choosing Russian changes the page at once
- **GIVEN** the UI language is `en`, the login page is shown, and the `ru` resources are a test bundle that holds `uiLanguage.*` and lacks `login.title`
- **WHEN** the user picks "Русский" in the select
- **THEN** the select's accessible name is "Язык" and the focus stays on the select
- **AND** the page title still reads the `en` value of `login.title`, because the test bundle has no such key (per-key fallback)
- **AND** `teachdash.lang` holds `ru` and `document.documentElement.lang` is `ru`

#### Scenario: web-client/R20-S6 Choosing English changes the page back
- **GIVEN** the UI language is `ru`
- **WHEN** the user picks "English" in the select
- **THEN** the select's accessible name is "Language"
- **AND** `teachdash.lang` holds `en` and `document.documentElement.lang` is `en`

#### Scenario: web-client/R20-S7 A message on screen keeps its language until the next action
- **GIVEN** the login page shows the error for a failed login in `en`
- **WHEN** the user picks "Русский" in the select
- **THEN** the error text is unchanged
- **AND** the next failed login shows the error in the language then active
- **AND** on a page that reloads its data when the language changes (the admin teacher list), an error on screen may instead be cleared by that reload; it is never shown in the new language without a new action

#### Scenario: web-client/R20-S8 The stored choice is used after a reload
- **GIVEN** the local stack is running and `teachdash.lang` holds `ru`
- **WHEN** a user opens the login page
- **THEN** the select shows "Русский"
- **AND** `document.documentElement.lang` is `ru`

#### Scenario: web-client/R20-S9 The switch fits a phone screen
- **GIVEN** the local stack is running, the browser has a 360-pixel-wide screen and the UI language is `ru`
- **WHEN** an anonymous user opens the login page, and in another run a logged-in user opens the Profile menu
- **THEN** the public language select and the signed-in language options are reachable and inside the viewport in their respective runs, and neither page has horizontal scrolling

#### Scenario: web-client/R20-S10 The select shows while the login page waits or fails to start
- **GIVEN** a held current-user request, and in another run a failed one, on `/login`, in `en` and in `ru`
- **WHEN** the route starts and the loading text or the startup error is shown
- **THEN** the band with the language select is shown above `<main>` and the choice works as in R20-S5
- **AND** the band does not move when the loading text is replaced by the form

#### Scenario: web-client/R20-S11 Choosing a language in the Profile menu returns focus to the Profile button
- **GIVEN** a logged-in teacher, student or admin, and the Profile menu is open
- **WHEN** the user chooses "Русский" in the menu
- **THEN** the page re-renders in `ru` at once, and the focus is on the Profile button, not on `<body>`
- **AND** `teachdash.lang` holds `ru` and `document.documentElement.lang` is `ru`
