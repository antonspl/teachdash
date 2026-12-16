## ADDED Requirements

### Requirement: R16 Admin-issued links are mailed in smtp mode
In `smtp` mode (R17), creating a teacher, reactivating one with no password and an admin's reset link for any account SHALL mail the link to the account's address in `en` or `ru` (mail R3), queued in the transaction of the link. The response SHALL carry `mailedTo` and no link. A throttled mail answers 429 `RATE_LIMITED`, an address mail refuses 422 `EMAIL_NOT_DELIVERABLE` after the older checks; both store nothing. Only an admin may call these. A new reset link recovers a failed mail job.

#### Scenario: accounts/R16-S1 Creating a teacher mails a set-password link and returns no link
- **GIVEN** `smtp` mode, a logged-in admin and a new address "anna.r16s1@example.com"
- **WHEN** the admin creates a teacher with that email and the native language "en", the worker runs due jobs, and the mailed link is used to set the password "new-password-1"
- **THEN** the response is 201 with exactly the properties `id` and `mailedTo` ("anna.r16s1@example.com"), one mail goes to that address with an English text and a link that starts with `APP_BASE_URL` followed by `/set-password#token=`, the password response is 200 and the teacher logs in with "new-password-1"

#### Scenario: accounts/R16-S2 A Russian-speaking teacher gets the Russian text
- **GIVEN** `smtp` mode and a logged-in admin
- **WHEN** the admin creates a teacher with the native language "ru" and the worker runs due jobs
- **THEN** the mail's subject and body are in Russian and carry a set-password link

