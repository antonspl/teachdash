## MODIFIED Requirements

### Requirement: R1 Teacher registers a new student
A teacher SHALL register a student by name, email and time zone. A new email, or that of a student with no teacher and no password, gives a passwordless student assigned to the teacher. The 201 carries the link in `response` mode, and `id` and `mailedTo` in `smtp` mode (accounts R17), where it is mailed in the student's language (R13). Any other existing email MUST return 409 and change nothing. Throttled mail (mail R3) answers 429 and a refused address 422; nothing is stored.

#### Scenario: student-enrolment/R1-S1 New email creates and assigns a student
- **GIVEN** a logged-in teacher
- **WHEN** the teacher registers a student with a new email and the returned set-password link is used to set the password "new-password-1"
- **THEN** the response to registering is 201 with the student's id and a set-password link that starts with the configured base URL (`APP_BASE_URL`) and carries the token in the URL fragment, the student appears in the teacher's student list, and the student logs in with "new-password-1" and has the role student

#### Scenario: student-enrolment/R1-S2 Existing student is not assigned
- **GIVEN** a student without a password, assigned to teacher B, with an unused set-password link
- **WHEN** teacher A registers a student with that email and a different name and time zone
- **THEN** the response is 409 with code `STUDENT_EXISTS`, the student is not in teacher A's list, the student is still in teacher B's list, the student's name and time zone are unchanged, and the unused link still sets the password

#### Scenario: student-enrolment/R1-S3 Email of a teacher or admin is rejected
- **GIVEN** a teacher account with email "t@example.com" and an admin account with email "a@example.com"
- **WHEN** another teacher registers a student with each of these emails
- **THEN** both responses are 409 with code `EMAIL_TAKEN`, and nothing is assigned

#### Scenario: student-enrolment/R1-S4 Already assigned student is rejected
- **GIVEN** a student assigned to teacher A
- **WHEN** teacher A registers a student with that email again
- **THEN** the response is 409 with code `ALREADY_ENROLLED` and there is still exactly one assignment between them

#### Scenario: student-enrolment/R1-S5 Email case is ignored
- **GIVEN** a student with email "student@example.com", assigned to teacher B
- **WHEN** teacher A registers a student with email "STUDENT@example.com"
- **THEN** the response is 409 with code `STUDENT_EXISTS`, the student is not in teacher A's list, and no account is created

#### Scenario: student-enrolment/R1-S6 Invalid input is rejected
- **GIVEN** a logged-in teacher
- **WHEN** the teacher registers a student with a blank name, then with an invalid email, then with an unknown time zone
- **THEN** each response is 400 with code `VALIDATION_FAILED`, and no account is created

#### Scenario: student-enrolment/R1-S7 Email with invisible characters is rejected
- **GIVEN** a logged-in teacher and a student account with email "nina@example.com" and no teacher
- **WHEN** the teacher registers a student with email "nina @example.com", then with email " @example.com"
- **THEN** each response is 400 with code `VALIDATION_FAILED`, no account is created, and the student is not in the teacher's list

#### Scenario: student-enrolment/R1-S8 Field limits apply
- **GIVEN** a logged-in teacher
- **WHEN** the teacher registers a student with a name of 201 characters, an email of 321 characters, a blank email, a blank time zone, no time zone, and a name of only " "
- **THEN** each response is 400 with code `VALIDATION_FAILED`, and no account is created

#### Scenario: student-enrolment/R1-S9 Surrounding whitespace is ignored
- **GIVEN** a logged-in teacher A and a student with email "nina@example.com", assigned to teacher B
- **WHEN** teacher A registers a student with a 199-character name followed by two spaces and email " anna@example.com ", then with email " nina@example.com "
- **THEN** the first response is 201 and the account stores the name and email without the whitespace, and the second response is 409 with code `STUDENT_EXISTS`

