## ADDED Requirements

### Requirement: R1 A teacher opens and closes a lesson for a student
`PUT /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/access` SHALL open the lesson for the course's assigned student and return 204, keeping `openedAt` if already open. `DELETE` on the same path SHALL close it and return 204, also if already closed. Closed by default. A foreign, unknown or malformed id, an unassigned student or another course's lesson gives 404 `NOT_FOUND`. Checks: CSRF and role (403), deactivated (401), then ids (404): course, student, lesson.

#### Scenario: lesson-access/R1-S1 Open an English lesson
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with the lessons "Greetings" and "Food", the student "Anna Smith" assigned to the course, and the clock fixed
- **WHEN** teacher A opens "Greetings" for the student
- **THEN** the response is 204 with an empty body, exactly one access is stored, for that course, student and lesson, with `openedAt` equal to the fixed clock value, and "Food" is still closed

#### Scenario: lesson-access/R1-S2 Open a Cyrillic lesson of a Russian course
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with the lesson "Басни Крылова" and the student "Анна Иванова" assigned to it
- **WHEN** teacher A opens the lesson for the student
- **THEN** the response is 204 with an empty body, and the lesson is stored as open for the student

#### Scenario: lesson-access/R1-S3 Opening again is a no-op
- **GIVEN** a logged-in teacher A with a course, a lesson and an assigned student, the lesson opened at a time T, and the clock advanced by one hour
- **WHEN** teacher A opens the lesson for the student again
- **THEN** the response is 204 with an empty body, exactly one access is stored, and its `openedAt` is still T

#### Scenario: lesson-access/R1-S4 Close a lesson, also when it is already closed
- **GIVEN** a logged-in teacher A with a course with the lessons "Greetings", "Food" and "Travel", and the students "Anna" and "Борис" assigned to it, with "Greetings" and "Food" open for "Anna", "Greetings" open for "Борис" and "Travel" closed for both
- **WHEN** teacher A closes "Greetings" for "Anna", then closes it for "Anna" again, and then closes "Travel" for "Anna"
- **THEN** all three responses are 204 with an empty body, "Anna" has only "Food" open, and "Борис" still has "Greetings" open

#### Scenario: lesson-access/R1-S5 Access is independent per student, lesson and course
- **GIVEN** a logged-in teacher A with the courses "English B1" (lessons "Greetings" and "Food") and "Литература 9 класс" (lesson "Басни Крылова"), the students "Anna" (assigned to both courses) and "Борис" (assigned to "English B1" only)
- **WHEN** teacher A opens "Greetings" for "Anna" and for "Борис", "Food" for "Anna", and "Басни Крылова" for "Anna", and then closes "Greetings" for "Борис"
- **THEN** all responses are 204, and exactly three accesses are stored: "Greetings" and "Food" for "Anna" in "English B1", and "Басни Крылова" for "Anna"

#### Scenario: lesson-access/R1-S6 Another teacher's, unknown, malformed and mismatched ids are not found on open
- **GIVEN** teacher A logged in with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra"), a student "Anna" assigned to "English B1" and a student "Вера" assigned to no course, a student "Борис" of teacher B, an admin, and teacher B's course "Грамматика" with the lesson "Глагол" and "Борис" assigned to it
- **WHEN** teacher A opens "Greetings" in "English B1" for "Борис", for "Вера", for the admin's id, for an unknown student id and for the student id "not-a-uuid"; opens "Глагол" and "Greetings" in "Грамматика" for "Anna"; opens a lesson for "Anna" in a course with an unknown id and in the course "not-a-uuid"; and opens in "English B1" for "Anna" the lesson "Algebra" of her other course, the lesson "Глагол" of teacher B, an unknown lesson id and the lesson id "not-a-uuid"
- **THEN** all thirteen responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Борис", "Вера", "Грамматика" or "Глагол", and no access is stored

#### Scenario: lesson-access/R1-S7 Another teacher's, unknown and malformed ids are not found on close
- **GIVEN** teacher A logged in with the course "English B1" (lesson "Greetings") and the students "Anna" (assigned, "Greetings" open) and "Вера" (not assigned), another course "Maths" of teacher A with the lesson "Algebra", and teacher B's course "Грамматика" with the lesson "Глагол" and the student "Борис" assigned to it, with "Глагол" open for "Борис"
- **WHEN** teacher A closes "Greetings" for "Борис", for "Вера" and for an unknown student id; closes "Глагол" in "Грамматика" for "Anna"; closes in the course "not-a-uuid"; and closes in "English B1" for "Anna" the lesson "Algebra", the lesson "Глагол", an unknown lesson id and the lesson id "not-a-uuid"
- **THEN** all nine responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Борис", "Вера", "Грамматика" or "Глагол", and both open accesses are still stored

