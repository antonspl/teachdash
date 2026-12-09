## MODIFIED Requirements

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
