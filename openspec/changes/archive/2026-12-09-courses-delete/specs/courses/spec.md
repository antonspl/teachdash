## ADDED Requirements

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
