# admin-content Specification

## Purpose
Lets an admin read any teacher's content, read-only, under `/api/admin/teachers/{teacherId}`: the teacher's courses (paged, with search), one course, the lessons of a course, and a lesson with its parts and items in the teacher payload. The admin also reads the library files those items use (media-files R3). No student data is exposed, and a deactivated teacher's content stays readable.

## Requirements

### Requirement: R1 An admin lists a teacher's courses and reads one course
Under `/api/admin/teachers/{teacherId}`, `GET /courses` SHALL return that teacher's courses only, as a page `{items, total}` with the fields, order and limits of `courses` R3 and `list-paging` R1, and `GET /courses/{courseId}` the course (`courses` R4). For every route here: read-only; admin only (no session 401, teacher and student 403); a non-teacher `teacherId`, or an unknown, malformed or foreign id below it, is 404 `NOT_FOUND`; a deactivated teacher is readable; no student data.

#### Scenario: admin-content/R1-S1 The admin lists a teacher's courses, in en and ru
- **GIVEN** a logged-in admin, teacher A with the courses "Литература 9 класс" (instruction "ru", no target) created at a middle time, "English B1" (instruction "en", target "en") at the oldest time and "Maths" (instruction "en", no target) at the newest time
- **WHEN** the admin lists `GET /api/admin/teachers/{A}/courses`
- **THEN** the response is 200 with `total` 3 and `items` "Maths", "Литература 9 класс", "English B1" in that order, each with exactly the properties `id`, `title`, `instructionLanguage`, `targetLanguage`, `createdAt` and `updatedAt`, the second with `instructionLanguage` "ru" and `targetLanguage` null

#### Scenario: admin-content/R1-S2 Paging and a Cyrillic search work as for the teacher
- **GIVEN** a logged-in admin and teacher A with 25 courses, three of them titled "Ёлка и ёж", "елка" and "Грамматика"
- **WHEN** the admin lists with `size` 10 and `page` 0, 1 and 2, and with `q` "ЕЛКА", and with `q` of 201 characters
- **THEN** the first three responses are 200 with 10, 10 and 5 items, `total` 25 and 25 different items; the search returns exactly "Ёлка и ёж" and "елка" with `total` 2; the last is 400 `TOO_LONG`

#### Scenario: admin-content/R1-S3 The admin reads one course
- **GIVEN** a logged-in admin, teacher A with the course "English B1" (instruction "en", target "en") and the course "Литература 9 класс" (instruction "ru", no target)
- **WHEN** the admin reads each course by its id under teacher A
- **THEN** both responses are 200 with exactly the properties `id`, `title`, `instructionLanguage`, `targetLanguage`, `createdAt` and `updatedAt`, equal to the stored values with the Cyrillic title unchanged

#### Scenario: admin-content/R1-S4 An unknown, malformed or non-teacher teacherId is not found
- **GIVEN** a logged-in admin, teacher A with the course "English B1" with the lesson "Greetings", a student and the admin's own id
- **WHEN** the admin requests the course list, the course, the lesson list and the lesson of "Greetings" under the `teacherId` values: a random unknown uuid, "not-a-uuid", the student's id and the admin's id
- **THEN** all 16 responses are 404 with code `NOT_FOUND` and no `errors` property, equal apart from `instance`, and none contains "English B1" or "Greetings"

#### Scenario: admin-content/R1-S5 Another teacher's course is not found under the given teacher
- **GIVEN** a logged-in admin, teacher A with the course "English B1" and teacher B with the course "Грамматика" with the lesson "Падежи"
- **WHEN** the admin lists the courses of teacher A, reads "Грамматика" under teacher A, lists its lessons under teacher A, reads "Падежи" under teacher A, and reads one course under teacher A by an unknown uuid and by the malformed `courseId` "not-a-uuid"
- **THEN** the list is 200 and holds only "English B1" with `total` 1, the other five responses are 404 `NOT_FOUND` without `errors`, equal apart from `instance`, and none contains "Грамматика" or "Падежи"

#### Scenario: admin-content/R1-S6 Anonymous, teacher and student are refused on every route
- **GIVEN** teacher A with the course "English B1" with the lesson "Greetings", a client with no session, a logged-in teacher (A), a logged-in teacher B and a logged-in student
- **WHEN** each of them requests the course list, the course, the lesson list and the lesson of "Greetings" under teacher A
- **THEN** the responses of the client with no session are 401 `UNAUTHENTICATED`, those of teacher A, teacher B and the student are 403 `FORBIDDEN`, and none contains "English B1" or "Greetings"

#### Scenario: admin-content/R1-S7 A deactivated teacher's content is readable
- **GIVEN** a logged-in admin and the deactivated teacher "Ольга Петрова" with the course "Литература 9 класс" with the lesson "Басни Крылова"
- **WHEN** the admin lists the courses, reads the course and reads the lesson
- **THEN** all responses are 200 and carry "Литература 9 класс" and "Басни Крылова"

