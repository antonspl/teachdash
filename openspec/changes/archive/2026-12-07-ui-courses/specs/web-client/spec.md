# Web client delta

## MODIFIED Requirements

### Requirement: R15 Russian strings

The `ru` resources SHALL hold a Russian value, with the same `{{variables}}`, for every
leaf of `en`, and no key `en` lacks except the plural suffixes of R16. With the UI language
Russian, every page, dialog and message state SHALL show Russian text that follows
`design-code.md` "Copy and languages" (R15-S5), wraps and is never truncated, and fits 360
pixels.

#### Scenario: web-client/R15-S1 Every English string has a Russian one
- **GIVEN** the bundled `en` and `ru` resources
- **WHEN** the key-parity check runs
- **THEN** every `en` leaf has a non-empty `ru` leaf and `ru` has no leaf that `en` lacks, except plural suffixes (R16)
- **AND** every leaf has the same set of `{{variables}}` in `en` and `ru`
- **AND** the check reports no problem

#### Scenario: web-client/R15-S2 The parity check names the keys that break it
- **GIVEN** synthetic `en` and `ru` bundles where one `ru` key is missing, one is an empty string, one has no `en` counterpart, one plain key drops a `{{variable}}` that `en` has, and one plain key renames it (`{{name}}` against `{{title}}`)
- **WHEN** the key-parity check runs
- **THEN** it fails
- **AND** the failure lists each of the five key names with its problem

#### Scenario: web-client/R15-S3 Russian pages show Russian text
- **GIVEN** the UI language is `ru`
- **WHEN** the login page, the set-password page (with a token, and with an incomplete link), the not-found page, the teacher's Courses page with its create and rename dialogs, the student cabinet («Кабинет ученика»), the Profile page and the admin teacher list with the create dialog, the deactivate dialog and the issued-link box open are rendered
- **AND** the message states are rendered: the login banners `login.unreachable` and `login.sessionEnded`; `startup.error`; `header.logoutError`; the admin list load error (an `errors.*` message with `ui.tryAgain`); the status badges `ACTIVE`, `WAITING`, `DEACTIVATED` and «Только что добавлена»; one message of every `errors.*` and `fieldErrors.*` key; the Profile error banners `profile.validationFailed`, `profile.validationFailedTeacher`, `profile.wrongPassword` and `profile.passwordValidationFailed`, and the success states `profile.saved` and `profile.passwordChanged`; `issuedLink.copyByHand` and `issuedLink.copied`; `setPassword.incompleteLink`; `languages.loadFailed`, `languages.required` and the `languages.*` options; `adminTeachers.empty` and `adminTeachers.create.validationFailed`; every `courses.*` message and `errors.COURSE_LIMIT_REACHED`; `password.mismatch`, `password.tooShort` and `password.tooLong`; `ui.tryAgain`, `ui.loading`, `ui.show`, `ui.hide`, `ui.showPassword` and `ui.hidePassword`; `header.backToCabinet`
- **THEN** no text on them equals an `en` leaf value, except the values of an allow-list of three: `teachdash`, `English` and `Русский` (`app.name`, `uiLanguage.name.en`, and `languages.ru` together with `uiLanguage.name.ru`, which have the same text in `ru` and `en`); the text compared is the text content of every element and the `aria-label`, `title`, `placeholder` and `alt` attributes, trimmed, against every `en` leaf value minus that set
- **AND** the page titles are «Вход», «Задайте пароль», «Страница не найдена», «Курсы», «Ваш профиль» and «Кабинет администратора»

#### Scenario: web-client/R15-S4 Names and roles keep their case
- **GIVEN** the UI language is `ru`, a logged-in teacher named "Анна", and an admin teacher list with an active teacher with a password and one without
- **WHEN** the app header, the deactivate dialog and the issued-link box are shown for a teacher named "Анна"
- **THEN** the header reads «Анна (учитель)»
- **AND** the deactivate dialog title is «Деактивировать: Анна?» and the issued-link label is «Ссылка для входа: Анна»
- **AND** the row button for the teacher without a password is «Новое приглашение» and for the teacher with a password is «Ссылка для сброса пароля»

#### Scenario: web-client/R15-S5 The Russian copy follows the typographic rules
- **GIVEN** the bundled `ru` and `en` resources
- **WHEN** the copy-rules check runs
- **THEN** no `ru` value contains «пожалуйста», «преподавател», «учетн» or three dots in a row, or the whole word «еще», compared case-insensitively, and no `en` value contains three dots in a row
- **AND** every `ru` value contains a Cyrillic letter, except `app.name` and `uiLanguage.name.en`, which are on an explicit allow-list
- **AND** every `ru` value with a number followed by a unit («символов», «байт», «дней») has a non-breaking space (U+00A0, asserted by character code) between them, so «8 символов», «72 байт» and «7 дней» use it
- **AND** `app.name` has the same value in `en` and `ru`, and `uiLanguage.name.en` and `uiLanguage.name.ru` are the same in both
- **AND** every `adminTeachers.actions.*` `ru` value is at most 24 characters

