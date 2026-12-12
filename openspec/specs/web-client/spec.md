# web-client Specification

## Purpose

The browser application shell and how it talks to the backend: routing, translated UI
strings, the API client and same-origin serving. Product screens build on it.

## Requirements

### Requirement: R2 Translated UI strings

Every string the web client shows to a user SHALL come from the translation resources.
The UI languages are English (`en`) and Russian (`ru`). The `en` and `ru` resources SHALL
each hold every string (R15), and a key missing in the active language SHALL still show
its `en` text. The `TARGET_ACCOUNT_DEACTIVATED` problem
code SHALL have its own translated message in both languages.

#### Scenario: web-client/R2-S1 Page text comes from the translation resources
- **GIVEN** the translation resources are replaced with test values
- **WHEN** the login page and the not-found page are rendered
- **THEN** each page shows the test values
- **AND** no English text from the real resources is shown

#### Scenario: web-client/R2-S2 A Russian string is shown when the UI language is Russian
- **GIVEN** the UI language is `ru` and the `ru` resources hold a value for a key
- **WHEN** a page that shows that key is rendered
- **THEN** the page shows the `ru` value, not the `en` one

#### Scenario: web-client/R2-S3 A key missing in Russian shows the English text
- **GIVEN** the UI language is `ru` and a test `ru` bundle lacks a key that `en` has
- **WHEN** a page that shows that key is rendered
- **THEN** the page shows the `en` text for it

#### Scenario: web-client/R2-S4 Deactivated target account has its own message
- **GIVEN** the backend answers with a problem response with code `TARGET_ACCOUNT_DEACTIVATED`
- **WHEN** the API client handles the response
- **THEN** the caller gets the message "This account has been deactivated, so a reset link cannot be created. Reload the list to see the current status."
- **AND** it is not the generic error message

#### Scenario: web-client/R2-S5 Deactivated target account has its Russian message
- **GIVEN** the UI language is `ru` and the backend answers with a problem response with code `TARGET_ACCOUNT_DEACTIVATED`
- **WHEN** the API client handles the response
- **THEN** the caller gets the message from `ru.json` key `errors.TARGET_ACCOUNT_DEACTIVATED`, which is not the `en` text and not the generic message

### Requirement: R4 CSRF header

The API client SHALL send requests to the same-origin `/api` path. On a state-changing
request it SHALL send the value of the `XSRF-TOKEN` cookie in the `X-XSRF-TOKEN` header.

#### Scenario: web-client/R4-S1 State-changing request carries the CSRF token
- **GIVEN** the browser has an `XSRF-TOKEN` cookie with value `abc`
- **WHEN** the API client sends a POST to `auth/login`
- **THEN** the request goes to the same-origin path `/api/auth/login`
- **AND** the request has the header `X-XSRF-TOKEN: abc`

### Requirement: R5 Translated API errors

When a request fails, the API client SHALL give the caller a translated message for the
problem `code`; a code without a translation, or a response that is not a problem
response, gives a generic one. The `INVALID_CREDENTIALS` message SHALL say only that
the email and password do not match (`web-auth` R1 shows the link hint). The client
SHALL also give the caller the `{field, code}` entries of `errors` (`api-errors` R1-R2)
in order, without entries whose `field` or `code` is not a string.

#### Scenario: web-client/R5-S1 Known problem code gives its translated message
- **GIVEN** the backend answers with a problem response with code `WRONG_PASSWORD`
- **WHEN** the API client handles the response
- **THEN** the caller gets the translated message for `WRONG_PASSWORD`

#### Scenario: web-client/R5-S2 Unknown code or non-problem response gives the generic message
- **GIVEN** the response has a code without a translation, or is not a problem response
- **WHEN** the API client handles the response
- **THEN** the caller gets the generic translated error message

#### Scenario: web-client/R5-S3 Real backend error is recognised as a problem response
- **GIVEN** the local stack is running
- **WHEN** a client sends a login with an empty body and the headers the API client uses
- **THEN** the response has content type `application/problem+json` and code `VALIDATION_FAILED`

#### Scenario: web-client/R5-S4 Failed login message does not repeat the link hint
- **GIVEN** the backend answers with a problem response with code `INVALID_CREDENTIALS`
- **WHEN** the API client handles the response
- **THEN** the caller gets a message saying the email and password do not match
- **AND** the message says nothing about a link or setting a password