#### Scenario: accounts/R16-S3 Reactivating a teacher with no password mails a set-password link
- **GIVEN** `smtp` mode, a logged-in admin and a deactivated teacher who never set a password
- **WHEN** the admin reactivates the teacher, the worker runs due jobs, and the mailed link is used to set a password
- **THEN** the reactivation is 200 with exactly the property `mailedTo` (the teacher's address), one set-password mail is sent to it, and the link sets the password

#### Scenario: accounts/R16-S4 Reactivating a teacher who has a password mails nothing
- **GIVEN** `smtp` mode, a logged-in admin and a deactivated teacher with a password
- **WHEN** the admin reactivates the teacher and the worker runs due jobs
- **THEN** the response is 204 with no body, no mail is sent, and no `mail.send` job exists for the teacher's address

#### Scenario: accounts/R16-S5 A reset link is mailed and not returned
- **GIVEN** `smtp` mode, a logged-in admin and a teacher with a password
- **WHEN** the admin requests a reset link for the teacher, the worker runs due jobs, and the mailed link is used to set the password "reset-password-1"
- **THEN** the response is 202 with exactly the property `mailedTo` (the teacher's address), one reset-password mail is sent to it with a link that starts with `APP_BASE_URL` followed by `/set-password#token=`, and the teacher logs in with "reset-password-1" and not with the old password

#### Scenario: accounts/R16-S6 The reset mail follows the account's language
- **GIVEN** `smtp` mode, a logged-in admin, a student whose native language is "ru", and a second admin account (which has no native language)
- **WHEN** the admin requests a reset link for the student and for the second admin, and the worker runs due jobs
- **THEN** both responses are 202 with `mailedTo`, the student's mail is in Russian and the second admin's mail is in English

#### Scenario: accounts/R16-S7 Resending voids the older link
- **GIVEN** `smtp` mode, a logged-in admin and a teacher with a password
- **WHEN** the admin requests a reset link for the teacher twice and the worker runs due jobs
- **THEN** two mails are sent to the teacher, the link of the first mail gets 410 with code `LINK_INVALID`, and the link of the second mail sets a password

#### Scenario: accounts/R16-S8 A refused reset queues no mail
- **GIVEN** `smtp` mode, a logged-in admin, a deactivated teacher with a password, a second admin account and an id with no account
- **WHEN** the admin requests a reset link for the deactivated teacher, for the admin's own account and for the unknown id, and the worker runs due jobs
- **THEN** the responses are 409 `TARGET_ACCOUNT_DEACTIVATED`, 409 `OWN_ACCOUNT` and 404 `NOT_FOUND`, no mail is sent, and no `mail.send` job exists for these addresses

#### Scenario: accounts/R16-S9 A throttled address cannot get a new teacher
- **GIVEN** `smtp` mode, a logged-in admin and an address that has already used its 5 mails of the hour (mail R3)
- **WHEN** the admin creates a teacher with that email
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` header, no account is created, and no mail is sent

#### Scenario: accounts/R16-S10 A throttled address cannot reactivate a teacher
- **GIVEN** `smtp` mode, a logged-in admin and a deactivated teacher who never set a password, whose address has already used its 5 mails of the hour
- **WHEN** the admin reactivates the teacher
- **THEN** the response is 429 with code `RATE_LIMITED`, the teacher is still deactivated, no link is stored, and no mail is sent

#### Scenario: accounts/R16-S11 A throttled address keeps its older link
- **GIVEN** `smtp` mode, a logged-in admin, a teacher with an unused reset link, and the teacher's address has already used its 5 mails of the hour
- **WHEN** the admin requests a reset link for the teacher
- **THEN** the response is 429 with code `RATE_LIMITED`, no new link is stored, the older link still sets the password, and no mail is sent

#### Scenario: accounts/R16-S12 Mail not configured leaves a failed job and no visible link
- **GIVEN** `smtp` mode with `MAIL_HOST` blank (`@TestPropertySource`) and a logged-in admin
- **WHEN** the admin creates a teacher and the worker runs due jobs
- **THEN** the response is 201 with `id` and `mailedTo` and no link, the teacher exists, the job is `failed` with `last_error` `MailNotConfiguredException` and its payload erased, and no mail is sent

#### Scenario: accounts/R16-S15 A new reset link recovers a failed mail
- **GIVEN** `smtp` mode with `MAIL_HOST` blank (`@TestPropertySource`), a logged-in admin and a teacher created by the admin, whose set-password job ended `failed`
- **WHEN** the admin requests a reset link for the teacher and the worker runs due jobs
- **THEN** the response is 202 with `mailedTo` and no link, a second `mail.send` job exists for the teacher's address, and the older set-password link is void

#### Scenario: accounts/R16-S16 An address the mail queue cannot take stores nothing
- **GIVEN** `smtp` mode, a logged-in admin, a create request with the email `"a,b"@example.com`, a deactivated teacher who never set a password with the email `"c,d"@example.com`, and a teacher with a password and an older link with the email `"e,f"@example.com`
- **WHEN** the admin creates a teacher with that email, reactivates the first account and requests a reset link for the second
- **THEN** all three responses are 422 with code `EMAIL_NOT_DELIVERABLE`, no account is created, the first teacher is still deactivated with no link stored, the second keeps its older link and no link is stored, and no `mail.send` job exists

#### Scenario: accounts/R16-S13 Teachers and students cannot call the three endpoints
- **GIVEN** `smtp` mode, a logged-in teacher and a logged-in student
- **WHEN** each calls `POST /api/admin/teachers`, `POST /api/admin/teachers/{id}/reactivate` and `POST /api/admin/users/{id}/reset-link`
- **THEN** all six responses are 403, nothing changes and no mail is sent

#### Scenario: accounts/R16-S14 Without a session the three endpoints answer 401
- **GIVEN** `smtp` mode and no session
- **WHEN** a client calls the three endpoints
- **THEN** all three responses are 401 and no mail is sent

### Requirement: R17 Delivery mode and the start-up guard
`teachdash.mail.delivery` SHALL be `smtp` (the default) or `response`. In `response` mode nothing is mailed and the three endpoints return the link as before; the teacher's own student endpoints (`/api/teachers/...`) return the link in every mode. The application MUST refuse to start with `response` when `APP_BASE_URL` starts with `https://` (case-insensitive) and with any other or a blank value. Scenarios of other requirements without a mode run in `response` mode.

#### Scenario: accounts/R17-S1 Response mode returns the links and mails nothing
- **GIVEN** `response` mode and a logged-in admin
- **WHEN** the admin creates a teacher, reactivates a deactivated teacher with no password and requests a reset link, and the worker runs due jobs
- **THEN** the responses are 201 with `id` and `setPasswordLink`, 200 with `setPasswordLink` and 201 with `link`, none has `mailedTo`, and no mail is sent and no `mail.send` job exists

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
- **WHEN** the teacher registers a student with a new email and requests a reset link for that student
- **THEN** the responses are 201 with `setPasswordLink` and 201 with `link`, and no mail is sent

## MODIFIED Requirements

### Requirement: R5 Admin creates teacher accounts
An admin SHALL create a teacher account with name, email, time zone and a required native language from the language list (languages R1), checked together with the other fields (R5-S4 to R5-S6; a JSON type error stops at the first field). The account has no password yet. In `response` mode (R17) the response SHALL contain a single-use set-password link and no language; in `smtp` mode the link is mailed (R16). Emails MUST be unique across all accounts, case-insensitive.

#### Scenario: accounts/R5-S1 Admin creates a teacher
- **GIVEN** a logged-in admin
- **WHEN** the admin creates a teacher with a new email and the native language " pl ", and then lists teachers
- **THEN** the response is 201 with the teacher's id and a set-password link that starts with the configured base URL (`APP_BASE_URL`) and carries the token in the URL fragment, and has no `nativeLanguage` property, the teacher's list item has `nativeLanguage` "pl", and a login before the password is set gets 401 with code `INVALID_CREDENTIALS`

#### Scenario: accounts/R5-S2 Duplicate email is rejected
- **GIVEN** an account with email "anna@example.com"
- **WHEN** the admin creates a teacher with email "ANNA@example.com"
- **THEN** the response is 409 and no account is created

#### Scenario: accounts/R5-S3 Link from teacher creation sets the password
- **GIVEN** a logged-in admin
- **WHEN** the admin creates a teacher and the returned set-password link is used to set the password "new-password-1"
- **THEN** the creation returns 201, setting the password returns 200, and the teacher logs in with "new-password-1"

#### Scenario: accounts/R5-S4 Creation needs a listed native language
- **GIVEN** a logged-in admin
- **WHEN** the admin creates teachers with the name "Anna", a new email, the time zone "Europe/Berlin" and, in turn: no native language; `null`; ""; "  "; "xx"; "SR"; "srp"
- **THEN** the responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "nativeLanguage", code: "REQUIRED"}]` for the first four and `[{field: "nativeLanguage", code: "INVALID_FORMAT"}]` for the others, no body contains "xx" or "srp", and no account is created

#### Scenario: accounts/R5-S5 All failing fields are reported together
- **GIVEN** a logged-in admin
- **WHEN** the admin creates a teacher with a blank name, a new email, the time zone "Europe/Berlin" and the native language "xx"
- **THEN** the response is 400 with `errors` exactly `[{field: "name", code: "REQUIRED"}, {field: "nativeLanguage", code: "INVALID_FORMAT"}]`

#### Scenario: accounts/R5-S6 A wrong JSON type is reported
- **GIVEN** a logged-in admin
- **WHEN** the admin creates teachers with the name "Anna", a new email, the time zone "Europe/Berlin" and, in turn, the native language `["sr"]`, `{"code": "sr"}`, `5` and `true`
- **THEN** all four responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "nativeLanguage", code: "INVALID_TYPE"}]`, and no account is created