#### Scenario: student-enrolment/R1-S10 Submitted values are stored
- **GIVEN** a logged-in teacher
- **WHEN** the teacher registers a student with name "Анна", email "anna@example.com" and time zone "Europe/Moscow"
- **THEN** the student's details return that name, email and time zone

#### Scenario: student-enrolment/R1-S11 Request without a CSRF token is rejected
- **GIVEN** a logged-in teacher
- **WHEN** the teacher registers a student without a CSRF token
- **THEN** the response is 403 with code `CSRF_INVALID`, and no account is created

#### Scenario: student-enrolment/R1-S12 Failed registration leaves nothing behind
- **GIVEN** a logged-in teacher and a failure while the set-password link is issued
- **WHEN** the teacher registers a student with a new email
- **THEN** the response is 500, and neither an account nor an assignment is created

#### Scenario: student-enrolment/R1-S13 Parallel requests create one account
- **GIVEN** two logged-in teachers
- **WHEN** both send several parallel requests to register the same new email
- **THEN** exactly one response is 201, all others are 409, and there is exactly one account, one assignment and one unused link

#### Scenario: student-enrolment/R1-S14 Student with no teacher and a password is not assigned
- **GIVEN** a student with no teacher, with email "anna@example.com", name "Анна", time zone "Europe/Moscow", the password "old-password-1" and an unused reset link issued by an admin
- **WHEN** teacher A registers a student with email " ANNA@example.com ", name "Anna" and time zone "Europe/Berlin"
- **THEN** the response is 409 with code `STUDENT_EXISTS` and no link, there is still exactly one account with that email, the student is not in teacher A's list, teacher A's request for the student's details returns 404, the student has no teacher, name "Анна" and time zone "Europe/Moscow", the student logs in with "old-password-1", and the admin's link then sets the password "admin-password-1"

#### Scenario: student-enrolment/R1-S15 Registering a student with no teacher and no password assigns them with a new link
- **GIVEN** a student without a password and with email "nina@example.com", assigned to teacher B, with an unused set-password link
- **WHEN** teacher B removes the student, teacher A then registers a student with email "Nina@Example.com", and the link returned to teacher A is used to set the password "new-password-1"
- **THEN** the response to registering is 201 with the student's id and a set-password link, there is still exactly one account with that email, the student is in teacher A's list, and the student logs in with "new-password-1"

#### Scenario: student-enrolment/R1-S16 Parallel requests assign a student with no teacher once
- **GIVEN** a student without a password and with no teacher, and two logged-in teachers
- **WHEN** both teachers send several parallel requests to register that student's email
- **THEN** exactly one response is 201, the other responses to the winning teacher are 409 with code `ALREADY_ENROLLED`, the responses to the other teacher are 409 with code `STUDENT_EXISTS`, and the student has exactly one assignment and one unused link

#### Scenario: student-enrolment/R1-S17 Failed assignment leaves nothing behind
- **GIVEN** a logged-in teacher, a student without a password and with no teacher, and a failure while the set-password link is issued
- **WHEN** the teacher registers a student with that email
- **THEN** the response is 500, and the student is not in the teacher's list

#### Scenario: student-enrolment/R1-S18 New link keeps an admin's unused link until one is used
- **GIVEN** a student without a password and with no teacher, with an unused reset link issued by an admin
- **WHEN** teacher A registers a student with that email, the admin's link is then used to set the password "admin-password-1", and the link returned to teacher A to set the password "new-password-1"
- **THEN** the response to registering is 201 with a set-password link, the admin's link response is 200, the teacher's link response is 410 with code `LINK_INVALID`, and the student logs in with "admin-password-1"

#### Scenario: student-enrolment/R1-S19 In smtp mode a new student gets the set-password link by mail only
- **GIVEN** `smtp` mode and a logged-in teacher
- **WHEN** the teacher registers a student with a new email "anna.r1s19@example.com", the worker runs due jobs, and the mailed link is used to set the password "new-password-1"
- **THEN** the response is 201 with exactly the properties `id` and `mailedTo` ("anna.r1s19@example.com"), one mail goes to that address with an English text and a link that starts with `APP_BASE_URL` followed by `/set-password#token=`, the password response is 200, the student is in the teacher's list, and the student logs in with "new-password-1"

