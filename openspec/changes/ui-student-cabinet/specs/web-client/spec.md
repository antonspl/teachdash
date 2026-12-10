# Web client Specification

## MODIFIED Requirements

### Requirement: R36 Desktop rail and Profile menu

A signed-in page SHALL show a sticky rail at 64rem and wider, or a fixed bottom tab bar and an in-flow title bar below 64rem. Both navigation layouts SHALL offer the role's links (one for the admin, Courses and Students for the teacher, and the cabinet and Teachers for the student) and the same Profile menu. A role link is current on its own routes only, so at most one role link is current at a time; the student's cabinet link is current on `/student` exactly and the student's Teachers link on `/student/teachers`. The main app column SHALL remain the `main` size container. A user-initiated view change SHALL focus the destination h1. A change of the query string alone, made by a page's own controls (a pager press, a search, "Clear search") or by Back or Forward between such states of the same path, SHALL NOT move focus; a link to that same path, such as the rail link, is a view change and focuses the h1.

Log out SHALL focus the Profile button while pending, then the login h1 on success or session end. A failure SHALL show an alert under the current h1.

For signed-in page scenarios that refer to the former app header, read the account name from the open Profile menu head (web-auth R5-S10, web-profile R2 and web-client R17-S7). Read the Russian name and role on separate lines in that head (web-client R15-S4). The localized Back control in web-profile R1-S4 supplies the Back copy for web-client R15-S3. Signed-in logout feedback follows R36-S11 (web-client R31-S2).

#### Scenario: web-client/R36-S1 The rail shows the wordmark, the role's item and the Profile button
- **GIVEN** a logged-in admin, teacher and student, one at a time, at 64rem and wider
- **WHEN** their first page is rendered
- **THEN** the page has no header and no "Back to cabinet" button
- **AND** the rail holds the plain-text wordmark "teachdash" with `translate="no"` that is not a link, then a `<nav>` named "Main" (Russian «Главное меню»)
- **AND** the nav has one link for the admin, two for the teacher and two for the student: "Teachers" to `/admin` for the admin, "Courses" (Russian «Курсы») to `/teacher` then "Students" (Russian «Ученики») to `/teacher/students` for the teacher, and "Student cabinet" (Russian «Кабинет ученика») to `/student` then "Teachers" (Russian «Учителя», the `people` icon) to `/student/teachers` for the student, each with its icon and visible word
- **AND** a "Profile" menu button directly below the last nav item is the only other rail control, with a muted small chevron to the right of its icon, in the icon row, that marks it as a menu and leaves its word centred under the icon, and the page has one `<main>`
- **AND** a non-current rail item and the closed Profile button show the pressed fill (`--color-neutral-background`) while pressed

#### Scenario: web-client/R36-S2 Below 64rem the header stays and the rail is absent
- **GIVEN** a logged-in admin, teacher and student in separate runs below 64rem, including at 360 CSS px in English and Russian
- **WHEN** the corresponding landing page or `/profile` is rendered
- **THEN** the fixed bottom bar exposes a named Main navigation with the same localized role links as desktop and an adjacent native Profile menu button, both with visible icon and text
- **AND** the rail, wordmark, old header controls and signed-in interface language select are absent
- **AND** there is exactly one role link for the admin, exactly two for the teacher (Courses, Students, then Profile), exactly two for the student (the cabinet, Teachers, then Profile), and one Profile menu button, and the page has one `<main>`
- **AND** the teacher's three items and the student's three items each share the bar's width equally (the bar has three columns) and are on one row at 360 and at 320 CSS px in English and Russian
- **AND** the full labels (including «Ученики», «Учителя» and «Кабинет ученика» in Russian) are visible, nothing is clipped, and the page has no horizontal scroll

#### Scenario: web-client/R36-S3 The current item is marked, also Profile on its own page
- **GIVEN** a logged-in teacher in a run below 64rem and a run at 64rem and wider
- **WHEN** `/teacher` is shown, then `/teacher/students`, then `/teacher/courses/<id>`, then `/profile`, and in a separate run the person opens `/Profile/` directly
- **THEN** on `/teacher` the role item ("Courses") has `aria-current="page"` and "Students" and the Profile button have none
- **AND** on `/teacher/students` "Students" has `aria-current="page"` and "Courses" and the Profile button have none, and on `/teacher/courses/<id>` "Courses" is current and "Students" is not
- **AND** on both Profile URLs the Profile button has `aria-current="page"` and the role items have none
- **AND** the current item has its 3px accent bar at the top on phones and along the start edge on the desktop rail
- **AND** with the menu open on `/profile` the Profile button keeps that bar and shows the sunken "menu open" fill
- **AND** the current item's icon is in the accent colour and the Profile button's chevron stays muted

