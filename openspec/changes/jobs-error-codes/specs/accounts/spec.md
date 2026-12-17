# Spec Delta

## MODIFIED Requirements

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
- **THEN** the response is 201 with `id` and `mailedTo` and no link, the teacher exists, the job is `failed` with `last_error` `MAIL_NOT_CONFIGURED` and its payload erased, and no mail is sent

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
