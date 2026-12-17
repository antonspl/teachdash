# lesson-access Specification

## Purpose
Lets a teacher open and close each lesson of a course for each assigned student, read the course's lessons with their open state for one student, and read the course's students with their open state for one lesson. A teacher can also open or close all lessons of a course for one student, and one lesson for all students of the course. Access rows go away with the assignment, student, teacher, lesson or course they depend on.

## Requirements

### Requirement: R1 A teacher opens and closes a lesson for a student
`PUT /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/access` SHALL open the lesson for the course's assigned student and return 204, keeping `openedAt` if already open. `DELETE` on the same path SHALL close it and return 204, also if already closed. Closed by default. A foreign, unknown or malformed id, an unassigned student or another course's lesson gives 404 `NOT_FOUND`. Checks: CSRF and role (403), deactivated or no session (401), then 404.

#### Scenario: lesson-access/R1-S1 Open an English lesson and a Cyrillic lesson of a Russian course
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with the lessons "Greetings" and "Food", the student "Anna Smith" assigned to the course, and the clock fixed
- **WHEN** teacher A opens "Greetings" for the student
- **THEN** the response is 204 with an empty body, exactly one access is stored, for that course, student and lesson, with `openedAt` equal to the fixed clock value, and "Food" is still closed

Second part, in the same scenario:
- **GIVEN** also a course "Литература 9 класс" (instruction "ru", no target) with the lesson "Басни Крылова" and the student "Анна Иванова" assigned to it
- **WHEN** teacher A opens that lesson for "Анна Иванова"
- **THEN** the response is 204 with an empty body, and the lesson is stored as open for her

#### Scenario: lesson-access/R1-S2 Opening again is a no-op, close then open gives a new time
- **GIVEN** a logged-in teacher A with a course, a lesson and an assigned student, the lesson opened at a time T, and the clock advanced by one hour
- **WHEN** teacher A opens the lesson for the student again, then the clock advances by another hour, and teacher A closes the lesson and opens it again
- **THEN** all responses are 204 with an empty body, after the second open exactly one access is stored and its `openedAt` is T plus 2 hours (a new time), while after the first repeat it was still T

#### Scenario: lesson-access/R1-S3 Close a lesson, also when it is already closed
- **GIVEN** a logged-in teacher A with a course with the lessons "Greetings", "Food" and "Travel", and the students "Anna" and "Борис" assigned to it, with "Greetings" and "Food" open for "Anna", "Greetings" open for "Борис" and "Travel" closed for both
- **WHEN** teacher A closes "Greetings" for "Anna", then closes it for "Anna" again, and then closes "Travel" for "Anna"
- **THEN** all three responses are 204 with an empty body, "Anna" has only "Food" open, and "Борис" still has "Greetings" open

#### Scenario: lesson-access/R1-S4 Access is independent per student, lesson and course
- **GIVEN** a logged-in teacher A with the courses "English B1" (lessons "Greetings" and "Food") and "Литература 9 класс" (lesson "Басни Крылова"), the students "Anna" (assigned to both courses) and "Борис" (assigned to "English B1" only)
- **WHEN** teacher A opens "Greetings" for "Anna" and for "Борис", "Food" for "Anna", and "Басни Крылова" for "Anna", and then closes "Greetings" for "Борис"
- **THEN** all responses are 204, and exactly three accesses are stored: "Greetings" and "Food" for "Anna" in "English B1", and "Басни Крылова" for "Anna"

#### Scenario: lesson-access/R1-S5 Another teacher's, unknown, malformed and mismatched ids are not found on open
- **GIVEN** teacher A logged in with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra"), a student "Anna" assigned to "English B1", teacher A's own student "Вера" assigned to no course, teacher A's own student "Дина" assigned to "Maths" only, a student "Борис" of teacher B, an admin, and teacher B's course "Грамматика" with the lesson "Глагол" and "Борис" assigned to it
- **WHEN** teacher A opens "Greetings" in "English B1" for "Борис", for "Вера", for "Дина", for the admin's id, for an unknown student id and for the student id "not-a-uuid"; opens "Глагол" and "Greetings" in "Грамматика" for "Anna"; opens a lesson for "Anna" in a course with an unknown id and in the course "not-a-uuid"; and opens in "English B1" for "Anna" the lesson "Algebra" of her other course, the lesson "Глагол" of teacher B, an unknown lesson id and the lesson id "not-a-uuid"
- **THEN** all fourteen responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Борис", "Вера", "Дина", "Грамматика" or "Глагол", and no access is stored

