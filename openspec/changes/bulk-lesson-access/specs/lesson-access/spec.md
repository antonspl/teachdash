## ADDED Requirements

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