#### Scenario: web-client/R36-S4 The open menu has its head, items and a labelled language group
- **GIVEN** a logged-in teacher named "Anna Smith", in separate runs at each layout width and for `en` and `ru`
- **WHEN** the Profile button is activated
- **THEN** the button has `aria-haspopup="menu"`, `aria-expanded="true"` and `aria-controls` naming the menu
- **AND** the menu is labelled by its non-clickable head with the name and the role label ("Teacher", in `ru` «учитель» in lowercase), then in this order a divider, the "Profile" link, a divider, the language group, a divider and "Log out" last
- **AND** the language group is named by its visible label "Interface language" (`ru` «Язык интерфейса») through `aria-labelledby`, and holds two `menuitemradio` items "English" and "Русский", each with its own `lang`
- **AND** on desktop the menu opens to the right, top aligned when it fits
- **AND** below 64rem the menu opens above the tab bar and aligns to the button's right edge within the viewport inset
- **AND** in both layouts the menu stays inside the viewport and focus is on "Profile"

#### Scenario: web-client/R36-S5 Arrow keys and Escape work across the radios
- **GIVEN** a signed-in teacher on `/profile` at each layout width, with the menu open and focus on its "Profile" item
- **WHEN** the person presses ArrowDown repeatedly, then Home, End and ArrowUp, or presses Escape, Tab or Shift+Tab with the menu open in separate runs
- **THEN** focus visits "Profile", "English", "Русский" and "Log out" in that order, wraps at the ends, and never lands on the head, a divider or the group label
- **AND** Escape closes the menu, the button reports `aria-expanded="false"` and focus is on the button
- **AND** Tab and Shift+Tab close the menu and set `aria-expanded="false"`. On desktop Tab moves to the next page control, the Profile name field, and Shift+Tab moves to the preceding role link
- **AND** below 64rem Shift+Tab moves to the preceding role link, and Tab from the last in-page control continues the browser's normal forward traversal at the document boundary without trapping focus or forcing a wrap to a page control

#### Scenario: web-client/R36-S6 Choosing a language closes the menu and keeps the person on the page
- **GIVEN** the UI language is `en` and the Profile menu is open, in separate runs choosing with a click, with Enter and with Space
- **WHEN** the person chooses "Русский"
- **THEN** the menu closes, the page re-renders in Russian at once, focus is on the Profile button, `teachdash.lang` holds `ru` and `document.documentElement.lang` is `ru`
- **AND** the opened menu shows `aria-checked="true"` with a `check` icon and weight 600 on "Русский" only, the check is muted like every menu item icon, and the texts of the two radios align
- **AND** choosing "English" in a Russian page does the reverse

#### Scenario: web-client/R36-S7 The interface language cannot be mistaken for the native language
- **GIVEN** a logged-in teacher on `/profile` in separate runs on phone and desktop, with the native language "English"
- **WHEN** the page is rendered and the Profile menu is opened
- **THEN** the page has no select named "Language" and one select named "Native language"
- **AND** the interface language is offered only in the menu, under the visible label "Interface language"

#### Scenario: web-client/R36-S8 The Profile item is a link that keeps the app running
- **GIVEN** a logged-in teacher on `/teacher` in separate runs on phone and desktop with the Profile menu open
- **WHEN** the person chooses "Profile" with a plain click or with Enter
- **THEN** `/profile` is shown with no page reload and without restarting the startup check (no second `/api/me` request), the menu is closed and focus is on the Profile page's h1
- **AND** the item is a link with `href="/profile"`, and a click with Cmd, Ctrl or the middle button is not intercepted, so the browser opens the link itself and the current page stays unchanged

