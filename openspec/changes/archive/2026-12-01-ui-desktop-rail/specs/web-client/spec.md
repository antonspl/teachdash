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

### Requirement: R13 Select arrow

Every select field of the web client SHALL show the app's own dropdown arrow in place of
the browser's. The gap between the arrow and the inner edge of the field's right border
SHALL equal the gap between the text and the inner edge of the left border, and the
selected text SHALL be cut off before the arrow when it does not fit. A select that
leads with an icon (the UI language select, with the globe) SHALL instead put the arrow
and the icon at the same gap, `--space-group`, from the inner edges of the right and
left borders, and its text SHALL start after the icon, so the selected language name
fits with room to spare. A click or tap on
the arrow SHALL reach the field, as a click on its text does.

#### Scenario: web-client/R13-S1 Arrow is inset like the text
- **GIVEN** a logged-in admin, on `/profile` and then in the "Add teacher" dialog
- **WHEN** the time zone select is shown
- **THEN** each time the browser's own arrow is switched off and the app's arrow is visible inside the field
- **AND** the distance from the arrow's right edge to the inner edge of the right border equals the select's left padding, within 1 pixel

#### Scenario: web-client/R13-S2 Long option does not run under the arrow
- **GIVEN** a logged-in teacher with time zone "America/Argentina/ComodRivadavia" and a 360-pixel-wide screen
- **WHEN** `/profile` is opened
- **THEN** the select is as wide as the name field, its text area ends before the arrow's left edge, and text that does not fit is cut off with an ellipsis
- **AND** the page has no horizontal scroll

#### Scenario: web-client/R13-S3 Click on the arrow reaches the select
- **GIVEN** a logged-in teacher on `/profile`
- **WHEN** the teacher clicks in the middle of the arrow
- **THEN** the click lands on the time zone select, not on the arrow, and the select has the focus

#### Scenario: web-client/R13-S4 Disabled select keeps the arrow
- **GIVEN** a logged-in teacher on `/profile`, and the arrow's position is noted
- **WHEN** a profile save is still running, so the time zone select is disabled
- **THEN** the arrow is visible at the same position

#### Scenario: web-client/R13-S5 The icon-led select has equal gaps for the icon and the arrow
- **GIVEN** the UI language select on the login page (in `<main>`, above the title) on the desktop and the 360-pixel phone projects, and in the header of a logged-in teacher, which exists only below 64rem, on the 360-pixel phone project and on the desktop project set to a 1000-pixel-wide viewport, in `en` and in `ru`
- **WHEN** the select is shown
- **THEN** it has a globe icon that is `aria-hidden="true"`, is not inside the `[data-select-arrow]` element, and is muted like the arrow; the `[data-select-arrow]` element still holds only the chevron
- **AND** the distance from the icon's left edge to the inner edge of the left border equals the distance from the arrow's right edge to the inner edge of the right border, within 1 pixel, and both are `--space-group`
- **AND** the select's left padding equals `--space-group` plus `--icon-size` plus `--space-inline`, and the selected language name is not cut off (its text width, measured with `canvas.measureText` using the select's computed font, is at most the width of the text area)
- **AND** with the select disabled, and in a run where it has an error (the test passes one), the icon is dimmed with the select, and the icon and the text start do not move by more than 1 pixel

#### Scenario: web-client/R13-S6 Only a select with an icon gets the icon rules
- **GIVEN** `Select.tsx` and `Field.module.css`, read as text, and rendered selects with and without the `icon` prop
- **WHEN** the select, icon and arrow rules are read, and the markup is read
- **THEN** a select given an icon renders the icon with its own data attribute, `aria-hidden="true"`, outside `[data-select-arrow]`, at `left: calc(var(--border-width) + var(--space-group))`, and a select class with `padding-inline-start: calc(var(--space-group) + var(--icon-size) + var(--space-inline))`
- **AND** the arrow stays the element right after the select (`.select:disabled + .arrow` still matches) and a disabled icon-led select dims the icon too, and an invalid one has a rule that keeps the icon-led start padding minus one `--border-width`
- **AND** a select without the prop renders no icon and gets none of those rules, and the arrow and select rules of web-client R28-S2 are unchanged