#### Scenario: lesson-access/R1-S6 Another teacher's, unknown and malformed ids are not found on close
- **GIVEN** teacher A logged in with the course "English B1" (lesson "Greetings") and the students "Anna" (assigned, "Greetings" open), "Вера" (teacher A's own student, assigned to no course) and "Дина" (teacher A's own student, assigned to "Maths" only), another course "Maths" of teacher A with the lesson "Algebra", and teacher B's course "Грамматика" with the lesson "Глагол" and the student "Борис" assigned to it, with "Глагол" open for "Борис"
- **WHEN** teacher A closes "Greetings" for "Борис", for "Вера", for "Дина" and for an unknown student id; closes "Глагол" in "Грамматика" for "Anna"; closes in the course "not-a-uuid"; and closes in "English B1" for "Anna" the lesson "Algebra", the lesson "Глагол", an unknown lesson id and the lesson id "not-a-uuid"
- **THEN** all ten responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Борис", "Вера", "Дина", "Грамматика" or "Глагол", and both open accesses are still stored

#### Scenario: lesson-access/R1-S7 Only active teachers change access
- **GIVEN** a course with a lesson and an assigned student of teacher A, the lesson open for the student, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each open and each close the lesson for the student, and teacher B does so without a CSRF token
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's responses are 401 with code `UNAUTHENTICATED`, teacher B's are 403 with code `CSRF_INVALID`, and the access is still stored and unchanged

#### Scenario: lesson-access/R1-S8 A role or session error comes before a malformed id
- **GIVEN** a logged-in admin, and a logged-in teacher A who is then deactivated
- **WHEN** the admin and teacher A each open the lesson "not-a-uuid" in the course "not-a-uuid" for the student "not-a-uuid"
- **THEN** the admin's response is 403 with code `FORBIDDEN` and teacher A's is 401 with code `UNAUTHENTICATED`, neither is a 404

#### Scenario: lesson-access/R1-S9 Opening in parallel with the unassign or the student's removal gives 204 or 404 and leaves no orphan access
- **GIVEN** a logged-in teacher A with a course with 5 lessons, a student "Анна" and a student "Boris" both assigned to the course, and the clock fixed
- **WHEN** teacher A unassigns "Анна" from the course and opens each of the 5 lessons for "Анна" at the same time, and then removes "Boris" and opens each of the 5 lessons for "Boris" at the same time
- **THEN** both the unassign and the removal responses are 204, each open response is 204 or 404 `NOT_FOUND` and none is a 500, "Анна" is not assigned to the course, "Boris" is no longer teacher A's student, and no access of either student is stored

### Requirement: R2 A teacher reads the lessons of a course with a student's access
`GET /api/teacher/courses/{courseId}/students/{studentId}/lessons` SHALL return 200 with all lessons of the caller's course for an assigned student, as an unpaginated array in `position` order of `{id, title, position, open, openedAt}` and no other property; `openedAt` is null when closed. A foreign, unknown or malformed id or an unassigned student gives 404 `NOT_FOUND`. Checks: role (403), deactivated or no session (401), then 404. No CSRF check on a GET.

#### Scenario: lesson-access/R2-S1 Lessons are listed in position order with the student's access
- **GIVEN** a logged-in teacher A with the course "English B1" with the lessons "Greetings" (position 1), "Food" (position 2) and "Travel" (position 3), created in the order "Greetings", "Food", "Travel" and then "Travel" moved to position 2, and the student "Anna" assigned to it, with "Food" open for "Anna" since a time T
- **WHEN** teacher A lists the lessons of the course for "Anna"
- **THEN** the response is 200 with the lessons "Greetings", "Travel", "Food" in that order, positions 1, 2 and 3, `open` false for "Greetings" and "Travel" and true for "Food", and `openedAt` T for "Food" and null for the others

