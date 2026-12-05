# Spec Delta

## MODIFIED Requirements

### Requirement: R27 Button roles and states

`Button` SHALL have the variants `primary`, `secondary`, `quiet`, `dangerText`, `muted`
and `danger`, and no green variant. "Add teacher" (with its plus icon) and "Create
teacher" SHALL be the primary variant (accent fill with `--color-on-accent` text). The
danger variant SHALL fill with `--color-danger-action`. The row "Deactivate" button SHALL
use `dangerText`. The confirmation dialog's "Deactivate" button SHALL use `danger`. The secondary
variant SHALL have `--color-text` text. Every variant SHALL have hover (only under `@media (hover: hover)`), disabled and focus states, and an active state except the danger fill, made only of design tokens. The `icon` prop SHALL accept any icon of the
shared set, and a button that leads with an icon SHALL start its padding
`--button-icon-inset` closer to the edge than `--space-group`. A full-width variant for
phones SHALL be used only by the lone submit button of the login and set-password pages.

#### Scenario: web-client/R27-S1 Add teacher and Create teacher are the accent primary
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the "Add teacher" button and, in the open dialog, the "Create teacher" button are read by role and name
- **THEN** each has the primary class of `Button`, and not any other variant class
- **AND** the primary rule fills with `--color-accent` and sets `--color-on-accent` text

#### Scenario: web-client/R27-S2 There is no success variant
- **GIVEN** `Button.tsx` and `Button.module.css`, read as text
- **WHEN** the variants are read
- **THEN** the variant type is `'primary' | 'secondary' | 'quiet' | 'dangerText' | 'muted' | 'danger'`
- **AND** the CSS has no `.success` rule and no token starting `--color-action-success`

#### Scenario: web-client/R27-S3 The danger rule fills with the danger action colour
- **GIVEN** `Button.module.css`, read as text
- **WHEN** the `.danger` rule is read
- **THEN** it fills and edges with `--color-danger-action` and sets `--color-on-accent` text

#### Scenario: web-client/R27-S4 The row Deactivate button stays a danger button
- **GIVEN** an admin page with an active teacher
- **WHEN** the row "Deactivate" button is read by role and name, and the confirmation dialog is opened to read its "Deactivate" button
- **THEN** the row button has the `dangerText` class of `Button` and the dialog button has the `danger` class

#### Scenario: web-client/R27-S5 The new variants have their own look
- **GIVEN** `Button.tsx` and `Button.module.css`, read as text, and a `Button` rendered with each of `quiet`, `dangerText` and `muted` in a unit test
- **WHEN** each button's classes and the CSS rules are read
- **THEN** each carries its own variant class and no other, and the label is shown
- **AND** `quiet` is transparent with `--color-text` text and the `--color-surface-sunken` hover fill, `dangerText` has `--color-danger-text` text and a `--color-danger-background` hover fill, and `muted` has `--color-text-muted` text that goes to `--color-text` on hover; both have an active fill of `--color-neutral-background`

#### Scenario: web-client/R27-S6 The secondary button has text colour
- **GIVEN** `Button.module.css`, read as text
- **WHEN** the `.secondary` rule is read
- **THEN** its text colour is `--color-text`, its fill `--color-surface` and its border `--color-control-border`
- **AND** no rule of a variant other than `primary` uses `--color-accent` as a text colour

#### Scenario: web-client/R27-S7 Every button state is a token
- **GIVEN** `Button.module.css`, read as text
- **WHEN** the base, hover, active and disabled rules are read
- **THEN** the base has `min-height: var(--control-height)`, `padding: 0 var(--space-group)`, `font-weight: var(--weight-strong)` and `line-height: var(--line-height-tight)`
- **AND** hover (on an enabled button only) is `--color-accent-hover` for primary, `--color-surface-sunken` for secondary and quiet, and `--color-danger-action-hover` for danger; active is `--color-accent-active` for primary and `--color-neutral-background` for secondary, quiet, `dangerText` and `muted`, and the danger fill has no active step; primary and danger change fill and border together on hover and active, and every hover rule is inside `@media (hover: hover)`
- **AND** disabled is `opacity: var(--opacity-disabled)` with `cursor: not-allowed`, and the transitions use `--duration-fast` on `background-color`, `border-color`, `color` and `opacity` only

#### Scenario: web-client/R27-S8 The icon prop takes any icon and insets an icon-led button
- **GIVEN** `Button` rendered with `icon` set to the plus and to other icons of the shared set (a unit test), and `Button.module.css` read as text
- **WHEN** the markup and the rules are read
- **THEN** each icon is the first child, `aria-hidden="true"` and `focusable="false"`, with its own path from the icon table, and the button has the icon-led class; a button without an icon has no such class
- **AND** the icon-led rule has `padding-inline-start: calc(var(--space-group) - var(--button-icon-inset))`, written with logical properties and without `:has`, and the gap stays `--space-inline`
- **AND** "Add teacher" has the icon-led class and "Create teacher" does not

