## ADDED Requirements

### Requirement: R29 A set-password link can be checked without using it
`POST /api/password-links/check` with `{token}` (a string of at most 64 characters) SHALL be public (CSRF token required) and answer 204 when the token belongs to a usable set-password or reset link (R7). An unknown, used, replaced, expired or deactivated-account link MUST get 410 `LINK_INVALID` with an identical body; a blank or too long token gets 400 `VALIDATION_FAILED`. The check SHALL NOT use the link, return account data, or put the token in a URL or log; it ignores any session.

#### Scenario: accounts/R29-S1 A usable link gets 204 and stays usable
- **GIVEN** an unused set-password link issued 1 day ago, and a client with a CSRF token and no session
- **WHEN** the client checks the link twice, and its holder then sets the password "new-password-1"
- **THEN** both checks are 204 with an empty body, the use is 200, and the account logs in with "new-password-1"

#### Scenario: accounts/R29-S2 An unknown token gets 410
- **GIVEN** a client with a CSRF token and no session
- **WHEN** the client checks a token that was never issued
- **THEN** the response is 410 with code `LINK_INVALID` and a body without any link or account data

#### Scenario: accounts/R29-S3 Used, replaced and expired links get the same 410
- **GIVEN** a link that was used, an older link replaced by a newer link of the same issuer, and a link issued 8 days ago
- **WHEN** the client checks each of the three, and the newer link of the replaced one
- **THEN** the first three responses are 410 with code `LINK_INVALID` and a body identical to the answer for an unknown token, and the newer link gets 204

#### Scenario: accounts/R29-S4 A link of a deactivated account gets the same 410
- **GIVEN** an admin created a teacher and got a set-password link, and then deactivated the teacher
- **WHEN** the client checks the link, and then uses it to set a password
- **THEN** the check is 410 with code `LINK_INVALID` and a body identical to the answer for an unknown token, and the use is 401 with code `ACCOUNT_DEACTIVATED` (R7)

#### Scenario: accounts/R29-S5 A blank or too long token is rejected
- **GIVEN** a client with a CSRF token
- **WHEN** the client checks an empty token, a blank token and a token of 65 characters
- **THEN** every response is 400 with code `VALIDATION_FAILED`

#### Scenario: accounts/R29-S6 A request without a CSRF token is rejected
- **GIVEN** an unused set-password link
- **WHEN** a client sends the check without the CSRF token, and then with it
- **THEN** the first response is 403 and the second is 204

#### Scenario: accounts/R29-S7 A caller with a session gets the same answer
- **GIVEN** a logged-in teacher, an unused set-password link, and an expired link
- **WHEN** the teacher checks each link
- **THEN** the unused link gets 204 and the expired link gets 410 with code `LINK_INVALID`, the same as for a client without a session

#### Scenario: accounts/R29-S8 The token is not logged
- **GIVEN** an unused set-password link
- **WHEN** a client checks the link and an unknown token
- **THEN** neither the link's token nor the unknown token appears in the application log or in the `toString` of the request

### Requirement: R30 The link check is rate limited per client IP
The link check SHALL be limited per client IP key as in R14, before CSRF and validation, to a configurable number of requests per window (`teachdash.rate-limit.password-link-check`; default 120 per 10 minutes). A request over the limit MUST get 429 `RATE_LIMITED` with a `Retry-After` header in seconds. Rejected requests count. When the key store is full, a request from a new key MUST get 429, as for the join preview. Other IP keys and other endpoints SHALL NOT be affected.

#### Scenario: accounts/R30-S1 Request over the limit is rejected
- **GIVEN** a link check limit of 2 requests per 10 minutes, and an unused set-password link
- **WHEN** a client from one IP checks an unknown token twice, and then the link
- **THEN** the first two responses are 410, the third is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600, and the link still sets the password