#### Scenario: web-client/R15-S6 Russian pages fit a phone screen
- **GIVEN** the local stack is running with an admin, a teacher without a password and a teacher with a password, the browser has a 360-pixel-wide screen and the UI language is `ru`
- **WHEN** a user opens the login page, the set-password page, the not-found page, and a logged-in teacher opens the Courses page, with a course whose title is a 200-letter Cyrillic word and a course with a target language, and then the create dialog (with a field error and the limit banner) and the rename dialog (with the `TITLE_TAKEN` error), and a logged-in teacher and admin open the cabinet, Profile and admin pages
- **AND** on the admin page the create dialog, the deactivate dialog and the issued-link box are opened in turn, the two longest admin rows are shown (the just-added teacher: name, «Ожидает пароля», «Только что добавлена», «Новое приглашение», «Деактивировать»; and a teacher with a password: «Ссылка для сброса пароля», «Деактивировать»), and the banners are shown (login `login.unreachable` and `login.sessionEnded`, the Profile error banners, the admin load error)
- **THEN** on every page and dialog `document.documentElement.scrollWidth <= clientWidth` and no element is wider than the viewport
- **AND** the buttons of the create dialog and of the issued-link box may sit on two lines
- **AND** with the browser 768 pixels wide, the admin list with its two longest rows meets the same two checks (the current CSS has no `72rem` container condition, so the existing wrapping rule applies between 360 and 72rem)

### Requirement: R17 Backend errors under their fields

The login, set-password, "Add teacher", profile, password, "Add course" and "Rename course" forms SHALL show a failed
request's field errors (R5) under their fields when every entry names a shown field and
a code with a field message: the first entry per field counts, each field is marked
invalid with its message as the description, the focus moves to the topmost such field,
and no form-level message is shown. Otherwise the form SHALL show its form-level
message as before; other specs' form-level messages describe this case.

#### Scenario: web-client/R17-S1 Errors are shown under their fields
- **GIVEN** the backend answers the "Add teacher" request with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "email", code: "INVALID_FORMAT"}, {field: "name", code: "TOO_LONG"}, {field: "name", code: "INVALID_FORMAT"}]`
- **WHEN** the admin submits the dialog with a name, an email and a time zone
- **THEN** the translated "too long" message, and not the "check the format" one, is shown under the name, and the translated "check the format" message under the email; both fields are marked invalid with their message as the description, and the time zone is not marked invalid
- **AND** no form-level message is shown, the dialog stays open and the entered values stay

#### Scenario: web-client/R17-S2 Every form places its own fields
- **GIVEN** one run per form, the backend answering the request with status 400, code `VALIDATION_FAILED` and the `errors` given: the login page with `email` `TOO_LONG`, and in another run `password` `REQUIRED`; the set-password page with `password` `TOO_SHORT`; the profile form with `timeZone` `INVALID_FORMAT`; the password form with `currentPassword` `REQUIRED`, and in another run `newPassword` `TOO_LONG`
- **WHEN** the form is submitted with values that pass its own checks
- **THEN** in every run the translated message for the code is shown under the named field (the email, the password, the new password, the time zone select, the current password, the new password), that field is marked invalid, and no form-level message is shown
- **AND** in the login password run the password field is empty, as after every failed login

#### Scenario: web-client/R17-S3 Focus moves to the first field with an error
- **GIVEN** the backend answers the "Add teacher" request with `errors` `[{field: "email", code: "INVALID_FORMAT"}, {field: "name", code: "REQUIRED"}]`, and the focus is on the submit button
- **WHEN** the admin presses it
- **THEN** the focus is on the name field, the topmost field of the dialog with an error, although the backend lists the email first

#### Scenario: web-client/R17-S4 Errors the form cannot place keep the form-level message
- **GIVEN** one run per case: the set-password page and the backend answering with `errors` `[{field: "password", code: "TOO_SHORT"}, {field: "token", code: "TOO_LONG"}]`; the profile form and the backend answering with `errors` `[{field: "name", code: "SOMETHING_NEW"}]`; the "Add teacher" dialog and the backend answering with code `VALIDATION_FAILED` and no `errors`
- **WHEN** the form is submitted
- **THEN** in every run the form shows the form-level message it shows today for that response, and no field shows a backend error

#### Scenario: web-client/R17-S5 Taken email against the real backend
- **GIVEN** the local stack is running, a logged-in admin, and a teacher with the email "taken@example.com"
- **WHEN** the admin adds a teacher named "Анна" with the email "taken@example.com"
- **THEN** the translated `EMAIL_TAKEN` message is shown under the email field, the focus is on it, no form-level message is shown and the dialog stays open

#### Scenario: web-client/R17-S6 Wrong current password against the real backend
- **GIVEN** the local stack is running and a logged-in teacher with the password "teacher-pass-1" on `/profile`
- **WHEN** the teacher enters "wrong-pass-1" as the current password and "teacher-pass-2" twice as the new one, and presses "Change password"
- **THEN** the password form's `WRONG_PASSWORD` message is shown under the current password field, the focus is on it, no form-level message is shown, and the new password fields keep their values

#### Scenario: web-client/R17-S7 Too-long name against the real backend
- **GIVEN** the local stack is running and a logged-in teacher on `/profile`
- **WHEN** the teacher enters a name of 201 Cyrillic letters ("Я") and presses "Save"
- **THEN** the translated "too long" message is shown under the name field, no form-level message is shown, the field keeps the typed name and the header keeps the old name

#### Scenario: web-client/R17-S8 Focus in the password form
- **GIVEN** the backend answers the password change with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "newPassword", code: "TOO_LONG"}, {field: "currentPassword", code: "REQUIRED"}]`
- **WHEN** the form is submitted with a current password and a valid new password entered twice
- **THEN** both messages are shown under their fields and the focus is on the current password field, the topmost one

