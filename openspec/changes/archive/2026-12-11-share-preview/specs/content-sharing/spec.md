## ADDED Requirements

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
