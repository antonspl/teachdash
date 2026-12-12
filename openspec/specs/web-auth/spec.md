# web-auth Specification

## Purpose
How a person gets into the web client and out of it: login, logout, setting a password
from a link, the current user, and routing each role to its own cabinet.

## Requirements

### Requirement: R1 Login page

The web client SHALL show a login page at `/login` with email and password fields. On
success it SHALL open the user's cabinet. On failure it SHALL show the translated
message for the problem code, or the generic message, and keep the entered email. The
page SHALL always show a short text telling users without a working password to ask
their teacher or administrator for a link.

#### Scenario: web-auth/R1-S1 Valid credentials open the cabinet
- **GIVEN** an active teacher with password "teacher-pass-1"
- **WHEN** the teacher logs in on `/login` with that email and password
- **THEN** the teacher's cabinet `/teacher` is shown

#### Scenario: web-auth/R1-S2 Wrong credentials show the translated message
- **GIVEN** the backend answers the login with code `INVALID_CREDENTIALS`
- **WHEN** the user submits the login form
- **THEN** the translated message for `INVALID_CREDENTIALS` is shown
- **AND** the email field keeps its value and the password field is empty

#### Scenario: web-auth/R1-S3 Deactivated account shows its own message
- **GIVEN** the backend answers the login with code `ACCOUNT_DEACTIVATED`
- **WHEN** the user submits the login form
- **THEN** the translated message for `ACCOUNT_DEACTIVATED` is shown

#### Scenario: web-auth/R1-S4 Form is not sent twice
- **GIVEN** a login request is in progress
- **WHEN** the user presses the same submit button again (found, while the request runs, by its busy label, `login.submitting`, web-client R29)
- **THEN** no second login request is sent
- **AND** that button is disabled and has `aria-busy="true"`

#### Scenario: web-auth/R1-S5 Page explains how to get a link
- **WHEN** the login page is rendered, before any login attempt
- **THEN** it shows the translated text telling the user to ask their teacher or administrator for a link

#### Scenario: web-auth/R1-S6 Network error or rejected CSRF check
- **GIVEN** the login request fails with a network error, or the backend answers with code `CSRF_INVALID`
- **WHEN** the user submits the login form
- **THEN** the generic message or the translated message for `CSRF_INVALID` is shown
- **AND** the form can be submitted again

### Requirement: R2 Routing by login state and role

On start the web client SHALL load the current user. While loading it SHALL show a
loading state. If loading fails other than with 401, it SHALL show an error with a
retry button and not treat the user as anonymous. An anonymous user SHALL be sent to `/login` from any cabinet path and
from `/`. A logged-in user SHALL be sent from `/` and `/login` to their own cabinet,
and from another role's cabinet to their own.

#### Scenario: web-auth/R2-S1 Anonymous user opening a cabinet goes to login
- **GIVEN** the current-user request returns 401
- **WHEN** the user opens `/teacher`
- **THEN** the login page is shown

#### Scenario: web-auth/R2-S2 Root path sends each role to its cabinet
- **GIVEN** the current user is an admin, a teacher or a student
- **WHEN** the user opens `/`
- **THEN** `/admin`, `/teacher` or `/student` is shown, respectively

#### Scenario: web-auth/R2-S3 Root path sends an anonymous user to login
- **GIVEN** the current-user request returns 401
- **WHEN** the user opens `/`
- **THEN** the login page is shown

#### Scenario: web-auth/R2-S4 Another role's cabinet sends the user to their own
- **GIVEN** the current user is a teacher
- **WHEN** the user opens `/admin`
- **THEN** `/teacher` is shown

#### Scenario: web-auth/R2-S5 Logged-in user opening login goes to the cabinet
- **GIVEN** the current user is a student
- **WHEN** the user opens `/login`
- **THEN** `/student` is shown

#### Scenario: web-auth/R2-S6 Nothing is shown before the user is known
- **GIVEN** the current-user request has not answered yet
- **WHEN** the user opens `/teacher`
- **THEN** a loading state is shown, and neither the cabinet nor the login page

#### Scenario: web-auth/R2-S7 Failure to load the user is not a logout
- **GIVEN** the current-user request fails with a network error or a 500 with code `INTERNAL_ERROR`
- **WHEN** the user opens `/teacher`
- **THEN** a translated error with a "Try again" button is shown, and not the login page
- **AND** after the backend recovers, pressing "Try again" shows `/teacher` for a logged-in teacher

### Requirement: R3 Role cabinets