### Requirement: R6 Admin deactivates and reactivates teachers
An admin SHALL be able to deactivate and reactivate a teacher account. Deactivation
MUST end the teacher's sessions: every request re-checks that the account is active.
Deactivation also releases the teacher's students (student-enrolment R7).
The teacher list SHALL show whether each teacher is active. An id that is not a teacher
MUST get 404 and change nothing. Reactivating a teacher with no password SHALL issue a
new set-password link: returned in `response` mode (R17), else mailed (R16).

#### Scenario: accounts/R6-S1 Deactivation ends sessions and blocks login
- **GIVEN** a logged-in teacher
- **WHEN** the admin deactivates the teacher
- **THEN** the teacher's existing session gets 401 and a new login gets 401 with code `ACCOUNT_DEACTIVATED`

#### Scenario: accounts/R6-S2 Reactivated teacher can log in
- **GIVEN** a deactivated teacher
- **WHEN** the admin reactivates the teacher
- **THEN** the teacher can log in with their password

#### Scenario: accounts/R6-S3 Only teachers can be deactivated
- **GIVEN** a logged-in admin and a student account
- **WHEN** the admin tries to deactivate their own account and the student's account
- **THEN** both responses are 404, both accounts stay active, and the admin's session still works

#### Scenario: accounts/R6-S4 Every request re-checks that the account is active
- **GIVEN** a logged-in teacher whose session still exists
- **WHEN** the account becomes inactive in the database without the session being touched
- **THEN** the teacher's next request gets 401