#### Scenario: web-client/R36-S9 A view change moves focus to the new page's h1
- **GIVEN** a logged-in student on `/profile` in separate runs on phone and desktop
- **WHEN** the student activates the role link "Student cabinet", then presses the browser's Back button, then Forward
- **THEN** after each step the new page's h1 is focused (`/student`, then `/profile`, then `/student`)
- **AND** a first load of any logged-in page does not move focus to the h1
- **AND** a change of the query string alone made by a page's own control, and Back or Forward between such states, does not move focus (web-admin-teachers R6)
- **AND** the h1 has `tabindex="-1"` and is not in the tab order
- **AND** the focused h1 hugs its text, so its focus ring wraps the heading only, not the content column

#### Scenario: web-client/R36-S10 Log out from the menu ends the session
- **GIVEN** a logged-in student in separate runs on phone and desktop with the Profile menu open and the logout request held
- **WHEN** the student chooses "Log out"
- **THEN** the menu closes and focus is on the Profile button while the request runs, not on `<body>`
- **AND** when the request succeeds, and also when it returns 401 `UNAUTHENTICATED`, the login page is shown with focus on its h1, and the signed-in navigation and menu are gone
- **AND** a login page opened for any other reason, such as a session that ended elsewhere, does not move focus to the h1
- **AND** after the h1 was focused, returning to `/login` later in the same session does not focus it again

#### Scenario: web-client/R36-S11 A failed Log out shows an error and keeps the person in place
- **GIVEN** a logged-in teacher in separate runs on phone and desktop whose logout request fails with a network error or a 500
- **WHEN** the teacher chooses "Log out" in the Profile menu
- **THEN** the menu is closed, the page stays, and a danger banner with `role="alert"` and the translated text "Could not log out. Please try again." (Russian from `header.logoutError`) is shown inside the page's `<main>`, under the h1
- **AND** focus is on the Profile button
- **AND** the banner is the same on the cabinet, Teachers and Profile pages, on the student's `/student/teachers` and on the admin's `/admin/teachers/<id>`, and a second attempt hides it first and, if it succeeds, shows the login page

#### Scenario: web-client/R36-S12 Rail labels wrap and the rail stays in view
- **GIVEN** a logged-in student with the UI language `ru`, and a logged-in teacher with the UI language `ru`, each on a tall page, at 1024 CSS px, 1280 and 1920 wide
- **WHEN** the page is rendered and scrolled to the bottom
- **THEN** the student's cabinet rail item reads «Кабинет ученика» in full, wrapped onto two lines if needed, the student's Teachers item reads «Учителя» in full, and the teacher's reads «Курсы» in full on one line, with nothing truncated or clipped and no horizontal page scroll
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
- **THEN** at 1023 px the tab bar and the title bar are shown and there is no rail
- **AND** at 1024 px the rail and ordinary page title are shown and neither phone bar is present

#### Scenario: web-client/R36-S15 Space opens the Profile link
- **GIVEN** a logged-in teacher on `/teacher` in separate runs on phone and desktop with the Profile menu open and focus on "Profile"
- **WHEN** the person presses Space
- **THEN** `/profile` is shown with no reload, the menu is closed and focus is on the Profile page's h1

#### Scenario: web-client/R36-S16 A failed Log out banner does not outlive its view
- **GIVEN** a logged-in teacher in separate runs on phone and desktop on `/teacher` after a failed Log out, so the banner is shown
- **WHEN** the teacher opens Profile from the menu, and in a separate run the viewport is resized across 64rem
- **THEN** `/profile` shows no logout banner
- **AND** after the resize the banner is gone as well

#### Scenario: web-client/R36-S17 Redirects and first load do not move focus
- **GIVEN** a logged-in student in separate runs on phone and desktop
- **WHEN** the student opens `/admin` and is redirected to `/student`, opens `/teacher` and is redirected, or loads any framed page for the first time
- **THEN** the page is shown and focus is not moved by the app
- **AND** the page is mounted once and sends each of its requests once, even though signed-in navigation appears after the startup check

#### Scenario: web-client/R36-S20 Signing in does not move focus
- **GIVEN** an anonymous person on the login page, at 64rem and wider and in a separate run below 64rem
- **WHEN** the person signs in and the cabinet is shown
- **THEN** focus is not moved to the cabinet's h1 by the app

