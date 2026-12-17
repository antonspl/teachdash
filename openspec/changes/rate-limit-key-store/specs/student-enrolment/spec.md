## MODIFIED Requirements

### Requirement: R11 Join endpoints are rate limited
The join-link preview and join endpoints SHALL be limited per client IP key (accounts R14), each with its own limit per window; over it: 429 `RATE_LIMITED` with `Retry-After`, changing nothing. Rejected requests count. A new key that finds the key store full drops expired windows first, then below-limit ones (lowest count, then oldest start), never one at or over its limit; if none can be dropped, it gets 429 with `Retry-After`.

#### Scenario: student-enrolment/R11-S1 Request over the limit is rejected
- **GIVEN** a join limit of 2 requests per 10 minutes, and teacher A with a join link
- **WHEN** a client from one IP joins through the link with an unknown token twice, and then with a new email
- **THEN** the first two responses are 410, the third is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600, and no account is created

#### Scenario: student-enrolment/R11-S2 Limit is per IP and per endpoint
- **GIVEN** a join limit of 2 and a preview limit of 2 requests per 10 minutes, teacher A with a join link, and a client from IP 1 that has used up the join limit
- **WHEN** a client from IP 2 joins through the link with a new email, and the client from IP 1 requests the preview and logs in as an existing teacher
- **THEN** the join from IP 2 is 201, the preview from IP 1 is 200, and the login from IP 1 is 200

#### Scenario: student-enrolment/R11-S3 Limit resets after the window
- **GIVEN** a preview limit of 2 requests per 10 minutes, teacher A with a join link, and a client that has used up the preview limit
- **WHEN** 10 minutes pass and the client requests the preview again
- **THEN** the response is 200

#### Scenario: student-enrolment/R11-S4 Encoded path is limited too
- **GIVEN** a join limit of 2 requests per 10 minutes, teacher A with a join link, and a client from one IP that has used up the join limit
- **WHEN** the client joins through the link with a new email, sending the request to the join path with one letter percent-encoded (`/api/join-links/joi%6E`)
- **THEN** the response is 429 with code `RATE_LIMITED`, and no account is created

#### Scenario: student-enrolment/R11-S5 An IPv6 client is limited by its /64 prefix
- **GIVEN** a join limit of 2 requests per 10 minutes, and teacher A with a join link
- **WHEN** a client joins through the link with an unknown token twice from one IPv6 address, then from another address in the same /64, and then from an address in a different /64
- **THEN** the first two responses are 410, the third is 429 with code `RATE_LIMITED`, and the fourth is 410

#### Scenario: student-enrolment/R11-S6 A full key store drops a below-limit key for a new key and keeps the key at its limit blocked
- **GIVEN** `max-keys` set to 2, a preview limit of 2 requests per 10 minutes, teacher A with a join link, a client from IP 1 that has made two previews (at its limit), and a client from IP 2 that has made one
- **WHEN** a client from IP 3 requests the preview, and the client from IP 1 requests it again
- **THEN** the preview from IP 3 is 200, and the preview from IP 1 is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600

#### Scenario: student-enrolment/R11-S7 The key with the lowest count is dropped first and the other keeps its count
- **GIVEN** `max-keys` set to 2, a preview limit of 3 requests per 10 minutes, teacher A with a join link, a client from IP 1 that has made two previews, and then a client from IP 2 that has made one
- **WHEN** a client from IP 3 requests the preview, and then the client from IP 1 requests it twice
- **THEN** the preview from IP 3 is 200, the first preview from IP 1 is 200, and the second is 429 with code `RATE_LIMITED`

#### Scenario: student-enrolment/R11-S8 Expired windows are dropped before any below-limit window
- **GIVEN** `max-keys` set to 2, a preview limit of 3 requests per 10 minutes, teacher A with a join link, a client from IP 1 that has made two previews, and 5 minutes later a client from IP 2 that has made one
- **WHEN** 6 more minutes pass (the window of IP 1 has ended, the window of IP 2 has not), a client from IP 3 requests the preview, and then the client from IP 2 requests it three times
- **THEN** the preview from IP 3 is 200, the first two previews from IP 2 are 200, and the third is 429 with code `RATE_LIMITED`

#### Scenario: student-enrolment/R11-S9 A join from a new key is rejected when the key store is full and every window is at its limit
- **GIVEN** `max-keys` set to 2, a join limit of 2 requests per 10 minutes, teacher A with a join link, and clients from IP 1 and IP 2 that have each joined twice with an unknown token
- **WHEN** a client from IP 3 joins through the link with a new email, and the clients from IP 1 and IP 2 join again
- **THEN** the join from IP 3 is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600, no account is created, and the joins from IP 1 and IP 2 are 429
