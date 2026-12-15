## ADDED Requirements

### Requirement: R26 A failure Spring wraps or answers itself returns the coded 500
A failure that reaches the servlet filter as a `ServletException`, and a failed write of a
response body before the response is committed, SHALL be answered with status 500, code
`INTERNAL_ERROR` and no `detail` or internal details. Every 500 built by the API exception
handler or `LastResortErrorFilter` carries that code; other 5xx statuses keep their
status-name code. Error pages answered through `/error` are not covered.

#### Scenario: accounts/R26-S1 A wrapped failure returns the coded error
- **GIVEN** an endpoint whose exception handler fails itself, so the servlet wraps the failure in a `ServletException`
- **WHEN** a client calls the endpoint
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no internal details in the body

#### Scenario: accounts/R26-S2 A failed response write returns the coded error
- **GIVEN** a logged-in admin, a teacher list over 16 KB, and a database that fails the first session save of the request and succeeds on the retry
- **WHEN** the admin requests the list
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no internal details in the body, and no `detail` property

### Requirement: R27 The session check runs after the CSRF check
The session check SHALL run after the CSRF check. Its 500 response MUST carry the
security headers, and a POST, PUT, PATCH or DELETE without a valid CSRF token MUST be
refused with 403 `CSRF_INVALID` before any user lookup.

#### Scenario: accounts/R27-S1 The session check's 500 carries the security headers
- **GIVEN** a GET request with a session
- **WHEN** the user lookup fails during the session check
- **THEN** the response is 500 with code `INTERNAL_ERROR` and carries the security headers (`X-Content-Type-Options` and `X-Frame-Options`)

#### Scenario: accounts/R27-S2 A cross-site POST without a CSRF token costs no user lookup
- **GIVEN** a logged-in teacher
- **WHEN** a POST with the teacher's session cookie and no CSRF token is sent to an endpoint that changes data
- **THEN** the response is 403 with code `CSRF_INVALID` and the user table was not read for it

### Requirement: R28 A new password has at least 8 code points
A new password SHALL have at least 8 Unicode code points and at most 72 UTF-8 bytes. This
applies wherever a user sets a new password: through a link, in the profile, or when
joining through a join link. A shorter password MUST be rejected with 400
`VALIDATION_FAILED` and field code `TOO_SHORT`.

#### Scenario: accounts/R28-S1 Four emoji are too short
- **GIVEN** an unused set-password link
- **WHEN** its holder sets a password of 4 emoji (8 UTF-16 units, 4 code points)
- **THEN** the response is 400 with code `VALIDATION_FAILED` and field code `TOO_SHORT` for the password, and the link can still be used with a valid password

#### Scenario: accounts/R28-S2 Seven code points of multi-byte characters are too short
- **GIVEN** a logged-in teacher with the password "old-password-1"
- **WHEN** the teacher changes the password to 7 emoji (14 UTF-16 units, 7 code points)
- **THEN** the response is 400 with code `VALIDATION_FAILED` and field code `TOO_SHORT`, and the old password still works

#### Scenario: accounts/R28-S3 Eight code points of multi-byte characters are accepted
- **GIVEN** a logged-in teacher with the password "old-password-1"
- **WHEN** the teacher changes the password to 8 Cyrillic letters (16 bytes)
- **THEN** the response is 200 and the teacher logs in with the new password

#### Scenario: accounts/R28-S4 A short emoji password on a join link is refused
- **GIVEN** a valid student join link
- **WHEN** a visitor joins with a password of 4 emoji (8 UTF-16 units, 4 code points)
- **THEN** the response is 400 with code `VALIDATION_FAILED` and field code `TOO_SHORT` for the password, and no account is created
