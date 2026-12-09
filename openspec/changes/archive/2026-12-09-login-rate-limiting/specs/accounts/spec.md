## ADDED Requirements

### Requirement: R14 Login is rate limited per client IP
`POST /api/auth/login` SHALL be limited per client IP to a configurable number of attempts
per configurable window (defaults: 30 per 10 minutes). Every attempt counts, whatever its
response, including attempts rejected by the limit. An attempt over the limit MUST get
429 with code `RATE_LIMITED` and a `Retry-After` header in whole seconds until the window
ends, before any password check, and start no session. The IP limit runs before CSRF and request validation, so an attempt over the limit gets 429 even without a CSRF token or with an invalid body. Requests from other IPs and to
other endpoints SHALL NOT be affected.

#### Scenario: accounts/R14-S1 Attempt over the limit is rejected
- **GIVEN** a login IP limit of 2 attempts per 10 minutes and an active teacher with a password
- **WHEN** a client from one IP logs in twice with a wrong password, and then with the correct password
- **THEN** the first two responses are 401 with code `INVALID_CREDENTIALS`, the third is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600, and no session is started

#### Scenario: accounts/R14-S2 Successful logins count too
- **GIVEN** a login IP limit of 2 attempts per 10 minutes and an active teacher with a password
- **WHEN** a client from one IP logs in successfully twice and then a third time
- **THEN** the first two responses are 200 and the third is 429 with code `RATE_LIMITED`

#### Scenario: accounts/R14-S3 Limit is per IP and per endpoint
- **GIVEN** a login IP limit of 2 attempts per 10 minutes, an active teacher with a password, and a client from IP 1 that has used up the limit
- **WHEN** a client from IP 2 logs in with the correct password, the client from IP 1 requests the join-link preview, and then the client from IP 1 logs in with the correct password
- **THEN** the login from IP 2 is 200, the preview from IP 1 is not 429, and the login from IP 1 is 429 with code `RATE_LIMITED`

#### Scenario: accounts/R14-S4 Limit resets after the window
- **GIVEN** a login IP limit of 2 attempts per 10 minutes, an active teacher with a password, and a client that has used up the limit
- **WHEN** the client logs in with the correct password before the window ends, then 10 minutes pass and the client logs in with the correct password again
- **THEN** the first response is 429 with code `RATE_LIMITED` and the second is 200

#### Scenario: accounts/R14-S5 A limited attempt runs no password check
- **GIVEN** a login IP limit of 2 attempts per 10 minutes, an active teacher with a password, and a client that has used up the limit
- **WHEN** the client logs in with the teacher's email and the correct password
- **THEN** the response is 429 with code `RATE_LIMITED` and no password hash check runs

#### Scenario: accounts/R14-S6 A limited attempt without a CSRF token still gets 429
- **GIVEN** a login IP limit of 2 attempts per 10 minutes and a client that has used up the limit
- **WHEN** the client sends a login request without a CSRF token
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600

### Requirement: R15 Failed logins are limited per email
`POST /api/auth/login` SHALL count failed logins per normalised email (stripped,
lower-cased with `Locale.ROOT`), from any IP. After the IP limit, CSRF and request
validation (a request rejected there is not counted for the email), a login for an email
at the limit (defaults: 10 per 15 minutes) MUST get 429 `RATE_LIMITED` with `Retry-After`
in seconds, even with the correct password and even for a deactivated account, with no
password check and no count; concurrent in-flight attempts MAY exceed the limit by their
number. Only `INVALID_CREDENTIALS` counts; success resets; `ACCOUNT_DEACTIVATED` does
neither. The 429 has the same status, code and `Retry-After` header for any email. When
the in-memory store is full, a failure of a new email is not counted (the IP limit still
applies). When both limits are hit, the IP 429 and its `Retry-After` are returned.

