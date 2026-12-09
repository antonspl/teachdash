# courses Specification

## Purpose
Defines courses: the teacher-owned containers of teaching content, each taught in a
course language from the language list and optionally teaching another.

## Requirements

### Requirement: R1 A teacher creates a course
`POST /api/teacher/courses` SHALL create a course owned by the caller and return 201 with
`{id, title, instructionLanguage, targetLanguage?, createdAt, updatedAt}`. The trimmed
title MUST have 1–200 characters with a letter or digit, unique per teacher ignoring
case. Trimmed codes MUST be listed; a listed code with `content` false gets
`UNSUPPORTED_COURSE_LANGUAGE`. At most 20 courses per teacher, checked after input
validation, before the duplicate-title check.

#### Scenario: courses/R1-S1 Create an English course taught in English
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates a course with the title "English B1", the instruction language "en" and the target language "en"
- **THEN** the response is 201 with a new `id`, the title "English B1", `instructionLanguage` "en", `targetLanguage` "en", a `createdAt` time and an `updatedAt` equal to `createdAt`, and the course is stored owned by teacher A

#### Scenario: courses/R1-S2 Create a Russian course without a target language
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates a course with the title "Литература 9 класс", the instruction language "ru" and no target language, and another with the title "Maths", the instruction language "en" and the target language `null`
- **THEN** both responses are 201, the first with the title "Литература 9 класс" and `targetLanguage` `null`, the second with `targetLanguage` `null`

#### Scenario: courses/R1-S3 A Russian course taught in Russian or in English
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates a course with the title "Русский A1", the instruction language "ru" and the target language "ru", and another with the title "Russian A1", the instruction language "en" and the target language "ru"
- **THEN** both responses are 201, the first with `instructionLanguage` "ru" and `targetLanguage` "ru", the second with `instructionLanguage` "en" and `targetLanguage` "ru"

#### Scenario: courses/R1-S4 A title may contain punctuation
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates a course with the title "Business Result: Upper-Intermediate. Part 1?!", the instruction language "en" and the target language "en", and another with the title "Говорим по-русски, часть 2!", the instruction language "ru" and the target language "ru"
- **THEN** both responses are 201 with exactly those titles

#### Scenario: courses/R1-S5 The title and language codes are normalised
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates a course with the title "  Грамматика\u200B  " (ending in a zero-width space), the instruction language " en " and the target language " ru " (spaces only)
- **THEN** the response is 201 with the title "Грамматика", `instructionLanguage` "en" and `targetLanguage` "ru", and the stored course has the same values

#### Scenario: courses/R1-S6 A title must have 1–200 characters and a letter or digit
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates courses with the instruction language "en" and each title "   ", 201 Cyrillic letters ("Я"), "!!!", and 200 Cyrillic letters ("Я")
- **THEN** the first three responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "title", code: "REQUIRED"}]`, `[{field: "title", code: "TOO_LONG"}]` and `[{field: "title", code: "INVALID_FORMAT"}]`, the fourth is 201, and teacher A has exactly one course

#### Scenario: courses/R1-S7 The instruction language is a listed code
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates courses with the title "Course" and, in turn: no instruction language; `null`; ""; "  "; "xx"; "EN"; "eng"
- **THEN** each response is 400 with code `VALIDATION_FAILED`, `errors` is exactly `[{field: "instructionLanguage", code: "REQUIRED"}]` for the first four and `[{field: "instructionLanguage", code: "INVALID_FORMAT"}]` for the others, no body contains "xx" or "eng", and teacher A has no course

#### Scenario: courses/R1-S8 The target language is a listed code when given
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates courses with the title "Course", the instruction language "en" and, in turn, the target language "xx"; "RU"; "rus"; ""; "  "
- **THEN** each response is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "targetLanguage", code: "INVALID_FORMAT"}]`, no body contains "xx" or "rus", and teacher A has no course