#### Scenario: lesson-access/R2-S2 A list item has exactly five properties, and a course without lessons gives an empty list
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" with the lessons "Басни Крылова" (open for the student since a time T) and "Пушкин" (closed), and the student "Анна Иванова" assigned to it
- **WHEN** teacher A lists the lessons of the course for the student
- **THEN** every item has exactly the properties `id`, `title`, `position`, `open` and `openedAt`, the first item has the lesson's id, the title "Басни Крылова", position 1, `open` true and `openedAt` T, and the second has the title "Пушкин", position 2, `open` false and `openedAt` null; and for a course with no lessons and an assigned student the response is 200 with an empty array

#### Scenario: lesson-access/R2-S3 The list shows only this student's access in this course
- **GIVEN** a logged-in teacher A with the courses "English B1" (lessons "Greetings" and "Food") and "Maths" (lesson "Algebra"), the students "Anna" and "Борис" both assigned to both courses, with "Greetings" open for "Anna" and for "Борис", "Food" open for "Борис" only, and "Algebra" open for "Anna"
- **WHEN** teacher A lists the lessons of "English B1" for "Anna"
- **THEN** the response is 200 with exactly two items, "Greetings" with `open` true and "Food" with `open` false, and it does not contain "Algebra"

#### Scenario: lesson-access/R2-S4 Another teacher's, unknown and malformed ids are not found
- **GIVEN** teacher A logged in with the course "English B1" and the students "Anna" (assigned), "Вера" (teacher A's own student, assigned to no course) and "Дина" (teacher A's own student, assigned to another course of teacher A only), a student "Борис" of teacher B, an admin, and teacher B's course "Грамматика" with the lesson "Глагол" and "Борис" assigned to it
- **WHEN** teacher A lists the lessons of "English B1" for "Борис", for "Вера", for "Дина", for the admin's id, for an unknown student id and for the student id "not-a-uuid", and lists the lessons of "Грамматика" for "Anna" and for "Борис", of a course with an unknown id and of the course "not-a-uuid" for "Anna"
- **THEN** all ten responses are 404 with code `NOT_FOUND` and no `errors` property, and none contains "Борис", "Вера", "Дина", "Грамматика" or "Глагол"

#### Scenario: lesson-access/R2-S5 Only active teachers read, and a role or session error comes before a malformed id
- **GIVEN** a course with a lesson and an assigned student of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, and a client with a CSRF cookie and no session
- **WHEN** each of them lists the lessons of the course for the student, and the admin and teacher A then each list the lessons of the course "not-a-uuid" for the student "not-a-uuid"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's responses are 401 with code `UNAUTHENTICATED`, and for "not-a-uuid" the admin's response is 403 and teacher A's is 401, neither a 404

### Requirement: R3 Access is removed with the data it depends on
Access SHALL exist only while the student is assigned to the course and the lesson exists in it. Unassigning the student (course-assignment R3), removing the student (student-enrolment R4), deactivating the teacher (student-enrolment R7), deleting the lesson and deleting the course SHALL delete the matching access. Other access stays. Assigning again after an unassign starts with all lessons closed.

#### Scenario: lesson-access/R3-S1 Unassigning deletes the access to that course only
- **GIVEN** a logged-in teacher A with the courses "English B1" (lesson "Greetings") and "Литература 9 класс" (lesson "Басни Крылова"), the students "Anna" and "Борис" assigned to both, and all four accesses open
- **WHEN** teacher A unassigns "Anna" from "English B1", and then assigns "Anna" to "English B1" again
- **THEN** both responses are 204, "Anna" has "Басни Крылова" open and "Greetings" closed, the list of the lessons of "English B1" for "Anna" shows every lesson closed, and "Борис" still has both lessons open

#### Scenario: lesson-access/R3-S2 Removing a student deletes all of the student's access
- **GIVEN** teacher A with the courses "English B1" (lesson "Greetings") and "Литература 9 класс" (lesson "Басни Крылова"), the students "Anna" and "Анна" assigned to both with all their lessons open, and teacher B with a course, a lesson and the student "Глеб" with the lesson open
- **WHEN** teacher A removes "Anna", and then registers "Anna" again as the student of teacher A and assigns "Anna" to "English B1"
- **THEN** the removal response is 204, the access of "Anna" is deleted so that the list of the lessons of "English B1" for "Anna" shows every lesson closed, "Анна" still has both lessons open, and "Глеб" still has the lesson open