#### Scenario: accounts/R15-S1 Failures lock the email, from any IP
- **GIVEN** a login email limit of 2 failures per 15 minutes, a high IP limit, and two active teachers with passwords
- **WHEN** a client from IP 1 logs in twice with the first teacher's email and a wrong password, and then a client from IP 2 logs in with that email and the correct password, and with the second teacher's email and the correct password
- **THEN** the first two responses are 401 with code `INVALID_CREDENTIALS`, the third is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 900, and the fourth is 200

#### Scenario: accounts/R15-S2 An unregistered email gets the same 429
- **GIVEN** a login email limit of 2 failures per 15 minutes, a high IP limit, and an active teacher with a password
- **WHEN** a client logs in three times with the teacher's email and a wrong password, and three times with an email that has no account
- **THEN** the third response for each email is 429 with code `RATE_LIMITED`, with the same status, code and a `Retry-After` header between 1 and 900

#### Scenario: accounts/R15-S3 A successful login resets the email counter
- **GIVEN** a login email limit of 3 failures per 15 minutes, a high IP limit, and an active teacher with a password
- **WHEN** someone logs in twice with a wrong password, then with the correct password, then twice more with a wrong password, and then with the correct password, and then three more times with a wrong password and once with the correct password
- **THEN** the responses are 401, 401, 200, 401, 401 and 200, and then 401, 401, 401 and 429

#### Scenario: accounts/R15-S4 A limited attempt does not extend the lock
- **GIVEN** a login email limit of 2 failures per 15 minutes, a high IP limit, an active teacher with a password, and two failed logins at the start of the window
- **WHEN** a login with the correct password is sent after 10 minutes, and another one after 15 minutes
- **THEN** the first is 429 with code `RATE_LIMITED` and a `Retry-After` header between 250 and 300, and the second is 200

#### Scenario: accounts/R15-S5 A limited attempt runs no password check
- **GIVEN** a login email limit of 2 failures per 15 minutes, a high IP limit, an active teacher with a password, and two failed logins
- **WHEN** someone logs in with the teacher's email and the correct password
- **THEN** the response is 429 with code `RATE_LIMITED` and no password hash check runs

#### Scenario: accounts/R15-S6 The email key ignores case and surrounding spaces
- **GIVEN** a login email limit of 2 failures per 15 minutes, a high IP limit, and an active teacher "anna@example.com" with a password
- **WHEN** someone logs in with a wrong password as "Anna@Example.com", then as " anna@example.com ", and then as "ANNA@example.com" with the correct password
- **THEN** the first two responses are 401 and the third is 429 with code `RATE_LIMITED`

#### Scenario: accounts/R15-S7 A deactivated account's correct password neither counts nor resets
- **GIVEN** a login email limit of 2 failures per 15 minutes, a high IP limit, and a deactivated teacher with a password
- **WHEN** someone logs in with a wrong password, then three times with the correct password, then with a wrong password twice more
- **THEN** the responses are 401 `INVALID_CREDENTIALS`, three times 401 `ACCOUNT_DEACTIVATED`, then 401 `INVALID_CREDENTIALS` and 429 `RATE_LIMITED`

#### Scenario: accounts/R15-S8 A locked email gets 429 even for a deactivated account
- **GIVEN** a login email limit of 2 failures per 15 minutes, a high IP limit, and a deactivated teacher with a password who has two failed logins
- **WHEN** someone logs in with the teacher's email and the correct password
- **THEN** the response is 429 with code `RATE_LIMITED`, not `ACCOUNT_DEACTIVATED`

#### Scenario: accounts/R15-S9 A full store does not record a new email
- **GIVEN** a login email limit of 2 failures per 15 minutes, `teachdash.rate-limit.max-keys` of 1, a login IP limit of 4 attempts per 10 minutes, an active teacher with a password, and one failed login from the same IP for another email that fills the store
- **WHEN** a client logs in three times with the teacher's email and a wrong password, and then once more
- **THEN** the first three responses are 401 with code `INVALID_CREDENTIALS` (the failures are not counted for the email) and the fourth is 429 with code `RATE_LIMITED` from the IP limit

