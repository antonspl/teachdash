# content-delete-impact Specification

## Purpose
Lets a teacher read, before deleting a lesson, a part or an item, how many students the lesson is open for. The count reads lesson access only and changes nothing.

## Requirements

### Requirement: R1 A teacher reads how many students a lesson delete affects
`GET /api/teacher/courses/{courseId}/lessons/{lessonId}/delete-impact` SHALL return 200 with `{ "affectedStudents": n }`, n being the number of students the caller's lesson is open for (lesson-access R1, R3: removed access is gone). Students only assigned are not counted. It MUST change nothing. A foreign, unknown, malformed or misplaced id gives 404 `NOT_FOUND` naming no resource. Checks: role (403), no or deactivated session (401), then 404.

#### Scenario: content-delete-impact/R1-S1 Only students with the lesson open are counted, in en and ru courses
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with the lessons "Greetings" and "Food", ten students assigned to it, "Greetings" open for two of them and "Food" open for three; and the course "Литература 9 класс" (instruction "ru", no target) with the lesson "Басни Крылова", the students "Анна Иванова" and "Борис" assigned to it, the lesson open for "Анна Иванова" only; and answers: of the two students "Greetings" is open for, one has answers in it and one has none, and a third student has answers in it but has had the access removed
- **WHEN** teacher A reads the delete impact of "Greetings", of "Food" and of "Басни Крылова"
- **THEN** the responses are 200 with `affectedStudents` 2, 3 and 1, each body has exactly the one property `affectedStudents`, and no answer or progress of any student changes the number

#### Scenario: content-delete-impact/R1-S2 A lesson open for nobody counts zero
- **GIVEN** a logged-in teacher A with the course "English B1" with the lessons "Greetings" (two students assigned, closed for both) and "Food", and a course "Maths" with a lesson "Algebra" and no assigned student
- **WHEN** teacher A reads the delete impact of "Greetings" and of "Algebra"
- **THEN** both responses are 200 with `affectedStudents` 0

