# web-teacher-students Specification

## Purpose
The teacher's Students page in the web client: listing the teacher's students, adding a student,
and handing out a one-time set-password link for a student, in English and Russian, on desktop
and phones, and by keyboard.

## Requirements

### Requirement: R1 Student list

`/teacher/students`, opened from the Students item (web-client R36) by teachers only, SHALL show a Students heading with the count, "Add student" and a named table of the teacher's students in the backend's order: name, email, native language and time zone, with a row action (R3) and no status column. It SHALL cover loading, empty and load-error states, fit a phone screen and send a 401 to the session-ended flow (web-auth R6).

#### Scenario: web-teacher-students/R1-S1 Each student is shown
- **GIVEN** the backend returns the students "Anna Smith" (language "en", zone "Europe/Berlin") and "Boris Ivanov" (language "ru", zone "Europe/Moscow")
- **WHEN** a teacher opens `/teacher/students` from the Students item in the rail
- **THEN** there is one main heading, "Students", with count 2, and a table named "Students" with Name, Native language, Time zone and Actions column headers and no Status column
- **AND** each student has a row with the name, the email, the language name ("English", "Russian") and the time zone, in the backend's order
- **AND** the Students item has the `people` icon and `aria-current="page"`, and the Courses item does not

#### Scenario: web-teacher-students/R1-S2 No students yet
- **GIVEN** the backend returns an empty list
- **WHEN** the teacher opens `/teacher/students`
- **THEN** the heading shows count 0 and the primary "Add student" button, and the list area shows a translated "no students yet" message without an empty table

#### Scenario: web-teacher-students/R1-S3 The list is loading
- **GIVEN** the first list response is held
- **WHEN** the teacher opens `/teacher/students`
- **THEN** the list area shows plain localized loading text, no count appears yet, "Add student" remains available, and the empty message appears only if the response is an empty list

#### Scenario: web-teacher-students/R1-S4 The list fails to load
- **GIVEN** loading the list fails with a server error
- **WHEN** the teacher opens `/teacher/students`
- **THEN** the heading has no count, "Add student" remains available, and the list area shows the translated "The students could not be loaded." alert with a separate secondary "Try again" button
- **AND** pressing it loads the list again and shows the students

#### Scenario: web-teacher-students/R1-S5 A failed refresh keeps the last list and count
- **GIVEN** the list and its count are shown and the teacher issues a link for a student, triggering a refresh
- **WHEN** the refresh fails
- **THEN** the last successful list and its count stay visible with an error alert and "Try again" in the list area, and the issued link row stays after its student and is not counted

#### Scenario: web-teacher-students/R1-S6 A student without a language
- **GIVEN** the backend returns a student without `nativeLanguage` and another with the code "sv", which the translation resources do not name
- **WHEN** the teacher opens `/teacher/students`
- **THEN** the first student's language cell is empty and the second shows "sv"

#### Scenario: web-teacher-students/R1-S7 The page fits a phone screen
- **GIVEN** a student with a 40-character email and the time zone "America/Argentina/ComodRivadavia", and a link just issued for them
- **WHEN** `/teacher/students` is shown 360 CSS px wide in English and Russian, and then the "Add student" dialog is opened
- **THEN** the page has no horizontal scroll and every row's action is visible with its icon and word
- **AND** the dialog's fields and buttons fit the screen without horizontal scroll

#### Scenario: web-teacher-students/R1-S8 Only a teacher reaches the page
- **GIVEN** a logged-in student, a logged-in admin and a signed-out visitor, one at a time
- **WHEN** each opens `/teacher/students`
- **THEN** each goes where the guard sends their role or the login page, as for `/teacher`, and no student request is sent

#### Scenario: web-teacher-students/R1-S9 Session ends during an action
- **GIVEN** a link is shown on `/teacher/students`
- **WHEN** the teacher presses "Password reset link" on a row and the request gets 401
- **THEN** the login page is shown with the translated "your session has ended" message, and after logging in again the page is shown without the old link

### Requirement: R2 Add a student