## MODIFIED Requirements

### Requirement: R2 Login with email and password
The system SHALL sign in an active account with a matching email and password and
start a session. Email matching MUST be case-insensitive. A failed login MUST return
401 with code `INVALID_CREDENTIALS`, whether the email has no account, the password is
wrong, or the account has no password, and whether or not the account is active. The only
exception is a deactivated account given its correct password, which gets
`ACCOUNT_DEACTIVATED`. A login rejected by the login rate limits gets 429 `RATE_LIMITED` instead (R14, R15).
A password over 72 bytes is a wrong password, however it is encoded. A JSON string field containing a NUL character
MUST be rejected with 400 `VALIDATION_FAILED` on every endpoint.

#### Scenario: accounts/R2-S1 Valid credentials start a session
- **GIVEN** an active teacher account
- **WHEN** the teacher logs in with the correct email and password
- **THEN** the response is 200 and the current-user endpoint returns the teacher's id, name, email, role and time zone

#### Scenario: accounts/R2-S2 Wrong password is rejected
- **GIVEN** an active teacher account
- **WHEN** someone logs in with the teacher's email and a wrong password
- **THEN** the response is 401 with code `INVALID_CREDENTIALS` and no session is started

#### Scenario: accounts/R2-S3 Unknown email is reported
- **WHEN** someone logs in with an email that has no account
- **THEN** the response is 401 with code `INVALID_CREDENTIALS`

#### Scenario: accounts/R2-S4 Email is case-insensitive
- **GIVEN** an account with email "anna@example.com"
- **WHEN** the user logs in with "Anna@Example.COM" and the correct password
- **THEN** the response is 200

#### Scenario: accounts/R2-S5 Deactivated account cannot log in
- **GIVEN** a deactivated teacher account
- **WHEN** the teacher logs in with the correct email and password
- **THEN** the response is 401 with code `ACCOUNT_DEACTIVATED`

#### Scenario: accounts/R2-S6 NUL character in input is rejected
- **WHEN** someone logs in with an email containing a NUL character
- **THEN** the response is 400 with code `VALIDATION_FAILED`

#### Scenario: accounts/R2-S7 Deactivated account with no password
- **GIVEN** a deactivated teacher who never set a password
- **WHEN** someone logs in with the teacher's email and any password
- **THEN** the response is 401 with code `INVALID_CREDENTIALS`

#### Scenario: accounts/R2-S8 An over-long password is a wrong password
- **GIVEN** an active teacher
- **WHEN** someone logs in with the teacher's email and a password of 73 ASCII characters
- **THEN** the response is 401 with code `INVALID_CREDENTIALS`

#### Scenario: accounts/R2-S9 Active account with no password
- **GIVEN** an active teacher who has not set a password
- **WHEN** someone logs in with the teacher's email and any password
- **THEN** the response is 401 with code `INVALID_CREDENTIALS`

#### Scenario: accounts/R2-S10 Deactivated account with a wrong password
- **GIVEN** a deactivated teacher account with a password
- **WHEN** someone logs in with the teacher's email and a wrong password
- **THEN** the response is 401 with code `INVALID_CREDENTIALS`

### Requirement: R10 Login timing does not reveal accounts
Response time MUST NOT reveal whether an email has an account or whether the account has
a password. Every login request that passes validation SHALL run exactly one password hash
check, at the cost used for new passwords, even when there is no stored hash to check,
except a request rejected by the login rate limits (R14, R15), which runs no hash check.

#### Scenario: accounts/R10-S1 A login with no real hash to check still runs one hash check
- **GIVEN** an active teacher with a password, an active teacher with no password and a deactivated teacher with no password
- **WHEN** someone logs in with an email that has no account, with each no-password teacher's email and any password, and with the first teacher's email and a password of 73 ASCII characters
- **THEN** each login runs exactly one password hash check, at the cost used for new passwords