#### Scenario: content-delete-impact/R1-S3 Removed access, other lessons, other courses and other teachers are not counted
- **GIVEN** a logged-in teacher A with the course "English B1" (lessons "Greetings" and "Food") and the course "Литература 9 класс" (lesson "Басни Крылова"), the students "Anna", "Борис", "Вера" and "Дина" assigned to "English B1" with "Greetings" open for all four, and "Anna" and "Борис" also assigned to "Литература 9 класс" with "Басни Крылова" open for both; "Food" open for "Anna" only; and teacher B with a course, a lesson and a student with the lesson open
- **WHEN** teacher A reads the impact of "Greetings", then unassigns "Anna" from "English B1" and reads it again, then removes "Борис" and reads it again
- **THEN** the three reads of "Greetings" are 200 with `affectedStudents` 4, 3 and 2; afterwards the impact of "Food" is 0 (its only access was "Anna"'s), the impact of "Басни Крылова" is 1 (only "Anna" is left), and teacher B's lesson still has its access stored

#### Scenario: content-delete-impact/R1-S4 Another teacher's, unknown, malformed and misplaced ids are not found
- **GIVEN** teacher A logged in with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra"), and teacher B's course "Грамматика" with the lesson "Падежи", both open for a student
- **WHEN** teacher A reads the delete impact of: (1) "Падежи" under "Грамматика", (2) "Падежи" under "English B1", (3) "Greetings" under "Грамматика", (4) "Algebra" under "English B1", (5) an unknown lesson id under "English B1", (6) the lesson id "not-a-uuid" under "English B1", (7) "Greetings" under an unknown course id, (8) "Greetings" under the course "not-a-uuid"
- **THEN** all eight responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Грамматика" or "Падежи", and no `affectedStudents` is returned

#### Scenario: content-delete-impact/R1-S5 Only active teachers read the impact, and role and session errors come first
- **GIVEN** a lesson of teacher A open for a student, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each read the impact of the lesson, teacher B reads it without a CSRF token, and the admin and teacher A each read the lesson "not-a-uuid" in the course "not-a-uuid"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's response is 404 `NOT_FOUND` (the GET needs no CSRF token), and for the malformed ids the admin's response is 403 and teacher A's is 401, neither is a 404

#### Scenario: content-delete-impact/R1-S6 Reading the impact changes nothing and follows a later delete
- **GIVEN** a logged-in teacher A with a lesson open for two students, and the lesson's `updatedAt`, position and accesses recorded
- **WHEN** teacher A reads the impact twice, deletes the lesson, and reads the impact again
- **THEN** the first two responses are 200 with `affectedStudents` 2 and, before the delete, the lesson, its `updatedAt`, its position and both accesses are exactly as recorded; the last response is 404 `NOT_FOUND`

### Requirement: R2 A teacher reads how many students a part or item delete affects
`GET /api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/delete-impact` and `GET /api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items/{itemId}/delete-impact` SHALL return 200 with `{ "affectedStudents": n }`, n being the parent lesson's count as in R1, the same for every part and item of it. They MUST change nothing. A foreign, unknown, malformed or misplaced id gives 404 `NOT_FOUND` naming no resource. Checks: as R1.

#### Scenario: content-delete-impact/R2-S1 A part and an item give the count of their lesson, in en and ru courses
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with the lesson "Greetings" open for two of ten assigned students, with the parts "Warm-up" and "Wrap-up", and an item of the type `test-note` in each; and the course "Литература 9 класс" (instruction "ru", no target) with the lesson "Басни Крылова" open for one student, with the part "Разминка" and a `test-note` item "Стрекоза"; and answers: of the two students "Greetings" is open for, one has answers in it and one has none, and a third student has answers in it but has had the access removed
- **WHEN** teacher A reads the delete impact of both parts and both items of "Greetings", and of the part "Разминка" and the item "Стрекоза"
- **THEN** all six responses are 200, the four of "Greetings" have `affectedStudents` 2 and the two of "Басни Крылова" have 1, and each body has exactly the one property `affectedStudents`

#### Scenario: content-delete-impact/R2-S2 A part or item of a lesson open for nobody counts zero, and removed access is not counted
- **GIVEN** a logged-in teacher A with the lesson "Greetings" with a part and an item, and three students assigned to the course, the lesson open for two of them
- **WHEN** teacher A reads the impact of the part and of the item, unassigns one of the two students and reads both again, and then closes the lesson for the other student and reads both again
- **THEN** the responses are 200 with `affectedStudents` 2 and 2, then 1 and 1, then 0 and 0

#### Scenario: content-delete-impact/R2-S3 Another teacher's, unknown, malformed and misplaced ids are not found for a part
- **GIVEN** teacher A logged in with the courses "English B1" and "Maths", the lessons "Fractions" and "Decimals" in "Maths" with the parts "Halves" in "Fractions" and "Tenths" in "Decimals", and teacher B's course "Грамматика" with the lesson "Падежи" that has the part "Разминка", all open for a student
- **WHEN** teacher A reads the delete impact of the part: (1) "Разминка" under teacher B's course and lesson, (2) "Разминка" under "Maths" and "Fractions", (3) "Halves" under teacher B's course and lesson, (4) an unknown part id under "Maths" and "Fractions", (5) the part id "not-a-uuid" under "Maths" and "Fractions", (6) "Tenths" under "Maths" and "Fractions", (7) "Halves" under "English B1" and "Fractions", (8) "Halves" under "Maths" and an unknown lesson id, (9) "Halves" under "Maths" and the lesson "not-a-uuid", (10) "Halves" under an unknown course id
- **THEN** all responses are 404 with code `NOT_FOUND` and no `errors` property, and none contains "Грамматика", "Падежи" or "Разминка"

#### Scenario: content-delete-impact/R2-S4 Another teacher's, unknown, malformed and misplaced ids are not found for an item
- **GIVEN** teacher A logged in with the course "Maths" with the lesson "Fractions" that has the parts "Halves" (item "One half") and "Thirds" (item "One third"), the lesson "Decimals" with the part "Tenths", and teacher B's course "Грамматика" with the lesson "Падежи", the part "Разминка" and the item "Родительный", all open for a student
- **WHEN** teacher A reads the delete impact of the item: (1) "Родительный" under teacher B's course, lesson and part, (2) "Родительный" under "Maths", "Fractions" and "Halves", (3) "One half" under teacher B's course, lesson and part, (4) an unknown item id under "Maths", "Fractions" and "Halves", (5) the item id "not-a-uuid" under "Maths", "Fractions" and "Halves", (6) "One third" under "Maths", "Fractions" and "Halves", (7) "One half" under "Maths", "Decimals" and "Tenths" (a valid course, lesson and part chain; only the item is in another part), (8) "One half" under "Maths", "Decimals" and "Halves" (only the lesson is wrong), (9) "One half" under "Maths", "Fractions" and an unknown part id, (10) "One half" under "Maths", "Fractions" and the part "not-a-uuid"
- **THEN** all responses are 404 with code `NOT_FOUND` and no `errors` property, and none contains "Грамматика", "Падежи", "Разминка" or "Родительный"

#### Scenario: content-delete-impact/R2-S5 Only active teachers read the impact of a part or item, and role and session errors come first
- **GIVEN** a part with an item in a lesson of teacher A open for a student, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each read the impact of the part and of the item, teacher B reads both, and the admin and teacher A each read the item "not-a-uuid" under the part, lesson and course "not-a-uuid"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's are 404 `NOT_FOUND`, and for the malformed ids the admin's response is 403 and teacher A's is 401, neither is a 404

#### Scenario: content-delete-impact/R2-S6 Reading the impact changes nothing and follows a later delete
- **GIVEN** a logged-in teacher A with a lesson open for two students, with a part with two items, and the `updatedAt`, positions and accesses recorded
- **WHEN** teacher A reads the impact of the part and of the first item twice, deletes the first item, reads the impact of that item and of the part, deletes the part, and reads the impact of the part and of the second item
- **THEN** before any delete the four reads are 200 with `affectedStudents` 2 and everything is exactly as recorded; after the item delete the item's read is 404 and the part's read is 200 with 2; after the part delete both reads are 404 `NOT_FOUND`
