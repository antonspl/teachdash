# content-sharing Specification

## Purpose
Lets a teacher read, create and disable one share link for each own course and lesson. A link is stored hashed, never expires, ends with its owner or target, and can be looked up by its token.

## Requirements

### Requirement: R1 A teacher reads, creates and disables the share link of an own course
`GET`, `POST` and `DELETE` `/api/teacher/courses/{courseId}/share-link` SHALL manage the one share link of the caller's own course. Responses carry `active`, `createdAt` and `link`. GET is 200 with `link` always null. POST creates or replaces the link and is 200 with the full `link` (`<APP_BASE_URL>/share#token=<token>`), shown only then. DELETE is 204, also with no link. A foreign, unknown or malformed id is 404 `NOT_FOUND`. Checks: CSRF and role 403, session 401, then 404; GET needs no CSRF.

#### Scenario: content-sharing/R1-S1 A teacher creates and reads the link of a course, in en and ru
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") and the course "Литература 9 класс" (instruction "ru", no target)
- **WHEN** teacher A reads the link of "English B1", creates it, reads it again, and creates and reads the link of "Литература 9 класс"
- **THEN** the first read is 200 with `active` false, `createdAt` null and `link` null; each create is 200 with `active` true, a `createdAt` and a `link` starting with the base URL and `/share#token=` followed by a 43-character token, and the two tokens differ; each later read is 200 with `active` true, the same `createdAt` and `link` null

#### Scenario: content-sharing/R1-S2 Regenerating gives a new link and revokes the old one at once
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" and its link L1
- **WHEN** teacher A creates the link again (L2), and the lookup by token is run for the tokens of L1 and L2
- **THEN** the create is 200 with a `link` different from L1, the lookup of L1's token finds nothing, the lookup of L2's token finds the course, and the course has exactly one link

#### Scenario: content-sharing/R1-S3 Disabling removes the link, and disabling twice is still 204
- **GIVEN** a logged-in teacher A with the course "English B1" and its link L1, and the course "Maths" with no link
- **WHEN** teacher A disables the link of "English B1", disables it again, disables the link of "Maths", and reads the link of "English B1"
- **THEN** the three disables are 204, the read is 200 with `active` false, `createdAt` null and `link` null, the lookup of L1's token finds nothing, and no row of the course remains

#### Scenario: content-sharing/R1-S4 Another teacher's, unknown and malformed course ids are not found
- **GIVEN** teacher A logged in with the course "English B1", and teacher B's course "Грамматика" with a link
- **WHEN** teacher A reads, creates and disables the link of: (1) "Грамматика", (2) an unknown course id, (3) the course id "not-a-uuid"
- **THEN** all nine responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Грамматика", no link is created for any course of teacher A, and teacher B's link is unchanged and still found by its token

#### Scenario: content-sharing/R1-S5 Only active teachers manage the link, and a missing CSRF token is rejected
- **GIVEN** a course of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each read, create and disable the link of the course, and teacher B creates and disables it without a CSRF token
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's create and disable are 403 with code `CSRF_INVALID`, and no link exists for the course

#### Scenario: content-sharing/R1-S6 Checks run in a fixed order
- **GIVEN** a logged-in admin, a logged-in teacher A who is then deactivated, and a logged-in teacher B
- **WHEN** the admin and teacher A each create the link of the course "not-a-uuid", and teacher B reads and creates it
- **THEN** the admin's response is 403 with code `FORBIDDEN` and teacher A's is 401 with code `UNAUTHENTICATED`, and teacher B's two responses are 404 with code `NOT_FOUND`, none is a different code

### Requirement: R2 A teacher reads, creates and disables the share link of an own lesson
`GET`, `POST` and `DELETE` `/api/teacher/courses/{courseId}/lessons/{lessonId}/share-link` SHALL behave as R1 for the one share link of a lesson of the caller's own course: the same response properties, the same 200 and 204 results, the full link shown only by POST. A foreign, unknown, malformed or misplaced course or lesson id gives 404 `NOT_FOUND` naming no resource and changes nothing. Checks: as R1.