## ADDED Requirements

### Requirement: R36 Desktop rail and Profile menu

At 64rem and wider a logged-in page SHALL show a sticky rail and no header, in a `main` size container. The Profile menu SHALL hold name and role (on two lines), a Profile link (Space, modifier clicks), a labelled language group and Log out. At any width a view change SHALL focus the h1, except on first load, a redirect and signing in; Log out SHALL focus the Profile button at once, then the login h1, or an alert under the h1. Below 64rem the header SHALL stay.

#### Scenario: web-client/R36-S1 The rail shows the wordmark, the role's item and the Profile button
- **GIVEN** a logged-in admin, teacher and student, one at a time, at 64rem and wider
- **WHEN** their first page is rendered
- **THEN** the page has no header and no "Back to cabinet" button
- **AND** the rail holds the plain-text wordmark "teachdash" with `translate="no"` that is not a link, then a `<nav>` named "Main" (Russian «Главное меню»)
- **AND** the nav has one link: "Teachers" to `/admin` for the admin, "Teacher cabinet" to `/teacher` for the teacher and "Student cabinet" to `/student` for the student, each with its icon and visible word
- **AND** a "Profile" menu button directly below the nav item is the only other rail control, with a muted small chevron to the right of its icon, in the icon row, that marks it as a menu and leaves its word centred under the icon, and the page has one `<main>`
- **AND** a non-current rail item and the closed Profile button show the pressed fill (`--color-neutral-background`) while pressed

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
- **AND** with the menu open on `/profile` the Profile button keeps its 3px accent bar and shows the sunken "menu open" fill
- **AND** the current item's icon is in the accent colour and the Profile button's chevron stays muted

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
- **AND** the opened menu shows `aria-checked="true"` with a `check` icon and weight 600 on "Русский" only, the check is muted like every menu item icon, and the texts of the two radios align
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

#### Scenario: web-client/R36-S9 A view change moves focus to the new page's h1
- **GIVEN** a logged-in student on `/profile` at 64rem and wider
- **WHEN** the student activates the rail item "Student cabinet", then presses the browser's Back button, then Forward
- **THEN** after each step the new page's h1 is focused (`/student`, then `/profile`, then `/student`)
- **AND** a first load of any logged-in page does not move focus to the h1
- **AND** the h1 has `tabindex="-1"` and is not in the tab order
- **AND** at any width the same holds below 64rem: the header's "Back to cabinet" and "Profile" buttons also move focus to the new page's h1, and the page looks the same as before
- **AND** the focused h1 hugs its text, so its focus ring wraps the heading only, not the content column

#### Scenario: web-client/R36-S10 Log out from the menu ends the session
- **GIVEN** a logged-in student at 64rem and wider with the Profile menu open and the logout request held
- **WHEN** the student chooses "Log out"
- **THEN** the menu closes and focus is on the Profile button while the request runs, not on `<body>`
- **AND** when the request succeeds, and also when it returns 401 `UNAUTHENTICATED`, the login page is shown with focus on its h1, and the menu and the rail are gone
- **AND** a login page opened for any other reason, such as a session that ended elsewhere, does not move focus to the h1
- **AND** after the h1 was focused, returning to `/login` later in the same session does not focus it again
- **AND** below 64rem the header's "Log out" button also focuses the login page's h1 after success and after 401, with no other visible change

#### Scenario: web-client/R36-S11 A failed Log out shows an error and keeps the person in place
- **GIVEN** a logged-in teacher at 64rem and wider whose logout request fails with a network error or a 500
- **WHEN** the teacher chooses "Log out" in the Profile menu
- **THEN** the menu is closed, the page stays, and a danger banner with `role="alert"` and the translated text "Could not log out. Please try again." (Russian from `header.logoutError`) is shown inside the page's `<main>`, under the h1
- **AND** focus is on the Profile button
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

