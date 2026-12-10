# Web teacher students Specification

## ADDED Requirements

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