#### Scenario: web-client/R36-S21 The header's readings are checked below 64rem
- **GIVEN** the UI language is `ru` and a logged-in teacher named "Анна"
- **WHEN** the Profile menu is opened below 64rem and in a separate run at 64rem and wider
- **THEN** its head shows «Анна» and «учитель» in lowercase on separate lines

#### Scenario: web-client/R36-S18 Focus never falls to the body when the layout switches
- **GIVEN** a logged-in teacher with focus on a role link, a Profile button or an item in the open Profile menu in either layout, or on the narrow Back control on `/profile`
- **AND** a logged-in admin on `/admin` in separate runs starting in each layout, with focus on the Add teacher button or on a control in its open dialog
- **WHEN** the viewport crosses 64rem in the corresponding direction
- **THEN** the Profile menu closes if open and focus from its items, a replaced navigation control or the disappearing Back control lands on the resulting layout's Profile button
- **AND** a focused Add teacher button retains focus in either direction
- **AND** an open Add teacher dialog stays open with focus on its focused control in either direction, and closing it with Cancel or Escape returns focus to the same button that opened it
- **AND** focus does not fall to `<body>` in any run

#### Scenario: web-client/R36-S19 The Add teacher action stays in the admin page
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the page is rendered at 64rem and wider, and in a separate run below 64rem
- **THEN** at both widths a single "Add teacher" button appears in the Teachers page header inside the page's `<main>` and above the list, with no separate toolbar
- **AND** below 64rem one Teachers heading is in the title bar, with the muted count and the existing Add teacher button immediately below it, when the count is available
- **AND** it opens the same named Add teacher dialog in both layouts

#### Scenario: web-client/R36-S22 The phone title wraps and scrolls with the page
- **GIVEN** a signed-in page with enough content to scroll at 360 CSS px and a localized title long enough to wrap
- **WHEN** the page is rendered and then scrolled
- **THEN** one focusable-by-script h1 in the title bar shows the full title over as many lines as needed
- **AND** the title bar moves with the page and the bottom bar remains at the viewport edge
- **AND** the page has no horizontal scroll

#### Scenario: web-client/R36-S23 A short phone viewport keeps all Profile actions reachable
- **GIVEN** a signed-in teacher with a 200-character name and a short viewport below 64rem
- **WHEN** the Profile menu opens, and the user navigates to its last item with the keyboard or scrolls inside it by touch
- **THEN** the menu's bounds stay inside the viewport inset and above the fixed bar
- **AND** the name, role, language options and Log out remain reachable in the scrollable menu
- **AND** Escape restores focus to the Profile button

#### Scenario: web-client/R36-S24 Fixed navigation leaves the last page control accessible
- **GIVEN** a long Teachers list or Profile form below 64rem whose last control starts below or behind the fixed bar
- **WHEN** the user reaches that control with Tab and, in a separate run, by scrolling to the end
- **THEN** the scroll container reserves at least the occupied bar height through scroll padding, including any exposed bottom safe-area inset
- **AND** the entire control is visible above the bar and can be activated
- **AND** continuing with Tab from the last page control reaches the role links in their order and then Profile, which is the last control in the page's sequential focus order

#### Scenario: web-client/R36-S25 Keyboard focus and the current marker remain distinct
- **GIVEN** the current role link or the current Profile trigger, in separate runs for phone and desktop
- **WHEN** the user reaches it with the keyboard
- **THEN** there is a visible gap between the focus outline and current marker
- **AND** the current marker remains fully visible

#### Scenario: web-client/R36-S26 Phone press gives visible feedback without sticky hover
- **GIVEN** the role links (for the teacher Courses and Students, for the student the cabinet and Teachers) and Profile menu button in the narrow layout with a touch primary input, and the desktop role links and closed Profile button in separate runs
- **WHEN** the user holds a press on one control and then releases, with a run that requests reduced motion
- **THEN** the narrow pressed control's computed fill resolves to `--color-tabbar-pressed` (`#c5d7e0`) while held, with no layout shift, and only the pressed role link takes it: pressing Courses does not fill Students (nor the student's cabinet link the Teachers link), and the other link keeps its resting or current look
- **AND** the held desktop role link and closed Profile button retain the existing `--color-neutral-background` fill
- **AND** the current marker remains visible where present and the control uses its appropriate resting, current, open or pointer hover appearance on release, with no retained hover fill after touch
- **AND** with reduced motion the feedback is immediate

