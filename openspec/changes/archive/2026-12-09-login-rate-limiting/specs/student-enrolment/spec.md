## MODIFIED Requirements

### Requirement: R11 Join endpoints are rate limited
The join-link preview and join endpoints SHALL be limited per client IP key (accounts R14: the full address for IPv4, the /64 prefix for IPv6), each with its own
configurable number of requests per configurable window. A request over the limit MUST get
429 with code `RATE_LIMITED` and a `Retry-After` header in seconds, and change nothing.
Requests from other IPs and to other endpoints SHALL NOT be affected. Rejected requests
count towards the limit, whatever their response.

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