#### Scenario: courses/R1-S9 A course cannot be created in an unsupported language
- **GIVEN** a logged-in teacher A, and the language list with "de" and "uk" marked `content` false
- **WHEN** teacher A creates courses with the title "Course" and, in turn: the instruction language "de"; the instruction language "en" and the target language "uk"; the instruction language "de" and the target language "uk"
- **THEN** each response is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "instructionLanguage", code: "UNSUPPORTED_COURSE_LANGUAGE"}]`, `[{field: "targetLanguage", code: "UNSUPPORTED_COURSE_LANGUAGE"}]` and `[{field: "instructionLanguage", code: "UNSUPPORTED_COURSE_LANGUAGE"}, {field: "targetLanguage", code: "UNSUPPORTED_COURSE_LANGUAGE"}]`, and teacher A has no course

#### Scenario: courses/R1-S10 All failing fields are reported together
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates a course with a blank title, the instruction language "xx" and the target language "de"
- **THEN** the response is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "instructionLanguage", code: "INVALID_FORMAT"}, {field: "targetLanguage", code: "UNSUPPORTED_COURSE_LANGUAGE"}, {field: "title", code: "REQUIRED"}]`

#### Scenario: courses/R1-S11 A title is unique per teacher, ignoring case
- **GIVEN** teacher A with courses "Grammar" and "Грамматика", and teacher B with no courses, both logged in
- **WHEN** teacher A creates courses titled "GRAMMAR" and "грамматика" with the instruction language "en", and teacher B creates a course titled "Grammar" with the instruction language "en"
- **THEN** teacher A's responses are 409 with code `TITLE_TAKEN` and `errors` exactly `[{field: "title", code: "TITLE_TAKEN"}]`, teacher B's response is 201, and teacher A still has exactly two courses

#### Scenario: courses/R1-S12 At most 20 courses per teacher
- **GIVEN** teacher A with 20 courses, one of them titled "Course 1", and teacher B with 19 courses, both logged in
- **WHEN** teacher A creates a course titled "Course 21", another titled "Course 1" and another with a blank title, all with the instruction language "en", and teacher B creates a course titled "Course 20" with the instruction language "en"
- **THEN** teacher A's first two responses are 409 with code `COURSE_LIMIT_REACHED` and no `errors` property, the third is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "title", code: "REQUIRED"}]`, teacher B's response is 201, teacher A has 20 courses and teacher B has 20 courses

#### Scenario: courses/R1-S13 Parallel requests respect the limit and uniqueness
- **GIVEN** teacher A with 19 courses and teacher B with no courses, both logged in
- **WHEN** teacher A sends 5 create requests at the same time with the titles "New 1" to "New 5", and teacher B sends 5 create requests at the same time, all titled "Same"
- **THEN** exactly one of teacher A's responses is 201 and the others are 409 `COURSE_LIMIT_REACHED`, exactly one of teacher B's responses is 201 and the others are 409 `TITLE_TAKEN`, teacher A has 20 courses and teacher B has one course

#### Scenario: courses/R1-S14 The course belongs to the caller
- **GIVEN** teachers A and B, with teacher A logged in
- **WHEN** teacher A creates a course with the title "Course", the instruction language "en" and the extra body field `teacherId` set to teacher B's id
- **THEN** the response is 201, the course is owned by teacher A, and teacher B has no course

#### Scenario: courses/R1-S15 Only active teachers create courses
- **GIVEN** a logged-in admin, a logged-in student, a logged-in teacher who is then deactivated, and a client with a CSRF cookie and no session
- **WHEN** each of them creates a course with the title "Course" and the instruction language "en"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's responses are 401 with code `UNAUTHENTICATED`, and no course exists