Each role SHALL have a cabinet page: `/admin`, `/teacher` and `/student`. The student
cabinet is empty; the teacher cabinet shows the Courses page
(web-content-structure) and the admin cabinet shows the teachers page
(web-admin-teachers). Every cabinet page SHALL give the user's name, a "Profile" entry
that opens the profile page (web-profile) and a "Log out" entry in the Profile menu
at every width (web-client R36). All text SHALL come
from the translation resources.

#### Scenario: web-auth/R3-S1 Cabinet shows the role and the user's name
- **GIVEN** the current user is a teacher named "Anna Smith"
- **WHEN** `/teacher` is rendered and the Profile menu is opened, in separate runs below 64rem and at 64rem and wider
- **THEN** the page shows the translated Courses title as its h1
- **AND** the open Profile menu shows "Anna Smith" in its head and has a "Profile" item and a "Log out" item

#### Scenario: web-auth/R3-S2 Profile button opens the profile
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the admin chooses "Profile" in the Profile menu, in separate runs below 64rem and at 64rem and wider
- **THEN** `/profile` is shown

### Requirement: R4 Logout

The "Log out" item in the Profile menu SHALL end the session and show the login page
at every width. If the logout request fails
because the session has already ended, the result SHALL be the same. If it fails for
another reason, the page SHALL stay and show a translated error.

#### Scenario: web-auth/R4-S1 Logout ends the session
- **GIVEN** a logged-in student on `/student`
- **WHEN** the student chooses "Log out" in the Profile menu, in separate runs below 64rem and at 64rem and wider
- **THEN** the login page is shown
- **AND** opening `/student` afterwards shows the login page

#### Scenario: web-auth/R4-S2 Logout with an already ended session
- **GIVEN** the logout request returns 401 with code `UNAUTHENTICATED`
- **WHEN** the user chooses "Log out" in the Profile menu, in separate runs below 64rem and at 64rem and wider
- **THEN** the login page is shown without an error message
- **AND** at either width focus is on the login page's h1, because the person pressed Log out

#### Scenario: web-auth/R4-S3 Logout that fails for another reason
- **GIVEN** the logout request fails with a network error or a 500
- **WHEN** the user chooses "Log out" in the Profile menu, in separate runs below 64rem and at 64rem and wider
- **THEN** the cabinet stays and a translated error is shown

### Requirement: R5 Set-password page

The web client SHALL show a set-password page at `/set-password` that reads the token
from the `token` parameter of the URL fragment and removes the fragment from the
address bar. It SHALL ask for the password twice and check that both match, have at
least 8 characters and at most 72 bytes before sending. On success it SHALL open the
cabinet of the account the link belongs to, replacing any current session.

#### Scenario: web-auth/R5-S1 Valid link sets the password and opens the cabinet
- **GIVEN** an admin created a teacher and got a set-password link
- **WHEN** the link is opened and the password "teacher-pass-1" is entered twice and submitted
- **THEN** `/teacher` is shown
- **AND** the teacher can later log in with "teacher-pass-1"

#### Scenario: web-auth/R5-S2 Token is removed from the address bar
- **WHEN** `/set-password#token=abc` is opened, with the page rendered in React strict mode
- **THEN** the address bar shows `/set-password` without the fragment
- **AND** the form is shown, and submitting it sends the token "abc"

#### Scenario: web-auth/R5-S3 Passwords that differ are not sent
- **WHEN** the two password fields differ and the form is submitted
- **THEN** a translated "passwords do not match" message is shown and no request is sent

#### Scenario: web-auth/R5-S4 A short password is not sent
- **WHEN** a 7-character password is entered twice and submitted
- **THEN** a translated "at least 8 characters" message is shown and no request is sent

#### Scenario: web-auth/R5-S5 A used, expired or replaced link shows a clear message
- **GIVEN** the backend answers with status 410 and code `LINK_INVALID`
- **WHEN** the form is submitted
- **THEN** the translated message for `LINK_INVALID` is shown, saying to ask for a new link

#### Scenario: web-auth/R5-S6 A link without a token
- **WHEN** `/set-password` is opened without a token in the fragment
- **THEN** a translated message says the link is incomplete, and no form is shown

#### Scenario: web-auth/R5-S7 Link for a deactivated account
- **GIVEN** the backend answers with code `ACCOUNT_DEACTIVATED`
- **WHEN** the form is submitted
- **THEN** the translated message for `ACCOUNT_DEACTIVATED` is shown

#### Scenario: web-auth/R5-S8 A password over 72 bytes is not sent
- **WHEN** a password of 40 Cyrillic letters (80 bytes) is entered twice and submitted
- **THEN** a translated "password is too long" message is shown and no request is sent

