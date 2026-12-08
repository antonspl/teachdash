# Web profile Specification

## ADDED Requirements

### Requirement: R5 Focus after a request ends

When a form request ends, focus SHALL return to the form control that had it at the start, or to the submit button when none had it (Safari, Firefox on macOS and touch do not focus a clicked button), never to `<body>`; after a password success, to "Change password". The restore SHALL run once the fields are enabled; web-client R17 focus on an errored field SHALL win; a form no longer connected, or focus the person moved to another control during the request, SHALL get none.

#### Scenario: web-profile/R5-S1 Save from the button keeps focus on it
- **GIVEN** a logged-in teacher on `/profile`, the "Save" button focused, and the save request is held
- **WHEN** the button is pressed with the keyboard, the request is answered successfully and the request ends
- **THEN** the focus is on "Save" and the success message is shown
- **AND** the fields were disabled while the request ran (web-client R13-S4 still holds)
- **AND** the same end state holds in `desktop-chromium`, `phone-chrome` and `phone-safari`

#### Scenario: web-profile/R5-S2 Enter in a field returns focus to that field
- **GIVEN** a logged-in teacher on `/profile` with the focus in the name field, and the save request is held
- **WHEN** the teacher presses Enter and the request ends, in one run with success and in another with a 500
- **THEN** in both runs the focus is on the name field
- **AND** in the second run a translated error is shown and the form can be submitted again
- **AND** the same end state holds in `desktop-chromium`, `phone-chrome` and `phone-safari`

#### Scenario: web-profile/R5-S3 A field error keeps the focus R17 gives it
- **GIVEN** a logged-in teacher on `/profile` with the focus on "Save", and the backend answers the save with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "nativeLanguage", code: "INVALID_FORMAT"}]`
- **WHEN** "Save" is pressed and the request ends
- **THEN** the focus is on the native language select, not on "Save" (web-client R17-S3), in both orders of the restore effect and the R17 focus effect

#### Scenario: web-profile/R5-S4 A password change puts focus on its button
- **GIVEN** a logged-in teacher on `/profile` with the three password fields filled and the focus in the repeat password field, and the backend answers the password change with 204
- **WHEN** the teacher presses Enter and the request ends
- **THEN** the three fields are empty, the success message is shown and `document.activeElement` is the "Change password" button (Vitest asserts the element itself, not only that it is not `<body>`; the Playwright run checks it in all three projects)

#### Scenario: web-profile/R5-S5 A failed password change returns focus to the control that had it
- **GIVEN** a logged-in teacher on `/profile` with the focus on "Change password", and the backend answers the password change with status 400, code `WRONG_PASSWORD` and no `errors`
- **WHEN** the button is pressed and the request ends
- **THEN** the translated `WRONG_PASSWORD` message is shown, the fields keep their values and the focus is on "Change password"
- **AND** in a second run with `errors` `[{field: "currentPassword", code: "WRONG_PASSWORD"}]` the focus is on the current password field (web-client R17)
- **AND** the same end state holds in `desktop-chromium`, `phone-chrome` and `phone-safari`

#### Scenario: web-profile/R5-S6 A click that does not focus the button still ends on it
- **GIVEN** a logged-in teacher on `/profile` in any of the three Playwright projects, with the test making sure no control is focused at submit (it blurs the button or prevents the focus on `mousedown`, and asserts `document.activeElement` is `<body>` when the request starts), and the save request is held
- **WHEN** the "Save" button is clicked and the request ends
- **THEN** `document.activeElement` is "Save" and the success message is shown; the same run for "Change password" with a 400 `WRONG_PASSWORD` ends on "Change password"
- **AND** the same branch holds in a Vitest case: a submit via `fireEvent.submit` with `<body>` active ends on the submit button

#### Scenario: web-profile/R5-S7 A form that is gone gets no restore
- **GIVEN** `ProfilePage` rendered with a held save request
- **WHEN** the page is unmounted (a navigation or a 401 that leaves the page) and the request then ends
- **THEN** nothing throws, no focus is moved to a detached element and `document.activeElement` is not changed by the restore
- **AND** in a second case the form stays mounted but the remembered element is removed from the document while the request runs, and the restore moves no focus to it (the `isConnected` guard is reached)

#### Scenario: web-profile/R5-S8 Focus the person moved during the request stays
- **GIVEN** a logged-in teacher on `/profile` with the three password fields filled and the focus on "Change password", and the password change is held
- **WHEN** the button is pressed, the teacher moves focus to the name field while the request runs, and the request ends
- **THEN** the focus is on the name field, not on "Change password"

### Requirement: R6 Empty password fields show inline errors

The password form SHALL have `noValidate` and a `repeat` key in `useFieldErrors`. After a submit an empty field SHALL show `fieldErrors.REQUIRED` as its description (web-client R30), never together with the mismatch hint. No request SHALL be sent while a field is empty or has a hint, and the first field with any error (hook or hint) SHALL take focus. Editing a field clears its message. Login and set-password are unchanged (#165).

#### Scenario: web-profile/R6-S1 An empty submit marks all three fields
- **GIVEN** a logged-in teacher on `/profile` with the three password fields empty, in `en` and in `ru`
- **WHEN** "Change password" is pressed
- **THEN** each field is `aria-invalid="true"` and shows "Please fill this in." (Russian «Заполните это поле.») under it as its description, no request is sent, the password form's `noValidate` is set so no browser bubble shows, and the focus is on the current password field

#### Scenario: web-profile/R6-S2 Only the empty fields are marked
- **GIVEN** the current password and the new password are filled (the new one valid) and the repeat field is empty
- **WHEN** "Change password" is pressed
- **THEN** only the repeat field shows the REQUIRED message and has focus, and no request is sent

#### Scenario: web-profile/R6-S3 A field's message goes away when it is edited
- **GIVEN** an empty submit has marked the three fields
- **WHEN** the teacher types a character into the current password field
- **THEN** that field's message and `aria-invalid` are gone, the other two fields keep theirs, and the focus stays on the current password field

#### Scenario: web-profile/R6-S4 Login and set-password keep the browser validation
- **GIVEN** the login page and the set-password page with a valid link
- **WHEN** each form is read
- **THEN** it has no `noValidate` and its required fields keep `required`, so an empty submit shows the browser's own message as before (web-client R29-S7 and web-auth stay as they are)

#### Scenario: web-profile/R6-S5 An empty repeat field and a bad new password in one submit
- **GIVEN** the current password is filled, the new password is too short (for example "abc") and the repeat field is empty
- **WHEN** "Change password" is pressed
- **THEN** no request is sent, the focus is on the new password field (the first field with an error, web-client R14-S12) and the repeat field shows `fieldErrors.REQUIRED` (not the mismatch hint)
- **AND** with the current password empty as well, the focus is on the current password field, which shows REQUIRED, and the other two keep their messages