#### Scenario: content-sharing/R2-S1 A teacher creates and reads the link of a lesson, in en and ru
- **GIVEN** a logged-in teacher A with the course "English B1" with the lesson "Greetings", and the course "Литература 9 класс" with the lesson "Басни Крылова"
- **WHEN** teacher A reads the link of "Greetings", creates it, reads it again, and creates and reads the link of "Басни Крылова"
- **THEN** the first read is 200 with `active` false, `createdAt` null and `link` null; each create is 200 with `active` true, a `createdAt` and a `link` of the form `<base URL>/share#token=<43-character token>`, and the two tokens differ; each later read is 200 with `active` true, the same `createdAt` and `link` null

#### Scenario: content-sharing/R2-S2 Regenerating gives a new link and revokes the old one at once
- **GIVEN** a logged-in teacher A with the lesson "Басни Крылова" and its link L1
- **WHEN** teacher A creates the link again (L2), and the lookup by token is run for the tokens of L1 and L2
- **THEN** the create is 200 with a `link` different from L1, the lookup of L1's token finds nothing, the lookup of L2's token finds the lesson, and the lesson has exactly one link

#### Scenario: content-sharing/R2-S3 Disabling removes the link, and disabling twice is still 204
- **GIVEN** a logged-in teacher A with the lessons "Greetings" (with a link L1) and "Food" (no link) in the course "English B1"
- **WHEN** teacher A disables the link of "Greetings", disables it again, disables the link of "Food", and reads the link of "Greetings"
- **THEN** the three disables are 204, the read is 200 with `active` false, `createdAt` null and `link` null, the lookup of L1's token finds nothing, and no row of the lesson remains

#### Scenario: content-sharing/R2-S4 Another teacher's, unknown, malformed and misplaced ids are not found
- **GIVEN** teacher A logged in with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra"), and teacher B's course "Грамматика" with the lesson "Падежи" and a link
- **WHEN** teacher A reads, creates and disables the link of: (1) "Падежи" under "Грамматика", (2) "Падежи" under "English B1", (3) "Greetings" under "Грамматика", (4) "Algebra" under "English B1", (5) an unknown lesson id under "English B1", (6) the lesson id "not-a-uuid" under "English B1", (7) "Greetings" under an unknown course id, (8) "Greetings" under the course "not-a-uuid"
- **THEN** all 24 responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Грамматика" or "Падежи", no link is created for any lesson of teacher A, and teacher B's link is unchanged and still found by its token

#### Scenario: content-sharing/R2-S5 Only active teachers manage the link, and a missing CSRF token is rejected
- **GIVEN** a lesson of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each read, create and disable the link of the lesson, and teacher B creates and disables it without a CSRF token
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's create and disable are 403 with code `CSRF_INVALID`, and no link exists for the lesson

#### Scenario: content-sharing/R2-S6 Checks run in a fixed order
- **GIVEN** a logged-in admin, a logged-in teacher A who is then deactivated, and a logged-in teacher B
- **WHEN** the admin and teacher A each create the link of the lesson "not-a-uuid" in the course "not-a-uuid", and teacher B reads and creates it
- **THEN** the admin's response is 403 with code `FORBIDDEN` and teacher A's is 401 with code `UNAUTHENTICATED`, and teacher B's two responses are 404 with code `NOT_FOUND`

### Requirement: R3 A share link is stored hashed, never expires, ends with its owner or target, and can be looked up by token
A share link SHALL be stored only as the SHA-256 hash of its token, have no expiry, and be independent of the links of its course's lessons. It SHALL be deleted with its course or lesson and on teacher deactivation (not restored by reactivation, kept if the deactivation fails). A domain lookup by token (for #371, no endpoint here) SHALL return exactly the target kind, course id, lesson id and owner teacher id, and nothing for an unknown, blank, revoked or inactive-owner token.