#### Scenario: web-auth/R5-S9 A link used at the same moment elsewhere
- **GIVEN** the backend answers with status 409 and code `LINK_CONFLICT`
- **WHEN** the form is submitted
- **THEN** the translated message for `LINK_CONFLICT` is shown and the form can be submitted again

#### Scenario: web-auth/R5-S10 A logged-in admin uses a teacher's link
- **GIVEN** an admin is logged in and holds a new teacher's set-password link
- **WHEN** the admin opens the link and sets a valid password
- **THEN** `/teacher` is shown with the teacher's name in the header
- **AND** the admin's session has ended

### Requirement: R6 Session ended during use

When any API request made by a logged-in page gets 401, the web client SHALL show the
login page with a translated "your session has ended" message. After the user logs in
again without reloading, it SHALL return to the page they were on if that page belongs
to their role or is the profile page (web-profile R4); otherwise, and after a reload,
it SHALL open their own cabinet.

#### Scenario: web-auth/R6-S1 Session end sends the user to login
- **GIVEN** a teacher on `/teacher`
- **WHEN** an API request made through the web client's API client gets 401 (in this change, a test request; the cabinets send none yet)
- **THEN** the login page is shown with the translated "your session has ended" message

#### Scenario: web-auth/R6-S2 After logging in again the user returns to the page
- **GIVEN** the session of a teacher on `/teacher` ended and the login page is shown
- **WHEN** the teacher logs in again
- **THEN** `/teacher` is shown

#### Scenario: web-auth/R6-S3 A page of another role is not restored
- **GIVEN** the session ended on `/teacher` and the login page is shown
- **WHEN** a student logs in on that page
- **THEN** `/student` is shown

#### Scenario: web-auth/R6-S4 After a reload the return is not kept
- **GIVEN** the session ended on `/teacher` and the login page is shown
- **WHEN** the page is reloaded and the teacher logs in
- **THEN** `/teacher` is shown and no "your session has ended" message is left on the login page after the reload

### Requirement: R7 Join page for a visitor

`/join`, open to everyone in the public frame (web-client R43), SHALL keep the token of the URL fragment in the address bar, wait for the session check and ask for the link's teacher (student-enrolment R9). A visitor SHALL see the constant heading "Join your teacher", the teacher's name and a form with a required native language, nothing preselected and a hint. A join SHALL open `/student` with a one-time "You joined {teacher}." status.

#### Scenario: web-auth/R7-S1 A visitor joins and lands in the student cabinet
- **GIVEN** `/join#token=abc` is opened by a visitor, the preview answers 200 with the teacher name "Мария", and the join answers 201
- **WHEN** the visitor enters a name, an email, a time zone, the language "English" and the password "student-pass-1" twice, and submits
- **THEN** the join request carries the token "abc", the entered values (the email as typed) and the chosen language, and `/student` is shown for the new student
- **AND** a neutral status "You joined Мария." (Russian «Вы присоединились к учителю: Мария.») is shown under the cabinet title, and it is gone after the page is reloaded
- **AND** exactly one preview request and one join request were sent, and the signed-in student view of R8-S1 (the "You are signed in as" line and the "Join" button) was never shown between the answer and `/student`

#### Scenario: web-auth/R7-S2 The token stays in the address bar
- **WHEN** `/join#token=abc` is opened, with the page rendered in React strict mode, and then reloaded
- **THEN** the address bar still shows `/join#token=abc`, and before and after the reload the preview request carries the token "abc"

#### Scenario: web-auth/R7-S3 A link without a token
- **WHEN** `/join` is opened without a token in the fragment, or with an empty one, by a visitor, and in a second run by a signed-in teacher
- **THEN** for the visitor the title and a translated message that the link is incomplete are shown, with a "Sign in" link, no form is shown and no request is sent
- **AND** for the signed-in teacher the title and the same message are shown with a "Go to your cabinet" link to `/teacher` and no "Sign in" link, the staff message of R8-S6 is not shown, and no request is sent (the token check comes before the role check, for every role)

#### Scenario: web-auth/R7-S4 The check waits for the session check
- **GIVEN** the first `/api/me` request is held
- **WHEN** `/join#token=abc` is opened
- **THEN** the title and "Loading…" are shown and no preview request is sent until the session check ends
- **AND** after it ends with no session, exactly one preview request is sent and the form follows