#### Scenario: accounts/R30-S2 Limit is per IP and per endpoint
- **GIVEN** a link check limit of 2 requests per 10 minutes, an unused set-password link, and a client from IP 1 that has used up the limit
- **WHEN** a client from IP 2 checks the link, and the client from IP 1 logs in as an existing teacher
- **THEN** the check from IP 2 is 204, and the login from IP 1 is 200

#### Scenario: accounts/R30-S3 A request from a new key is rejected when the key store is full
- **GIVEN** the shared `teachdash.rate-limit.max-keys` set to 1, and a client from IP 1 that has made one check
- **WHEN** a client from IP 2 checks an unused set-password link, and the client from IP 1 checks it again
- **THEN** the check from IP 2 is 429 with code `RATE_LIMITED`, and the check from IP 1 is counted and answered 204

## MODIFIED Requirements

### Requirement: R4 Role-based access
An endpoint SHALL require a session, except login (R2), set-password-by-link (R7), link check (R29), join preview and join (student-enrolment R9), `/actuator/health` and any endpoint its own requirement makes public.
Admin endpoints SHALL be allowed only for admins; later capabilities do the same for teachers and students.
A POST, PUT, PATCH or DELETE without a valid CSRF token MUST get 403. Login,
set-password-by-link and a visitor's join SHALL replace the CSRF token and return the new
one.

#### Scenario: accounts/R4-S1 No session is rejected
- **WHEN** a request without a session calls the current-user endpoint
- **THEN** the response is 401

#### Scenario: accounts/R4-S2 Teacher cannot call admin endpoints
- **GIVEN** a logged-in teacher
- **WHEN** the teacher calls the admin endpoint that lists teachers
- **THEN** the response is 403

#### Scenario: accounts/R4-S3 Student cannot call admin endpoints
- **GIVEN** a logged-in student
- **WHEN** the student calls the admin endpoint that lists teachers
- **THEN** the response is 403

#### Scenario: accounts/R4-S4 Request without CSRF token is rejected
- **GIVEN** a logged-in teacher
- **WHEN** the teacher changes their profile without sending the CSRF token, and then sends the same request with the token
- **THEN** the first response is 403 and leaves the profile unchanged, and the second response is 200

#### Scenario: accounts/R4-S5 Non-admins cannot call admin endpoints that change data
- **GIVEN** a logged-in teacher, a logged-in student, the admin account and another teacher
- **WHEN** the teacher and the student each call every admin endpoint that changes data: create a teacher, deactivate and reactivate the other teacher, issue a reset link for the admin
- **THEN** every response is 403, no account is created or changed, and no link is issued

#### Scenario: accounts/R4-S6 Anonymous response sets the CSRF cookie
- **WHEN** a client with no cookies calls the current-user endpoint
- **THEN** the response is 401 and sets a non-empty `XSRF-TOKEN` cookie

#### Scenario: accounts/R4-S7 Login response carries a new CSRF token
- **GIVEN** a client with a CSRF cookie and an active account
- **WHEN** the client logs in, and then sends a state-changing request with the token from the login response
- **THEN** the login response sets a new non-empty `XSRF-TOKEN` cookie with `SameSite=Lax`, different from the old one, and the next request is not rejected for CSRF

#### Scenario: accounts/R4-S8 A failure in the session check returns a coded error
- **GIVEN** a request with a session
- **WHEN** the database fails during the session check
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no internal details in the body

#### Scenario: accounts/R4-S9 The coded error survives a failure saving the session
- **GIVEN** a request with a session
- **WHEN** the database fails during the session check, and saving the session then fails too
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no internal details in the body

#### Scenario: accounts/R4-S10 A failure loading the session returns a coded error
- **GIVEN** a request with a session cookie
- **WHEN** the database fails while the session is loaded
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no internal details in the body

#### Scenario: accounts/R4-S11 The coded error replaces a large response
- **GIVEN** a logged-in admin and a teacher list too large for the response buffer
- **WHEN** the admin requests the list and saving the session fails
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no internal details in the body