#### Scenario: student-enrolment/R1-S20 In smtp mode a student with no teacher and no password is assigned and mailed a new link
- **GIVEN** `smtp` mode, a logged-in teacher A, and a student without a password, with no teacher, with the stored email "nina.r1s20@example.com" and the time zone "Europe/Moscow"
- **WHEN** teacher A registers a student with email "Nina.R1S20@Example.com", a different name and the time zone "Europe/Berlin", the worker runs due jobs, and the mailed link is used to set the password "new-password-1"
- **THEN** the response is 201 with exactly the properties `id` and `mailedTo` ("nina.r1s20@example.com", as stored), one mail goes to that address with an English text and a link that starts with `APP_BASE_URL` followed by `/set-password#token=`, there is still exactly one account with that email, the student keeps their name and time zone, the student is in teacher A's list, and the student logs in with "new-password-1"

#### Scenario: student-enrolment/R1-S21 In smtp mode the mailed link keeps an admin's unused link until one is used
- **GIVEN** `smtp` mode, a student without a password and with no teacher, with an unused reset link issued by an admin, and a logged-in teacher A
- **WHEN** teacher A registers a student with that email, the worker runs due jobs, the admin's link is used to set the password "admin-password-1", and the mailed link to set the password "new-password-1"
- **THEN** the response is 201 with `mailedTo`, the admin's link response is 200, the mailed link's response is 410 with code `LINK_INVALID`, and the student logs in with "admin-password-1"

#### Scenario: student-enrolment/R1-S22 A Russian-speaking student gets the Russian text
- **GIVEN** `smtp` mode and a logged-in teacher
- **WHEN** the teacher registers a student with the native language "ru" and a new email, then registers a student with the native language "en" and another new email, and the worker runs due jobs
- **THEN** both responses are 201 with `mailedTo`, the first mail's subject and body are in Russian and carry a set-password link, and the second mail is in English

#### Scenario: student-enrolment/R1-S23 Registering answers 409 with the same code and order in smtp mode and sends no mail
- **GIVEN** `smtp` mode, a logged-in teacher A, a teacher account and an admin account, a student assigned to teacher A, a student assigned to teacher B, and a student with no teacher and a password
- **WHEN** teacher A registers a student with each of these five emails in turn and the worker runs due jobs
- **THEN** the responses are 409 with codes `EMAIL_TAKEN` (twice), `ALREADY_ENROLLED`, `STUDENT_EXISTS` (twice), no response carries `mailedTo` or a link, nothing is assigned or created, and no mail is sent

#### Scenario: student-enrolment/R1-S24 A throttled address cannot be registered or assigned
- **GIVEN** `smtp` mode, a logged-in teacher A, an address that has already used its 5 mails of the hour (mail R3), and a student without a password and with no teacher, with an unused set-password link issued by an admin, whose address has also used its 5 mails
- **WHEN** teacher A registers a student with the first address and then with the student's address
- **THEN** both responses are 429 with code `RATE_LIMITED` and a `Retry-After` header, no account is created for the first address, the second student is not in teacher A's list and has no assignment, no new link is stored, the admin's link still sets the password, and no mail is sent

#### Scenario: student-enrolment/R1-S25 An address the mail queue cannot take stores nothing
- **GIVEN** `smtp` mode, a logged-in teacher A, and a student without a password and with no teacher, with the email `"c,d"@example.com`
- **WHEN** teacher A registers a student with the email `"a,b"@example.com`, then with `"c,d"@example.com`
- **THEN** both responses are 422 with code `EMAIL_NOT_DELIVERABLE`, no account is created for the first address, the second student is not in teacher A's list and has no assignment and no new link, and no `mail.send` job exists