#### Scenario: content-sharing/R3-S1 Only the hash of the token is stored
- **GIVEN** a logged-in teacher A with the course "English B1" and its lesson "Greetings"
- **WHEN** teacher A creates the link of the course and the link of the lesson
- **THEN** each stored row holds a 64-character `token_hash` equal to the SHA-256 hex of the token in the response link, no stored column holds the token or the full link, the lookup of each token finds its own target, and the lookup of the hash string as a token finds nothing

#### Scenario: content-sharing/R3-S2 A link never expires
- **GIVEN** a logged-in teacher A with the lesson "Басни Крылова" and its link L1 and the course link C1
- **WHEN** the test sets `created_at` of both link rows back 400 days directly in SQL and teacher A reads both links
- **THEN** both reads are 200 with `active` true, and the lookup of L1's and C1's tokens still finds the lesson and the course

#### Scenario: content-sharing/R3-S3 The links of a course and of its lessons are independent
- **GIVEN** a logged-in teacher A with the course "English B1" with the lessons "Greetings" and "Food", the course link C1, and the lesson links G1 and F1
- **WHEN** teacher A regenerates the course link (C2), disables "Greetings"'s link, then regenerates "Food"'s link (F2) and disables the course link
- **THEN** after the regenerate of C2 G1 and F1 still resolve; after the disable of G1 C2 and F1 still resolve; after F2 C2 still resolves and F1 does not; after the course link is disabled F2 still resolves and the lessons keep their own reads (`active` true for "Food", false for "Greetings")

#### Scenario: content-sharing/R3-S4 Deleting a lesson or a course removes its links
- **GIVEN** a logged-in teacher A with the course "English B1" with the lessons "Greetings" and "Food" and the course "Литература 9 класс" with the lesson "Басни Крылова", each of the five with a link, and teacher B's course with a link
- **WHEN** teacher A deletes the lesson "Greetings", then deletes the course "English B1", and then runs the lookup for every token
- **THEN** after the lesson delete only "Greetings"'s token is gone; after the course delete the tokens of "English B1" and "Food" are gone too; the tokens of "Литература 9 класс", "Басни Крылова" and teacher B's course still resolve, and no orphan row remains

#### Scenario: content-sharing/R3-S5 Deactivation deletes the links for good
- **GIVEN** teacher A with a course link C1 and a lesson link L1, and teacher B with a course link C2
- **WHEN** the admin deactivates teacher A, the lookup of C1 and L1 is run, the admin reactivates teacher A, teacher A logs in and reads both links, and the lookup of C1 and L1 is run again
- **THEN** both lookups find nothing, both reads are 200 with `active` false and `link` null, and the lookup of C2 still finds teacher B's course

#### Scenario: content-sharing/R3-S6 A failed deactivation keeps the links
- **GIVEN** teacher A with a course link C1 and a lesson link L1, and a failure in the deactivation after the links are deleted
- **WHEN** the admin deactivates teacher A, and the lookup of C1 and L1 is run
- **THEN** the deactivation response is 500, both lookups still find their targets, and teacher A is still active

#### Scenario: content-sharing/R3-S7 The lookup returns the target and its owner for a valid token
- **GIVEN** teacher A with the course "English B1" (link C1) with the lesson "Greetings" (link G1), the course "Литература 9 класс" with the lesson "Басни Крылова" (link K1), the students "Анна Иванова" and "Борис" assigned with answers and lesson access, and teacher B with a course and a link C2
- **WHEN** the lookup is run for the tokens of C1, G1, K1 and C2
- **THEN** C1 gives kind course, the id of "English B1", no lesson id and teacher A; G1 gives kind lesson, the id of "Greetings", the id of "English B1" as the course and teacher A; K1 gives kind lesson, the id of "Басни Крылова", the course "Литература 9 класс" and teacher A; C2 gives teacher B's course and teacher B; and each result has exactly the fields kind, course id, lesson id and owner teacher id