#### Scenario: lesson-access/R3-S3 Deactivating a teacher deletes the access of the teacher's students
- **GIVEN** teacher A with the course "English B1" (lesson "Greetings") and the student "Anna" assigned to it with the lesson open, and teacher B with a course, a lesson and the student "Глеб" with the lesson open
- **WHEN** the admin deactivates teacher A
- **THEN** the response is 204, no access of teacher A's course is stored, and "Глеб" still has the lesson open

#### Scenario: lesson-access/R3-S4 Deleting a lesson deletes its access
- **GIVEN** a logged-in teacher A with the course "English B1" with the lessons "Greetings", "Food" and "Travel", and the students "Anna" and "Борис" assigned to it, with all three lessons open for both
- **WHEN** teacher A deletes the lesson "Food"
- **THEN** the response is 204, no access to "Food" is stored, the list for "Anna" and for "Борис" has "Greetings" at position 1 and "Travel" at position 2, both open, and a lesson created afterwards in the course is closed for both

#### Scenario: lesson-access/R3-S5 Deleting a course deletes the access to its lessons
- **GIVEN** a logged-in teacher A with the courses "English B1" (lesson "Greetings") and "Литература 9 класс" (lesson "Басни Крылова"), the student "Anna" assigned to both with both lessons open, and teacher B with a course, a lesson and the student "Глеб" with the lesson open
- **WHEN** the course "English B1" is deleted (the course row may be deleted directly; the endpoint is covered by courses R6)
- **THEN** no access to "Greetings" is stored, "Anna" still has "Басни Крылова" open, and "Глеб" still has the lesson open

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

### Requirement: R5 A teacher opens and closes all lessons of a course for a student
`PUT /api/teacher/courses/{courseId}/students/{studentId}/lessons/access` SHALL open every lesson of the course for the assigned student and return 204; `DELETE` SHALL close every one. Lessons already in the wanted state keep their `openedAt`, closing keeps answers, and a course without lessons gives 204 and changes nothing. A foreign, unknown or malformed id or an unassigned student gives 404 `NOT_FOUND`. Checks: CSRF and role (403), deactivated or no session (401), then 404.

#### Scenario: lesson-access/R5-S1 Open all lessons, existing ones keep their time, a large course is one call
- **GIVEN** a logged-in teacher A with the course "English B1" with the lessons "Greetings", "Food" and "Travel", the students "Anna" and "Борис" assigned to it, "Greetings" open for "Anna" since a time T, "Food" open for "Борис", the clock fixed at a later time, and a course "Литература 9 класс" with the lesson "Басни Крылова" with "Anna" assigned to it
- **WHEN** teacher A opens all lessons of "English B1" for "Anna"
- **THEN** the response is 204 with an empty body, "Anna" has all three lessons open, "Greetings" with `openedAt` T and the other two with `openedAt` equal to the fixed clock value, "Борис" has only "Food" open, and "Басни Крылова" is still closed for "Anna"

Second part, in the same scenario:
- **GIVEN** also a course with 100 lessons and "Anna" assigned to it
- **WHEN** teacher A opens all lessons of that course for "Anna", and then opens them again
- **THEN** both responses are 204, 100 accesses are stored for "Anna" in that course, all with the same `openedAt`

#### Scenario: lesson-access/R5-S2 Close all lessons of one course for one student
- **GIVEN** a logged-in teacher A with the courses "English B1" (lessons "Greetings", "Food", "Travel") and "Maths" (lesson "Algebra"), the students "Anna" and "Борис" assigned to both, all lessons open for both except "Travel" closed for "Anna"
- **WHEN** teacher A closes all lessons of "English B1" for "Anna", and then closes them again
- **THEN** both responses are 204 with an empty body, "Anna" has no lesson of "English B1" open, "Anna" still has "Algebra" open, and "Борис" still has all his accesses

#### Scenario: lesson-access/R5-S3 Closing keeps the answers and reopening shows them
- **GIVEN** a logged-in teacher A with a course with a lesson with an item, an assigned student "Анна" with a saved answer to it, and the lesson open for her
- **WHEN** teacher A closes all lessons of the course for her and then opens them again
- **THEN** both responses are 204, her answer is stored after the close, and after the reopen she reads it again as `answers` R1-S8