### Requirement: R36 Desktop rail and Profile menu

A signed-in page SHALL show a sticky rail at 64rem and wider, or a fixed bottom tab bar and an in-flow title bar below 64rem. Both navigation layouts SHALL offer the role link and the same Profile menu. The main app column SHALL remain the `main` size container. A user-initiated view change SHALL focus the destination h1. Log out SHALL focus the Profile button while pending, then the login h1 on success or session end. A failure SHALL show an alert under the current h1.

For signed-in page scenarios that refer to the former app header, read the account name from the open Profile menu head (web-auth R5-S10, web-profile R2 and web-client R17-S7). Read the Russian name and role on separate lines in that head (web-client R15-S4). The localized Back control in web-profile R1-S4 supplies the Back copy for web-client R15-S3. Signed-in logout feedback follows R36-S11 (web-client R31-S2).

#### Scenario: web-client/R36-S1 The rail shows the wordmark, the role's item and the Profile button
- **GIVEN** a logged-in admin, teacher and student, one at a time, at 64rem and wider
- **WHEN** their first page is rendered
- **THEN** the page has no header and no "Back to cabinet" button
- **AND** the rail holds the plain-text wordmark "teachdash" with `translate="no"` that is not a link, then a `<nav>` named "Main" (Russian «Главное меню»)
- **AND** the nav has one link: "Teachers" to `/admin` for the admin, "Courses" (Russian «Курсы») to `/teacher` for the teacher and "Student cabinet" to `/student` for the student, each with its icon and visible word
- **AND** a "Profile" menu button directly below the nav item is the only other rail control, with a muted small chevron to the right of its icon, in the icon row, that marks it as a menu and leaves its word centred under the icon, and the page has one `<main>`
- **AND** a non-current rail item and the closed Profile button show the pressed fill (`--color-neutral-background`) while pressed

#### Scenario: web-client/R36-S2 Below 64rem the header stays and the rail is absent
- **GIVEN** a logged-in admin, teacher and student in separate runs below 64rem, including at 360 CSS px in English and Russian
- **WHEN** the corresponding landing page or `/profile` is rendered
- **THEN** the fixed bottom bar exposes a named Main navigation with the same localized role link as desktop and an adjacent native Profile menu button, both with visible icon and text
- **AND** the rail, wordmark, old header controls and signed-in interface language select are absent
- **AND** there is exactly one role link and one Profile menu button, and the page has one `<main>`
- **AND** the full labels are visible and the page has no horizontal scroll

#### Scenario: web-client/R36-S3 The current item is marked, also Profile on its own page
- **GIVEN** a logged-in teacher in a run below 64rem and a run at 64rem and wider
- **WHEN** `/teacher` is shown, and then `/profile`, and in a separate run the person opens `/Profile/` directly
- **THEN** on `/teacher` the role item ("Courses") has `aria-current="page"` and the Profile button has none
- **AND** on both Profile URLs the Profile button has `aria-current="page"` and the role item has none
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
- **AND** the banner is the same on the cabinet, Teachers and Profile pages, and a second attempt hides it first and, if it succeeds, shows the login page

