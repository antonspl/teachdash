# Spec Delta

## MODIFIED Requirements

### Requirement: R20 UI language switch

The login and set-password pages SHALL show a native language select with a visually
hidden label and the options "English" and "Русский", each with its own `lang`; so
SHALL the header pages (cabinet, Profile, admin) below 64rem. At 64rem and wider the
logged-in pages SHALL NOT show the select: the interface language is chosen in the
Profile menu (R36). The not-found and loading pages SHALL NOT show the select.
Choosing a language SHALL re-render at once, keep the focus on the select, store the
choice and set `<html lang>`, with no reload and no toast. An error already on screen
SHALL NOT change language by itself (R20-S7). The select SHALL fit a 360-pixel screen.

#### Scenario: web-client/R20-S1 The switch is on the pages that should have it
- **GIVEN** an anonymous user, a logged-in teacher, student and admin
- **WHEN** the routes `/login`, `/set-password`, `/admin`, `/teacher`, `/student` and `/profile` are rendered for the users that may open them
- **THEN** `/login` and `/set-password` show the language select at every width
- **AND** below 64rem each of the other pages shows the language select
- **AND** at 64rem and wider none of the other pages shows a language select

#### Scenario: web-client/R20-S2 The switch is absent where it should not be
- **GIVEN** the app is rendered
- **WHEN** the not-found route (`*`), the loading and guard states and the `HomeRedirect` state are shown
- **THEN** none of them shows the language select

#### Scenario: web-client/R20-S3 The switch sits at its place on the page
- **GIVEN** a logged-in admin on `/admin` below 64rem, and an anonymous user on `/login` and on `/set-password`
- **WHEN** the pages are rendered
- **THEN** in the header the select comes after "Log out", as the last control
- **AND** on the login and set-password pages the select comes before the page title in the DOM and is the first tab stop, and it is outside the form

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
- **WHEN** a user opens the login page, and a logged-in user opens a page with the header
- **THEN** the language select is fully visible, inside the viewport, and the page has no horizontal scrolling

## ADDED Requirements

### Requirement: R36 Desktop rail and Profile menu

At 64rem and wider every logged-in page SHALL have a rail (wordmark, a "Main" nav with one item per role, a Profile menu button) and no header. The Profile menu SHALL take over the header's name, Profile, Log out and language select. After a view change focus SHALL go to the new page's h1. Below 64rem the header SHALL stay and the rail SHALL NOT be shown. The main area SHALL be a size container named `main`.

#### Scenario: web-client/R36-S1 The rail shows the wordmark, the role's item and the Profile button
- **GIVEN** a logged-in admin, teacher and student, one at a time, at 64rem and wider
- **WHEN** their first page is rendered
- **THEN** the page has no header and no "Back to cabinet" button
- **AND** the rail holds the plain-text wordmark "teachdash" with `translate="no"` that is not a link, then a `<nav>` named "Main" (Russian «Главное меню»)
- **AND** the nav has one link: "Teachers" to `/admin` for the admin, "Teacher cabinet" to `/teacher` for the teacher and "Student cabinet" to `/student` for the student, each with its icon and visible word
- **AND** a "Profile" menu button directly below the nav item is the only other rail control, and the page has one `<main>`

#### Scenario: web-client/R36-S2 Below 64rem the header stays and the rail is absent
- **GIVEN** a logged-in teacher below 64rem, in a run per tested width such as 360 CSS px
- **WHEN** `/teacher` and `/profile` are rendered
- **THEN** the header shows the name, the "Profile" or "Back to cabinet" button, "Log out" and the language select as before
- **AND** there is no rail, no "Main" nav and no Profile menu button
- **AND** when the viewport is widened to 64rem or more the header is gone and the rail is shown, with no duplicate controls at either width

#### Scenario: web-client/R36-S3 The current item is marked, also Profile on its own page
- **GIVEN** a logged-in teacher at 64rem and wider
- **WHEN** `/teacher` is shown, and then `/profile`
- **THEN** on `/teacher` the cabinet item has `aria-current="page"` and the Profile button has none
- **AND** on `/profile` the Profile button has `aria-current="page"` and the cabinet item has none

#### Scenario: web-client/R36-S4 The open menu has its head, items and a labelled language group
- **GIVEN** a logged-in teacher named "Anna Smith" at 64rem and wider, in a run for `en` and for `ru`
- **WHEN** the Profile button is activated
- **THEN** the button has `aria-haspopup="menu"`, `aria-expanded="true"` and `aria-controls` naming the menu
- **AND** the menu is labelled by its non-clickable head with the name and the role label ("Teacher", in `ru` «учитель» in lowercase), then in this order a divider, the "Profile" link, a divider, the language group, a divider and "Log out" last
- **AND** the language group is named by its visible label "Interface language" (`ru` «Язык интерфейса») through `aria-labelledby`, and holds two `menuitemradio` items "English" and "Русский", each with its own `lang`
- **AND** the menu opens to the right of the button, top aligned, fully inside the viewport, and focus is on "Profile"

