# Web profile Specification

## ADDED Requirements

### Requirement: R5 Focus after a request ends

When the request of the profile form or the password form ends, focus SHALL return to the control that had it when the request started, so it never stays on `<body>`; after a successful password change, when the fields are emptied, it SHALL go to the "Change password" button. Focus that web-client R17 places on a field with a backend error SHALL NOT be overridden. The fields stay disabled while the request runs.

#### Scenario: web-profile/R5-S1 Save from the button keeps focus on it
- **GIVEN** a logged-in teacher on `/profile` in Chromium, the "Save" button focused, and the save request is held
- **WHEN** the button is pressed with the keyboard, the request is answered successfully and the request ends
- **THEN** the focus is on "Save" and the success message is shown
- **AND** the fields were disabled while the request ran (web-client R13-S4 still holds)

#### Scenario: web-profile/R5-S2 Enter in a field returns focus to that field
- **GIVEN** a logged-in teacher on `/profile` in Chromium with the focus in the name field, and the save request is held
- **WHEN** the teacher presses Enter and the request ends, in one run with success and in another with a 500
- **THEN** in both runs the focus is on the name field
- **AND** in the second run a translated error is shown and the form can be submitted again

#### Scenario: web-profile/R5-S3 A field error keeps the focus R17 gives it
- **GIVEN** a logged-in teacher on `/profile` with the focus on "Save", and the backend answers the save with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "nativeLanguage", code: "INVALID_FORMAT"}]`
- **WHEN** "Save" is pressed and the request ends
- **THEN** the focus is on the native language select, not on "Save" (web-client R17-S3)

#### Scenario: web-profile/R5-S4 A password change puts focus on its button
- **GIVEN** a logged-in teacher on `/profile` in Chromium with the three password fields filled and the focus in the repeat password field, and the backend answers the password change with 204
- **WHEN** the teacher presses Enter and the request ends
- **THEN** the three fields are empty, the success message is shown and the focus is on "Change password", not on `<body>`

#### Scenario: web-profile/R5-S5 A failed password change returns focus to the control that had it
- **GIVEN** a logged-in teacher on `/profile` in Chromium with the focus on "Change password", and the backend answers the password change with status 400, code `WRONG_PASSWORD` and no `errors`
- **WHEN** the button is pressed and the request ends
- **THEN** the translated `WRONG_PASSWORD` message is shown, the fields keep their values and the focus is on "Change password"
- **AND** in a second run with `errors` `[{field: "currentPassword", code: "WRONG_PASSWORD"}]` the focus is on the current password field (web-client R17)

### Requirement: R6 Empty password fields show inline errors

The password form SHALL have `noValidate`. When it is submitted with an empty field, each empty field SHALL show the translated `fieldErrors.REQUIRED` under it (invalid, with the message as its description, web-client R30), no request SHALL be sent, no browser validation bubble SHALL show, and the first empty field SHALL take focus. The message of a field SHALL go away when that field is edited. The login and set-password pages keep their browser validation until #165.

#### Scenario: web-profile/R6-S1 An empty submit marks all three fields
- **GIVEN** a logged-in teacher on `/profile` with the three password fields empty, in `en` and in `ru`
- **WHEN** "Change password" is pressed
- **THEN** each field is `aria-invalid="true"` and shows "Please fill this in." (Russian «Заполните это поле.») under it as its description, no request is sent, the password form's `noValidate` is set so no browser bubble shows, and the focus is on the current password field

#### Scenario: web-profile/R6-S2 Only the empty fields are marked
- **GIVEN** the current password and the new password are filled and the repeat field is empty
- **WHEN** "Change password" is pressed
- **THEN** only the repeat field shows the REQUIRED message and has focus, and no request is sent

#### Scenario: web-profile/R6-S3 A field's message goes away when it is edited
- **GIVEN** an empty submit has marked the three fields
- **WHEN** the teacher types a character into the current password field
- **THEN** that field's message and `aria-invalid` are gone, the other two keep theirs, and the profile form's state is not changed

#### Scenario: web-profile/R6-S4 Login and set-password keep the browser validation
- **GIVEN** the login page and the set-password page with a valid link
- **WHEN** each form is read
- **THEN** it has no `noValidate` and its required fields keep `required`, so an empty submit shows the browser's own message as before (web-client R29-S7 and web-auth stay as they are)