#### Scenario: accounts/R6-S5 Teacher list shows who is active
- **GIVEN** a logged-in admin, an active teacher and a deactivated teacher
- **WHEN** the admin lists teachers
- **THEN** each list item has an `active` field with the right value

#### Scenario: accounts/R6-S6 Reactivation does not revive an old session
- **GIVEN** a logged-in teacher
- **WHEN** the admin deactivates and then reactivates the teacher
- **THEN** the teacher's old session gets 401 and a new login returns 200

#### Scenario: accounts/R6-S7 Reactivating a teacher with no password returns a new link
- **GIVEN** a logged-in admin and a deactivated teacher who never set a password
- **WHEN** the admin reactivates the teacher, and the returned link is used to set a password
- **THEN** reactivation returns 200 with a set-password link that starts with the configured base URL, and the link sets the password

#### Scenario: accounts/R6-S8 Reactivating an active teacher keeps their link
- **GIVEN** a logged-in admin and an active teacher with an unused set-password link
- **WHEN** the admin reactivates the teacher
- **THEN** the response is 204 and the existing link still sets the password

### Requirement: R8 Admin issues password reset links
An admin SHALL be able to issue a reset link for any active account except their own. A deactivated account MUST get 409 `TARGET_ACCOUNT_DEACTIVATED`, the admin's own 409 `OWN_ACCOUNT`, an unknown id 404 `NOT_FOUND`; none stores or voids a link. A new link SHALL void every older unused link of the account (R7). The link is returned in `response` mode (R17), else mailed (R16). A reset MUST end the old password and other sessions; a session of an older session version MUST NOT work.

#### Scenario: accounts/R8-S1 Admin issues a reset link
- **GIVEN** a logged-in admin and a teacher account
- **WHEN** the admin requests a reset link for the teacher
- **THEN** the response is 201 with a link that starts with the configured base URL (`APP_BASE_URL`) and carries the token in the URL fragment

#### Scenario: accounts/R8-S2 Reset replaces the old password and ends sessions
- **GIVEN** a logged-in student and a reset link issued for them
- **WHEN** the link is used to set a new password
- **THEN** the old password gets 401 on login, the student's earlier session gets 401, and the session started by the link stays valid

#### Scenario: accounts/R8-S3 A session from an older session version is rejected
- **GIVEN** a logged-in teacher whose session still exists
- **WHEN** the account's session version is raised in the database without the session being touched
- **THEN** the teacher's next request gets 401

#### Scenario: accounts/R8-S4 Reset link for a deactivated account is rejected
- **GIVEN** a logged-in admin and a deactivated teacher with a password and an unused link
- **WHEN** the admin requests a reset link for the teacher
- **THEN** the response is 409 with code `TARGET_ACCOUNT_DEACTIVATED` (the account acted on is deactivated; `ACCOUNT_DEACTIVATED`, R2 and R7, names only the caller's own account), the teacher's existing link is still unused, and no other link is stored for the teacher

#### Scenario: accounts/R8-S5 Reset link for the admin's own account is rejected
- **GIVEN** a logged-in admin with an unused reset link for their own account, and a second admin account
- **WHEN** the admin requests a reset link for their own account and then for the second admin's account
- **THEN** the first response is 409 with code `OWN_ACCOUNT`, the admin's existing link is still unused, and no other link is stored for the admin; the second response is 201 with a link

#### Scenario: accounts/R8-S6 Admin's reset voids a teacher's link
- **GIVEN** a logged-in admin and a student with a password, assigned to teacher A, with an unused reset link issued by teacher A
- **WHEN** the admin requests a reset link for the student, the teacher's link is then used to set the password "teacher-password-1", and the admin's link to set the password "admin-password-1"
- **THEN** the admin's request returns 201, the teacher's link response is 410 with code `LINK_INVALID`, the admin's link response is 200, and the student logs in with "admin-password-1"

#### Scenario: accounts/R8-S7 Reset link for an unknown id is rejected
- **GIVEN** a logged-in admin and an id with no account
- **WHEN** the admin requests a reset link for that id
- **THEN** the response is 404 with code `NOT_FOUND` and no link is stored

#### Scenario: accounts/R8-S8 Reset link for a deactivated teacher with no password is rejected
- **GIVEN** a logged-in admin and a deactivated teacher who never set a password
- **WHEN** the admin requests a reset link for the teacher
- **THEN** the response is 409 with code `TARGET_ACCOUNT_DEACTIVATED` and no link is stored