"Add student" SHALL open a modal dialog with name, email, time zone (the browser's zone preselected) and a required native language select, empty at first, with a hint under it. Nothing SHALL be sent until a language is chosen. On success the dialog SHALL close, the new student SHALL be first with a "Just added" badge and the link SHALL be shown (R3). On failure it SHALL stay open with the values; 409 `EMAIL_TAKEN`, `ALREADY_ENROLLED` and `STUDENT_EXISTS` each show their own banner.

#### Scenario: web-teacher-students/R2-S1 The teacher adds a student
- **GIVEN** a logged-in teacher on `/teacher/students`
- **WHEN** the teacher presses "Add student", enters a name, a new email, a time zone and a native language, and submits
- **THEN** `POST /api/teacher/students` carries name, email, `timeZone` and `nativeLanguage` (for example "de" for "German"), the dialog closes and the new student is the first row with a "Just added" badge beside the name
- **AND** the set-password link is shown in a full-span row immediately after that student
- **AND** focus is on the "Add student" button, and Tab from there reaches the new student's "Password reset link" button, then the link box's field and then its Copy

#### Scenario: web-teacher-students/R2-S2 The dialog's starting state
- **GIVEN** the browser's time zone is "Europe/Moscow" and the backend lists the languages "de", "en" and "ru"
- **WHEN** the teacher opens the "Add student" dialog
- **THEN** the fields are Name, Email, Time zone and Native language in that order, the time zone select shows "Europe/Moscow" and offers "UTC", and the language select has no language selected and offers exactly "German", "English" and "Russian"
- **AND** the hint is shown under the language select and is part of its accessible description
- **AND** the Name and Email inputs have no `autocomplete` attribute and keyboard focus is on Name

#### Scenario: web-teacher-students/R2-S3 No language, no request
- **GIVEN** the dialog with a name, an email and a time zone filled in and no language chosen
- **WHEN** the teacher submits
- **THEN** no request is sent, the translated `languages.required` message is shown at the language select, the hint stays in the select's `aria-describedby` next to the error, and focus is on the select

#### Scenario: web-teacher-students/R2-S4 The language list does not load
- **GIVEN** loading the languages fails with a server error, and then succeeds
- **WHEN** the teacher opens the dialog, fills in the other fields and submits, and then presses "Try again"
- **THEN** a translated error with a "Try again" button is shown and no request is sent on submit, and after "Try again" the error is gone, the other values stay and the select offers the languages

#### Scenario: web-teacher-students/R2-S5 The backend rejects fields
- **GIVEN** the backend answers the add request with 400 `VALIDATION_FAILED` and `errors` `[{field: "nativeLanguage", code: "INVALID_FORMAT"}, {field: "email", code: "INVALID_FORMAT"}]`
- **WHEN** the teacher submits
- **THEN** the dialog stays open with the translated message under each named field, the entered values stay and focus is on the topmost invalid field

#### Scenario: web-teacher-students/R2-S6 Enrolment conflicts
- **GIVEN** the backend answers the add request, in separate runs, with 409 `EMAIL_TAKEN`, 409 `ALREADY_ENROLLED` and 409 `STUDENT_EXISTS`
- **WHEN** the teacher submits
- **THEN** the dialog stays open with an alert banner holding the translated message of that code, the entered values stay and focus is on the Name field, the first field (the refocus after the disabled submit button lost focus, `useRefocusAfterError` given the Name input's ref)
- **AND** the `ALREADY_ENROLLED` message says the student is already in the teacher's list, the `STUDENT_EXISTS` message says the email already belongs to a student with a password or another teacher and that they cannot be added here, and neither mentions a join link

#### Scenario: web-teacher-students/R2-S7 The form is not sent twice
- **GIVEN** an add request is in progress
- **WHEN** the teacher presses the submit button again (found by its busy label, `students.create.submitting`, web-client R29)
- **THEN** no second request is sent, the submit button and "Cancel" are disabled, the submit button has `aria-busy="true"` and Escape does not close the dialog

#### Scenario: web-teacher-students/R2-S8 Network failure on add
- **GIVEN** the add request fails without reaching the backend
- **WHEN** the teacher submits
- **THEN** the dialog stays open with the translated generic error, the entered values stay and the submit button works again

#### Scenario: web-teacher-students/R2-S9 Cancelling the dialog
- **GIVEN** the teacher opened the dialog and typed a name
- **WHEN** the teacher presses "Cancel", or presses Escape
- **THEN** the dialog closes, no request is sent and focus returns to "Add student"
- **AND** opening the dialog again shows an empty form

#### Scenario: web-teacher-students/R2-S10 The new student stays first until a reload
- **GIVEN** the backend returns the list sorted by name, with the new student "Zoe Young" last
- **WHEN** the teacher adds "Zoe Young"
- **THEN** "Zoe Young" is the first row with a neutral "Just added" badge (decorative check icon, Russian «Только что добавлен») in the name cell
- **AND** after the page is reloaded the list is in the backend's order without the badge

#### Scenario: web-teacher-students/R2-S11 An existing student without a teacher is assigned
- **GIVEN** the backend answers the add request with 201 and a link for an existing account whose stored name differs from the entered one, and the refreshed list holds the stored name
- **WHEN** the teacher submits
- **THEN** the dialog closes, the row with the stored name is shown first with the "Just added" badge and the link row, and no other message is shown

### Requirement: R3 Password link

Each student row SHALL have a quiet "Password reset link" action, for students with or without a password, whose accessible name includes the student's name and which requests a link once. A link, from this action or from adding a student, SHALL be shown once as plain text in a full-span row after its student, with Copy, Close and a role-neutral note. Only one link SHALL be shown; Close SHALL restore focus to the issuing action or "Add student".

#### Scenario: web-teacher-students/R3-S1 The row action names the student
- **GIVEN** students "Anna Smith" and "Boris Ivanov" in the list
- **WHEN** `/teacher/students` is rendered in English and in Russian
- **THEN** each row has a button with the `link` icon and the visible text "Password reset link" (Russian «Ссылка для сброса пароля»), with the accessible names "Password reset link: Anna Smith" and "Password reset link: Boris Ivanov", and the same label for students with and without a password

#### Scenario: web-teacher-students/R3-S2 Issuing a link for an existing student
- **GIVEN** the backend answers `POST /api/teacher/students/{id}/reset-link` with 201 and a link
- **WHEN** the teacher presses the row action of "Anna Smith"
- **THEN** exactly one request is sent and the link is shown in a full-span row immediately after her row, without a "Just added" badge
- **AND** after the link appears focus is still on that row's "Password reset link" button, and the next Tab reaches the link box's field and then its Copy
- **AND** while the request runs the button shows its busy label (`students.resetLink.busy`, web-client R29) with `aria-busy="true"` and every row action is disabled

#### Scenario: web-teacher-students/R3-S3 The link is text with a role-neutral note
- **GIVEN** a link for "Anna Smith" is shown, on this page and for a teacher on the admin page
- **WHEN** the link box is rendered
- **THEN** the link text is in a labelled, selectable read-only field, no element with role `link` holds it, Copy is the primary action and Close is secondary
- **AND** the note says that the link is shown only now, works once within 7 days, replaces any earlier unused link and that opening it in this browser ends "your session", with no mention of an admin session on either page

#### Scenario: web-teacher-students/R3-S4 Copy puts the link on the clipboard
- **GIVEN** a link is shown
- **WHEN** the teacher presses "Copy"
- **THEN** the clipboard holds the full link and a translated "Copied." success status is shown below the actions
- **AND** if the browser refuses clipboard access, a neutral status asks the teacher to copy by hand and the field has focus with the whole text selected

#### Scenario: web-teacher-students/R3-S5 Closing the link box
- **GIVEN** a link was issued from a row action that is still available
- **WHEN** the teacher presses "Close"
- **THEN** the link is gone and focus returns to the issuing action
- **AND** for a link issued by adding a student, or when the issuing action is absent or disabled, focus goes to "Add student"

#### Scenario: web-teacher-students/R3-S6 A new link replaces the old one
- **GIVEN** a link for "Anna Smith" is shown after her row
- **WHEN** the teacher presses the row action of "Boris Ivanov" and gets a link
- **THEN** the link for "Boris Ivanov" is shown after his row and nothing is left after "Anna Smith"

#### Scenario: web-teacher-students/R3-S7 A refused link request is reported
- **GIVEN** the backend answers the request with 404 `NOT_FOUND`, in a separate run with 409 `TARGET_ACCOUNT_DEACTIVATED`
- **WHEN** the teacher presses the row action
- **THEN** the translated message of that code is shown as an alert, no link is shown, the list loads again and the row's actions work again

#### Scenario: web-teacher-students/R3-S8 A just-added link stays when the list fails to reload
- **GIVEN** the add request succeeds with a link
- **WHEN** loading the list again fails
- **THEN** the link is still shown with the student's name above the list, together with the list's error and "Try again", and after a successful retry it moves to the new student's row

### Requirement: R4 Join link

`/teacher/students` SHALL have a quiet "Join link" button in the page header that opens and closes an inline panel, closed on arrival, which loads the teacher's link (student-enrolment R8) at each opening. The panel SHALL show the link with its expiry, "Copy", "Replace link" and "Turn off", or "Create link" when there is no link (an expired link counts as none). "Replace link" SHALL need no confirmation, "Turn off" SHALL be confirmed in a dialog.

#### Scenario: web-teacher-students/R4-S1 The header button opens and closes the panel
- **GIVEN** a teacher opens `/teacher/students`, in `en` and in `ru`
- **WHEN** the page is rendered, then "Join link" is pressed twice
- **THEN** the header shows "Join link" (quiet, `link` icon) and then "Add student" (the only primary button), and the panel is absent with `aria-expanded="false"` on "Join link"
- **AND** after the first press the panel is shown, `aria-expanded="true"` and `aria-controls` names the panel, and after the second press the panel is gone and focus is on "Join link"
- **AND** no request for the link was sent before the first press, and each opening sends one request
- **AND** while a request of the panel runs (load, create, replace or turn off) "Join link" is disabled (R4-S13)

#### Scenario: web-teacher-students/R4-S2 Loading, then no link
- **GIVEN** `GET /api/teacher/join-link` answers 200 with no link, and the answer is held
- **WHEN** the teacher presses "Join link"
- **THEN** the panel shows the text "Loading…" until the answer arrives, and then shows a muted text that there is no active link and what to do, with "Create link" as its only button, which is primary

#### Scenario: web-teacher-students/R4-S3 Creating the first link
- **GIVEN** the panel is open with no link, and `POST /api/teacher/join-link` answers 200 with a link and an expiry
- **WHEN** the teacher presses "Create link"
- **THEN** exactly one request is sent and, while it runs, the button shows its busy label ("Creating…", Russian «Создание…») with `aria-busy="true"`
- **AND** then the link is shown in the panel as in R4-S4, focus is on the link field (its label and value are read) and a success status "The join link is created." (Russian «Ссылка для присоединения создана.») is shown below the buttons

#### Scenario: web-teacher-students/R4-S4 An active link is shown as text with its expiry
- **GIVEN** the backend answers 200 with the link `https://teachdash.test/join#token=abc` and an expiry of 2026-12-17T14:05:00Z, and the browser zone is `Europe/Berlin`
- **WHEN** the teacher opens the panel in `en` and in `ru`
- **THEN** the link is in a labelled, selectable, read-only field and no element with role `link` holds it
- **AND** a note says that the link works until the expiry written with `Intl.DateTimeFormat` with `dateStyle: 'long'` and `timeStyle: 'short'` for the interface language in the browser's time zone, with no time zone option (for example "December 17, 2026 at 3:05 PM" in English and «17 декабря 2026 г. в 15:05» in Russian; a test compares the note with the formatter's own output, not with a typed string), that anyone with the link can sign up as the teacher's student and that a replacement stops this link
- **AND** the panel shows "Copy" as the primary button, then "Replace link" and "Turn off" as secondary buttons, no "Close" button and no text that the link is shown only once

#### Scenario: web-teacher-students/R4-S5 An expired or disabled link is shown as no link
- **GIVEN** the backend answers 200 with no link and no expiry (the link expired or was turned off elsewhere)
- **WHEN** the teacher opens the panel
- **THEN** the no-link state of R4-S2 is shown and no expiry or empty field is shown

#### Scenario: web-teacher-students/R4-S6 Copy puts the link on the clipboard
- **GIVEN** the panel shows a link
- **WHEN** the teacher presses "Copy"
- **THEN** the clipboard holds the full link and a translated "Copied." success status is shown below the buttons
- **AND** if the browser refuses clipboard access, a neutral status asks the teacher to copy by hand and the field has focus with the whole text selected

#### Scenario: web-teacher-students/R4-S7 Replacing the link needs no confirmation
- **GIVEN** the panel shows a link L1, and `POST /api/teacher/join-link` answers 200 with a link L2
- **WHEN** the teacher presses "Replace link"
- **THEN** no dialog opens, exactly one request is sent, and while it runs the button shows its busy label ("Replacing…", Russian «Замена…») with `aria-busy="true"` and every button in the panel is disabled
- **AND** then the field holds L2, a success status says that the link was replaced and the previous link no longer works, and focus stays on "Replace link"
- **AND** the note that a replacement stops the old link was visible next to the buttons before the press

#### Scenario: web-teacher-students/R4-S8 Turning off asks first and keeping is the safe choice
- **GIVEN** the panel shows a link
- **WHEN** the teacher presses "Turn off"
- **THEN** a dialog opens that says nobody can join with the link any more, students already in the list stay and a new link can be created, with "Keep link" first and a danger "Turn off link" second, and focus on "Keep link"
- **AND** pressing "Keep link" or Escape closes the dialog without a request, leaves the link as it was and returns focus to "Turn off"

#### Scenario: web-teacher-students/R4-S9 Turning off disables the link
- **GIVEN** the dialog of R4-S8 is open and `DELETE /api/teacher/join-link` answers 204
- **WHEN** the teacher presses "Turn off link"
- **THEN** exactly one request is sent and, while it runs, the button shows its busy label ("Turning off…", Russian «Отключение…») with `aria-busy="true"`, "Keep link" is disabled and Escape is ignored
- **AND** then the dialog closes, the panel shows the no-link state with a neutral status that the join link is turned off, and focus is on "Create link"

#### Scenario: web-teacher-students/R4-S10 Failures are reported where they happen
- **GIVEN** the panel is open
- **WHEN** loading the link fails, in a second run "Create link" or "Replace link" fails, and in a third run "Turn off link" fails
- **THEN** a failed load shows an alert with `students.joinLink.loadFailed` and a secondary "Try again" in the panel, and the retry loads again
- **AND** a failed create or replace shows the translated message of the error code as an alert in the panel, the buttons are enabled again, focus stays on the pressed button and the old link, if any, is still shown
- **AND** a failed turn off shows the translated message as an alert in the open dialog, the dialog stays open and "Turn off link" and "Keep link" are enabled again
- **AND** a 401 in any of these goes to the session-ended flow (web-auth R6)
- **AND** "Try again" after a failed load moves focus to the new "Try again" when the load fails again, to the link field when a link loads, and to "Create link" when there is no link

#### Scenario: web-teacher-students/R4-S11 The panel and the password-link box do not disturb each other
- **GIVEN** the panel shows a link and a student's "Password reset link" action has issued a link row
- **WHEN** the teacher uses either of them, then closes the panel
- **THEN** each keeps its own content, "Close" on the password-link row (R3-S5) still returns focus to its issuing action, and the one-time note of R3-S3 is still shown there and never in the join-link panel

#### Scenario: web-teacher-students/R4-S12 The panel fits a phone and a long Russian text
- **GIVEN** `/teacher/students` at 360 CSS pixels, in `en` and in `ru`, with the panel open and a link shown
- **WHEN** the page is measured
- **THEN** the header buttons wrap under the title without overlap, the panel is as wide as the page minus `--space-group` on each side, the link field scrolls inside itself, the buttons wrap onto more lines and keep their full labels, and the document has no horizontal scrolling

#### Scenario: web-teacher-students/R4-S13 The header button is disabled while a request runs
- **GIVEN** the panel is open and a request of the panel is held, in separate runs for the load, "Create link", "Replace link" and "Turn off link"
- **WHEN** the request runs and the teacher tries to press "Join link"
- **THEN** "Join link" is disabled, the panel stays open with its busy button, and no second request (no GET while a POST runs) is sent
- **AND** when the answer arrives it is shown in the panel and "Join link" is enabled again