#### Scenario: content-sharing/R3-S8 The lookup finds nothing for an unknown, blank, revoked or inactive-owner token
- **GIVEN** teacher A with a course link C1 (regenerated once, so C0 is the old one), a lesson link L1 (then disabled), and teacher B who is deactivated with a link row stored directly for them
- **WHEN** the lookup is run for the tokens of C0, L1 and teacher B's link, for a random 43-character token, for an empty string and for a blank string
- **THEN** every lookup finds nothing, and C1's token still finds the course

### Requirement: R4 A signed-in teacher previews a shared course and opens its lessons
`POST /api/teacher/share/preview` with a course link's `{token}` SHALL return `{kind: "course", title, instructionLanguage, targetLanguage, teacherName, lessons}`, `lessons` `{id, title, position}` by position. `POST /api/teacher/share/preview/lesson` with `{token, lessonId}` SHALL return `{kind: "lesson", teacherName, lesson}` for a lesson of that course in the student projection (`student-content` R3), whatever its student access. No student data, no teacher item payload, `no-store`.

#### Scenario: content-sharing/R4-S1 Teacher B previews a course link, in en and ru
- **GIVEN** teacher A "Ольга Петрова" with the course "English B1" (instruction "en", target "en") with the lessons "Food" (position 2) and "Greetings" (position 1) and the course "Литература 9 класс" (instruction "ru", no target) with the lesson "Басни Крылова", each course with a share link, and a logged-in teacher B
- **WHEN** teacher B previews each course link
- **THEN** both responses are 200 with exactly the properties `kind` "course", `title`, `instructionLanguage`, `targetLanguage`, `teacherName` and `lessons`; the first has "English B1", "en", "en", "Ольга Петрова" and the lessons "Greetings" (position 1) then "Food" (position 2), the second has "Литература 9 класс", "ru", `targetLanguage` null and the one lesson "Басни Крылова"; each lesson has exactly `id`, `title` and `position`; `Cache-Control` contains `no-store`; and teacher A's course is unchanged