#### Scenario: web-client/R5-S5 Field errors reach the caller
- **GIVEN** the backend answers with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "email", code: "INVALID_FORMAT"}, {field: "name", code: "TOO_LONG"}]`
- **WHEN** the API client handles the response
- **THEN** the caller gets the translated message for `VALIDATION_FAILED` and the field errors `email` `INVALID_FORMAT` and `name` `TOO_LONG`, in that order

#### Scenario: web-client/R5-S6 Broken field errors are left out
- **GIVEN** the backend answers with code `VALIDATION_FAILED` and, one response at a time, no `errors`, `errors` that is the string "x", `errors` `[]`, and `errors` `[{field: 1, code: "REQUIRED"}, {field: "name"}, {field: "email", code: "REQUIRED"}]`
- **WHEN** the API client handles each response
- **THEN** the caller gets the translated message for `VALIDATION_FAILED` each time, no field errors for the first three, and only `email` `REQUIRED` for the last

### Requirement: R6 Same-origin serving

The web container SHALL proxy `/api/*` to the backend on the same origin as the web
application, with no CORS, and SHALL NOT expose other backend paths.

#### Scenario: web-client/R6-S1 API request reaches the backend on the same origin
- **GIVEN** the local stack is running
- **WHEN** a client sends `GET /api/me` with an `Origin` header to the web container, anonymously
- **THEN** the response is the backend's 401 problem with code `UNAUTHENTICATED`
- **AND** the response has no `Access-Control-Allow-Origin` header

#### Scenario: web-client/R6-S2 Actuator is not exposed through the web container
- **GIVEN** the local stack is running
- **WHEN** a client sends `GET /actuator/health` to the web container
- **THEN** the response does not contain the backend's health data

### Requirement: R7 Mobile browsers

Pages SHALL fit the screen in mobile browsers, down to a width of 360 CSS pixels, without
horizontal scrolling and without the browser shrinking the page to fit.

#### Scenario: web-client/R7-S1 Pages fit a phone screen
- **GIVEN** the local stack is running and the browser has a phone-sized screen
- **WHEN** a user opens the login page, the set-password page, a cabinet page and the not-found page
- **THEN** each page has no horizontal scrolling
- **AND** the page is laid out at the phone's own width, not zoomed out

### Requirement: R8 Security headers

Web application responses SHALL carry a Content Security Policy, `X-Content-Type-Options`
and `Referrer-Policy` headers, and SHALL NOT allow other sites to frame the application.
The application SHALL work under that policy.

#### Scenario: web-client/R8-S1 Page is served with security headers and works under them
- **GIVEN** the local stack is running
- **WHEN** a user opens `/`
- **THEN** the response has a Content Security Policy with `default-src 'self'` and `frame-ancestors 'none'`
- **AND** the response has `X-Content-Type-Options: nosniff` and a `Referrer-Policy` header
- **AND** the login page it redirects to renders with no Content Security Policy violations, except that in WebKit, when the page has a native `<select>`, the two console messages WebKit logs for its own internal inline style ("Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' appears in neither the style-src directive nor the default-src directive of the Content Security Policy." and "CSP violation: style-src-attr inline") are ignored; any other console error or violation still fails the scenario

#### Scenario: web-client/R8-S2 Rendered content with formulas works under the unchanged policy
- **GIVEN** a page that shows content through the shared content renderer, with inline and display formulas (for example `$\frac{a}{b}$` and `$$E = mc^2$$`), served with the Content Security Policy header of the running stack, in Chromium and WebKit (the engines the end-to-end projects run; Firefox is checked by hand, not by this scenario)
- **WHEN** the page loads and the formulas are drawn
- **THEN** the browser reports no Content Security Policy violation and logs no console error
- **AND** the formulas are laid out: the fraction line of `\frac{a}{b}` is drawn with a height greater than zero and the numerator sits above the denominator
- **AND** the policy has no `'unsafe-inline'` in any directive, and it has no `style-src`, `style-src-attr` or `font-src` directive that the policy of R8-S1 did not have

### Requirement: R9 Caching and compression

Hashed assets SHALL be cached for a long time and served compressed. The HTML page SHALL be
revalidated on every load, so a new deploy reaches users.

#### Scenario: web-client/R9-S1 Hashed asset is long-lived and compressed
- **GIVEN** the local stack is running
- **WHEN** a client that accepts compression requests a script file under `/assets/`
- **THEN** the response has `Cache-Control` with `immutable` and a one-year `max-age`
- **AND** the response is compressed

#### Scenario: web-client/R9-S2 HTML page is revalidated
- **GIVEN** the local stack is running
- **WHEN** a client requests `/`
- **THEN** the response has `Cache-Control: no-cache`

### Requirement: R10 Container health endpoint

The web container SHALL answer `/healthz` with a 200 without depending on the backend, so
orchestration can check the container itself.

#### Scenario: web-client/R10-S1 Health endpoint answers without the application
- **GIVEN** the local stack is running
- **WHEN** a client requests `/healthz`
- **THEN** the response status is 200
- **AND** the response is not the web application's HTML

### Requirement: R11 Application pages

The web client SHALL redirect the root path by login state and role (see `web-auth`
R2) and SHALL show a not-found page for any path it does not know, including when that
path is opened directly. A missing file under `/assets/` SHALL be a real 404, so a stale
page fails visibly instead of loading HTML as a script. `/robots.txt` and `/favicon.ico`
SHALL also be real 404s.

#### Scenario: web-client/R11-S1 Root path opens the login page for an anonymous user
- **GIVEN** the local stack is running and the user is not logged in
- **WHEN** a user opens `/`
- **THEN** the login page is shown with the application name

#### Scenario: web-client/R11-S2 Unknown path opened directly shows the not-found page
- **GIVEN** the local stack is running
- **WHEN** a user opens `/no-such-page` directly
- **THEN** the response is the web application, not a server error page
- **AND** the not-found page is shown

#### Scenario: web-client/R11-S3 Missing asset is a real 404
- **GIVEN** the local stack is running
- **WHEN** a client requests `/assets/no-such-file.js`, `/robots.txt` or `/favicon.ico`
- **THEN** the response status is 404
- **AND** the response is not the web application's HTML

### Requirement: R12 Backend reachability warning

The login page SHALL warn when the backend cannot be reached and SHALL show no warning
when it can. A successful JSON response or a complete problem response means reachable.
A network failure, a dropped or hung response or any other response means unreachable.
The page SHALL check once on load and again when the tab becomes visible or the browser
comes back online, and SHALL NOT poll on a timer. The checks SHALL NOT send the session
cookie, so they never extend a session.

#### Scenario: web-client/R12-S1 Reachable backend shows no warning
- **GIVEN** the local stack is running and the user is not logged in
- **WHEN** a user opens `/login`
- **THEN** the page shows no "unreachable" warning

#### Scenario: web-client/R12-S2 Backend cannot be reached
- **GIVEN** the status request fails with a network error, or returns a 502 that is not a problem response, or returns a 200 with HTML, or returns a 200 with JSON whose body drops or hangs
- **WHEN** the login page is rendered
- **THEN** the page shows the translated "unreachable" warning

#### Scenario: web-client/R12-S3 Status check does not send the session cookie
- **GIVEN** the local stack is running and the browser holds a `SESSION` cookie
- **WHEN** the login page sends a status request
- **THEN** the request has no `Cookie` header with that session

#### Scenario: web-client/R12-S4 Page checks again when the tab is shown, and not on a timer
- **GIVEN** the login page shows the "unreachable" warning and the tab is hidden
- **WHEN** a long time passes, and then the tab becomes visible and the backend now answers
- **THEN** no status request is sent before the tab is visible
- **AND** the warning disappears without a reload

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
- **GIVEN** the UI language select on the login page (in the page's top band, outside `<main>`, R43) on the desktop and the 360-pixel phone projects, in `en` and in `ru`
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

### Requirement: R14 New-password hints while typing

Every form that asks for a new password twice (the profile password form and the
set-password page) SHALL show a translated hint under the field while the user types:
"at least 8 characters" or "password is too long" under the new password, "passwords do
not match" under the repeat. A hint SHALL go away once its rule is met; an empty field
SHALL show no hint. The button SHALL stay enabled; a submit with a broken rule sends
nothing and focuses the first field with a hint.

#### Scenario: web-client/R14-S1 Short new password
- **GIVEN** the profile password form, and in a second run the set-password page, with empty fields
- **WHEN** the user types "abc" in the new password field
- **THEN** in both runs the translated "at least 8 characters" hint is shown under that field, without the button being pressed
- **AND** after the user types on to "abcdefgh" the hint is gone

#### Scenario: web-client/R14-S2 New password over 72 bytes
- **GIVEN** the profile password form, and in a second run the set-password page
- **WHEN** the user enters 40 Cyrillic letters (80 bytes) in the new password field
- **THEN** in both runs the translated "password is too long" hint is shown under that field
- **AND** after the user shortens it to 36 Cyrillic letters (72 bytes) the hint is gone

#### Scenario: web-client/R14-S3 Repeat that differs
- **GIVEN** the profile password form, and in a second run the set-password page, with "teacher-pass-2" in the new password field
- **WHEN** the user types "teacher" in the repeat field
- **THEN** in both runs the translated "passwords do not match" hint is shown under the repeat field
- **AND** after the user types on to "teacher-pass-2" the hint is gone

#### Scenario: web-client/R14-S4 New password edited after the repeat matched
- **GIVEN** the profile password form, and in a second run the set-password page, with "teacher-pass-2" in both the new password and the repeat field, and no hint shown
- **WHEN** the user adds "3" to the new password field
- **THEN** in both runs the "passwords do not match" hint is shown under the repeat field

#### Scenario: web-client/R14-S5 Empty fields show no hint
- **GIVEN** the profile password form, and in a second run the set-password page, just opened
- **WHEN** the user types "teacher-pass-2" in the new password field and leaves the repeat field empty, and then clears the new password field
- **THEN** in both runs no hint is shown at any moment

#### Scenario: web-client/R14-S6 Two hints at once
- **GIVEN** the profile password form, and in a second run the set-password page
- **WHEN** the user types "abc" in the new password field and "abd" in the repeat field
- **THEN** in both runs "at least 8 characters" is shown under the new password and "passwords do not match" under the repeat

#### Scenario: web-client/R14-S7 Submitting with a hint sends nothing
- **GIVEN** the profile password form with a current password entered, and in a second run the set-password page, each with "teacher-pass-2" as the new password, "teacher-pass-3" as the repeat and the "passwords do not match" hint shown
- **WHEN** the user looks at the submit button and then presses it
- **THEN** in both runs the button is enabled, no request is sent and the hint stays

#### Scenario: web-client/R14-S8 Hint belongs to its field
- **GIVEN** the profile password form, and in a second run the set-password page, with the "at least 8 characters" hint shown
- **WHEN** assistive technology reads the new password field
- **THEN** in both runs the field is marked invalid and the hint is its description, and the repeat field is not marked invalid

#### Scenario: web-client/R14-S9 Current password is not checked while typing
- **GIVEN** the profile password form
- **WHEN** the user types "x" in the current password field
- **THEN** no hint is shown under any field and the backend has received no request

#### Scenario: web-client/R14-S10 No hints after a successful change
- **GIVEN** the profile password form with a current password and a valid new password entered twice, and the backend answers the password change with status 204
- **WHEN** the form is submitted
- **THEN** the three fields are empty and no hint is shown

#### Scenario: web-client/R14-S11 A hint replaces an old backend error
- **GIVEN** the set-password page shows the translated message for `LINK_CONFLICT` after a submit
- **WHEN** the user changes the repeat field so that it differs and presses the button
- **THEN** the "passwords do not match" hint is shown, the `LINK_CONFLICT` message is gone and no second request is sent

#### Scenario: web-client/R14-S12 Submitting with a hint moves the focus to it
- **GIVEN** the profile password form with a current password entered, and in a second run the set-password page, each with "abc" as the new password and "abd" as the repeat, and the focus on the submit button
- **WHEN** the user presses the button
- **THEN** in both runs no request is sent and the focus is on the new password field, the first field that shows a hint, so assistive technology reads its hint
- **AND** after the user fixes the new password to "teacher-pass-2" and presses the button again, the focus is on the repeat field, the only field that still shows a hint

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

### Requirement: R18 Backend field errors go away on edit

In the forms of R17, editing a field SHALL remove that field's backend error and keep
the others, and a new submit SHALL remove them all before the request is sent. On the
set-password page, editing a field SHALL also remove the form-level message.

#### Scenario: web-client/R18-S1 Editing a field removes only its error
- **GIVEN** the "Add teacher" dialog shows backend errors under the name and the email, and the backend holds its answer to the next request
- **WHEN** the admin changes the value of the email field
- **THEN** the email's error is gone and the email is no longer marked invalid, while the name still shows its error
- **AND** when the admin submits again, the name's error is gone while the request is still waiting for its answer

#### Scenario: web-client/R18-S2 Editing on the set-password page removes the form-level message
- **GIVEN** the set-password page shows the translated message for `LINK_CONFLICT` after a submit
- **WHEN** the user changes the value of the new password field, and in a second run of the repeat field
- **THEN** in both runs the `LINK_CONFLICT` message is gone and the fields keep the typed values

### Requirement: R19 UI language detection and stored choice

The web client SHALL choose the UI language before the first render: the stored choice
(`teachdash.lang`) if supported, else the first supported browser language by primary
subtag, else `en`. An unsupported stored value SHALL be ignored, not overwritten. The app
SHALL start even when localStorage fails. `<html lang>` SHALL equal the UI language at
start and after every change.

#### Scenario: web-client/R19-S1 The stored choice wins over the browser languages
- **GIVEN** `teachdash.lang` holds `ru` and the browser languages are `en-US`
- **WHEN** `detectLanguage` runs with these values
- **THEN** the UI language is `ru`

#### Scenario: web-client/R19-S2 The first supported browser language is used, without its region
- **GIVEN** nothing is stored and the browser languages are `de-DE`, `RU-ru`, `en-US`
- **WHEN** `detectLanguage` runs with these values
- **THEN** the UI language is `ru`

#### Scenario: web-client/R19-S3 Unsupported browser languages give English
- **GIVEN** nothing is stored and the browser languages are `de-DE` and `fr`
- **WHEN** `detectLanguage` runs with these values
- **THEN** the UI language is `en`

#### Scenario: web-client/R19-S4 An unsupported stored value is ignored and kept
- **GIVEN** a fake storage passed to `initI18n` holds `xx` under `teachdash.lang` and the browser languages are `ru-RU`
- **WHEN** `initI18n` starts a fresh i18next instance
- **THEN** the UI language is `ru`
- **AND** the fake storage still holds `xx` and `setItem` was not called

#### Scenario: web-client/R19-S5 Unavailable storage does not stop the app
- **GIVEN** the storage passed to `initI18n` throws on the `localStorage` property access, in a second run on `getItem` and `setItem`
- **WHEN** `initI18n` starts a fresh instance and `setUiLanguage('ru')` is then called
- **THEN** `initI18n` returns without throwing and the instance has the detected language
- **AND** the instance language is `ru` after the call, for the rest of the session

#### Scenario: web-client/R19-S6 The page language equals the UI language at start
- **GIVEN** a fake document element is passed to `initI18n`, and the detected language is `en` in one run and `ru` in another
- **WHEN** `initI18n` has finished
- **THEN** the fake element's `lang` equals the UI language in each run

#### Scenario: web-client/R19-S7 Missing browser languages and a stored value in another case
- **GIVEN** `navigator.languages` is empty or undefined and `navigator.language` is `ru-RU`, in one run; and in another run `teachdash.lang` holds `RU`
- **WHEN** `detectLanguage` runs with these values
- **THEN** the UI language is `ru` in the first run, and in the second the stored `RU` counts as `ru`
- **AND** with neither `navigator.languages` nor `navigator.language`, and nothing stored, it is `en`

### Requirement: R20 UI language switch

The login, set-password and join pages SHALL show a native language select with a visually hidden label and the options "English" and "Русский", each with its own `lang`, in the public band (R43), also while `/login` waits or fails to start. `/join` SHALL show it to a signed-in person too, as it has no Profile menu; other logged-in pages SHALL offer the language only in the Profile menu at every width (R36). The not-found page, guard states and `HomeRedirect` SHALL NOT show it. A choice SHALL re-render at once, keep focus on the select or return it to the Profile button when chosen in the menu, be stored and set `<html lang>`, with no reload or toast; an error on screen keeps its language (R20-S7). The select SHALL fit 360 pixels.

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
- **GIVEN** the UI language is `en`, and in separate runs a logged-in teacher, student and admin with the Profile menu open
- **WHEN** the user chooses "Русский" in the menu
- **THEN** the page re-renders in `ru` at once, and the focus is on the Profile button, not on `<body>`
- **AND** `teachdash.lang` holds `ru` and `document.documentElement.lang` is `ru`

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

### Requirement: R16 Russian plural forms

The UI SHALL support the plural forms of each language through i18next JSON v4 suffixes
(`_one`, `_few`, `_many`, `_other`). Each plural base key SHALL have exactly the categories
of `Intl.PluralRules(lang).resolvedOptions().pluralCategories` for its language, and the
variables of the `en` `_other` text in every language and category, except that `count` MAY
be absent in `_one`, `_few` and `_many`. Russian plurals are proved on synthetic bundles.

#### Scenario: web-client/R16-S1 The parity check accepts the Russian categories
- **GIVEN** synthetic bundles where `en` has `item_one` and `item_other`, and `ru` has `item_one`, `item_few`, `item_many` and `item_other`
- **WHEN** the key-parity check runs
- **THEN** it reports no problem

#### Scenario: web-client/R16-S2 The parity check names a missing or extra category
- **GIVEN** synthetic bundles where `ru` lacks `item_few`, and another base where `en` has an extra `thing_few`
- **WHEN** the key-parity check runs
- **THEN** it fails and the failure lists `item_few` and `thing_few` with the language and the expected categories

#### Scenario: web-client/R16-S3 The variables of a plural base match
- **GIVEN** synthetic bundles where `ru` `item_one` has no `{{count}}`, and where `ru` `item_other` uses `{{total}}` while `en` uses `{{count}}`, and where `ru` `item_few` has an extra `{{x}}`
- **WHEN** the key-parity check runs
- **THEN** the missing `count` in `item_one` is accepted
- **AND** the `{{total}}` against `{{count}}` mismatch fails and names the key
- **AND** the extra `{{x}}` in `ru` `item_few` fails and names the key

#### Scenario: web-client/R16-S4 A count picks the right Russian form
- **GIVEN** the UI language is `ru` on a synthetic bundle with all four categories for one key
- **WHEN** the key is translated with the counts 0, 1, 1.5, 2, 5, 11, 21 and 22, and the four texts are distinct
- **THEN** 1 and 21 give the `_one` text, 2 and 22 give the `_few` text, and 0, 5 and 11 give the `_many` text
- **AND** 1.5 gives the `_other` text

### Requirement: R21 Shared icon set

The web client SHALL have one shared set of inline SVG icons: one component for each icon
of the design-code icon table and none beyond it. Each icon SHALL carry the shared
attributes on its root `svg`, SHALL have the table's shapes (scenarios), SHALL be hidden
from assistive technology, and has no title and no accessible name of its own. A change to
the design-code icon table needs a spec change.

#### Scenario: web-client/R21-S1 Every icon of the table exists and none is extra
- **GIVEN** the icon table of the design code
- **WHEN** the icon components are listed
- **THEN** there is one component for each icon of the table, named in PascalCase from the table name with the suffix `Icon`
- **AND** there is no other icon component

#### Scenario: web-client/R21-S2 Every icon has the shared attributes on its root svg
- **GIVEN** each icon is rendered
- **WHEN** its root element is read
- **THEN** it is an `svg` with `viewBox` `0 0 20 20`, `fill="none"`, `stroke="currentColor"`, `stroke-width` 1.75, round line caps and joins, `aria-hidden="true"` and `focusable="false"`
- **AND** it has no `title` element and no `aria-label`
- **AND** these shared attributes are not repeated on its shapes

#### Scenario: web-client/R21-S3 Every icon's shapes equal the table
- **GIVEN** each icon is rendered and the test holds one literal list per icon, copied by hand from the design-code table in the table's element order, each element as a tag and its attributes (`d` for paths; `cx`, `cy`, `r` for circles; `x`, `y`, `width`, `height`, `rx` for rects)
- **WHEN** the icon's elements are read
- **THEN** they equal its list in number, order, tags and attributes, with `d` compared as an exact string
- **AND** the elements carry no attributes beyond those listed, except the `fill` and `stroke` overrides of `play` and `more` (`fill="currentColor"`, `stroke="none"`) and the `stroke-dasharray="2.5 2.5"` of the `todo` circle

### Requirement: R22 Icon size tokens

The web client SHALL define the icon sizes as the tokens `--icon-size` (1.25rem),
`--icon-size-small` (1rem) and `--icon-size-rail` (1.5rem) in `tokens.css`. An icon
component SHALL take a size of `default`, `small` or `rail`, `default` when none is given,
and its width and height SHALL come only from the token of that size, never from the
font size.

#### Scenario: web-client/R22-S1 The three tokens have the specified values
- **GIVEN** `frontend/src/styles/tokens.css`, read as text
- **WHEN** the icon size tokens are read
- **THEN** `--icon-size` is `1.25rem`, `--icon-size-small` is `1rem` and `--icon-size-rail` is `1.5rem`

#### Scenario: web-client/R22-S2 The size prop selects the size class
- **GIVEN** an icon is rendered with no size, with `default`, with `small` and with `rail`, and the icon CSS module is read as text
- **WHEN** its root element's class is read
- **THEN** no size and `default` give the same class, and `small` and `rail` each give a different one
- **AND** each size class (`default`, `small`, `rail`) sets its width and height from its own token (`--icon-size`, `--icon-size-small`, `--icon-size-rail`) and contains no `em`

#### Scenario: web-client/R22-S3 The plus on Add teacher is 20 pixels
- **GIVEN** a logged-in admin on `/admin`, on the desktop and phone projects
- **WHEN** the plus on "Add teacher" is measured by its computed style
- **THEN** its width and its height are 20 pixels
- **AND** on the phone project at 360 pixels `/admin` has no horizontal scroll

### Requirement: R23 Icons on buttons

The plus of "Add teacher" SHALL use the set's plus (`M10 4v12M4 10h12`), SHALL be the first
child of the button before the label, and SHALL be `aria-hidden="true"` and
`focusable="false"`. Icons SHALL NOT appear on primary, form or dialog buttons, except a
create action's plus and the dialog header Close icon. "Create teacher" (the dialog's submit) SHALL have no icon.

#### Scenario: web-client/R23-S1 The plus of Add teacher uses the set's plus
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the "Add teacher" button is read by role and name
- **THEN** its first child is an `svg` that is `aria-hidden="true"` and `focusable="false"`, followed by the label
- **AND** its path is `M10 4v12M4 10h12`

#### Scenario: web-client/R23-S2 Create teacher and the other dialog buttons have no icon
- **GIVEN** a logged-in admin with the "Add teacher" or deactivation dialog open, one per run
- **WHEN** its buttons are read by role and name
- **THEN** the header's "Close dialog" button contains the shared close icon, with `aria-hidden="true"` and `focusable="false"`
- **AND** Create teacher, Cancel and Confirm, where present, have no icon

### Requirement: R24 Design tokens

`frontend/src/styles/tokens.css` SHALL declare exactly the design-code token tables, with
their names and values, and no other custom property. Titles and headings SHALL use the
type tokens and `--weight-strong`, not raw sizes or weights, and the Page padding SHALL
follow the space roles (scenarios).

#### Scenario: web-client/R24-S1 tokens.css declares exactly the token names
- **GIVEN** `frontend/src/styles/tokens.css`, read as text, and a literal list of 93 design-code token names copied by hand from the "Tokens" tables (including `--color-tabbar-pressed`, `--tabbar-occupied-height` and `--button-icon-inset` in "Controls and icons" and `--search-width` in "Layout"; a row such as `--color-neutral-background` / `-text`, `--color-danger-action` / `-hover`, `--weight-regular` / `--weight-strong`, `--border-width` / `--border-width-strong` or `--side-panel-min` / `--side-panel-max` gives two names)
- **WHEN** its custom property definitions are listed
- **THEN** every name of the list is defined
- **AND** no other name is defined

#### Scenario: web-client/R24-S2 tokens.css has the design-code values
- **GIVEN** `frontend/src/styles/tokens.css`, read as text, and a literal list of the design-code values copied by hand, including `--control-height` and `--row-action-size` under `@media (pointer: fine)` and `--type-label-width` under `:root:lang(ru)`
- **WHEN** each token's value is read
- **THEN** it equals the list's value, with `--radius` `0.25rem`, `--text-large` `1.25rem`, `--text-title` `1.5rem`, `--line-height` `1.45`, `--line-height-tight` `1.2`, `--control-height` `2.75rem` (`2.5rem` under `@media (pointer: fine)`), `--button-icon-inset` `0.1875rem`, `--search-width` `22rem` and `--lang-select-width` `10.5rem`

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

### Requirement: R25 No removed or undefined token

No file under `frontend/src` SHALL name a removed token: `--color-border`,
`--color-action-success-*`, `--shadow-card`, `--space-1` to `--space-4` or `--arrow-width`.
Every `var(--name)` in `src/**/*.css` and in the TSX files SHALL name a token that
`tokens.css` defines. `npm run lint` SHALL fail on a `var(--name)` that `tokens.css` does
not define.

#### Scenario: web-client/R25-S1 No removed token name is left
- **GIVEN** every `.css`, `.ts` and `.tsx` file under `frontend/src` except the test files (`*.test.ts` and `*.test.tsx`), read as text
- **WHEN** they are searched for the removed names
- **THEN** none of `--color-border`, `--color-action-success`, `--shadow-card`, `--space-1`, `--space-2`, `--space-3`, `--space-4` or `--arrow-width` occurs

#### Scenario: web-client/R25-S2 Every referenced token is defined
- **GIVEN** every `var(--name)` in `frontend/src/**/*.css` and the non-test TSX files (test files are excluded), and the names defined in `tokens.css`
- **WHEN** each referenced name is looked up
- **THEN** it is defined in `tokens.css`

#### Scenario: web-client/R25-S3 Lint fails on an undefined token
- **GIVEN** a temporary folder that the test writes at run time, laid out like `src` (`styles/tokens.css` and a CSS file that reads an undefined token, the name built in the test so no source file under `src` contains the literal `var(--...)`)
- **WHEN** `frontend/scripts/check-design-tokens.mjs` runs with that folder as its argument
- **THEN** it exits with a non-zero code and its stderr names the file (relative to the folder), the line and the token
- **AND** with the name defined in the folder's `tokens.css` it exits with code 0

### Requirement: R26 Control borders have 3:1 contrast

`--color-control-border` SHALL have a contrast of at least 3:1 against every background it
can sit on, and the text pairs of the design code SHALL meet their ratios. Edges a person
operates SHALL use the control border; decorative edges SHALL use `--color-divider`, below
3:1 by design (scenarios).

#### Scenario: web-client/R26-S1 The control border passes 3:1 on every background
- **GIVEN** the colour values of `tokens.css`, read as text
- **WHEN** the contrast ratio of `--color-control-border` against each of `--color-surface`, `--color-background`, `--color-surface-sunken`, `--color-rail`, `--color-accent-subtle`, `--color-neutral-background`, `--color-success-background` and `--color-danger-background` is computed
- **THEN** every ratio is at least 3

#### Scenario: web-client/R26-S2 Control edges and decorative edges use their own tokens
- **GIVEN** the CSS of Field, Button, IssuedLink, List, Dialog, TitleBar and Rail, read as text
- **WHEN** their border rules are read
- **THEN** the text input, the select, the password toggle, the secondary button and the issued-link input use `--color-control-border`
- **AND** the List item and the IssuedLink box use `--color-divider`, the Dialog has no border, and the phone title bar has a block-end divider and the phone tab bar has a block-start divider, each `--border-width` solid `--color-divider`
- **AND** the field error border uses `--border-width-strong` and `--color-danger-text` (web-client R30)

#### Scenario: web-client/R26-S3 Text pairs meet their ratios
- **GIVEN** the colour values of `tokens.css`, read as text, and the contrast helper of R26-S1
- **WHEN** the ratios of the pairs listed in the design-code "Colour" section are computed
- **THEN** `--color-text` and `--color-text-muted` on `--color-surface`, `--color-background`, `--color-surface-sunken`, `--color-rail` and `--color-accent-subtle` are at least 4.5
- **AND** `--color-accent` (link text) on `--color-surface` and on `--color-rail`, `--color-on-accent` on `--color-accent` and on `--color-danger-action`, and the neutral, success and danger text on their own backgrounds are at least 4.5

### Requirement: R27 Button roles and states

`Button` SHALL have the variants `primary`, `secondary`, `quiet`, `dangerText`, `muted`
and `danger`, and no green variant. "Add teacher" (with its plus icon) and "Create
teacher" SHALL be the primary variant (accent fill with `--color-on-accent` text). The
danger variant SHALL fill with `--color-danger-action`. The row "Deactivate" button SHALL
use `dangerText`. The confirmation dialog's "Deactivate" button SHALL use `danger`. The secondary
variant SHALL have `--color-text` text. Every variant SHALL have hover (only under `@media (hover: hover)`), disabled and focus states, and an active state except the danger fill, made only of design tokens. The `icon` prop SHALL accept any icon of the
shared set, and a button that leads with an icon SHALL start its padding
`--button-icon-inset` closer to the edge than `--space-group`. A full-width variant for
phones SHALL be used only by a submit of the public pages (R43) and "Join {teacher}".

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
- **AND** only the submit buttons of `LoginPage`, `SetPasswordPage` and `JoinPage` and the "Join {teacher}" button of `JoinPage` use it, so the files that use it are exactly `LoginPage.tsx`, `SetPasswordPage.tsx` and `JoinPage.tsx`, and the `ButtonRow` rules do not set a width

### Requirement: R28 No card shadows, shared select chevron

Only overlays SHALL use a shadow, and only `--shadow-overlay`; no CSS file under `src`
SHALL define a `box-shadow` for the List item, StatusMessage, phone title bar, phone tab bar or IssuedLink. The
chevron of every `Select` SHALL be the shared `ChevDownIcon` at `--icon-size`, in
`--color-text-muted`, inside the existing `data-select-arrow` box, which stays inert to the
pointer.

#### Scenario: web-client/R28-S1 No card has a shadow
- **GIVEN** the CSS files under `frontend/src/ui`, read as text
- **WHEN** their `box-shadow` declarations are read
- **THEN** none exists, or each one is `var(--shadow-overlay)`
- **AND** the List item, the StatusMessage, the phone title bar, the phone tab bar and the IssuedLink rules have no `box-shadow`

#### Scenario: web-client/R28-S2 The select chevron rules
- **GIVEN** `Field.module.css`, read as text
- **WHEN** the arrow and select rules are read
- **THEN** the arrow rule has `pointer-events: none`, colour `--color-text-muted` and `right: calc(var(--border-width) + var(--space-group))`
- **AND** the select rule has `appearance: none` and `padding-right: calc(var(--space-group) + var(--icon-size) + var(--space-inline))`
- **AND** the file has no `.arrowIcon` rule

#### Scenario: web-client/R28-S3 The select chevron is the shared icon
- **GIVEN** a rendered `Select` (the create-teacher dialog's time zone select, the profile time zone, the language select)
- **WHEN** the `[data-select-arrow]` element is read
- **THEN** it is `aria-hidden="true"` and contains the `svg` of `ChevDownIcon` (path `M5 8l5 5 5-5` as in the icon table) with the default size class, and no other `svg`

#### Scenario: web-client/R28-S4 The chevron renders at the icon size
- **GIVEN** a logged-in admin with the "Add teacher" dialog open, on the desktop and phone projects
- **WHEN** the chevron in the time zone select is measured by its computed style
- **THEN** its width and its height are 20 pixels

### Requirement: R29 Busy button

A button whose request is in flight SHALL be natively disabled, have `aria-busy="true"` and show its own busy label, with no spinner and a width that never shrinks while busy (it may grow). This covers the form submits, the deactivate "Confirm" and the pressed row button, and nothing else (not Log out, not "Try again"). A busy label ends with "…" and, in Russian, is a noun. Starting a request SHALL announce nothing.

#### Scenario: web-client/R29-S1 A busy button is disabled, marked busy and named by its busy label
- **GIVEN** a `Button` with an idle label and a busy label, rendered idle and then busy (a unit test)
- **WHEN** it is read by role and name
- **THEN** idle, it is found by the idle label, is enabled and has no `aria-busy="true"`, and only the idle label is in the DOM (its `textContent` is the idle label)
- **AND** busy, it is found by the busy label, is `disabled` and has `aria-busy="true"`, the idle label is not part of its accessible name (it is `aria-hidden`), no `svg` was added, and pressing it calls no handler

#### Scenario: web-client/R29-S2 The busy button never gets narrower
- **GIVEN** `Button.module.css`, read as text, and in `en` and in `ru` the login page on the desktop project and, on the 360-pixel phone project, a button that is not full width (profile Save, "Create teacher" or a row button), each with its request held
- **WHEN** the button is pressed
- **THEN** the button's width while the request runs is at least its width before, equal where the busy label is not longer than the idle one, and its height is the same
- **AND** the CSS puts the two labels in one grid cell only while busy, the idle one with `visibility: hidden`, and the button has no `style` attribute

#### Scenario: web-client/R29-S3 Each form's submit button shows its own busy label
- **GIVEN** the login page, the set-password page, the profile form, the profile password form and the "Add teacher" dialog, each with its request held
- **WHEN** each form is submitted
- **THEN** the submit button is found by the text of its own key, `login.submitting`, `setPassword.submitting`, `profile.saving`, `profile.changingPassword` and `adminTeachers.create.submitting` in turn, and is `disabled` with `aria-busy="true"`
- **AND** when the request fails, the button is found by its idle label again and has no `aria-busy="true"`; when it succeeds the button is gone (the route changed or the dialog closed) or, for Save and Change password, idle again

#### Scenario: web-client/R29-S4 The pressed row button and Confirm show their busy labels
- **GIVEN** an admin page with an active teacher without a password, one with a password and a deactivated one, and the deactivate dialog open, each request held
- **WHEN** "New invite link", "Password reset link" or "Reactivate" is pressed on its row, and in the dialog "Confirm" is pressed
- **THEN** the pressed row button shows its own busy label (`adminTeachers.busy.inviteLink`, `adminTeachers.busy.resetLink` or `adminTeachers.busy.reactivate`) with `aria-busy="true"`, and the other buttons of that row keep their idle labels, are disabled and are not marked busy
- **AND** "Confirm" shows `adminTeachers.deactivate.confirming` with `aria-busy="true"`, and "Cancel" keeps its label and is disabled

#### Scenario: web-client/R29-S5 Busy labels exist in both languages and follow the copy rule
- **GIVEN** `en.json` and `ru.json`, read by a bundle test, and the keys `login.submitting`, `setPassword.submitting`, `profile.saving`, `profile.changingPassword`, `adminTeachers.create.submitting`, `adminTeachers.deactivate.confirming`, `adminTeachers.busy.inviteLink`, `adminTeachers.busy.resetLink` and `adminTeachers.busy.reactivate`
- **WHEN** the keys are read in both bundles
- **THEN** each exists in both with a non-empty text that ends with the single character "…", never three dots, and the Russian text differs from the English one
- **AND** the existing parity and copy-rule tests pass with the new keys

#### Scenario: web-client/R29-S6 Russian busy labels fit a phone screen
- **GIVEN** the browser has a 360-pixel-wide screen, the UI language is `ru`, and each request of R29-S3 and R29-S4 is held
- **WHEN** each button is pressed and shows its busy label
- **THEN** on every such page and dialog `document.documentElement.scrollWidth <= clientWidth` and no element is wider than the viewport

#### Scenario: web-client/R29-S7 Starting a request announces nothing and moves no focus
- **GIVEN** the login page, with the request held, and in a second run a form whose request then fails with field errors (R17-S1)
- **WHEN** the submit button is pressed
- **THEN** no element with `role="status"` or `role="alert"` and no live region appears while the request runs, and `document.activeElement` is the same element before the press and while the request runs when the form was submitted from a field (not moved by the busy state)
- **AND** when the request fails with field errors, the focus goes to the topmost invalid field as web-client R17 says, and when it fails without them the button is enabled again with its idle label

### Requirement: R30 Field focus, error and states

Every interactive element SHALL show one global `:focus-visible` ring and never `outline: none`. A field with an error SHALL be `aria-invalid` and described by a message under it that has an alert icon and no `role="alert"`, with a `--border-width-strong` danger border that moves nothing; the live hints of web-client R14 take the same path. Fields SHALL have hover, disabled and read-only looks, and the password toggle SHALL be a `Button` (scenarios).

#### Scenario: web-client/R30-S1 One global focus rule, never removed
- **GIVEN** `base.css` and every `.css` file under `frontend/src`, and an unauthenticated visitor on the login page and on the not-found page
- **WHEN** the CSS rules are read and the visitor tabs through the language select, email input, password input, password visibility toggle and sign-in button on the login page, and to the link to the start page on the not-found page
- **THEN** `base.css` has one `:focus-visible` rule with `outline: var(--border-width-strong) solid var(--color-focus-ring)` and `outline-offset: var(--focus-offset)`, and no CSS file contains `outline: none` or `outline: 0`
- **AND** each named element receives keyboard focus and has a computed outline of 2 pixels, solid, at an offset of 2 pixels while focused

#### Scenario: web-client/R30-S2 A focused invalid field shows the red border and the ring
- **GIVEN** the set-password page with "abc" typed in the new password field, which is focused and shows its "at least 8 characters" hint
- **WHEN** the computed style of the field is read
- **THEN** its border is 2 pixels wide in `--color-danger-text` and its outline is 2 pixels wide in `--color-focus-ring`, so both are visible
- **AND** the same holds for the profile form's wrong current password after a failed change

#### Scenario: web-client/R30-S3 An erroring field is described by its message
- **GIVEN** `TextInput`, `PasswordInput` and `Select` rendered with an `error` text and without one (a unit test)
- **WHEN** each control is read by its label
- **THEN** with an error it has `aria-invalid="true"` and an `aria-describedby` that names the message element, its accessible description equals the message text exactly, and the message has no `role="alert"`
- **AND** the message's first child is an `svg` of the alert icon at the small icon size, `aria-hidden="true"` and `focusable="false"`; without an error none of this exists

#### Scenario: web-client/R30-S4 The error rules keep the field still
- **GIVEN** `Field.module.css`, read as text
- **WHEN** the invalid and message rules are read
- **THEN** the invalid rule has a border of `--border-width-strong` in `--color-danger-text` and `padding-inline-start: calc(var(--space-group) - var(--border-width))`, and no `outline: none`
- **AND** the message rule is a flex row with `gap: var(--space-inline)`, `--text-small`, `--line-height-small` and `--color-danger-text`, has no `text-overflow`, `white-space: nowrap` or `overflow: hidden`, and the icon sits on the first line of the text; a Playwright check shows the icon's vertical centre within the first text line's box

#### Scenario: web-client/R30-S5 A long error message wraps under its text
- **GIVEN** a text input and the time zone select with a long error text (the longest Russian field error), at 360 pixels, and the same controls without an error
- **WHEN** the layout is measured
- **THEN** the message wraps onto more lines inside the field's width, every line's text starts at the same left edge to the right of the icon, and no text is cut
- **AND** the control's height, the text's start and the select arrow's position are the same with and without the error, within 1 pixel

#### Scenario: web-client/R30-S6 The live password hints look like errors
- **GIVEN** the set-password page and the profile password form
- **WHEN** a 3-character new password is typed, and then a repeat that differs
- **THEN** each hint field is `aria-invalid="true"`, has the 2-pixel danger border and the alert icon, and its hint is the field's accessible description, as in R30-S3
- **AND** the wording and timing of the hints stay as web-client R14 says

#### Scenario: web-client/R30-S7 Fields hover, disabled and read-only
- **GIVEN** `Field.module.css`, read as text
- **WHEN** the input and select rules are read
- **THEN** an enabled, writable, valid input or select has a hover border of `--color-text-muted`, in a rule inside `@media (hover: hover)` that does not use `:read-only` (a computed hover check on a select shows the border); an invalid, a disabled or a read-only (`[readonly]`) one has no hover rule; a field keeps `min-height: var(--control-height)`
- **AND** a disabled input or select (and its arrow) has `opacity: var(--opacity-disabled)` and `cursor: not-allowed`, and the read-only issued-link input keeps its `--color-surface-sunken` fill

#### Scenario: web-client/R30-S8 The password toggle is a Button
- **GIVEN** `PasswordInput` rendered, hidden and shown, enabled and disabled (a unit test), and `Field.module.css` read as text
- **WHEN** the toggle is read by role
- **THEN** it is a `Button` of the secondary variant with `aria-pressed` that follows the state, and its accessible name is the text of `ui.showPassword` or `ui.hidePassword` with the field's label
- **AND** it is natively `disabled` when the field is, and the CSS has no `.toggle` rule

### Requirement: R31 Shared page and form feedback

The web client SHALL show each page or form banner with localized text and a decorative tone icon. Error banners SHALL use `role="alert"`; neutral and success banners SHALL use `role="status"`. An offered retry SHALL be a separate action. Field-level descriptions SHALL retain the behavior in R17 and R30. Guarded startup SHALL show plain localized loading text in the page body while the session is being checked.

#### Scenario: web-client/R31-S1 Banner semantics follow the tone
- **GIVEN** a banner with a success, neutral or error tone
- **WHEN** the banner is rendered
- **THEN** the localized text remains available, with the shared check, info or alert icon respectively hidden from assistive technology
- **AND** only the error banner has `role="alert"`, and the other two have `role="status"`

#### Scenario: web-client/R31-S2 A page error is announced in its page
- **GIVEN** separate runs with login reachability failure, an incomplete set-password link, an admin row action failure, and logout failure on Profile or a role cabinet
- **WHEN** the page detects the failure
- **THEN** the existing localized message is an alert below the page heading or, for an admin row action, in the list's feedback area
- **AND** a login notice that the session ended is a neutral status when shown

#### Scenario: web-client/R31-S3 Form-level errors belong to the affected form
- **GIVEN** separate runs with a request failure requiring a form-level message in login, set-password, Add teacher, the profile details form or the profile password form
- **WHEN** that form is submitted and the request fails
- **THEN** the affected form shows its existing localized error as an alert and the other form on Profile does not receive that alert
- **AND** when a request yields only accepted field errors, the affected form shows no form-level alert or status for that submission, and the focus and descriptions follow web-client R17 and R30

#### Scenario: web-client/R31-S4 Retry is outside the alert
- **GIVEN** separate runs where guarded startup, the admin list, or native-language choices in Add teacher or Profile fail to load
- **WHEN** the failure is shown
- **THEN** the localized error is an alert in the affected area and the Try again button is available outside the alert
- **AND** activating Try again repeats the failed operation and removes the error after a successful response

#### Scenario: web-client/R31-S5 Startup loading is plain text
- **GIVEN** a held current-user request on a role cabinet route (for example `/teacher`), `/profile`, `/login` and the root redirect `/`, in separate runs in English and Russian
- **WHEN** the route starts
- **THEN** the main page body shows `ui.loading` as “Loading…” or «Загрузка…» in plain text without a banner, spinner or skeleton

#### Scenario: web-client/R31-S6 Successful changes announce their own message
- **GIVEN** a logged-in user on Profile
- **WHEN** the details form is saved or the password form succeeds, one run per form
- **THEN** that form shows its existing localized success message as a status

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

### Requirement: R33 Shared localized icon-only control

An icon-only button SHALL use native button behavior and expose its current localized name. The visible tooltip and the start of the accessible name SHALL come from the same live translation key. A caller MAY add context to the accessible name. A disabled icon-only button SHALL remain inactive and keep its tooltip hidden.

#### Scenario: web-client/R33-S1 Tooltip and accessible name share a live translation
- **GIVEN** an enabled icon-only button with an action translation key and an optional object of that action in a browser fixture
- **WHEN** a person focuses the button with a keyboard and the locale or action label changes while the button remains focused
- **THEN** the native button has the current localized accessible name starting with the tooltip text, followed by the object when supplied
- **AND** the tooltip uses the current action text alone, is an `aria-hidden` sibling of the button and the button has no `title` attribute
- **AND** activating the button with Enter or Space invokes its action once per activation

#### Scenario: web-client/R33-S2 Disabled controls suppress the tooltip
- **GIVEN** an icon-only button whose enabled tooltip is visible
- **WHEN** it becomes disabled and a person tries to hover, focus or activate it
- **THEN** the tooltip is hidden and the native disabled button cannot be focused or activated

### Requirement: R34 Tooltip visibility and safe placement

A tooltip SHALL be available on hover and keyboard-visible focus when the primary input supports hover. While visible, it SHALL support pointer movement onto the tooltip and dismissal with Escape without moving focus. It SHALL stay inside the viewport without obscuring the trigger, its focus ring or the row below its trigger. A tooltip SHALL be hidden while its trigger's menu is open.

#### Scenario: web-client/R34-S1 Pointer hover shows a persistent tooltip after the delay
- **GIVEN** an enabled trigger with hover support and no keyboard focus
- **WHEN** the pointer enters and remains on the trigger
- **THEN** the tooltip stays hidden during the first 400 ms and appears when the delay elapses
- **AND** moving onto the tooltip keeps it visible, and leaving both trigger and tooltip hides it
- **AND** leaving the trigger before the delay elapses cancels the pending tooltip
- **AND** pressing Escape while hovering hides the tooltip without moving focus, it stays hidden with the pointer stationary beyond another 400 ms, and leaving and hovering the trigger again allows it to show after the delay

#### Scenario: web-client/R34-S2 Keyboard focus shows the tooltip immediately and Escape dismisses it
- **GIVEN** an enabled trigger with hover support
- **WHEN** a person brings keyboard-visible focus to it
- **THEN** the tooltip shows immediately and remains visible while focus stays there unless dismissed
- **AND** Escape hides it without moving focus, and leaving and returning with the keyboard allows it to show again

#### Scenario: web-client/R34-S3 Primary touch input suppresses the tooltip at either width
- **GIVEN** an enabled icon-only trigger with `hover: none`, in separate runs at 360 CSS px and at 64 rem or wider
- **WHEN** it receives keyboard focus or a person taps it
- **THEN** the tooltip stays hidden, the accessible name remains available and the tap activates the button directly

#### Scenario: web-client/R34-S4 Tooltip placement keeps the viewport and nearby controls clear
- **GIVEN** fixture triggers with room above, near the top or side viewport edge, or in bordered compact rows with another row below, and the Close trigger in a scrollable admin modal, in separate runs
- **WHEN** a person reveals the tooltip
- **THEN** it centres above the trigger when possible and shifts within a `0.5rem` viewport inset when needed
- **AND** with insufficient room above it tries below if the lower row stays clear, then to the side, and stays hidden if no safe position fits
- **AND** a displayed tooltip leaves the trigger and its focus ring unobscured, remains reachable from the trigger by pointer, and never covers the row below
- **AND** when fixture scrolling or viewport resizing moves the trigger after reveal, or when the real admin modal scrolls with its Close tooltip visible, the tooltip moves to a valid placement beside the trigger or hides if the trigger is no longer visible or no safe position fits, without moving keyboard focus

#### Scenario: web-client/R34-S5 Opening the trigger's menu hides its tooltip
- **GIVEN** a menu button with a visible tooltip
- **WHEN** a person opens its menu and returns the pointer to the trigger while the menu remains open
- **THEN** the tooltip hides when the menu opens and stays hidden while the menu is open

### Requirement: R35 Shared menu keyboard and focus behavior

A shared menu SHALL have a native opener and an accessible name from its noninteractive header. It SHALL manage focus through its actionable items and preserve the normal focus destination on Tab, outside click and selection. Escape SHALL close the menu and restore focus to its opener.

#### Scenario: web-client/R35-S1 The menu opens from the native trigger and focuses its first action
- **GIVEN** a closed menu with a native opener, a noninteractive heading and multiple actions
- **WHEN** the opener is activated by click, Enter or Space in separate runs
- **THEN** the opener identifies a menu with `aria-haspopup="menu"`, `aria-expanded` changes from false to true, and `aria-controls` identifies the menu
- **AND** the menu has role `menu`, is labelled by the heading with `aria-labelledby`, and focuses its first actionable `menuitem`

#### Scenario: web-client/R35-S2 Arrow keys and endpoints move focus among the actions
- **GIVEN** the open menu has several actionable items
- **WHEN** a person presses ArrowDown, ArrowUp, Home or End
- **THEN** focus moves to the next, previous, first or last actionable item respectively, wrapping for ArrowDown and ArrowUp
- **AND** the heading and dividers do not receive focus

#### Scenario: web-client/R35-S3 Tab and Shift+Tab close the menu and continue the page focus order
- **GIVEN** the menu button sits between two focusable page controls and a middle menu item has focus in the open menu
- **WHEN** a person presses Tab or Shift+Tab in separate runs
- **THEN** the menu closes, the opener reports its collapsed state and focus goes to the next or previous page control respectively

#### Scenario: web-client/R35-S4 Escape closes the menu and restores the opener
- **GIVEN** an open menu with a menu item focused
- **WHEN** a person presses Escape
- **THEN** the menu closes, the opener reports its collapsed state and focus returns to the opener

#### Scenario: web-client/R35-S5 Outside click closes the menu and preserves resulting focus
- **GIVEN** an open menu and a focusable control outside it
- **WHEN** a person clicks the outside control
- **THEN** the menu closes, the opener reports its collapsed state and focus stays on the clicked control

#### Scenario: web-client/R35-S6 Selecting an action follows its focus destination
- **GIVEN** the open menu contains a same-view action targeting the opener and a view-changing action targeting the destination heading
- **WHEN** a person selects each action by pointer or by its native keyboard activation keys, in separate runs using Enter and also Space where the action is a native button
- **THEN** the selected action runs once, the menu closes and focus goes to the destination designated by the caller for that action

### Requirement: R36 Desktop rail and Profile menu

A signed-in page SHALL show a sticky rail at 64rem and wider, or a fixed bottom tab bar and an in-flow title bar below 64rem. Both navigation layouts SHALL offer the role's links (one for the admin, Courses and Students for the teacher, and Home and Teachers for the student) and the same Profile menu. A role link is current on its own routes only, so at most one role link is current at a time; the student's Home link is current on `/student` and on every `/student/courses/*` route, and the student's Teachers link on `/student/teachers`. The main app column SHALL remain the `main` size container. A user-initiated view change SHALL focus the destination h1. A change of the query string alone, made by a page's own controls (a pager press, a search, "Clear search") or by Back or Forward between such states of the same path, SHALL NOT move focus; a link to that same path, such as the rail link, is a view change and focuses the h1.

Log out SHALL focus the Profile button while pending, then the login h1 on success or session end. A failure SHALL show an alert under the current h1.

For signed-in page scenarios that refer to the former app header, read the account name from the open Profile menu head (web-auth R5-S10, web-profile R2 and web-client R17-S7). Read the Russian name and role on separate lines in that head (web-client R15-S4). The localized Back control in web-profile R1-S4 supplies the Back copy for web-client R15-S3. Signed-in logout feedback follows R36-S11 (web-client R31-S2).

#### Scenario: web-client/R36-S1 The rail shows the wordmark, the role's item and the Profile button
- **GIVEN** a logged-in admin, teacher and student, one at a time, at 64rem and wider
- **WHEN** their first page is rendered
- **THEN** the page has no header and no "Back to cabinet" button
- **AND** the rail holds the plain-text wordmark "teachdash" with `translate="no"` that is not a link, then a `<nav>` named "Main" (Russian «Главное меню»)
- **AND** the nav has one link for the admin, two for the teacher and two for the student: "Teachers" to `/admin` for the admin, "Courses" (Russian «Курсы») to `/teacher` then "Students" (Russian «Ученики») to `/teacher/students` for the teacher, and "Home" (Russian «Главная», the `home` icon) to `/student` then "Teachers" (Russian «Учителя», the `people` icon) to `/student/teachers` for the student, each with its icon and visible word
- **AND** a "Profile" menu button directly below the last nav item is the only other rail control, with a muted small chevron to the right of its icon, in the icon row, that marks it as a menu and leaves its word centred under the icon, and the page has one `<main>`
- **AND** a non-current rail item and the closed Profile button show the pressed fill (`--color-neutral-background`) while pressed

#### Scenario: web-client/R36-S2 Below 64rem the header stays and the rail is absent
- **GIVEN** a logged-in admin, teacher and student in separate runs below 64rem, including at 360 CSS px in English and Russian
- **WHEN** the corresponding landing page or `/profile` is rendered
- **THEN** the fixed bottom bar exposes a named Main navigation with the same localized role links as desktop and an adjacent native Profile menu button, both with visible icon and text
- **AND** the rail, wordmark, old header controls and signed-in interface language select are absent
- **AND** there is exactly one role link for the admin, exactly two for the teacher (Courses, Students, then Profile), exactly two for the student (Home, Teachers, then Profile), and one Profile menu button, and the page has one `<main>`
- **AND** the teacher's three items and the student's three items each share the bar's width equally (the bar has three columns) and are on one row at 360 and at 320 CSS px in English and Russian
- **AND** the full labels (including «Ученики», «Учителя» and «Главная» in Russian) are visible, nothing is clipped, and the page has no horizontal scroll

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
- **WHEN** the student activates the role link "Home", then presses the browser's Back button, then Forward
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
- **THEN** the student's Home rail item reads «Главная» in full, the student's Teachers item reads «Учителя» in full, and the teacher's reads «Курсы» in full on one line, with nothing truncated or clipped and no horizontal page scroll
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
- **GIVEN** the role links (for the teacher Courses and Students, for the student Home and Teachers) and Profile menu button in the narrow layout with a touch primary input, and the desktop role links and closed Profile button in separate runs
- **WHEN** the user holds a press on one control and then releases, with a run that requests reduced motion
- **THEN** the narrow pressed control's computed fill resolves to `--color-tabbar-pressed` (`#c5d7e0`) while held, with no layout shift, and only the pressed role link takes it: pressing Courses does not fill Students (nor the student's Home link the Teachers link), and the other link keeps its resting or current look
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
- **WHEN** `/student` is shown, then `/student/courses/<id>`, then `/student/teachers`, then `/profile`
- **THEN** on `/student` the Home link has `aria-current="page"` and the Teachers link and the Profile button have none
- **AND** on `/student/courses/<id>` the Home link is the one current link and has `aria-current="page"`, and the Teachers link and the Profile button have none
- **AND** on `/student/teachers` the Teachers link has `aria-current="page"` and the Home link and the Profile button have none, so never two role links are current at once
- **AND** on `/profile` the Profile button is current and the two role links are not
- **AND** the current link has its 3px accent bar at the top on phones and along the start edge on the rail, and in Russian at 1024 px the labels «Главная» and «Учителя» are complete, with no clipping and no horizontal page scroll
- **AND** activating the Teachers link from `/student` focuses the new page's h1 (the view-change rule above)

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

### Requirement: R44 Not-found page

The not-found page SHALL offer a link to the start page. For a signed-in user it SHALL be a page inside the signed-in frame (R36), leaving for `/login` when the user logs out or the session ends (R44-S5). While the session check loads it SHALL show only plain loading text. For an anonymous user, and when the session check failed, it SHALL be a bare text page that never depends on the backend.

#### Scenario: web-client/R44-S1 A signed-in user sees not found inside the frame
- **GIVEN** a logged-in teacher, in separate runs at 1280 and at 360 CSS pixels, in `en` and in `ru`
- **WHEN** `/no-such-page` is opened directly, and in another run reached by in-app navigation (a test reaches a dead path by a history push to `/no-such-page` followed by a `popstate` event, since no in-app link leads to an unknown path)
- **THEN** at 1280 the rail with the Profile menu is shown (`--content-width` page, a failed Log out as an alert under the h1), and at 360 the title bar and the fixed tab bar are shown
- **AND** the page's h1 is the not-found title, followed by the message and the link to the start page, and the content is at most `--content-width` wide
- **AND** after in-app navigation the focus is on that h1, and the page has no interface language select and no horizontal scrolling

#### Scenario: web-client/R44-S2 A failed Log out shows an alert on the signed-in not-found page
- **GIVEN** a logged-in teacher on `/no-such-page` and a logout request that fails
- **WHEN** the teacher chooses Log out in the Profile menu
- **THEN** the danger alert is shown under the h1 and the teacher stays on the page, with the same text as R36-S11

#### Scenario: web-client/R44-S3 An anonymous user sees the bare page
- **GIVEN** an anonymous user, and in another run a failed session check, at 1280 and at 360 CSS pixels, in `en` and in `ru`
- **WHEN** `/no-such-page` is opened directly
- **THEN** the page is the not-found title, the message and the link to the start page in a `<main>`, without the band, the rail, the title or tab bar, or a language select
- **AND** the link goes to `/`, and the page has no horizontal scrolling
- **AND** the page is shown although the backend is not reachable (R11-S2)

#### Scenario: web-client/R44-S4 Not found waits for the session check
- **GIVEN** a held current-user request on `/no-such-page`, in `en` and in `ru`
- **WHEN** the route starts
- **THEN** the page body shows `ui.loading` in plain text, without the rail, the bars, the band, the select or the not-found text; the plain text is not a banner or status message
- **AND** when the request returns, the signed-in or the bare version replaces it as R44-S1 or R44-S3 says

#### Scenario: web-client/R44-S5 Log out success or session end leaves the signed-in not-found page
- **GIVEN** a logged-in teacher on `/no-such-page`, in separate runs with a Log out request that succeeds, one that returns 401 `UNAUTHENTICATED`, and a session end reported by the app's shared 401 handler (a request of the app answers 401 `UNAUTHENTICATED`; the page sends no request of its own)
- **WHEN** the teacher chooses Log out in the Profile menu, or the shared 401 handler reports the session end
- **THEN** the app goes to `/login` and the history entry of `/no-such-page` is replaced, so Back does not return to it
- **AND** after a Log out, whether it succeeded or returned 401, the login h1 has focus (R36-S10), and after a session end reported by the 401 handler the session-ended message is shown and focus is not moved (R36-S17)
- **AND** the signed-in navigation is gone, and the page is not left as a bare not-found page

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
