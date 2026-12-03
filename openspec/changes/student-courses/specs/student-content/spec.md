## ADDED Requirements

### Requirement: R1 A student lists their courses
`GET /api/student/courses` SHALL return 200 with the courses assigned to the logged-in student, and only those, as an unpaginated JSON array of `{id, title, instructionLanguage, targetLanguage}` and no other property, `targetLanguage` present and null when the course has none. The order is the most recently assigned first, then course `id` ascending. A student with no assignments, a removed student and a student of a deactivated teacher get an empty array. The response SHALL have `no-store` in `Cache-Control`. A teacher or admin gets 403 `FORBIDDEN`; no session and an inactive student account with an old session get 401 `UNAUTHENTICATED`.

#### Scenario: student-content/R1-S1 Courses are listed most recently assigned first with the exact properties
- **GIVEN** a logged-in student "Anna Smith" of teacher A, assigned to the courses "English B1" (instruction "en", target "en") at the oldest time, "Литература 9 класс" (instruction "ru", no target) at the newest time and "Maths" (instruction "en", no target) at a middle time, where the courses were created in the opposite order
- **WHEN** Anna lists her courses
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and the titles "Литература 9 класс", "Maths", "English B1" in that order; every item has exactly `id`, `title`, `instructionLanguage` and `targetLanguage`, with the course's own values, `targetLanguage` present and null for the two courses without a target; and there is no `createdAt`, `teacherId` or `assignedAt` anywhere in the body

#### Scenario: student-content/R1-S2 Courses assigned at the same time are ordered by id
- **GIVEN** a logged-in student with three courses of teacher A assigned at the same time, with the fixed course ids ending in 0001, 0002 and 0003, assigned in the order 0002, 0003, 0001
- **WHEN** the student lists their courses
- **THEN** the response is 200 with the three courses in the order of ids 0001, 0002, 0003

#### Scenario: student-content/R1-S3 Only the courses assigned to the student are listed
- **GIVEN** teacher A with the courses "English B1" and "Maths" and the students "Anna" (assigned to "English B1" only) and "Борис" (assigned to "Maths" only), and teacher B with the course "Грамматика" and the student "Вера" assigned to it
- **WHEN** "Anna" lists her courses, then "Борис", then "Вера"
- **THEN** "Anna" gets only "English B1", "Борис" gets only "Maths", "Вера" gets only "Грамматика", and no response contains a title of a course that is not in its own list

#### Scenario: student-content/R1-S4 No assignments, a removed student and a student of a deactivated teacher get an empty list
- **GIVEN** teacher A with the students "Anna" (assigned to a course), "Борис" (assigned to the same course) and "Вера" (assigned to no course), and teacher B with a student "Дина" assigned to a course
- **WHEN** "Вера" lists her courses; teacher A removes "Борис" as a student and "Борис" lists his courses; the admin deactivates teacher B and "Дина" lists her courses; and "Anna" lists her courses
- **THEN** the responses for "Вера", "Борис" and "Дина" are 200 with an empty array and a `Cache-Control` containing `no-store`, and the response for "Anna" has her course

#### Scenario: student-content/R1-S5 The list follows the teacher's assignments on the next read
- **GIVEN** a logged-in student of teacher A with the course "English B1" assigned and the teacher's assignment endpoints, and a second course "Maths" not assigned
- **WHEN** the student lists their courses, the teacher assigns "Maths", the student lists again, the teacher removes the assignment of "English B1", and the student lists a third time
- **THEN** the three lists are "English B1"; "Maths" then "English B1"; and "Maths"

#### Scenario: student-content/R1-S6 Only students read, and only with an active session
- **GIVEN** a logged-in teacher A, a logged-in admin, a client with no session, and a logged-in student with an assigned course whose account is then set inactive directly in the database
- **WHEN** teacher A, the admin and the client each list the courses, and the student lists them with the old session
- **THEN** the teacher's and the admin's responses are 403 `FORBIDDEN`, and the client's and the student's responses are 401 `UNAUTHENTICATED`

### Requirement: R2 A student lists the lessons of an assigned course
`GET /api/student/courses/{courseId}/lessons` SHALL return 200 with all lessons of a course assigned to the logged-in student, as an unpaginated JSON array in `position` order of `{id, title, open}` and no other property. `open` SHALL be true only when the teacher has opened the lesson for this student; another student's access does not show, and a lesson is closed by default. The titles of closed lessons are visible in this list; their content is not (see R4). An assigned course without lessons gives an empty array. An unassigned, foreign, unknown or malformed course id, a removed student and a student of a deactivated teacher get 404 `NOT_FOUND` with no `errors` property and no title in the body. The response SHALL have `no-store` in `Cache-Control`. A teacher or admin gets 403 `FORBIDDEN`; no session and an inactive student account with an old session get 401 `UNAUTHENTICATED`, both before the 404.

