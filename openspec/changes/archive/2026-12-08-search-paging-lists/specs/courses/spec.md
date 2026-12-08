## MODIFIED Requirements

### Requirement: R3 A teacher lists their courses
`GET /api/teacher/courses` SHALL return the caller's courses, and only theirs, as a page `{items, total}` (list-paging R1), newest first (`createdAt` descending, then `id` ascending), each item with the
fields R1 returns: `{id, title, instructionLanguage, targetLanguage, createdAt, updatedAt}`. `q` matches a course's title. Admin and student get 403 `FORBIDDEN`; a client with no session and a
teacher deactivated after login get 401 `UNAUTHENTICATED`.

#### Scenario: courses/R3-S1 Courses are listed newest first
- **GIVEN** a logged-in teacher A with the courses "Литература 9 класс" (instruction "ru", no target) created at a middle time, "English B1" (instruction "en", target "en") created at the oldest time, and "Maths" (instruction "en", no target) created at the newest time, inserted in that order
- **WHEN** teacher A lists the courses
- **THEN** the response is 200 with `items` holding the titles "Maths", "Литература 9 класс", "English B1" in that order

#### Scenario: courses/R3-S2 Renaming does not move a course in the list
- **GIVEN** a logged-in teacher A with the courses "Old", "Middle" and "New" created at increasing times, and the clock advanced
- **WHEN** teacher A renames "Old" to "Oldest" and then lists the courses
- **THEN** `items` has the titles "New", "Middle", "Oldest" in that order

#### Scenario: courses/R3-S3 Equal creation times are ordered by id
- **GIVEN** a logged-in teacher A with three courses created at the same time, with the fixed ids ending in 0001, 0002 and 0003, inserted in the order 0002, 0003, 0001
- **WHEN** teacher A lists the courses
- **THEN** the response is 200 with `items` holding the three courses in the order of ids 0001, 0002, 0003

#### Scenario: courses/R3-S4 A teacher without courses gets an empty list
- **GIVEN** a logged-in teacher A with no courses and a teacher B with one course
- **WHEN** teacher A lists the courses
- **THEN** the response is 200 with an empty `items` and `total` 0

#### Scenario: courses/R3-S5 All twenty courses are listed
- **GIVEN** a logged-in teacher A with 20 courses
- **WHEN** teacher A lists the courses without `page` and `size`
- **THEN** the response is 200 with 20 different items in `items` and `total` 20

#### Scenario: courses/R3-S6 The list never shows another teacher's courses
- **GIVEN** a logged-in teacher A with the course "Grammar" and a teacher B with the courses "Grammar" and "Грамматика"
- **WHEN** teacher A lists the courses
- **THEN** the response is 200 with exactly one item in `items`, the course "Grammar" owned by teacher A, and `total` 1

#### Scenario: courses/R3-S7 A list item has the same fields as a created course
- **GIVEN** a logged-in teacher A with a course with the title "Литература 9 класс", instruction language "ru" and no target language, created at one time
- **WHEN** teacher A lists the courses
- **THEN** the item has exactly the properties `id`, `title`, `instructionLanguage`, `targetLanguage`, `createdAt` and `updatedAt`, with the title "Литература 9 класс", `instructionLanguage` "ru", `targetLanguage` `null`, and `updatedAt` equal to `createdAt`

#### Scenario: courses/R3-S8 Only active teachers list courses
- **GIVEN** a logged-in admin, a logged-in student, a logged-in teacher A with a course who is then deactivated, and a client with a CSRF cookie and no session
- **WHEN** each of them lists the courses
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, and teacher A's (deactivated) and the client's responses are 401 with code `UNAUTHENTICATED`

#### Scenario: courses/R3-S9 A teacher searches their courses by title
- **GIVEN** a logged-in teacher A with the courses "English B1", "Литература 9 класс" and "Maths"
- **WHEN** teacher A lists the courses with `q` "ЛИТЕРАТУРА", and then with `q` "b1"
- **THEN** the first response is 200 with `items` "Литература 9 класс" only and `total` 1, and the second is 200 with `items` "English B1" only and `total` 1

#### Scenario: courses/R3-S10 Search and paging never return another teacher's courses
- **GIVEN** a logged-in teacher A with the courses "Grammar 1", "Grammar 2" and "Grammar 3", and a teacher B with the courses "Grammar B" and "Грамматика"
- **WHEN** teacher A lists the courses with `q` "gram", `size` 2 and `page` 0, then `page` 1, and then with no `q`
- **THEN** the first two responses hold two and one items, all owned by teacher A, with `total` 3, and the third has `total` 3, so no course of teacher B is returned or counted

#### Scenario: courses/R3-S11 Pages keep the newest-first order
- **GIVEN** a logged-in teacher A with five courses created at increasing times
- **WHEN** teacher A lists the courses with `size` 2 and `page` 0, 1 and 2
- **THEN** the pages hold the newest two, the next two and the oldest course, in newest-first order, with `total` 5 each time