#### Scenario: admin-content/R1-S8 Reading changes nothing
- **GIVEN** a logged-in admin and teacher A with a course, a lesson, a part and an item, and a student with an answer to the item
- **WHEN** the admin reads the course list, the course, the lesson list and the lesson
- **THEN** the rows of courses, lessons, parts, items, answers and lesson access are equal to those before, including every `updatedAt` and `version`

### Requirement: R2 An admin lists the lessons of a teacher's course
`GET /api/admin/teachers/{teacherId}/courses/{courseId}/lessons` SHALL return the lessons of that teacher's course as an unpaginated array ordered by `position`, each with the fields of `lessons` R2 (`id`, `title`, `position`, `createdAt`, `updatedAt`), and `[]` for a course with none; the common rules of R1 apply.

#### Scenario: admin-content/R2-S1 The lessons are listed by position, in en and ru
- **GIVEN** a logged-in admin, teacher A with the course "English B1" with the lessons "Food" (position 2) and "Greetings" (position 1), the course "Литература 9 класс" with the lesson "Басни Крылова", and the course "Empty" with no lessons
- **WHEN** the admin lists the lessons of each course under teacher A
- **THEN** the responses are 200 with "Greetings" then "Food", with "Басни Крылова", and with `[]`; each element has exactly the properties `id`, `title`, `position`, `createdAt` and `updatedAt`

#### Scenario: admin-content/R2-S2 An unknown, malformed or foreign course is not found
- **GIVEN** a logged-in admin, teacher A with the course "English B1" and teacher B with the course "Грамматика" with the lesson "Падежи"
- **WHEN** the admin lists the lessons of an unknown course uuid, of "not-a-uuid" and of "Грамматика", all under teacher A
- **THEN** all three responses are 404 `NOT_FOUND` without `errors`, equal apart from `instance`, and none contains "Падежи"

### Requirement: R3 An admin reads a lesson with its parts and items in the teacher payload
`GET /api/admin/teachers/{teacherId}/courses/{courseId}/lessons/{lessonId}` SHALL return `{id, title, position, createdAt, updatedAt, parts}`, `parts` by `position`, each `{id, title, position, createdAt, updatedAt, items}`, `items` by `position`, each with exactly the fields of `items` R1 and the full teacher payload (accepted answers and hidden scripts included), and no student data (answers, answer files, results, assignments, lesson access). The rules of R1 apply.

#### Scenario: admin-content/R3-S1 The lesson comes with ordered parts and items, in en and ru
- **GIVEN** a logged-in admin, teacher A with the course "English B1" with the lesson "Greetings" (the part "Listen" at position 2 with an audio item with a hidden script "ZXQ-script", the part "Hello" at position 1 with a gap-fill item with the stored answer "ZXQ-answer" at position 2 and a theory item at position 1, inserted out of order) and the course "Литература 9 класс" with the lesson "Басни Крылова" (the part "Ворона и лисица" with a test item with the text "Кто съел сыр?" and the correct option "Лиса")
- **WHEN** the admin reads each lesson under teacher A
- **THEN** both responses are 200; the first has the parts "Hello" then "Listen", the items of "Hello" in the order theory, gap-fill, every item has exactly the properties of `items` R1, and each `payload` equals the stored payload, so the response carries "ZXQ-answer" and "ZXQ-script"; the second carries "Кто съел сыр?" and "Лиса" unchanged, and every part and the lesson have exactly the properties of this requirement

#### Scenario: admin-content/R3-S2 The lesson carries no student data
- **GIVEN** a logged-in admin, teacher A with the course "English B1" with the lesson "Greetings" with an item, the students "Анна Иванова" and "Borys" assigned to the course with the lesson open for them, with stored answers, an answer file and results
- **WHEN** the admin reads the lesson
- **THEN** the response is 200, its body contains no student name, id or email, no answer, no media id of an answer file, no result and no assignment or lesson access information, and its properties are exactly those of R3

#### Scenario: admin-content/R3-S3 A lesson that is unknown, malformed, in another course or of another teacher is not found
- **GIVEN** a logged-in admin, teacher A with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra"), and teacher B with the course "Грамматика" with the lesson "Падежи"
- **WHEN** the admin reads under the course "English B1" of teacher A the lessons "Algebra", "Падежи", an unknown uuid and "not-a-uuid", and reads "Greetings" under it
- **THEN** the first four responses are 404 `NOT_FOUND` without `errors`, equal apart from `instance`, none contains "Algebra" or "Падежи", and the last is 200

#### Scenario: admin-content/R3-S4 A lesson without parts and a part without items are empty arrays
- **GIVEN** a logged-in admin, teacher A with the lesson "Empty" with no parts and the lesson "Greetings" with the part "Hello" with no items
- **WHEN** the admin reads both lessons
- **THEN** the responses are 200 with `parts` `[]` and with one part whose `items` is `[]`