#### Scenario: courses/R1-S16 Wrong JSON types are rejected
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates a course with the title `["Grammar"]` and the instruction language "en", and another with the title "Grammar" and the instruction language `{"code": "en"}`
- **THEN** the responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "title", code: "INVALID_TYPE"}]` and `[{field: "instructionLanguage", code: "INVALID_TYPE"}]`, neither body contains "Grammar", and teacher A has no course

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

### Requirement: R4 A teacher views one of their courses
`GET /api/teacher/courses/{id}` SHALL return 200 with the caller's course with the
same fields as R3. Another teacher's course, an unknown id and a malformed id MUST give 404 `NOT_FOUND` with
no `errors` property, so existence does not leak. Access is as in R3.

#### Scenario: courses/R4-S1 A teacher views their course
- **GIVEN** a logged-in teacher A with the courses "English B1" (instruction "en", target "en") and "Литература 9 класс" (instruction "ru", no target)
- **WHEN** teacher A views each of them by id
- **THEN** both responses are 200 with that course's `id`, title, `instructionLanguage`, `targetLanguage` (`null` for the second), `createdAt` and `updatedAt`

#### Scenario: courses/R4-S2 Another teacher's, unknown and malformed ids are not found
- **GIVEN** teacher A logged in, and a course "Грамматика" of teacher B
- **WHEN** teacher A views teacher B's course, an unknown id and the id "not-a-uuid"
- **THEN** all three responses are 404 with code `NOT_FOUND` and no `errors` property, and none contains "Грамматика"

#### Scenario: courses/R4-S3 Only active teachers view a course
- **GIVEN** a course of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who owns it and is then deactivated, and a client with a CSRF cookie and no session
- **WHEN** each of them views the course
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, and teacher A's and the client's responses are 401 with code `UNAUTHENTICATED`

### Requirement: R5 A teacher renames a course
`PATCH /api/teacher/courses/{id}` with `{title}` SHALL rename the caller's course and return 200
with the same fields as R3. The title follows the R1 rules (409 `TITLE_TAKEN` on a clash); the
course's own title and a case-only change are allowed. Only the title changes; other fields are
ignored. Every success sets `updatedAt` to now; `createdAt` never changes. Checks run in order:
CSRF and role (403), deactivated (401), malformed id (404), input (400), foreign or unknown id (404).

#### Scenario: courses/R5-S1 A teacher renames a course
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), created at a time T, and the clock advanced by one hour
- **WHEN** teacher A renames the course to "English B2"
- **THEN** the response is 200 with the same `id`, the title "English B2", `instructionLanguage` "en", `targetLanguage` "en", `createdAt` T and `updatedAt` one hour after T, and the stored course has the same values

#### Scenario: courses/R5-S2 A course is renamed to a Cyrillic title
- **GIVEN** a logged-in teacher A with the course "Maths" (instruction "ru", no target), and the clock advanced
- **WHEN** teacher A renames it to "  Литература 9 класс  "
- **THEN** the response is 200 with the title "Литература 9 класс", `instructionLanguage` "ru" and `targetLanguage` `null`, and the stored title is "Литература 9 класс"

#### Scenario: courses/R5-S3 The own title and a case-only change are allowed
- **GIVEN** a logged-in teacher A with the courses "Grammar" and "Грамматика", created at a time T, and the clock advanced by one hour
- **WHEN** teacher A renames "Grammar" to "Grammar", and "Грамматика" to "ГРАММАТИКА"
- **THEN** both responses are 200, the titles are "Grammar" and "ГРАММАТИКА", both `updatedAt` are one hour after T and both `createdAt` are T

#### Scenario: courses/R5-S4 Invalid titles are rejected
- **GIVEN** a logged-in teacher A with the course "Grammar"
- **WHEN** teacher A renames it to "", to "   ", to a title of 201 characters, and to "!?"; sends the body `{}` and the body `{"title": null}`, and sends the bodies `{"title":` and no body
- **THEN** the responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "title", code: "REQUIRED"}]` for "", "   ", `{}` and `null`, 400 with code `MALFORMED_REQUEST` and no `errors` property for the broken body and for no body, `[{field: "title", code: "TOO_LONG"}]` for 201 characters, and `[{field: "title", code: "INVALID_FORMAT"}]` for "!?", and the title is still "Grammar"

#### Scenario: courses/R5-S5 Wrong JSON types are rejected
- **GIVEN** a logged-in teacher A with the course "Grammar"
- **WHEN** teacher A sends the title `["Grammar"]`, and another request with the title `{"text": "Grammar"}`
- **THEN** the responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "title", code: "INVALID_TYPE"}]`, neither body contains "Grammar", and the title is still "Grammar"

#### Scenario: courses/R5-S6 A title is unique per teacher, ignoring case
- **GIVEN** a logged-in teacher A with the courses "Grammar", "Грамматика" and "Vocabulary", and teacher B with the course "Reading", and the clock advanced
- **WHEN** teacher A renames "Vocabulary" to "GRAMMAR", and to "грамматика", and teacher A renames "Grammar" to "Reading"
- **THEN** the first two responses are 409 with code `TITLE_TAKEN` and `errors` exactly `[{field: "title", code: "TITLE_TAKEN"}]`, the third is 200 and the course "Grammar" is now stored as "Reading", and "Vocabulary" keeps its title and its `updatedAt`

#### Scenario: courses/R5-S7 Only the title changes
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), teacher B, and the clock advanced
- **WHEN** teacher A renames the course to "English B2" with the extra body fields `instructionLanguage` "ru", `targetLanguage` "ru" and `teacherId` set to teacher B's id
- **THEN** the response is 200 with the title "English B2", `instructionLanguage` "en" and `targetLanguage` "en", the course is still owned by teacher A, and teacher B has no course

#### Scenario: courses/R5-S8 Another teacher's, unknown and malformed ids are not found
- **GIVEN** teacher A logged in, a course "Грамматика" of teacher B, and the clock advanced
- **WHEN** teacher A renames teacher B's course to "Grammar", renames an unknown id to "Grammar", renames the id "not-a-uuid" to "Grammar", and renames the id "not-a-uuid" to ""
- **THEN** all four responses are 404 with code `NOT_FOUND` and no `errors` property, and teacher B's course keeps the title "Грамматика" and its `updatedAt`

#### Scenario: courses/R5-S9 Only active teachers rename a course
- **GIVEN** a course of teacher A, a logged-in admin, a logged-in student, teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B, and the clock advanced
- **WHEN** the admin, the student, teacher A and the client each rename the course to "Renamed", and teacher B does so without a CSRF token
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, teacher A's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's is 403 with code `CSRF_INVALID`, and the course keeps its title and its `updatedAt`

#### Scenario: courses/R5-S10 Parallel renames to one title give one winner
- **GIVEN** a logged-in teacher A with the courses "One", "Two", "Three" and "Four", and the clock advanced
- **WHEN** teacher A renames all four to "Same" at the same time
- **THEN** exactly one response is 200 and the other three are 409 `TITLE_TAKEN`, exactly one of the courses has the title "Same", and the other three keep their titles and their `updatedAt`

#### Scenario: courses/R5-S11 A number or a boolean is not a title
- **GIVEN** a logged-in teacher A with the course "Grammar"
- **WHEN** teacher A renames it with the title `123`, then with `true`, and creates a course with the title `123` and the instruction language "en", then with `true`
- **THEN** every response is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "title", code: "INVALID_TYPE"}]`, no body contains "123" or "true" as a value, the title is still "Grammar" and teacher A has one course