#### Scenario: student-enrolment/R1-S26 A failure after the mail is queued rolls everything back
- **GIVEN** `smtp` mode, a logged-in teacher and a failure after the mail for the set-password link is queued
- **WHEN** the teacher registers a student with a new email and the worker runs due jobs
- **THEN** the response is 500, neither an account nor an assignment is created, no `mail.send` job exists for that address, and no mail is sent

#### Scenario: student-enrolment/R1-S27 Admins and students cannot register in smtp mode
- **GIVEN** `smtp` mode, a logged-in admin and a logged-in student
- **WHEN** each registers a student with a new email through the teacher endpoint and the worker runs due jobs
- **THEN** both responses are 403, no account is created, and no mail is sent

#### Scenario: student-enrolment/R1-S28 A deactivated teacher cannot register in smtp mode
- **GIVEN** `smtp` mode, a teacher with a session who is then deactivated, and a student without a password and with no teacher
- **WHEN** the teacher registers a student with a new email and then with the student's email, and the worker runs due jobs
- **THEN** both responses are 401 with code `UNAUTHENTICATED`, no account is created, the student is not assigned and has no new link, and no mail is sent

### Requirement: R4 Teacher removes their student
A teacher SHALL be able to remove a student assigned to them. Removal deletes the assignment and keeps the student's account, which then has no teacher. It MUST also invalidate the student's unused link if this teacher issued it, whether a set-password link (R1) or a reset link (R12); a link an admin issued stays usable. Removal is atomic: if it fails, the assignment and the links stay as they were. An id that is not a student assigned to the teacher MUST return 404, as in R2.

#### Scenario: student-enrolment/R4-S1 Removed student disappears from the lists
- **GIVEN** a student with a password, assigned to teacher A
- **WHEN** teacher A removes the student
- **THEN** the response is 204, the student is not in teacher A's list, teacher A is not in the student's list of teachers, and the student can still log in

#### Scenario: student-enrolment/R4-S3 Removal keeps the account and invalidates the unused link
- **GIVEN** a student without a password, assigned to teacher A, with an unused set-password link issued by teacher A, and a logged-in admin
- **WHEN** teacher A removes the student, the link is then used to set the password "new-password-1", and the admin looks up the student's email
- **THEN** the removal response is 204, the link response is 410 with code `LINK_INVALID`, logging in with "new-password-1" returns 401, and the lookup response is 200

#### Scenario: student-enrolment/R4-S4 Another teacher's student is not found
- **GIVEN** a student without a password, assigned to teacher B, with an unused set-password link issued by teacher B
- **WHEN** teacher A removes that student, and then an id with no account
- **THEN** both responses are 404 with code `NOT_FOUND`, the student is still in teacher B's list, and the link still sets the password

#### Scenario: student-enrolment/R4-S5 Removing twice is not found
- **GIVEN** a student assigned to teacher A
- **WHEN** teacher A removes the student twice
- **THEN** the first response is 204 and the second is 404 with code `NOT_FOUND`

#### Scenario: student-enrolment/R4-S6 Malformed id is not found
- **GIVEN** a logged-in teacher
- **WHEN** the teacher removes the id "not-a-uuid"
- **THEN** the response is 404 with code `NOT_FOUND`

#### Scenario: student-enrolment/R4-S7 Removed student can join another teacher
- **GIVEN** a student with a password and a session, assigned to teacher A, and teacher B with a session and a join link
- **WHEN** teacher A removes the student, teacher B registers a student with that email, the student then joins through teacher B's link, and teacher A then registers a student with that email
- **THEN** the removal response is 204, teacher B's registration response is 409 with code `STUDENT_EXISTS`, the join response is 200, teacher A's response is 409 with code `STUDENT_EXISTS`, the student is in teacher B's list and not in teacher A's, teacher B's request for the student's details returns 200 and teacher A's returns 404, and teacher B is the only entry in the student's list of teachers