#### Scenario: lesson-access/R1-S8 Only active teachers change access
- **GIVEN** a course with a lesson and an assigned student of teacher A, the lesson open for the student, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each open and each close the lesson for the student, and teacher B does so without a CSRF token
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's responses are 401 with code `UNAUTHENTICATED`, teacher B's are 403 with code `CSRF_INVALID`, and the access is still stored and unchanged

#### Scenario: lesson-access/R1-S9 Checks run in a fixed order
- **GIVEN** a logged-in admin, a logged-in teacher A who is then deactivated, and a logged-in teacher B with a course, a lesson and a student of teacher B's, and a course, a lesson and a student of teacher A's
- **WHEN** the admin and teacher A each open the lesson "not-a-uuid" in the course "not-a-uuid" for the student "not-a-uuid", and teacher B opens teacher A's lesson in teacher A's course for teacher B's student, then teacher B's lesson in teacher B's course for teacher A's student, then teacher A's lesson in teacher B's course for teacher B's student
- **THEN** the admin's response is 403 with code `FORBIDDEN`, teacher A's is 401 with code `UNAUTHENTICATED`, and teacher B's three responses are 404 with code `NOT_FOUND`, none of which is a 400, and no access is stored

#### Scenario: lesson-access/R1-S10 Opening in parallel with the unassign or the student's removal leaves no access
- **GIVEN** a logged-in teacher A with a course with 5 lessons, a student "Анна" and a student "Boris" both assigned to the course, and the clock fixed
- **WHEN** teacher A unassigns "Анна" from the course and opens each of the 5 lessons for "Анна" at the same time, and then removes "Boris" and opens each of the 5 lessons for "Boris" at the same time
- **THEN** both the unassign and the removal responses are 204, each open response is 204 or 404 `NOT_FOUND` and none is a 500, "Анна" is not assigned to the course, "Boris" is no longer teacher A's student, and no access of either student is stored

### Requirement: R2 A teacher reads the lessons of a course with a student's access
`GET /api/teacher/courses/{courseId}/students/{studentId}/lessons` SHALL return 200 with all lessons of the caller's course for an assigned student, as an unpaginated array in `position` order of `{id, title, position, open, openedAt}` and no other property; `openedAt` is null when closed. A foreign, unknown or malformed id or an unassigned student gives 404 `NOT_FOUND`. Checks: role (403), deactivated (401), then ids (404): course, student. No CSRF check on a GET.

#### Scenario: lesson-access/R2-S1 Lessons are listed in position order with the student's access
- **GIVEN** a logged-in teacher A with the course "English B1" with the lessons "Greetings" (position 1), "Food" (position 2) and "Travel" (position 3), created in the order "Greetings", "Food", "Travel" and then "Travel" moved to position 2, and the student "Anna" assigned to it, with "Food" open for "Anna" since a time T
- **WHEN** teacher A lists the lessons of the course for "Anna"
- **THEN** the response is 200 with the lessons "Greetings", "Travel", "Food" in that order, positions 1, 2 and 3, `open` false for "Greetings" and "Travel" and true for "Food", and `openedAt` T for "Food" and null for the others

#### Scenario: lesson-access/R2-S2 A list item has exactly five properties
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" with the lessons "Басни Крылова" (open for the student since a time T) and "Пушкин" (closed), and the student "Анна Иванова" assigned to it
- **WHEN** teacher A lists the lessons of the course for the student
- **THEN** every item has exactly the properties `id`, `title`, `position`, `open` and `openedAt`, the first item has the lesson's id, the title "Басни Крылова", position 1, `open` true and `openedAt` T, and the second has the title "Пушкин", position 2, `open` false and `openedAt` null

#### Scenario: lesson-access/R2-S3 A course without lessons gives an empty list
- **GIVEN** a logged-in teacher A with a course with no lessons and an assigned student
- **WHEN** teacher A lists the lessons of the course for the student
- **THEN** the response is 200 with an empty array

#### Scenario: lesson-access/R2-S4 The list shows only this student's access in this course
- **GIVEN** a logged-in teacher A with the courses "English B1" (lessons "Greetings" and "Food") and "Maths" (lesson "Algebra"), the students "Anna" and "Борис" both assigned to both courses, with "Greetings" open for "Anna" and for "Борис", "Food" open for "Борис" only, and "Algebra" open for "Anna"
- **WHEN** teacher A lists the lessons of "English B1" for "Anna"
- **THEN** the response is 200 with exactly two items, "Greetings" with `open` true and "Food" with `open` false, and it does not contain "Algebra"

