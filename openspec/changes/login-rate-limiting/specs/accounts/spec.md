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
- **WHEN** a client from IP 2 logs in with the correct password, and the client from IP 1 requests the join-link preview
- **THEN** the login from IP 2 is 200 and the preview from IP 1 is not 429

#### Scenario: accounts/R14-S4 Limit resets after the window
- **GIVEN** a login IP limit of 2 attempts per 10 minutes, an active teacher with a password, and a client that has used up the limit
- **WHEN** 10 minutes pass and the client logs in with the correct password
- **THEN** the response is 200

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
- **WHEN** someone logs in twice with a wrong password, then with the correct password, then twice more with a wrong password, and then with the correct password
- **THEN** the responses are 401, 401, 200, 401, 401 and 200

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