#### Scenario: student-content/R2-S1 Lessons are listed in position order with this student's open mark
- **GIVEN** teacher A with the course "English B1" with the lessons "Greetings" (position 1), "Food" (position 2) and "Travel" (position 3), created in the order "Greetings", "Food", "Travel" and then "Travel" moved to position 2, the students "Anna" and "Борис" assigned to it, "Food" open for "Anna" only and "Greetings" open for "Борис" only, and a second course "Maths" of teacher A with the lesson "Algebra" open for "Anna"
- **WHEN** "Anna" lists the lessons of "English B1"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and the lessons "Greetings", "Travel", "Food" in that order, `open` false for "Greetings" and "Travel" and true for "Food", every item with exactly `id`, `title` and `open`, no `position`, `openedAt`, `parts`, `items` or `content` anywhere in the body, the titles of the closed lessons present, and nothing about "Algebra"

#### Scenario: student-content/R2-S2 A Russian course with Cyrillic lesson titles
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, with the lessons "Басни Крылова" (open for her) and "Пушкин" (closed), each with a part and an item
- **WHEN** "Анна Иванова" lists the lessons of the course
- **THEN** the response is 200 with "Басни Крылова" with `open` true and "Пушкин" with `open` false, both titles returned exactly as stored, readable as UTF-8, and no part or item title of either lesson in the body

#### Scenario: student-content/R2-S3 Lessons are closed by default and the mark follows the teacher's open and close
- **GIVEN** a logged-in student with a course assigned, with the lessons "Greetings" and "Food" never opened for them, and the teacher's lesson-access endpoints
- **WHEN** the student lists the lessons, the teacher opens "Greetings", the student lists again, the teacher closes "Greetings", and the student lists a third time
- **THEN** `open` is false for both lessons in the first list, true for "Greetings" only in the second, and false for both in the third, with the same two titles each time

#### Scenario: student-content/R2-S4 A course without lessons gives an empty list
- **GIVEN** a logged-in student with an assigned course that has no lessons
- **WHEN** the student lists the lessons of the course
- **THEN** the response is 200 with an empty array and a `Cache-Control` containing `no-store`

#### Scenario: student-content/R2-S5 A course that is not assigned to the student is not found
- **GIVEN** teacher A with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra") and the students "Anna" (assigned to "English B1" only) and "Вера" (assigned to no course), and teacher B with the course "Грамматика" (lesson "Глагол") and the student "Борис" assigned to it
- **WHEN** "Anna" lists the lessons of "Maths", of "Грамматика", of an unknown course id and of the course id "not-a-uuid"; "Вера" lists the lessons of "English B1"; and "Борис" lists the lessons of "English B1"
- **THEN** all six responses are 404 `NOT_FOUND` with no `errors` property and a `Cache-Control` containing `no-store`, and none contains "Greetings", "Algebra", "Глагол", "English B1", "Maths" or "Грамматика"

#### Scenario: student-content/R2-S6 A removed student and a student of a deactivated teacher get not found
- **GIVEN** teacher A with two students "Anna" and "Борис" assigned to a course with a lesson, and teacher B with a student "Вера" assigned to a course with a lesson
- **WHEN** teacher A removes "Борис" as a student, the admin deactivates teacher B, and then "Борис" lists the lessons of teacher A's course, "Вера" lists the lessons of teacher B's course, and "Anna" lists the lessons of teacher A's course
- **THEN** the responses for "Борис" and "Вера" are 404 `NOT_FOUND` with no `errors` property and contain no title of a lesson or a course, and the response for "Anna" is 200 with the lesson

#### Scenario: student-content/R2-S7 Only active students read, and a role or session error comes before a malformed id
- **GIVEN** a course with a lesson assigned to a logged-in student, a logged-in teacher A, a logged-in admin, a client with no session, and a second logged-in student of the same course whose account is then set inactive directly in the database
- **WHEN** teacher A, the admin and the client each list the lessons of the course, then each lists the lessons of the course "not-a-uuid", and the second student lists the lessons of the course with the old session
- **THEN** the teacher's and the admin's responses are 403 `FORBIDDEN`, the client's responses are 401 `UNAUTHENTICATED`, in both calls, none is a 404, and the second student's response is 401 `UNAUTHENTICATED`