#### Scenario: lesson-access/R5-S4 Closing removes the student from a live session of a closed lesson
- **GIVEN** a logged-in teacher A with a course with the lessons "Greetings" and "Food", the students "Anna" and "Борис" assigned to it, both lessons open for both, and a live session on "Greetings" with both as participants
- **WHEN** teacher A closes all lessons of the course for "Anna"
- **THEN** the response is 204, "Anna" is no longer a participant, "Борис" still is, and the live session is still running

#### Scenario: lesson-access/R5-S5 A course without lessons gives 204 and changes nothing
- **GIVEN** a logged-in teacher A with a course with no lessons and an assigned student "Anna", and another course with a lesson open for "Anna"
- **WHEN** teacher A opens and then closes all lessons of the empty course for "Anna"
- **THEN** both responses are 204 with an empty body and the other course's access for "Anna" is unchanged, and no access is stored for the empty course

#### Scenario: lesson-access/R5-S6 Another teacher's, unknown, malformed and unassigned ids are not found
- **GIVEN** teacher A logged in with the course "English B1" (lesson "Greetings") with "Anna" assigned and "Greetings" open for her, teacher A's own student "Вера" assigned to no course, teacher A's own student "Дина" assigned to another course of hers only, and teacher B's course "Грамматика" with the lesson "Глагол" and the student "Борис" assigned to it with "Глагол" open for him
- **WHEN** teacher A opens and closes all lessons for "Борис", "Вера", "Дина", an unknown student id and "not-a-uuid" in "English B1"; for "Anna" in "Грамматика", in a course with an unknown id and in the course "not-a-uuid"; and for "Борис" in "Грамматика"
- **THEN** all responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Борис", "Вера", "Дина", "Грамматика" or "Глагол", and the accesses of "Anna" and "Борис" are unchanged and no access is stored for "Вера" or "Дина"

#### Scenario: lesson-access/R5-S7 Only active teachers change access, and a role or session error comes before a malformed id
- **GIVEN** a course with a lesson and an assigned student of teacher A, the lesson open for the student, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each open and each close all lessons for the student, teacher B does so without a CSRF token, and the admin and teacher A each open all lessons of the course "not-a-uuid" for the student "not-a-uuid"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's are 403 with code `CSRF_INVALID`, for "not-a-uuid" the admin's response is 403 and teacher A's is 401, neither a 404, and the access is unchanged

#### Scenario: lesson-access/R5-S8 Bulk calls in parallel with single calls, the unassign or a lesson delete give 204 or 404 and leave no orphan access
- **GIVEN** a logged-in teacher A with a course with 5 lessons, the students "Анна" and "Boris" assigned to it, and the clock fixed
- **WHEN** teacher A unassigns "Анна" and opens all lessons for "Анна" at the same time, then deletes a lesson of the course while opening all lessons for "Boris", closing all lessons for him and opening and closing single lessons for him at the same time, and finally removes "Boris" while opening all lessons for him and closing all lessons for him at the same time
- **THEN** the unassign, the delete and the removal are 204, each bulk and single response is 204 or 404 `NOT_FOUND` and none is a 500, "Анна" is not assigned and has no access in the course, the deleted lesson has no access, and no access of "Boris" is stored after his removal

### Requirement: R6 A teacher opens and closes one lesson for all students of a course
`PUT /api/teacher/courses/{courseId}/lessons/{lessonId}/access` SHALL open the lesson for every student assigned to the course and return 204; `DELETE` SHALL close it for every one. Students already in the wanted state keep their `openedAt`, closing keeps answers, and a course without assigned students gives 204 and changes nothing. A foreign, unknown or malformed id or a lesson of another course gives 404 `NOT_FOUND`. Checks: CSRF and role (403), deactivated or no session (401), then 404.

#### Scenario: lesson-access/R6-S1 Open one lesson for all students, existing ones keep their time, a large course is one call
- **GIVEN** a logged-in teacher A with the course "English B1" with the lessons "Greetings" and "Food", the students "Anna", "Борис" and "Вера" assigned to it, "Greetings" open for "Anna" since a time T, "Food" open for "Борис", the clock fixed at a later time, teacher A's own student "Дина" assigned to no course, and a course "Maths" with the lesson "Algebra" with "Anna" assigned to it
- **WHEN** teacher A opens "Greetings" for all students of "English B1"
- **THEN** the response is 204 with an empty body, "Greetings" is open for "Anna" with `openedAt` T and for "Борис" and "Вера" with `openedAt` equal to the fixed clock value, "Food" is open only for "Борис", "Algebra" is still closed for "Anna", and "Дина" has no access

