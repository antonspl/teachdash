## MODIFIED Requirements

### Requirement: R6 One error for every invalid link, teachers only, and a shared rate limit
Both previews SHALL answer every invalid link, and a lesson not in the link, with one identical 404 `NOT_FOUND`, invalid input with 400, and other callers with 401 or 403 (R6-S3). They share one per-IP budget with both copies (R14 key); over it: 429 `RATE_LIMITED` with `Retry-After`. A new key that finds the key store full drops expired windows first, then below-limit ones (lowest count, then oldest start), never one at or over its limit; if none can be dropped, it gets 429 with `Retry-After`.

#### Scenario: content-sharing/R6-S1 Every invalid link gives the identical 404 on both endpoints
- **GIVEN** teacher A with a course link C0 (then regenerated to C1, so C0 is old), a lesson link L1 (then disabled), a course link C2 of teacher D who is then deactivated, a valid course link C3 whose lesson "Greetings" is used for the lesson endpoint, and a logged-in teacher B
- **WHEN** teacher B previews the tokens of C0, L1, C2, a random 43-character token and a 64-character token not stored, and opens "Greetings" through each of them
- **THEN** all ten responses are 404 with code `NOT_FOUND`, no `errors` property, bodies equal apart from `instance`, no `ETag`, and none contains a title, a teacher name or a language

#### Scenario: content-sharing/R6-S2 An invalid token or lesson id is a 400
- **GIVEN** a logged-in teacher B and a valid course link of teacher A
- **WHEN** teacher B posts the preview with a token that is empty, blank, missing, and 65 characters long, and posts the lesson endpoint with a valid token and no `lessonId`, and with a valid token and the `lessonId` "not-a-uuid"
- **THEN** all six responses are 400 with code `VALIDATION_FAILED` and an `errors` property naming the field, and none contains content of the link

#### Scenario: content-sharing/R6-S3 Only active teachers open a link, and a missing CSRF token is rejected
- **GIVEN** a valid course link of teacher A with a lesson, a logged-in admin, a logged-in student of teacher A, a logged-in teacher D who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher D and the client each post both endpoints with the valid token, and teacher B posts both without a CSRF token
- **THEN** the admin's and the student's four responses are 403 with code `FORBIDDEN`, teacher D's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's two are 403 with code `CSRF_INVALID`, and none contains content of the link

#### Scenario: content-sharing/R6-S4 A request over the limit is rejected, and both endpoints share one budget
- **GIVEN** a preview limit of 3 requests per 10 minutes, a valid course link of teacher A with a lesson, and a logged-in teacher B on one IP
- **WHEN** teacher B posts the preview twice with an unknown token, opens the lesson with the valid token once (third request), and then posts the preview with the valid token
- **THEN** the first three responses are 404, 404 and 200, the fourth is 429 with code `RATE_LIMITED`, a `Retry-After` header between 1 and 600 and no content of the link

#### Scenario: content-sharing/R6-S5 The limit is per IP and resets after the window
- **GIVEN** a preview limit of 3 requests per 10 minutes, a valid link of teacher A, and teacher B who has used up the limit with 3 requests from IP 1
- **WHEN** teacher C requests the preview from IP 2, teacher B requests the lesson endpoint from IP 1 and the join preview from IP 1, and then 10 minutes pass and teacher B requests the preview from IP 1
- **THEN** teacher C's response is 200, teacher B's lesson request is 429 with code `RATE_LIMITED`, the join preview is not 429, and the last response is 200

#### Scenario: content-sharing/R6-S6 A full key store drops a below-limit key for a new key, and the key at its limit stays blocked on every share path
- **GIVEN** `max-keys` set to 2, a preview limit of 2 requests per 10 minutes, a valid course link of teacher A with a lesson, teacher B who has made two requests (a preview and a lesson preview) from IP 1, and teacher C who has made one preview from IP 2
- **WHEN** teacher D requests the preview from IP 3, and teacher B requests the preview, the lesson preview, a lesson copy and a course copy from IP 1
- **THEN** teacher D's response is 200, and teacher B's four responses are 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600

#### Scenario: content-sharing/R6-S7 With equal counts the oldest window is dropped
- **GIVEN** `max-keys` set to 2, a preview limit of 2 requests per 10 minutes, a valid course link of teacher A, a request from IP 1, and a minute later a request from IP 2 (both counts are 1)
- **WHEN** a request from IP 3, and then two requests from IP 2
- **THEN** the request from IP 3 is 200, the first request from IP 2 is 200, and the second is 429 with code `RATE_LIMITED`

#### Scenario: content-sharing/R6-S8 A request from a new key is rejected when the key store is full and every window is at its limit
- **GIVEN** `max-keys` set to 2, a preview limit of 2 requests per 10 minutes, a valid course link of teacher A, and clients from IP 1 and IP 2 that have each made two requests
- **WHEN** a client from IP 3 requests the preview, and the clients from IP 1 and IP 2 request it again
- **THEN** the request from IP 3 is 429 with code `RATE_LIMITED` and a `Retry-After` header between 1 and 600, and the requests from IP 1 and IP 2 are 429