#### Scenario: lesson-access/R2-S5 Another teacher's, unknown and malformed ids are not found
- **GIVEN** teacher A logged in with the course "English B1" and the students "Anna" (assigned) and "Вера" (not assigned), a student "Борис" of teacher B, an admin, and teacher B's course "Грамматика" with the lesson "Глагол" and "Борис" assigned to it
- **WHEN** teacher A lists the lessons of "English B1" for "Борис", for "Вера", for the admin's id, for an unknown student id and for the student id "not-a-uuid", and lists the lessons of "Грамматика" for "Anna" and for "Борис", of a course with an unknown id and of the course "not-a-uuid" for "Anna"
- **THEN** all nine responses are 404 with code `NOT_FOUND` and no `errors` property, and none contains "Борис", "Вера", "Грамматика" or "Глагол"

#### Scenario: lesson-access/R2-S6 Only active teachers read, and checks run in a fixed order
- **GIVEN** a course with a lesson and an assigned student of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, and a client with a CSRF cookie and no session
- **WHEN** each of them lists the lessons of the course for the student, and the admin and teacher A then each list the lessons of the course "not-a-uuid" for the student "not-a-uuid"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's responses are 401 with code `UNAUTHENTICATED`, and for "not-a-uuid" the admin's response is 403 and teacher A's is 401, neither a 404

### Requirement: R3 Access is removed with the data it depends on
Access SHALL exist only while the student is assigned to the course and the lesson exists in it. Unassigning the student (course-assignment R3), removing the student (student-enrolment R4), deactivating the teacher (student-enrolment R7), deleting the lesson and deleting the course SHALL delete the matching access in the same transaction, for good. Other access stays. Assigning again after an unassign starts with all lessons closed.

#### Scenario: lesson-access/R3-S1 Unassigning deletes the access to that course only
- **GIVEN** a logged-in teacher A with the courses "English B1" (lesson "Greetings") and "Литература 9 класс" (lesson "Басни Крылова"), the students "Anna" and "Борис" assigned to both, and all four accesses open
- **WHEN** teacher A unassigns "Anna" from "English B1", and then assigns "Anna" to "English B1" again
- **THEN** both responses are 204, "Anna" has "Басни Крылова" open and "Greetings" closed, the list of the lessons of "English B1" for "Anna" shows every lesson closed, and "Борис" still has both lessons open

#### Scenario: lesson-access/R3-S2 Removing a student deletes all of the student's access
- **GIVEN** teacher A with the courses "English B1" (lesson "Greetings") and "Литература 9 класс" (lesson "Басни Крылова"), the students "Anna" and "Анна" assigned to both with all their lessons open, and teacher B with a course, a lesson and the student "Глеб" with the lesson open
- **WHEN** teacher A removes "Anna", and then registers "Anna" again as the student of teacher A and assigns "Anna" to "English B1"
- **THEN** the removal response is 204, the access of "Anna" is deleted so that the list of the lessons of "English B1" for "Anna" shows every lesson closed, "Анна" still has both lessons open, and "Глеб" still has the lesson open

#### Scenario: lesson-access/R3-S3 Deactivating a teacher deletes the access of the teacher's students
- **GIVEN** teacher A with a password, the course "English B1" (lesson "Greetings") and the student "Anna" assigned to it with the lesson open, and teacher B with a course, a lesson and the student "Глеб" with the lesson open
- **WHEN** the admin deactivates teacher A and then reactivates teacher A
- **THEN** the deactivation response is 204, no access of teacher A's course is stored, "Глеб" still has the lesson open, and after the reactivation teacher A can log in, the course and its lesson still exist, and a new assignment of a new student shows every lesson closed

#### Scenario: lesson-access/R3-S4 Deleting a lesson deletes its access
- **GIVEN** a logged-in teacher A with the course "English B1" with the lessons "Greetings", "Food" and "Travel", and the students "Anna" and "Борис" assigned to it, with all three lessons open for both
- **WHEN** teacher A deletes the lesson "Food"
- **THEN** the response is 204, no access to "Food" is stored, the list for "Anna" and for "Борис" has "Greetings" at position 1 and "Travel" at position 2, both open, and a lesson created afterwards in the course is closed for both

#### Scenario: lesson-access/R3-S5 Deleting a course deletes the access to its lessons
- **GIVEN** a logged-in teacher A with the courses "English B1" (lesson "Greetings") and "Литература 9 класс" (lesson "Басни Крылова"), the student "Anna" assigned to both with both lessons open, and teacher B with a course, a lesson and the student "Глеб" with the lesson open
- **WHEN** teacher A deletes "English B1"
- **THEN** the response is 204, no access to "Greetings" is stored, "Anna" still has "Басни Крылова" open, and "Глеб" still has the lesson open