### Requirement: R6 A teacher deletes a course
`DELETE /api/teacher/courses/{courseId}` SHALL delete the caller's course with its lessons, parts, items, assignments, access, answers and file links, and return 204. Students, teacher-student links and files stay (media-cleanup R1). Title and R1 slot are free. A second delete, a foreign, unknown or malformed id give 404 `NOT_FOUND`. Checks: CSRF and role (403), session (401), then 404. A submit racing the delete ends with 200 or the uniform 404, never a 500 (as answers R6).

#### Scenario: courses/R6-S1 Deleting a course deletes everything under it, in en and ru courses
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a lesson, a part and an item, the course "Литература 9 класс" (instruction "ru", no target) with a lesson "Басни Крылова", a part "Разминка" and an item "Стрекоза", and a course "Maths" with a lesson; the students "Anna" and "Борис" assigned to "English B1" and "Борис" also to "Литература 9 класс", the lessons open for them, and answers of both in the items; and teacher B with a course with a lesson, an assigned student, access and an answer
- **WHEN** teacher A deletes "English B1" and then "Литература 9 класс"
- **THEN** both responses are 204 with an empty body; no lesson, part, item, assignment, access or answer of the two courses is stored; "Anna" and "Борис" are still stored and still teacher A's students; neither student's course list shows the deleted courses and their student content is 404; "Maths" with its lesson and teacher B's course with all its data are exactly as before

