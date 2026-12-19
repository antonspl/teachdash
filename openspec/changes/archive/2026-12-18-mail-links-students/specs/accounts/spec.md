## MODIFIED Requirements

### Requirement: R7 Single-use password links
A set-password or reset link SHALL let its holder set a new password once. It MUST be rejected after use, after 7 days, after a newer link for the account from an admin or the same issuer, and after the issuing teacher removes the student (student-enrolment R4). Other links of different issuers stay usable until one is used, which voids the others. A successful use SHALL start a session. A link for a deactivated account MUST be rejected with 401 `ACCOUNT_DEACTIVATED` and change nothing.

#### Scenario: accounts/R7-S1 Valid link sets the password
- **GIVEN** an unused set-password link issued 1 day ago
- **WHEN** its holder sets the password "new-password-1"
- **THEN** the response is 200, a session is started, and the account logs in with "new-password-1"

#### Scenario: accounts/R7-S2 Used link is rejected
- **GIVEN** a set-password link that was already used
- **WHEN** someone uses it again
- **THEN** the response is 410 and the password does not change

#### Scenario: accounts/R7-S3 Expired link is rejected
- **GIVEN** an unused link issued 8 days ago for an account with a password
- **WHEN** someone uses it to set a new password
- **THEN** the response is 410 and the old password still works

#### Scenario: accounts/R7-S4 Newer link replaces older one
- **GIVEN** two links issued for the same account by the same issuer, one after the other
- **WHEN** someone uses the older link
- **THEN** the response is 410 and the newer link still works

#### Scenario: accounts/R7-S5 Short password is rejected and link stays valid
- **GIVEN** an unused link
- **WHEN** its holder sets a 7-character password
- **THEN** the response is 400 and the link can still be used with a valid password

#### Scenario: accounts/R7-S6 Link for a deactivated account is rejected
- **GIVEN** an admin created a teacher and got a set-password link
- **WHEN** the admin deactivates the teacher and the link is then used to set a password
- **THEN** the response is 401 with code `ACCOUNT_DEACTIVATED`, the teacher still has no password, and no session is started

#### Scenario: accounts/R7-S7 Links from different issuers work until one is used
- **GIVEN** a student with a password, assigned to teacher A, with an unused reset link issued by an admin and a newer unused reset link issued by teacher A
- **WHEN** the teacher's link is used with a 7-character password, the admin's link is then used to set the password "admin-password-1", and the teacher's link to set the password "teacher-password-1"
- **THEN** the first response is 400, the admin's link response is 200, the teacher's link response is 410 with code `LINK_INVALID`, and the student logs in with "admin-password-1"

#### Scenario: accounts/R7-S8 A link is rejected after its issuer removes the student
- **GIVEN** a student without a password, assigned to teacher A, with an unused set-password link issued by teacher A
- **WHEN** teacher A removes the student and the link is then used to set the password "new-password-1"
- **THEN** the link response is 410 with code `LINK_INVALID`, the student has no password, and no session is started

### Requirement: R17 Delivery mode and the start-up guard
`teachdash.mail.delivery` SHALL be `smtp` (the default) or `response`. In `response` mode nothing is mailed and the endpoints that issue links (R16, student-enrolment R1 and R12) return the link as before. The application MUST refuse to start with `response` when `APP_BASE_URL` starts with `https://` (case-insensitive) and with any other or a blank value. Scenarios of other requirements without a mode run in `response` mode.

#### Scenario: accounts/R17-S1 Response mode returns the links and mails nothing
- **GIVEN** `response` mode, a logged-in admin, and a logged-in teacher A with a student assigned to them
- **WHEN** the admin creates a teacher, reactivates a deactivated teacher with no password and requests a reset link, teacher A registers a student with a new email and requests a reset link for the assigned student (student-enrolment R1, R12), and the worker runs due jobs
- **THEN** the admin's responses are 201 with `id` and `setPasswordLink`, 200 with `setPasswordLink` and 201 with `link`, teacher A's responses are 201 with `id` and `setPasswordLink` and 201 with `link`, none has `mailedTo`, and no mail is sent and no `mail.send` job exists

#### Scenario: accounts/R17-S2 The default mode is smtp
- **GIVEN** a configuration with no `teachdash.mail.delivery` value
- **WHEN** the delivery properties are bound
- **THEN** the mode is `smtp`

#### Scenario: accounts/R17-S3 Response mode with an https base URL stops start-up
- **GIVEN** `teachdash.mail.delivery=response`
- **WHEN** the application starts with `APP_BASE_URL` "https://teachdash.example" and, in turn, " HTTPS://teachdash.example"
- **THEN** both starts fail with a message that names `teachdash.mail.delivery` and `APP_BASE_URL`

#### Scenario: accounts/R17-S4 Allowed combinations start
- **GIVEN** no other problem in the configuration
- **WHEN** the application starts with `response` and "http://localhost:5173", and with `smtp` and "https://teachdash.example"
- **THEN** both starts succeed

#### Scenario: accounts/R17-S5 An unknown or blank mode stops start-up
- **GIVEN** `teachdash.mail.delivery` set in turn to "mail" and to a blank value
- **WHEN** the application starts with each
- **THEN** the start fails

#### Scenario: accounts/R17-S6 The teacher's student endpoints return the link in every mode
- **GIVEN** `smtp` mode and a logged-in teacher
- **WHEN** the teacher registers a student with a new email and requests a reset link for that student (student-enrolment R1, R12), and the worker runs due jobs
- **THEN** the responses are 201 with exactly `id` and `mailedTo` and 202 with exactly `mailedTo`, neither has a link, and one set-password mail and one reset-password mail are sent to the student's address