#### Scenario: web-client/R36-S14 The rail replaces the header exactly at 64rem
- **GIVEN** a logged-in teacher on `/teacher`
- **WHEN** the viewport is 1023 CSS px wide, and then 1024 CSS px wide
- **THEN** at 1023 px the header is shown and there is no rail
- **AND** at 1024 px the rail is shown and there is no header

#### Scenario: web-client/R36-S15 Space opens the Profile link
- **GIVEN** a logged-in teacher on `/teacher` at 64rem and wider with the Profile menu open and focus on "Profile"
- **WHEN** the person presses Space
- **THEN** `/profile` is shown with no reload, the menu is closed and focus is on the Profile page's h1

#### Scenario: web-client/R36-S16 A failed Log out banner does not outlive its view
- **GIVEN** a logged-in teacher at 64rem and wider on `/teacher` after a failed Log out, so the banner is shown
- **WHEN** the teacher opens Profile from the menu, and in a separate run the viewport is resized across 64rem
- **THEN** `/profile` shows no logout banner
- **AND** after the resize the banner is gone as well

#### Scenario: web-client/R36-S17 Redirects and first load do not move focus
- **GIVEN** a logged-in student at 64rem and wider
- **WHEN** the student opens `/admin` and is redirected to `/student`, opens `/teacher` and is redirected, or loads any framed page for the first time
- **THEN** the page is shown and focus is not moved by the app
- **AND** the page is mounted once and sends each of its requests once, even though the rail appears after the startup check

#### Scenario: web-client/R36-S20 Signing in does not move focus
- **GIVEN** an anonymous person on the login page, at 64rem and wider and in a separate run below 64rem
- **WHEN** the person signs in and the cabinet is shown
- **THEN** focus is not moved to the cabinet's h1 by the app

#### Scenario: web-client/R36-S21 The header's readings are checked below 64rem
- **GIVEN** the UI language is `ru` and a logged-in teacher named "Анна"
- **WHEN** the page is rendered below 64rem, and in a separate run at 64rem and wider with the Profile menu open
- **THEN** below 64rem the header reads «Анна (учитель)», as web-client R15-S4 says, and the header scenarios of web-profile R2 read the name from it
- **AND** at 64rem and wider the head of the open menu shows the name and the role «учитель» in lowercase on separate lines, where the header showed them

#### Scenario: web-client/R36-S18 Focus never falls to the body when the layout switches
- **GIVEN** a logged-in teacher, in separate runs: the viewport is narrower than 64rem with focus on the header's "Profile" button (or on "Back to cabinet" on `/profile`), the header's "Log out", or the header's language select; the viewport is 64rem or wider with the Profile menu open, with focus on the rail's item link, or on the rail's Profile button; in either layout with focus on the "Add teacher" button of the admin page
- **WHEN** the viewport crosses 64rem
- **THEN** narrow to wide: focus is on the rail's Profile button
- **AND** wide to narrow with the menu open: the menu closes and focus is on the header's "Profile" button (or "Back to cabinet" on `/profile`)
- **AND** focus on "Add teacher" moves to the new layout's "Add teacher" button
- **AND** focus on any other frame control moves to the Profile button of the layout now shown, and focus is never on `<body>`
- **AND** with the admin's "Add teacher" dialog open during the switch, closing it with Cancel or Escape returns focus to the "Add teacher" button of the new layout

#### Scenario: web-client/R36-S19 The Add teacher action stays in the admin page
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the page is rendered at 64rem and wider, and in a separate run below 64rem
- **THEN** at 64rem and wider "Add teacher" is inside the page's `<main>`, above the list, right-aligned, with no bar background or border of its own
- **AND** below 64rem the toolbar looks and sits as before
