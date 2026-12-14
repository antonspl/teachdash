## ADDED Requirements

### Requirement: R4 A teacher reads the students of a course with one lesson's access
`GET /api/teacher/courses/{courseId}/lessons/{lessonId}/students` SHALL return 200 with the students assigned to the caller's course, as an unpaginated array of `{id, name, open, openedAt}` and no other property, ordered by name as course-assignment R2, then by id; `openedAt` is null when closed. A foreign, unknown or malformed id or a lesson of another course gives 404 `NOT_FOUND`. Checks: role (403), session (401), then 404; no CSRF. The 200 carries `no-store`.

#### Scenario: lesson-access/R4-S1 Students are listed by name, in English and Russian, with the lesson's state
- **GIVEN** a logged-in teacher A with the course "English B1" with the lessons "Greetings" and "Food", and the students "Boris", "anna", "Ёлка", "Анна", "яна" and two students both named "Zed" assigned to it, inserted in that order, with "Greetings" open for "Анна" since a time T and closed for the others
- **WHEN** teacher A lists the students of the course for "Greetings"
- **THEN** the response is 200 with the names "anna", "Boris", "Zed", "Zed", "Анна", "Ёлка", "яна" in that order, with the two "Zed" items ordered by id, `open` true and `openedAt` T for "Анна" only, and `open` false and `openedAt` null for the others

#### Scenario: lesson-access/R4-S2 A list item has exactly four properties and the response is not cached
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" with the lesson "Басни Крылова", and the student "Анна Иванова" with an email, assigned to it
- **WHEN** teacher A lists the students of the course for the lesson
- **THEN** the response is 200 with a `Cache-Control` containing `no-store`, and the one item has exactly the properties `id`, `name`, `open` and `openedAt`, with the student's id, the name "Анна Иванова", `open` false and `openedAt` null, and the response does not contain the email

#### Scenario: lesson-access/R4-S3 A course with no assigned students gives an empty list
- **GIVEN** a logged-in teacher A with a course with a lesson, and teacher A's own student assigned to no course
- **WHEN** teacher A lists the students of the course for the lesson
- **THEN** the response is 200 with an empty array

#### Scenario: lesson-access/R4-S4 The list shows only this lesson's access and this course's assigned students
- **GIVEN** a logged-in teacher A with the courses "English B1" (lessons "Greetings" and "Food") and "Maths" (lesson "Algebra"), the students "Anna" and "Борис" assigned to "English B1" and "Maths", with "Greetings" open for "Anna", "Food" open for "Борис", and "Algebra" open for both, teacher A's own student "Вера" assigned to no course, and teacher B's student "Глеб" with an open lesson in teacher B's course
- **WHEN** teacher A lists the students of "English B1" for "Greetings"
- **THEN** the response is 200 with exactly two items, "Anna" with `open` true and "Борис" with `open` false, and it does not contain "Вера" or "Глеб"

#### Scenario: lesson-access/R4-S5 Another teacher's, unknown, malformed and mismatched ids are not found
- **GIVEN** teacher A logged in with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra"), a student "Anna" assigned to "English B1", and teacher B's course "Грамматика" with the lesson "Глагол" and the student "Борис" assigned to it
- **WHEN** teacher A lists the students of "Грамматика" for "Глагол", of "Грамматика" for "Greetings", of a course with an unknown id and of the course "not-a-uuid" for "Greetings", and of "English B1" for the lesson "Глагол" of teacher B, the lesson "Algebra" of her other course, an unknown lesson id and the lesson id "not-a-uuid"
- **THEN** all eight responses are 404 with code `NOT_FOUND` and no `errors` property, and none contains "Борис", "Грамматика", "Глагол" or "Algebra"

#### Scenario: lesson-access/R4-S6 Only active teachers read, and a role or session error comes before a malformed id
- **GIVEN** a course with a lesson and an assigned student of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, and a client with a CSRF cookie and no session
- **WHEN** each of them lists the students of the course for the lesson, and the admin and teacher A then each list the students of the course "not-a-uuid" for the lesson "not-a-uuid"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's responses are 401 with code `UNAUTHENTICATED`, and for "not-a-uuid" the admin's response is 403 and teacher A's is 401, neither a 404