#### Scenario: student-enrolment/R4-S8 Students and admins cannot remove
- **GIVEN** a student assigned to teacher A, a logged-in student and a logged-in admin
- **WHEN** the logged-in student and the admin each remove that student through the teacher endpoint
- **THEN** both responses are 403, and the student is still in teacher A's list

#### Scenario: student-enrolment/R4-S9 Removing requires a session
- **GIVEN** a student assigned to teacher A and a client with a valid CSRF token and no session
- **WHEN** the client removes that student
- **THEN** the response is 401 with code `UNAUTHENTICATED`, and the student is still in teacher A's list

#### Scenario: student-enrolment/R4-S10 Request without a CSRF token is rejected
- **GIVEN** a student assigned to teacher A
- **WHEN** teacher A removes the student without a CSRF token
- **THEN** the response is 403 with code `CSRF_INVALID`, and the student is still in teacher A's list

#### Scenario: student-enrolment/R4-S11 Teacher's other students stay
- **GIVEN** teacher A with students S1 and S2
- **WHEN** teacher A removes S1
- **THEN** the response is 204, and teacher A's list contains S2 only

#### Scenario: student-enrolment/R4-S13 Removal keeps an admin's reset link
- **GIVEN** a student with a password, assigned to teacher A, with an unused reset link issued by an admin
- **WHEN** teacher A removes the student and the link is then used to set the password "new-password-1"
- **THEN** the removal response is 204, the link response is 200, and the student logs in with "new-password-1"

#### Scenario: student-enrolment/R4-S14 Removed student can join the same teacher again
- **GIVEN** a student with a password and a session, assigned to teacher A, and teacher A's join link
- **WHEN** teacher A removes the student and then registers a student with that email, and the student then joins through teacher A's link
- **THEN** the removal response is 204, the registration response is 409 with code `STUDENT_EXISTS`, the join response is 200, and the student is in teacher A's list

#### Scenario: student-enrolment/R4-S15 Removal invalidates the teacher's reset link
- **GIVEN** a student with the password "old-password-1", assigned to teacher A, with an unused reset link issued by teacher A
- **WHEN** teacher A removes the student and the link is then used to set the password "new-password-1"
- **THEN** the removal response is 204, the link response is 410 with code `LINK_INVALID`, logging in with "new-password-1" returns 401, and the student logs in with "old-password-1"

#### Scenario: student-enrolment/R4-S16 Removal keeps an admin's link that the teacher's newer link did not void
- **GIVEN** a student with a password, assigned to teacher A, with an unused reset link issued by an admin
- **WHEN** teacher A requests a reset link for the student and then removes the student, the teacher's link is then used to set the password "teacher-password-1", and the admin's link to set the password "admin-password-1"
- **THEN** the removal response is 204, the teacher's link response is 410 with code `LINK_INVALID`, the admin's link response is 200, and the student logs in with "admin-password-1"

#### Scenario: student-enrolment/R4-S17 A failed removal changes nothing
- **GIVEN** a student without a password, assigned to teacher A, with an unused set-password link issued by teacher A, and a database trigger that fails the update that voids this student's unused links (`one_time_tokens`) for this student only
- **WHEN** teacher A removes the student and the link is then used to set the password "new-password-1"
- **THEN** the removal response is 500, the student is still in teacher A's list, the link response is 200, and the student logs in with "new-password-1"

### Requirement: R12 Teacher issues password reset links for own students
A teacher SHALL issue a reset link for a student assigned to them, with or without a password, under accounts R7 and R8. In `response` mode the 201 carries it; in `smtp` mode (accounts R17) it is mailed to the stored address in the student's language (R13) and the 202 carries `mailedTo`. Throttled mail (mail R3) answers 429 and a refused address 422 `EMAIL_NOT_DELIVERABLE`; both store and void nothing. A student not assigned to the teacher MUST return 404, as in R2.

