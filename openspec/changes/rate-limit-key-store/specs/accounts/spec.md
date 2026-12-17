## MODIFIED Requirements

### Requirement: R30 The link check is rate limited per client IP
The link check SHALL be limited per client IP key as in R14, before CSRF and validation, to `teachdash.rate-limit.password-link-check` (default 120 per 10 minutes); over it: 429 `RATE_LIMITED` with `Retry-After`. Rejected requests count. A new key that finds the key store full drops expired windows first, then below-limit ones (lowest count, then oldest start), never one at or over its limit; if none can be dropped, it gets 429 with `Retry-After`.

#### Scenario: accounts/R30-S1 Request over the limit is rejected
- **GIVEN** a link check limit of 2 requests per 10 minutes, and an unused set-password link
- **WHEN** a client from one IP checks an unknown token twice, and then the link
- **THEN** the first two responses are 410, the third is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600, and the link still sets the password

#### Scenario: accounts/R30-S2 Limit is per IP and per endpoint
- **GIVEN** a link check limit of 2 requests per 10 minutes, an unused set-password link, and a client from IP 1 that has used up the limit
- **WHEN** a client from IP 2 checks the link, and the client from IP 1 logs in as an existing teacher
- **THEN** the check from IP 2 is 204, and the login from IP 1 is 200

#### Scenario: accounts/R30-S3 A request from a new key is rejected when the key store is full
- **GIVEN** the shared `teachdash.rate-limit.max-keys` set to 1, a link check limit of 2 requests per 10 minutes, an unused set-password link, and a client from IP 1 that has made two checks
- **WHEN** a client from IP 2 checks the link, and the client from IP 1 checks it again
- **THEN** the check from IP 2 is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600, and the check from IP 1 is 429 with code `RATE_LIMITED`

#### Scenario: accounts/R30-S4 A full key store drops a below-limit key for a new key and keeps the key at its limit blocked
- **GIVEN** `max-keys` set to 2, a link check limit of 2 requests per 10 minutes, an unused set-password link, a client from IP 1 that has made two checks (at its limit), and a client from IP 2 that has made one
- **WHEN** a client from IP 3 checks the link, and the client from IP 1 checks it again
- **THEN** the check from IP 3 is 204, and the check from IP 1 is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600

#### Scenario: accounts/R30-S5 Other keys flooding a full key store do not reset a key at its limit
- **GIVEN** `max-keys` set to 2, a link check limit of 2 requests per 10 minutes, an unused set-password link, and a client from IP 1 that has made two checks and been rejected once, with `Retry-After` A
- **WHEN** clients from 20 other IPs check the link once each, and then the client from IP 1 checks it again
- **THEN** each of the 20 checks is 204, and the check from IP 1 is 429 with code `RATE_LIMITED` and a `Retry-After` header that is at most A