#### Scenario: web-auth/R7-S5 The form and its native-language hint
- **GIVEN** `/join#token=abc` with the preview answering 200, for a visitor, in `en` and in `ru`
- **WHEN** the form is shown
- **THEN** the title is "Join your teacher" (Russian «Присоединение к учителю») and a muted line names the teacher
- **AND** the fields are, in order, name, email, time zone (the browser's zone preselected), native language (the option "Choose a language" selected, none preselected), password and repeat, each with its label above it
- **AND** under the language select a hint reads "If your language is not listed, choose the one you understand best, usually English." (Russian text `join.languageHint`), the password fields carry the `new-password` autocomplete token, and the submit button is full width and reads "Create account and join"

#### Scenario: web-auth/R7-S6 No language chosen sends nothing
- **GIVEN** the form is filled except the native language
- **WHEN** the visitor submits
- **THEN** the translated `languages.required` message is shown under the language select, no request is sent, and focus goes to the language select

#### Scenario: web-auth/R7-S7 Password checks are those of set-password
- **GIVEN** the form is shown
- **WHEN** the visitor types "abc" in the password field and "abd" in the repeat, then submits, and in separate runs enters 40 Cyrillic letters
- **THEN** the hints and the submit refusal are those of web-client R14-S1, R14-S2, R14-S6 and R14-S7, the button stays enabled and no request is sent

#### Scenario: web-auth/R7-S8 A field the backend rejects is marked
- **GIVEN** the join answers 400 `VALIDATION_FAILED` with field errors for the email and the name
- **WHEN** the visitor submits
- **THEN** each message is shown under its field, focus goes to the topmost field with a message (web-client R17-S3), the entered values are kept and no summary is added

#### Scenario: web-auth/R7-S9 An email that has an account
- **GIVEN** the join answers 409 `EMAIL_TAKEN`
- **WHEN** the visitor submits
- **THEN** a danger banner (`role="alert"`) above the submit says that an account with this email exists, to sign in with it and then open this link again, or to use another email, and holds a "Sign in" link to `/login`
- **AND** the entered values are kept and focus goes to the email field

#### Scenario: web-auth/R7-S10 An invalid, used or replaced link
- **GIVEN** the preview answers 410 `LINK_INVALID`, and in a second run the preview answers 200 and the join answers 410
- **WHEN** the page shows the result
- **THEN** in both runs the title stays, a danger banner shows the translated message of `LINK_INVALID` (ask the teacher for a new link), a "Sign in" link follows it and no form is shown
- **AND** in the second run the form that was shown is replaced by the banner
- **AND** in the second run focus is on the page title, because the pressed submit is gone

#### Scenario: web-auth/R7-S11 A failed check can be retried
- **GIVEN** the preview fails with a network error, in a second run with 429 `RATE_LIMITED`, and in a third with 500
- **WHEN** the page shows the result
- **THEN** each run shows a danger alert with the translated message of the error (for 429 the new `errors.RATE_LIMITED` text, "Too many requests. Try again in a few minutes.") and a secondary "Try again", and no form
- **AND** pressing "Try again" asks again and, when the answer is 200, the form is shown
- **AND** after "Try again" focus is on the page title, both when the answer is a new failure and when the form is shown

#### Scenario: web-auth/R7-S12 A failed join keeps the entered values
- **GIVEN** the form is filled and the join request itself fails: it answers 429 `RATE_LIMITED`, in a second run 500 (a failure of the session load after a successful join is R7-S16)
- **WHEN** the visitor submits
- **THEN** a danger banner (`role="alert"`) above the submit shows the translated message, every entered value is kept, the form is enabled again and a second submit sends a new request

#### Scenario: web-auth/R7-S13 While the join runs
- **GIVEN** the join request is held
- **WHEN** the visitor submits
- **THEN** the submit button shows its busy label ("Creating account…", Russian «Создание учётной записи…»), is disabled, has `aria-busy="true"` and keeps its minimum width, and one request is sent even when the form is submitted twice

#### Scenario: web-auth/R7-S14 A visitor with an account is pointed to Sign in
- **GIVEN** the form is shown
- **WHEN** the page is read
- **THEN** a muted line under the form reads "Already have an account? Sign in", with "Sign in" a link to `/login`

#### Scenario: web-auth/R7-S15 The session check fails
- **GIVEN** the first `/api/me` request fails with a network error, and in a second run with a 500
- **WHEN** `/join#token=abc` is opened
- **THEN** the band, the title and the startup error with a "Try again" button (web-auth R2-S7) are shown, no form, no teacher name and no preview request
- **AND** after the backend recovers, pressing "Try again" shows the form for a visitor (one preview request)
- **AND** when "Try again" shows the form, focus is on the page title

#### Scenario: web-auth/R7-S16 A join that worked but the session load fails
- **GIVEN** the form is filled, the join answers 201 and the following `/api/me` fails
- **WHEN** the visitor submits
- **THEN** the title and the startup error with "Try again" are shown, the join form is never shown again and no second join request is sent
- **AND** after the backend recovers, pressing "Try again" loads the new student and opens `/student` with the status "You joined Мария."

#### Scenario: web-auth/R7-S17 The language list fails or is slow
- **GIVEN** the form is shown and `/api/languages` is held, and in a second run it fails
- **WHEN** the form is read
- **THEN** while the list is held the language select shows only its first option and the other fields work
- **AND** when it fails the form shows the select's own error "The list of languages could not be loaded." with a secondary "Try again" (`languages.loadFailed`), submitting sends no request and shows `languages.required` under the select, and pressing "Try again" loads the list again and the select offers the languages

### Requirement: R8 Join page for a signed-in person

A signed-in student SHALL see a "Join {teacher}" button on `/join` and join only by pressing it. A student who already has a teacher SHALL get a message and a cabinet link after the press, and a teacher or admin SHALL get a message and a cabinet link and no form. No signed-in person gets the visitor form.

#### Scenario: web-auth/R8-S1 A signed-in student joins only by pressing the button
- **GIVEN** a student with no teacher, named "Anna", is signed in, `/join#token=abc` is opened, the preview answers 200 with "Мария", and the join answers 200
- **WHEN** the page is shown, and later "Join Мария" (Russian «Присоединиться к учителю: Мария») is pressed
- **THEN** the page shows the title, "You are signed in as Anna." and the button, no form, and no join request is sent until the press
- **AND** after the press exactly one join request carries only the token, `/student` is shown for the same student and the status "You joined Мария." appears under the cabinet title
- **AND** while the request runs the button shows "Joining…" (Russian «Присоединение…») with `aria-busy="true"` and is disabled

#### Scenario: web-auth/R8-S2 A student already with this teacher
- **GIVEN** a signed-in student is on `/join#token=abc` and the join answers 409 `ALREADY_ENROLLED`
- **WHEN** the student presses the button
- **THEN** the button is gone and a neutral status (`role="status"`) says that the student is already a student of the teacher, followed by a "Go to your cabinet" link to `/student`
- **AND** focus is on the page title

#### Scenario: web-auth/R8-S3 A student with another teacher
- **GIVEN** a signed-in student is on `/join#token=abc` and the join answers 409 `STUDENT_EXISTS`
- **WHEN** the student presses the button
- **THEN** the button is gone and a danger alert (`role="alert"`) says that the student already has a teacher and a student can have only one, followed by the "Go to your cabinet" link
- **AND** focus is on the page title, and the texts are those of the join page, not the teacher-oriented `errors.ALREADY_ENROLLED` and `errors.STUDENT_EXISTS`

#### Scenario: web-auth/R8-S4 A link that does not work for a student
- **GIVEN** a signed-in student with no teacher
- **WHEN** the preview answers 410 `LINK_INVALID`, and in a second run the preview answers 200 and the join answers 410
- **THEN** the page shows the invalid-link banner of R7-S10, with no button and no "Sign in" link, and a "Go to your cabinet" link

#### Scenario: web-auth/R8-S5 A failed join of a signed-in student can be repeated
- **GIVEN** a signed-in student with no teacher, and the join answers 429 `RATE_LIMITED`, in a second run 500
- **WHEN** the student presses the button
- **THEN** a danger alert shows the translated message above the button, the button is enabled again and a second press sends a new request
- **AND** a failed preview shows the alert and "Try again" of R7-S11
- **AND** when "Try again" after a failed preview shows the button, focus is on the page title

#### Scenario: web-auth/R8-S6 A teacher or admin on the join page
- **GIVEN** a signed-in teacher, and in a second run an admin, open `/join#token=abc`
- **WHEN** the page is shown, in `en` and in `ru`
- **THEN** the title, a neutral status that teacher and administrator accounts cannot join a teacher and a link to the person's own cabinet (`/teacher` or `/admin`) are shown
- **AND** no form, no "Log out" button and no preview or join request are present
- **AND** with no token the incomplete-link message of R7-S3 is shown instead

#### Scenario: web-auth/R8-S7 The status shows once
- **GIVEN** a student has just joined and `/student` shows "You joined Мария."
- **WHEN** the student goes to the profile page and back to `/student`, and then reloads
- **THEN** the status is not shown again