#### Scenario: web-client/R36-S12 Rail labels wrap and the rail stays in view
- **GIVEN** a logged-in student with the UI language `ru`, and a logged-in teacher with the UI language `ru`, each on a tall page, at 1024 CSS px, 1280 and 1920 wide
- **WHEN** the page is rendered and scrolled to the bottom
- **THEN** the student's rail item reads «Кабинет ученика» in full, wrapped onto two lines if needed, and the teacher's reads «Курсы» in full on one line, with nothing truncated or clipped and no horizontal page scroll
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
- **AND** continuing with Tab from the last page control reaches the role link and then Profile, which is the last control in the page's sequential focus order

#### Scenario: web-client/R36-S25 Keyboard focus and the current marker remain distinct
- **GIVEN** the current role link or the current Profile trigger, in separate runs for phone and desktop
- **WHEN** the user reaches it with the keyboard
- **THEN** there is a visible gap between the focus outline and current marker
- **AND** the current marker remains fully visible

#### Scenario: web-client/R36-S26 Phone press gives visible feedback without sticky hover
- **GIVEN** the role link and Profile menu button in the narrow layout with a touch primary input, and the desktop role link and closed Profile button in separate runs
- **WHEN** the user holds a press and then releases, with a run that requests reduced motion
- **THEN** the narrow pressed control's computed fill resolves to `--color-tabbar-pressed` (`#c5d7e0`) while held, with no layout shift
- **AND** the held desktop role link and closed Profile button retain the existing `--color-neutral-background` fill
- **AND** the current marker remains visible where present and the control uses its appropriate resting, current, open or pointer hover appearance on release, with no retained hover fill after touch
- **AND** with reduced motion the feedback is immediate

#### Scenario: web-client/R36-S27 Signed-in navigation appears only on signed-in pages
- **GIVEN** a viewport below 64rem
- **WHEN** the login page, set-password page, not-found page, startup loading or startup error is shown
- **THEN** the phone title and tab bars are absent
- **AND** the public login and set-password pages still have their own titles and interface language selects

### Requirement: R38 Data table wide layout

At 64rem and wider the data table SHALL be one grid whose first and last tracks are gutters, so dividers and hover fill reach the main area's edge while content stops at 72rem. It SHALL have no outer box, dividers above (owned by the first data row), between and below rows, and surface-coloured rows. Spare width SHALL be shared 2 : 1 : 1 among the primary and two secondary columns after any fit column; a table with one secondary column (the Courses table: Title, Language, actions) shares it 2 : 1. The sunken fill SHALL apply only where hover is supported.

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

### Requirement: R39 Data table narrow layout

Below 64rem each row SHALL be one block layout at every width: the name then the email, the status, the time zone on the email line, and the actions below; in the Courses table the title, then the language with its target line, and the actions below. The primary cell SHALL span two rows as a subgrid, so the time zone stays on the email line when the name or badge wraps, and keep the name basis width; the track beside it is bounded. Rows and the follow row SHALL have `--space-group` inline padding and edge-to-edge dividers; content SHALL wrap, with no horizontal scroll at 360 CSS px.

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

#### Scenario: web-client/R39-S4 The Courses table is a block per row below 64rem
- **GIVEN** the Courses table in a browser fixture, in separate runs at 360 and 1023 CSS px, with a 200-letter Cyrillic title without spaces, a short title with a target language line, and a "Rename" action
- **WHEN** it is rendered
- **THEN** in each row the title is on the first line, the language and its target line below it and the action on its own line below, in that vertical order
- **AND** the title wraps and is never truncated, the dividers run from the left to the right edge of the main column, and the document has no horizontal scroll

### Requirement: R40 Russian actions line

In Russian, when the main container is 72rem wide or narrower, the actions of a row at 64rem and wider SHALL take their own line under the name (the title in the Courses table), spanning from the name column to the end, still with icon and word. Above 72rem, and in English at every container width, the actions SHALL stay beside the name. The width is fixed per language, with no measuring script.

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

#### Scenario: web-client/R40-S3 Russian actions of the Courses table drop under the title
- **GIVEN** the Courses table in a browser fixture with Russian copy and the action «Переименовать», with the main column exactly 72rem wide and then 1 CSS px wider, at 64rem and wider, and in further cases with English copy and a 64rem, a 72rem and a 90rem main column
- **WHEN** it is rendered
- **THEN** at 72rem the actions of a row sit on a second line directly under the title, starting at the title column's left edge, and the Language column keeps its place beside the title
- **AND** at 1 CSS px wider, and in English at every width, the actions sit beside the title on the same line
- **AND** in no run is any label truncated or clipped, and the table's `scrollWidth` equals its `clientWidth`