#### Scenario: student-enrolment/R12-S1 Teacher issues a reset link for own student
- **GIVEN** a student with the password "old-password-1", assigned to teacher A, and logged in on another client
- **WHEN** teacher A requests a reset link for the student and the link is used to set the password "new-password-1"
- **THEN** the response to the request is 201 with a link that starts with the configured base URL (`APP_BASE_URL`) and carries the token in the URL fragment, the link response is 200, logging in with "old-password-1" returns 401, the student's earlier session gets 401, and the student logs in with "new-password-1"

#### Scenario: student-enrolment/R12-S2 Another teacher's student is not found
- **GIVEN** a student without a password, assigned to teacher B, with an unused set-password link issued by teacher B
- **WHEN** teacher A requests a reset link for that student
- **THEN** the response is 404 with code `NOT_FOUND`, and the set-password link still sets the password

#### Scenario: student-enrolment/R12-S3 Ids that are not own students are not found
- **GIVEN** a logged-in teacher A, teacher B with an unused link, a student with no teacher and an unused link, and an id with no account
- **WHEN** teacher A requests a reset link for teacher B's id, the student's id, the id with no account and the id "not-a-uuid"
- **THEN** each of the four responses is 404 with code `NOT_FOUND`, the existing links of teacher B and the student are still unused, and no other link is stored for either

#### Scenario: student-enrolment/R12-S4 Student without a password gets a working link
- **GIVEN** a student without a password, assigned to teacher A, with an unused set-password link issued by teacher A
- **WHEN** teacher A requests a reset link for the student, the set-password link is then used to set the password "old-link-1", and the reset link to set the password "new-password-1"
- **THEN** the response to the request is 201 with a link, the set-password link response is 410 with code `LINK_INVALID`, and the student logs in with "new-password-1"

#### Scenario: student-enrolment/R12-S5 Teacher's link keeps an admin's unused link until one is used
- **GIVEN** a student with a password, assigned to teacher A, with an unused reset link issued by an admin
- **WHEN** teacher A requests a reset link for the student, the admin's link is then used to set the password "admin-password-1", and the teacher's link to set the password "new-password-1"
- **THEN** the admin's link response is 200, the teacher's link response is 410 with code `LINK_INVALID`, and the student logs in with "admin-password-1"

#### Scenario: student-enrolment/R12-S6 Students and admins cannot issue through the teacher endpoint
- **GIVEN** a student assigned to teacher A, a logged-in student and a logged-in admin
- **WHEN** the logged-in student and the admin each request a reset link for that student through the teacher endpoint
- **THEN** both responses are 403

#### Scenario: student-enrolment/R12-S7 Issuing requires a session
- **GIVEN** a student assigned to teacher A and a client with a valid CSRF token and no session
- **WHEN** the client requests a reset link for that student
- **THEN** the response is 401 with code `UNAUTHENTICATED`

#### Scenario: student-enrolment/R12-S8 Request without a CSRF token is rejected
- **GIVEN** a student with the password "old-password-1", assigned to teacher A
- **WHEN** teacher A requests a reset link for the student without a CSRF token
- **THEN** the response is 403 with code `CSRF_INVALID`, and the student still logs in with "old-password-1"

#### Scenario: student-enrolment/R12-S9 Only the newest link works
- **GIVEN** a student with a password, assigned to teacher A
- **WHEN** teacher A requests a reset link twice, the first link is then used to set the password "first-password-1", and the second to set the password "new-password-1"
- **THEN** both requests return 201, the first link response is 410 with code `LINK_INVALID`, and the student logs in with "new-password-1"