#### Scenario: web-client/R36-S5 Arrow keys and Escape work across the radios
- **GIVEN** the open Profile menu with focus on "Profile"
- **WHEN** a person presses ArrowDown repeatedly, then Home, End and ArrowUp, and in a separate run presses Escape
- **THEN** focus visits "Profile", "English", "Русский" and "Log out" in that order, wraps at the ends, and never lands on the head, a divider or the group label
- **AND** Escape closes the menu, the button reports `aria-expanded="false"` and focus is on the button
- **AND** Tab closes the menu and moves focus to the next control in page order

#### Scenario: web-client/R36-S6 Choosing a language closes the menu and keeps the person on the page
- **GIVEN** the UI language is `en` and the Profile menu is open, in separate runs choosing with a click, with Enter and with Space
- **WHEN** the person chooses "Русский"
- **THEN** the menu closes, the page re-renders in Russian at once, focus is on the Profile button, `teachdash.lang` holds `ru` and `document.documentElement.lang` is `ru`
- **AND** the opened menu shows `aria-checked="true"` with a `check` icon and weight 600 on "Русский" only, and the texts of the two radios align
- **AND** choosing "English" in a Russian page does the reverse

#### Scenario: web-client/R36-S7 The interface language cannot be mistaken for the native language
- **GIVEN** a logged-in teacher on `/profile` at 64rem and wider, with the native language "English"
- **WHEN** the page is rendered and the Profile menu is opened
- **THEN** the page has no select named "Language" and one select named "Native language"
- **AND** the interface language is offered only in the menu, under the visible label "Interface language"

#### Scenario: web-client/R36-S8 The Profile item is a link that keeps the app running
- **GIVEN** a logged-in teacher on `/teacher` at 64rem and wider with the Profile menu open
- **WHEN** the person chooses "Profile" with a plain click or with Enter
- **THEN** `/profile` is shown with no page reload and without restarting the startup check (no second `/api/me` request), the menu is closed and focus is on the Profile page's h1
- **AND** the item is a link with `href="/profile"`, and a click with Cmd, Ctrl or the middle button is not intercepted, so the browser opens the link itself and the current page stays unchanged

#### Scenario: web-client/R36-S9 A rail item moves focus to the new page's h1
- **GIVEN** a logged-in student on `/profile` at 64rem and wider
- **WHEN** the student activates the rail item "Student cabinet"
- **THEN** `/student` is shown and focus is on its h1
- **AND** a first load of any logged-in page does not move focus to the h1
- **AND** the h1 has `tabindex="-1"` and is not in the tab order

#### Scenario: web-client/R36-S10 Log out from the menu ends the session
- **GIVEN** a logged-in student at 64rem and wider with the Profile menu open
- **WHEN** the student chooses "Log out"
- **THEN** the login page is shown with focus on its h1, and the menu and the rail are gone
- **AND** after the login page was opened for any other reason, such as a session that ended elsewhere, focus is not moved to the h1 by this rule

#### Scenario: web-client/R36-S11 A failed Log out shows an error and keeps the person in place
- **GIVEN** a logged-in teacher at 64rem and wider whose logout request fails with a network error or a 500
- **WHEN** the teacher chooses "Log out" in the Profile menu
- **THEN** the menu is closed, the page stays, a danger banner with `role="alert"` and the translated text "Could not log out. Please try again." (Russian from `header.logoutError`) is shown in the page, and focus is on the Profile button
- **AND** the banner is the same on the cabinet, Teachers and Profile pages, and a second attempt hides it first and, if it succeeds, shows the login page

#### Scenario: web-client/R36-S12 Rail labels wrap and the rail stays in view
- **GIVEN** a logged-in teacher with the UI language `ru`, and a tall page, at 1024 CSS px, 1280 and 1920 wide
- **WHEN** the page is rendered and scrolled to the bottom
- **THEN** the rail item reads «Кабинет учителя» in full, wrapped onto two lines if needed, with nothing truncated or clipped and no horizontal page scroll
- **AND** the rail is `--rail-width` wide, keeps its full viewport height and stays at the top of the viewport while the page scrolls
- **AND** no tooltip is shown on a rail item on hover or focus

#### Scenario: web-client/R36-S13 The main area is a size container named main
- **GIVEN** a logged-in user at 1280 CSS px and, in a separate run, at 360 CSS px
- **WHEN** a framed page is rendered
- **THEN** the app main area has `container-name: main` and `container-type: inline-size`
- **AND** the page content keeps its width and left alignment, and the Menu and the tooltips still appear at their viewport coordinates
