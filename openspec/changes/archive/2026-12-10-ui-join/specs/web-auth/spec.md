# Web auth Specification

## ADDED Requirements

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

#### Scenario: web-auth/R7-S11 A failed check can be retried
- **GIVEN** the preview fails with a network error, in a second run with 429 `RATE_LIMITED`, and in a third with 500
- **WHEN** the page shows the result
- **THEN** each run shows a danger alert with the translated message of the error (for 429 the new `errors.RATE_LIMITED` text, "Too many requests. Try again in a few minutes.") and a secondary "Try again", and no form
- **AND** pressing "Try again" asks again and, when the answer is 200, the form is shown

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