#### Scenario: courses/R6-S2 The file links go and the files stay for the cleanup job
- **GIVEN** a logged-in teacher A with a course whose item has an image linked, and a student's answer in it with a file linked, and a second course of teacher A with an item that links its own file
- **WHEN** teacher A deletes the first course
- **THEN** the response is 204, no `item_media` or `answer_media` link of the course is stored, both stored files and their records are still stored, and the second course's link is unchanged

#### Scenario: courses/R6-S3 A deleted course leaves the list, and its title and its slot are free
- **GIVEN** a logged-in teacher A with 20 courses including "English B1" (and a student assigned to it)
- **WHEN** teacher A deletes "English B1", lists the courses, and then creates a course "English B1"
- **THEN** the delete is 204, the list has 19 courses without "English B1", and the create is 201 (no `TITLE_TAKEN`, no `COURSE_LIMIT_REACHED`), after which the teacher has 20 courses

#### Scenario: courses/R6-S4 Another teacher's, unknown and malformed ids are not found
- **GIVEN** teacher A logged in with the courses "English B1" and "Maths", and a course "Грамматика" of teacher B with a lesson "Падежи" open for a student
- **WHEN** teacher A deletes teacher B's course, a course with an unknown id and the course id "not-a-uuid"
- **THEN** all three responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Грамматика" or "Падежи", and both of teacher A's courses and all of teacher B's data are still stored

#### Scenario: courses/R6-S5 Only active teachers delete courses, and role and session errors come first
- **GIVEN** a course of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, a client with neither session nor CSRF token, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each delete the course, the client with neither session nor CSRF token deletes it, teacher B deletes it without a CSRF token, and the admin and teacher A each delete the course id "not-a-uuid"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's and the client's with neither session nor CSRF token are 403 with code `CSRF_INVALID` (the CSRF filter runs before the authorization, `SecurityConfig`), for the malformed id the admin's response is 403 and teacher A's is 401 (neither is a 404), and the course is still stored

#### Scenario: courses/R6-S6 A second delete is not found
- **GIVEN** a logged-in teacher A with a course and a student assigned to it
- **WHEN** teacher A deletes the course twice
- **THEN** the first response is 204 and the second is 404 with code `NOT_FOUND` and no `errors` property

#### Scenario: courses/R6-S7 A submit arriving during a course delete
- **GIVEN** a logged-in student "Anna Smith" and a student "Борис" assigned to the course "English B1" (instruction "en", target "en") of teacher A, the lesson "Greetings" open for both, holding the gap-fill item "Cats" with the gap ("cat"), Борис's stored answer ["dog"], no answer of Anna in this course, and a stored answer of Anna in a second course of teacher A; the test holds the item row `FOR UPDATE` in its own transaction
- **WHEN** Anna submits ["cat"], the test waits until the submit waits on that lock (`pg_blocking_pids`, no sleep), teacher A deletes "English B1", the test waits until that request waits too (directly or through the submit), and the test releases the lock; then Anna submits ["cat"] again
- **THEN** the first submit is 200 or the uniform 404 (never a 500), the delete is 204, no answer, `lesson_access` row or assignment of the course exists, the second submit is the uniform 404, and Anna's answer in the second course is unchanged