#### Scenario: student-enrolment/R12-S10 In smtp mode the reset link is mailed and not returned
- **GIVEN** `smtp` mode, a student with the password "old-password-1", assigned to teacher A, and logged in on another client
- **WHEN** teacher A requests a reset link for the student, the worker runs due jobs, and the mailed link is used to set the password "new-password-1"
- **THEN** the response is 202 with exactly the property `mailedTo` (the student's address as stored), one reset-password mail goes to that address with an English text and a link that starts with `APP_BASE_URL` followed by `/set-password#token=`, the link response is 200, logging in with "old-password-1" returns 401, the student's earlier session gets 401, and the student logs in with "new-password-1"

#### Scenario: student-enrolment/R12-S11 A Russian-speaking student gets the Russian reset text
- **GIVEN** `smtp` mode and two students assigned to teacher A, with the native languages "ru" and "en"
- **WHEN** teacher A requests a reset link for each and the worker runs due jobs
- **THEN** both responses are 202 with `mailedTo`, the first mail's subject and body are in Russian and carry a link, and the second mail is in English

#### Scenario: student-enrolment/R12-S12 In smtp mode a teacher voids only their own older link
- **GIVEN** `smtp` mode, a student with a password, assigned to teacher A, with an unused reset link issued by an admin
- **WHEN** teacher A requests a reset link twice, the worker runs due jobs, the first mailed link is used to set the password "first-password-1", the admin's link to set the password "admin-password-1", and the second mailed link to set the password "new-password-1"
- **THEN** both requests return 202, two mails are sent, the first link response is 410 with code `LINK_INVALID`, the admin's link response is 200, the second link response is 410 with code `LINK_INVALID`, and the student logs in with "admin-password-1"

#### Scenario: student-enrolment/R12-S13 A throttled address keeps its older link
- **GIVEN** `smtp` mode, a student assigned to teacher A, with an unused reset link issued by teacher A, whose address has already used its 5 mails of the hour (mail R3)
- **WHEN** teacher A requests a reset link for the student
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` header, no new link is stored, the older link still sets the password, and no mail is sent

#### Scenario: student-enrolment/R12-S14 An address the mail queue cannot take stores nothing
- **GIVEN** `smtp` mode, a student assigned to teacher A with the email `"e,f"@example.com`, with an unused reset link issued by teacher A
- **WHEN** teacher A requests a reset link for the student
- **THEN** the response is 422 with code `EMAIL_NOT_DELIVERABLE`, no new link is stored, the older link still sets the password, and no `mail.send` job exists

#### Scenario: student-enrolment/R12-S15 In smtp mode another teacher's student and ids that are not own students are not found
- **GIVEN** `smtp` mode, a logged-in teacher A, a student assigned to teacher B with an unused set-password link issued by teacher B, a student with no teacher and an id with no account
- **WHEN** teacher A requests a reset link for each of the three ids and the id "not-a-uuid", and the worker runs due jobs
- **THEN** all four responses are 404 with code `NOT_FOUND`, the existing links still set the password, no other link is stored, and no mail is sent

#### Scenario: student-enrolment/R12-S16 Admins and students cannot issue through the teacher endpoint in smtp mode
- **GIVEN** `smtp` mode, a student assigned to teacher A, a logged-in student and a logged-in admin
- **WHEN** the logged-in student and the admin each request a reset link for that student through the teacher endpoint and the worker runs due jobs
- **THEN** both responses are 403, no link is stored, and no mail is sent

#### Scenario: student-enrolment/R12-S17 A failure after the mail is queued rolls everything back
- **GIVEN** `smtp` mode, a student assigned to teacher A, with an unused reset link issued by teacher A, and a failure after the mail for the new link is queued
- **WHEN** teacher A requests a reset link for the student and the worker runs due jobs
- **THEN** the response is 500, no new link is stored, the older link still sets the password, no `mail.send` job exists for the student's address, and no mail is sent

#### Scenario: student-enrolment/R12-S18 A deactivated teacher cannot issue a reset link in smtp mode
- **GIVEN** `smtp` mode, a student assigned to a teacher with a session who is then deactivated, with an unused reset link issued by that teacher
- **WHEN** the teacher requests a reset link for the student and the worker runs due jobs
- **THEN** the response is 401 with code `UNAUTHENTICATED`, no new link is stored, the older link still sets the password, and no mail is sent

## ADDED Requirements

### Requirement: R16 Teacher-triggered mail is limited per teacher
In `smtp` mode each call of a teacher that would mail a link (R1 register or assign, R12 reset link) SHALL spend one slot of a budget per teacher, shared by both endpoints and not tied to a student or address. The default is 30 per hour (`teachdash.rate-limit.teacher-mail.max`, `.window`). Over it the call MUST answer 429 `RATE_LIMITED` with `Retry-After` and store, assign and mail nothing. A 404 or 409 spends no slot. `response` mode and other callers are not counted.

#### Scenario: student-enrolment/R16-S1 Registering over the budget is refused
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour and a teacher who has used it
- **WHEN** the teacher registers a student with a new email and the worker runs due jobs
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` between 1 and the window in seconds, no student with that email exists, no assignment and no link are stored, and no mail is queued or sent

#### Scenario: student-enrolment/R16-S2 A reset link over the budget is refused
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, a student assigned to the teacher with an unused reset link issued by the teacher, and a teacher who has used it
- **WHEN** the teacher requests a reset link for the student and the worker runs due jobs
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` between 1 and the window in seconds, no new link is stored, the older link still sets the password, and no mail is queued or sent

#### Scenario: student-enrolment/R16-S3 Both endpoints share one budget
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, and a teacher whose budget is used up by one registration of a first student and one reset link for a second student
- **WHEN** the teacher registers a student with a third address
- **THEN** the response is 429 with code `RATE_LIMITED`, and no student with the third address exists

#### Scenario: student-enrolment/R16-S4 Other callers are not counted
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, teacher A who has used it, a student assigned to teacher A, teacher B and an admin
- **WHEN** teacher B registers a student with a new email, and the admin issues a reset link for A's student through `POST /api/admin/users/{id}/reset-link`
- **THEN** teacher B's response is 201 with `mailedTo` and a mail is sent, and the admin's response is 202 with `mailedTo`

#### Scenario: student-enrolment/R16-S5 Refused calls spend no slot
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour with one slot left, a student already assigned to the teacher, and a student assigned to another teacher
- **WHEN** the teacher registers the already assigned student's email, requests a reset link for the other teacher's student, and then registers a new student
- **THEN** the first response is 409 with code `ALREADY_ENROLLED`, the second is 404 with code `NOT_FOUND`, and the third is 201 with `mailedTo`

#### Scenario: student-enrolment/R16-S6 response mode is not limited
- **GIVEN** `response` mode, a teacher budget of 2 per hour and a teacher
- **WHEN** the teacher makes more register and reset-link calls than the budget allows
- **THEN** every register response is 201 with `setPasswordLink`, every reset-link response is 201 with `link`, and none is 429

#### Scenario: student-enrolment/R16-S7 The refused call logs no address or link
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour and a teacher who has used it
- **WHEN** the teacher registers a student with a new email and the call is refused with 429
- **THEN** no log line written by the call contains the address, a link or the student's id

#### Scenario: student-enrolment/R16-S8 Refusals before the budget check keep their answer
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, a teacher who has used it, a student already assigned to the teacher, and a student of another teacher
- **WHEN** the teacher registers the assigned student's email and requests a reset link for the other teacher's student
- **THEN** the responses are 409 with code `ALREADY_ENROLLED` and 404 with code `NOT_FOUND`, and neither is 429

#### Scenario: student-enrolment/R16-S9 A refused address spends its slot
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour with one slot left, and an address the mail queue refuses
- **WHEN** the teacher registers a student with that address, and then registers a student with a new valid address
- **THEN** the first response is 422 with code `EMAIL_NOT_DELIVERABLE` and nothing is stored, and the second is 429 with code `RATE_LIMITED`

#### Scenario: student-enrolment/R16-S10 Assigning an existing student over the budget is refused
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, a teacher who has used it, and an existing student account with no teacher and no password
- **WHEN** the teacher registers the student's email
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` between 1 and the window in seconds, the student is not assigned to the teacher, no new link is stored, and no mail is queued or sent