#### Scenario: content-sharing/R4-S2 Teacher B opens a lesson through a course link in the student projection
- **GIVEN** teacher A with the course "English B1" with the lesson "Greetings" (part "Hello" with a theory item and a gap-fill item whose stored answer is the distinctive string "ZXQ-answer", a part "Listen" with an audio item with a hidden script "ZXQ-script" and a label-pictures item with three labelled pictures) and the course "Литература 9 класс" with the lesson "Басни Крылова" (a part "Ворона и лисица" with a test item and a gap-fill item whose stored answer is the distinctive string "ZXQ-верно"), each course with a link, no lesson open for any student, and a logged-in teacher B
- **WHEN** teacher B opens "Greetings" through the first link and "Басни Крылова" through the second
- **THEN** both responses are 200 with exactly `kind` "lesson", `teacherName` and `lesson`; each `lesson` equals the student projection of that lesson (the `content` of each item is that item type's student view, parts and items in position order, the `labels` of the label-pictures item compared as a multiset without order, as in student-content R3); none of "ZXQ-answer", "ZXQ-script" and "ZXQ-верно" and no answer key appears in the body; the labels of the label-pictures item appear only in its `labels` array, not next to a picture; the body has no `payload`; and `Cache-Control` contains `no-store`

#### Scenario: content-sharing/R4-S3 A preview carries no student data
- **GIVEN** teacher A with the course "English B1" with the lesson "Greetings" and a link to the course, the students "Анна Иванова" and "Borys" assigned to the course with the lesson open for them, stored answers, results and lesson access of both, and a logged-in teacher B
- **WHEN** teacher B previews the link and opens "Greetings" through it
- **THEN** both responses are 200, their bodies contain no student name or id, no email, no answer, no result and no assignment or access information, and the properties are exactly those of R4

#### Scenario: content-sharing/R4-S4 A lesson outside the linked course is not found
- **GIVEN** teacher A with the courses "English B1" (link C1, lesson "Greetings") and "Maths" (lesson "Algebra", no link), teacher B's course "Грамматика" with the lesson "Падежи" and its own link, and a logged-in teacher B
- **WHEN** teacher B opens through C1 the lessons: (1) "Algebra", (2) "Падежи", (3) an unknown lesson id
- **THEN** all three responses are 404 with code `NOT_FOUND` and no `errors` property, equal apart from `instance`, none contains "Algebra", "Падежи" or "Грамматика", and opening "Greetings" through C1 is 200

#### Scenario: content-sharing/R4-S5 A teacher previews their own link
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" with the lesson "Басни Крылова" and a link
- **WHEN** teacher A previews the link and opens the lesson through it
- **THEN** both responses are 200 as for another teacher

### Requirement: R5 A signed-in teacher previews a shared lesson
`POST /api/teacher/share/preview` with `{token}` of a lesson link SHALL return 200 `{kind: "lesson", teacherName, lesson}` with `lesson` in the student projection as in R4, the current content, the same response rules (no student data, no teacher item payload, `no-store`). `POST /api/teacher/share/preview/lesson` with `{token, lessonId}` of a lesson link SHALL return the same only when `lessonId` is the linked lesson; any other lesson id, in the same course or another, SHALL be 404 as in R6.

#### Scenario: content-sharing/R5-S1 Teacher B previews a lesson link, in en and ru
- **GIVEN** teacher A "Ольга Петрова" with the lesson "Greetings" in the course "English B1" (a part with a theory item and a gap-fill item with the stored answer "ZXQ-answer") and the lesson "Басни Крылова" in the course "Литература 9 класс" (a part "Ворона и лисица" with a test item and a gap-fill item whose stored answer is the distinctive string "ZXQ-верно"), each lesson with a link, no course link, and a logged-in teacher B
- **WHEN** teacher B previews each lesson link
- **THEN** both responses are 200 with exactly `kind` "lesson", `teacherName` "Ольга Петрова" and `lesson`; each `lesson` equals the student projection of that lesson (the `labels` of a label-pictures item compared as a multiset without order, as in student-content R3); neither "ZXQ-answer" nor "ZXQ-верно" appears in the body; the body has no student data and no `payload`; and `Cache-Control` contains `no-store`

#### Scenario: content-sharing/R5-S2 A lesson link opens only its own lesson
- **GIVEN** teacher A with the course "English B1" with the lessons "Greetings" (link G1) and "Food" (no link), teacher B's course "Грамматика" with the lesson "Падежи", and a logged-in teacher B
- **WHEN** teacher B opens through G1 the lessons: (1) "Greetings", (2) "Food", (3) "Падежи", (4) an unknown lesson id
- **THEN** (1) is 200 with "Greetings" in the student projection, and (2), (3) and (4) are 404 with code `NOT_FOUND`, no `errors` property, equal apart from `instance`, containing none of the other lessons' titles

#### Scenario: content-sharing/R5-S3 The preview shows the current content
- **GIVEN** teacher A with the lesson "Басни Крылова" with a link, and a logged-in teacher B
- **WHEN** teacher B previews the link, teacher A renames the lesson to "Басни Крылова, 2 часть", and teacher B previews the link again
- **THEN** the first response is 200 with the old title and the second is 200 with the new title

### Requirement: R6 One error for every invalid link, teachers only, and a shared rate limit
Both preview endpoints SHALL answer every invalid link, and a lesson not belonging to the link, with one identical 404 `NOT_FOUND`; a blank, missing or oversized token, or a missing or malformed `lessonId`, is 400 `VALIDATION_FAILED`. Student and admin get 403, anonymous and deactivated teachers 401, no CSRF token 403. Both share one per-IP budget (accounts R14 key); over it: 429 `RATE_LIMITED` with `Retry-After`; other IPs are unaffected.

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