### Requirement: R7 A teacher reads how many students a course delete affects
`GET /api/teacher/courses/{courseId}/delete-impact` SHALL return 200 with `{ "affectedStudents": n }`, n being the number of distinct students with at least one lesson of the caller's course open (lesson-access R1, R3). A student with several lessons open counts once; students only assigned and answers do not. It MUST change nothing. A foreign, unknown or malformed id gives 404 `NOT_FOUND`. Checks: role (403), session (401), then 404, no CSRF token. Same rules as content-delete-impact R1.

#### Scenario: courses/R7-S1 Students with a lesson open are counted once, in en and ru courses
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with the lessons "Greetings", "Food" and "Travel", ten students assigned, "Greetings" open for "Anna" and "Борис", "Food" open for "Anna" and "Вера", and "Travel" open for nobody; and the course "Литература 9 класс" (instruction "ru", no target) with the lesson "Басни Крылова" open for "Анна Иванова" only, and "Борис" assigned to it with no lesson open; and answers: "Anna" has answers in "Greetings", "Борис" has none, and "Дина" has answers in "Food" but has had the access removed
- **WHEN** teacher A reads the delete impact of "English B1" and of "Литература 9 класс"
- **THEN** the responses are 200 with `affectedStudents` 3 ("Anna", "Борис", "Вера": "Anna" counted once) and 1, and each body has exactly the one property `affectedStudents`

#### Scenario: courses/R7-S2 A course with nothing open counts zero
- **GIVEN** a logged-in teacher A with the course "English B1" with a lesson and two students assigned, the lesson closed for both, and a course "Maths" with a lesson and no assigned student
- **WHEN** teacher A reads the delete impact of "English B1" and of "Maths"
- **THEN** both responses are 200 with `affectedStudents` 0

#### Scenario: courses/R7-S3 Removed access, other courses and other teachers are not counted
- **GIVEN** a logged-in teacher A with the courses "English B1" and "Литература 9 класс", the students "Anna", "Борис" and "Вера" assigned to both with a lesson open in each course for all three, and teacher B with a course, a lesson and a student with the lesson open
- **WHEN** teacher A reads the impact of "English B1", then unassigns "Anna" from "English B1" and reads it again, then removes "Борис" and reads it again
- **THEN** the three reads are 200 with `affectedStudents` 3, 2 and 1, the impact of "Литература 9 класс" is then 2 ("Anna" and "Вера"; "Борис" is removed), and teacher B's access is still stored

#### Scenario: courses/R7-S4 Another teacher's, unknown and malformed ids are not found
- **GIVEN** teacher A logged in with the course "English B1" with a lesson open for a student, and teacher B's course "Грамматика" with the lesson "Падежи" open for a student
- **WHEN** teacher A reads the delete impact of teacher B's course, of an unknown course id and of the course id "not-a-uuid"
- **THEN** all three responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Грамматика" or "Падежи", and no `affectedStudents` is returned

#### Scenario: courses/R7-S5 Only active teachers read the impact, and role and session errors come first
- **GIVEN** a course of teacher A with a lesson open for a student, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each read the impact of the course, teacher B reads it without a CSRF token, and the admin and teacher A each read the course id "not-a-uuid"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's response is 404 `NOT_FOUND` (the GET needs no CSRF token), and for the malformed id the admin's response is 403 and teacher A's is 401, neither is a 404

#### Scenario: courses/R7-S6 Reading the impact changes nothing and follows a later delete
- **GIVEN** a logged-in teacher A with a course with a lesson open for two students, and the course's `updatedAt`, its lessons and both accesses recorded
- **WHEN** teacher A reads the impact twice, deletes the course, and reads the impact again
- **THEN** the first two responses are 200 with `affectedStudents` 2 and, before the delete, the course, its `updatedAt`, its lessons and both accesses are exactly as recorded; the last response is 404 `NOT_FOUND`