#### Scenario: web-client/R27-S9 The full-width variant is for the lone submit on phones
- **GIVEN** `Button.module.css` and the TSX files under `frontend/src`, read as text
- **WHEN** the full-width rule and its uses are read
- **THEN** the rule is inside `@media (max-width: 63.999rem)` and makes the button fill its row, and above that width the button keeps its natural width
- **AND** only the submit buttons of `LoginPage` and `SetPasswordPage` use it, and the `ButtonRow` rules do not set a width

### Requirement: R32 Admin modal dialog dismissal and focus

Admin dialogs SHALL be native modals named by their titles and set initial focus as described below. Localized header Close, the footer dismissal action and Escape SHALL dismiss an idle dialog and restore opener focus. Escape SHALL first dismiss a visible tooltip without moving focus. The dialog SHALL stay open during the action request. Focus after the request SHALL follow the scenarios.

#### Scenario: web-client/R32-S1 The first field or safe action receives focus
- **GIVEN** a logged-in admin and an available teacher to deactivate
- **WHEN** the admin opens Add teacher and the deactivate confirmation in separate runs
- **THEN** each is a modal named by its visible title
- **AND** Name has focus in Add teacher and Keep active has focus in the confirmation, with Keep active before Deactivate in the footer order

#### Scenario: web-client/R32-S2 Idle dismissals return focus to the opener
- **GIVEN** an idle Add teacher or deactivate dialog opened by its page action, with a run for each dismissal method and UI language, and with the tooltip hidden for the Escape run
- **WHEN** the admin activates the header button named “Close dialog” or «Закрыть диалог», presses footer Cancel in Add teacher or Keep active in the confirmation, or presses Escape
- **THEN** the dialog closes without sending its action request, and focus returns to the element that opened it

#### Scenario: web-client/R32-S3 A running request keeps the dialog open
- **GIVEN** a held create or deactivate request after the corresponding dialog is submitted
- **WHEN** the admin tries to use either dismissal button or presses Escape, including a browser that still closes the native modal
- **THEN** header Close and the footer dismissal action (Cancel in Add teacher or Keep active in the confirmation) are disabled, the action keeps its existing busy treatment, and the dialog stays open or recovers from the native close while the request is running
- **AND** the header Close tooltip stays hidden

#### Scenario: web-client/R32-S4 The replacement action receives focus after deactivation
- **GIVEN** a logged-in admin who opened a teacher's deactivate dialog
- **WHEN** confirmation succeeds and the refreshed row replaces Deactivate with Reactivate
- **THEN** focus goes to Reactivate if it was lost or was still on Deactivate when it disappeared
- **AND** if the admin moved focus to another available control before the replacement, that control keeps focus

#### Scenario: web-client/R32-S5 A create error keeps the keyboard flow in the dialog
- **GIVEN** the admin entered valid values in Add teacher and the request will fail with a form-level error
- **WHEN** the admin submits the form and the error arrives
- **THEN** the dialog stays open with its entered values and its localized error alert
- **AND** keyboard focus is within the dialog and its normal tab order is available again

#### Scenario: web-client/R32-S6 A deactivation error returns focus to the opener
- **GIVEN** the admin opened the deactivate dialog and the request will fail while the original Deactivate action remains available
- **WHEN** the admin confirms and the error arrives
- **THEN** the dialog closes, the localized error appears as an alert in the list feedback area, and focus returns to the original Deactivate action

#### Scenario: web-client/R32-S7 Escape dismisses the tooltip before dismissing the modal
- **GIVEN** an idle Add teacher or deactivate dialog in the running app, in a browser with hover support, with the localized tooltip revealed by keyboard focus on Close or pointer hover while another control in the dialog keeps focus, in separate runs per dialog and reveal method
- **WHEN** the admin presses Escape
- **THEN** the tooltip hides, the dialog stays open and focus remains on the control that held it
- **AND** pressing Escape again closes the dialog without sending its action request and returns focus to its opener
- **AND** displaying and positioning the tooltip does not violate the app's style Content Security Policy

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
- **GIVEN** a logged-in teacher in separate runs with focus on a frame control: below 64rem on the header's "Profile" button (or "Back to cabinet" on `/profile`), "Log out", or the language select; at 64rem or wider in the open Profile menu, on the rail's item link, or on the rail's Profile button
- **AND** a logged-in admin on `/admin` in separate runs starting in each layout, with focus on the "Add teacher" button or on a control in its open dialog
- **WHEN** the viewport crosses 64rem in the corresponding direction
- **THEN** focus from a replaced narrow frame control moves to the rail's Profile button
- **AND** focus from a replaced wide frame control moves to the header's "Profile" button (or "Back to cabinet" on `/profile`), and the menu closes if it was open
- **AND** a focused "Add teacher" button retains focus in either direction
- **AND** an open "Add teacher" dialog stays open with focus on its focused control in either direction, and closing it with Cancel or Escape returns focus to the same button that opened it
- **AND** focus does not fall to `<body>` in any run

#### Scenario: web-client/R36-S19 The Add teacher action stays in the admin page
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the page is rendered at 64rem and wider, and in a separate run below 64rem
- **THEN** at both widths a single "Add teacher" button appears in the Teachers page header inside the page's `<main>` and above the list, with no separate toolbar
- **AND** it opens the same named Add teacher dialog in both layouts