Second part, in the same scenario:
- **GIVEN** also a course with a lesson and 100 assigned students
- **WHEN** teacher A opens the lesson for all students, and then opens it again
- **THEN** both responses are 204, 100 accesses are stored for that lesson, all with the same `openedAt`

#### Scenario: lesson-access/R6-S2 Close one lesson for all students of one course
- **GIVEN** a logged-in teacher A with the courses "English B1" (lessons "Greetings" and "Food") and "Maths" (lesson "Algebra"), the students "Anna" and "Борис" assigned to both, all lessons open for both except "Greetings" closed for "Борис"
- **WHEN** teacher A closes "Greetings" for all students of "English B1", and then closes it again
- **THEN** both responses are 204 with an empty body, "Greetings" is closed for both, "Food" and "Algebra" are still open for both

#### Scenario: lesson-access/R6-S3 Closing keeps the answers and reopening shows them
- **GIVEN** a logged-in teacher A with a course with a lesson with an item, the students "Анна" and "Boris" assigned to it with saved answers, and the lesson open for both
- **WHEN** teacher A closes the lesson for all students and then opens it again
- **THEN** both responses are 204, both answers are stored after the close, and after the reopen each student reads their answer again as `answers` R1-S8

#### Scenario: lesson-access/R6-S4 Closing removes the students from a live session of that lesson
- **GIVEN** a logged-in teacher A with a course with the lessons "Greetings" and "Food", the students "Anna" and "Борис" assigned to it, both lessons open for both, and a live session on "Greetings" with both as participants
- **WHEN** teacher A closes "Greetings" for all students
- **THEN** the response is 204, neither is a participant any more, "Food" is still open for both, and the live session is still running

#### Scenario: lesson-access/R6-S5 A course without assigned students gives 204 and changes nothing
- **GIVEN** a logged-in teacher A with a course with a lesson and no assigned students, teacher A's own student "Anna" assigned to no course, and another course with the lesson open for a student
- **WHEN** teacher A opens and then closes the lesson for all students of the empty course
- **THEN** both responses are 204 with an empty body, no access is stored for the empty course, and the other course's access is unchanged

#### Scenario: lesson-access/R6-S6 Another teacher's, unknown, malformed and mismatched ids are not found
- **GIVEN** teacher A logged in with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra") with "Anna" assigned to "English B1" and "Greetings" open for her, and teacher B's course "Грамматика" with the lesson "Глагол" and the student "Борис" assigned to it with "Глагол" open for him
- **WHEN** teacher A opens and closes "Глагол" and "Greetings" in "Грамматика", "Greetings" in a course with an unknown id and in the course "not-a-uuid", and in "English B1" the lesson "Algebra" of her other course, the lesson "Глагол" of teacher B, an unknown lesson id and the lesson id "not-a-uuid"
- **THEN** all responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Борис", "Грамматика", "Глагол" or "Algebra", and the accesses of "Anna" and "Борис" are unchanged and no other access is stored

#### Scenario: lesson-access/R6-S7 Only active teachers change access, and a role or session error comes before a malformed id
- **GIVEN** a course with a lesson and an assigned student of teacher A, the lesson open for the student, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each open and each close the lesson for all students, teacher B does so without a CSRF token, and the admin and teacher A each open the lesson "not-a-uuid" of the course "not-a-uuid" for all students
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's are 403 with code `CSRF_INVALID`, for "not-a-uuid" the admin's response is 403 and teacher A's is 401, neither a 404, and the access is unchanged

#### Scenario: lesson-access/R6-S8 Bulk calls in parallel with single calls, the unassign or the lesson delete give 204 or 404 and leave no orphan access
- **GIVEN** a logged-in teacher A with a course with 2 lessons and 5 assigned students, and the clock fixed
- **WHEN** teacher A deletes one lesson while opening it for all students, closing it for all students and opening and closing it for single students at the same time, and then unassigns one student while opening the other lesson for all students and closing it for all students at the same time
- **THEN** the delete and the unassign are 204, each bulk and single response is 204 or 404 `NOT_FOUND` and none is a 500, the deleted lesson has no access, and the unassigned student has no access in the course
