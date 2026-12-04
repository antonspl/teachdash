## ADDED Requirements

### Requirement: R6 A submit racing the end of the student's assignment never fails with a 500
The system SHALL end a submit that races the end of the student's assignment (unassign, student removal or teacher deactivation) with 200 or the uniform 404, and the ending with its normal 204, never a 500. No answer SHALL be left for the ended assignment; other students' and other courses' answers stay. Assigning again starts with no answers, and media-cleanup deletes their files unless linked again within the grace. Another teacher's student: course-assignment R3 (also S3).

#### Scenario: answers/R6-S1 An unassign arriving during a first submit
- **GIVEN** a logged-in student "Anna Smith" and a student "Борис" assigned to the course "English B1" (instruction "en", target "en") of teacher A, the lesson "Greetings" open for both, holding the gap-fill item "Cats" with the gap ("cat"), Борис's stored answer ["dog"], no answer of Anna in this course, and a stored answer of Anna in a second course of teacher A; the test holds the item row `FOR UPDATE` in its own transaction
- **WHEN** Anna submits ["cat"], the test waits until the submit waits on that lock (`pg_blocking_pids`, no sleep), teacher A removes Anna's assignment to the course, the test waits until that request waits too (directly or through the submit), and the test releases the lock
- **THEN** the submit is 200, the unassign is 204, and no answer, `lesson_access` row or assignment of Anna exists in the course; Борис's answer ["dog"] and Anna's answer in the second course are unchanged

#### Scenario: answers/R6-S2 A student removal arriving during a first submit
- **GIVEN** a logged-in student "Борис Иванов" and a student "Anna" assigned to the course "Английский B1" (instruction "ru", target "en") of teacher A, the lesson "Приветствия" open for both, holding the gap-fill item "Кошки" with the gap ("cat"), Anna's stored answer ["dog"], and no answer of Борис; the test holds the item row `FOR UPDATE` in its own transaction
- **WHEN** Борис submits ["cat"], the test waits until the submit waits on that lock, teacher A removes Борис from their students, the test waits until that request waits too, and the test releases the lock
- **THEN** the submit is 200, the removal is 204, and no answer, `lesson_access` row or assignment of Борис exists; Anna's answer ["dog"] is unchanged

#### Scenario: answers/R6-S3 A teacher deactivation arriving during a first submit
- **GIVEN** a logged-in student "Anna Smith" assigned to a course of teacher A, with a lesson open holding a gap-fill item with the gap ("cat"), no answer of Anna, a student "Вера" of teacher B with a stored answer, and the test holding the item row `FOR UPDATE` in its own transaction
- **WHEN** Anna submits ["cat"], the test waits until the submit waits on that lock, the admin deactivates teacher A, the test waits until that request waits too, and the test releases the lock
- **THEN** the submit is 200, the deactivation is 204, and no answer, `lesson_access` row or assignment of Anna exists; Вера's answer is unchanged

#### Scenario: answers/R6-S4 A submit arriving while the ending is already in progress
- **GIVEN** a logged-in student "Борис" assigned to a course of teacher A with a lesson open holding the gap-fill item "Кошки" with the gap ("кот"), no answer of Борис, and the test holding a `FOR SHARE` lock on his `lesson_access` row in its own transaction, which stops the delete cascade after the assignment row is deleted
- **WHEN** teacher A removes Борис's assignment, the test waits until that request waits on the lock, Борис submits ["кот"], the test waits until the submit waits too, and the test releases the lock
- **THEN** the unassign is 204, the submit is the uniform 404 and no answer, `lesson_access` row or assignment of Борис exists

#### Scenario: answers/R6-S5 An unassign with an answer file, then assigning again, brings nothing back
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" of teacher A, with a lesson open holding a voice-recording item, and an answer with a recorded file linked to it
- **WHEN** teacher A removes the assignment, assigns Anna to the course again and opens the lesson for her, and then the media cleanup runs after the injected clock is moved past the grace period
- **THEN** after the unassign the answer and its file link are gone and the file row is still there; after the new assignment and the opening of the lesson Anna has no `answers` row and no `answer_media` row; the cleanup run deletes the file row and its bytes (as media-cleanup R1-S14)