#### Scenario: web-client/R36-S27 Signed-in navigation appears only on signed-in pages
- **GIVEN** a viewport below 64rem
- **WHEN** the login page, set-password page, the not-found page for an anonymous user, startup loading or startup error is shown
- **THEN** the phone title and tab bars are absent
- **AND** the public login and set-password pages still have their own titles and interface language selects, in the band (R43)
- **AND** the not-found page for a signed-in user is not in this list: it is a signed-in page with the title and tab bars (R44-S1)

#### Scenario: web-client/R36-S28 A link to the same path with a different query focuses the h1
- **GIVEN** a logged-in admin on `/admin?page=3` reached by the pager, with focus on the pager's Next button
- **WHEN** the admin activates the rail link "Teachers", which opens `/admin`
- **THEN** the page's h1 is focused, as for any other view change, and the page shows page 1
- **AND** a pager press from that page, which changes only the query string, leaves focus on the pager button

#### Scenario: web-client/R36-S29 The student's two role links are current on their own routes
- **GIVEN** a logged-in student, in a run below 64rem and a run at 64rem and wider, and in separate runs in English and Russian at 1024 CSS px
- **WHEN** `/student` is shown, then `/student/teachers`, then `/profile`
- **THEN** on `/student` the cabinet link has `aria-current="page"` and the Teachers link and the Profile button have none
- **AND** on `/student/teachers` the Teachers link has `aria-current="page"` and the cabinet link and the Profile button have none, so never two role links are current at once
- **AND** on `/profile` the Profile button is current and the two role links are not
- **AND** the current link has its 3px accent bar at the top on phones and along the start edge on the rail, and in Russian at 1024 px the labels «Кабинет ученика» and «Учителя» are complete, with no clipping and no horizontal page scroll
- **AND** activating the Teachers link from `/student` focuses the new page's h1 (the view-change rule above)

### Requirement: R38 Data table wide layout

At 64rem and wider the data table SHALL be one grid whose first and last tracks are gutters, so dividers and hover fill reach the main area's edge while content stops at 72rem. It SHALL have no outer box, dividers above (owned by the first data row), between and below rows, and surface-coloured rows. Spare width SHALL be shared 2 : 1 : 1 among the primary and two secondary columns after any fit column; a table with one secondary column (the Courses table: Title, Language, actions) shares it 2 : 1, and a table with a primary and two secondary columns and no fit or actions column (the teacher page's students table) shares it 2 : 1 : 1 and ends at its last secondary column, with no Russian actions line (R40) to apply. The sunken fill SHALL apply only where hover is supported.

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

#### Scenario: web-client/R38-S4 The Courses table shares spare width 2 : 1
- **GIVEN** the table with the Courses preset (a primary Title, one secondary Language and a fit actions column) in a browser fixture at 1280 px
- **WHEN** it is rendered with rows whose content is shorter than every column
- **THEN** the Title column is twice as wide as the Language column within 1 CSS px
- **AND** the actions column is as wide as its widest cell, with no wrapping of an English action label beside the title

#### Scenario: web-client/R38-S5 A table with no actions column shares its width 2 : 1 : 1
- **GIVEN** the table with a primary column and two secondary columns, no fit column and no actions column, in a browser fixture at 1280 px
- **WHEN** it is rendered with rows whose content is shorter than every column
- **THEN** the primary column is twice as wide as each secondary column within 1 CSS px, and the two secondary columns have equal width
- **AND** the dividers and hover fill reach the main column's edge as in R38-S1, and the header has no empty or hidden actions cell

#### Scenario: web-client/R38-S6 The no-actions table keeps its three columns in Russian at 64rem to 72rem
- **GIVEN** the table of R38-S5 with Russian copy and a long Russian time zone cell, in a browser fixture whose main column is exactly 64rem, 72rem and 1 CSS px wider than 72rem (a viewport of about 1024 to 1232 px with the rail)
- **WHEN** it is rendered
- **THEN** in every run the name, language and time zone cells stay in three columns on the row's lines (the name cell's email line under the name), with none moved under the name by the Russian actions rule (R40)
- **AND** no cell is truncated or clipped, and the table's `scrollWidth` equals its `clientWidth`
