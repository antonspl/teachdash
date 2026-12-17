## MODIFIED Requirements

### Requirement: R1 An answer is stored once per student and item and goes with its data
The system SHALL keep at most one answer per student and item, with the course, the item type, the result (`correct`, `wrong` or `unchecked`), the answer, the item version, a snapshot of the item (type, title, payload) and the submit time. It SHALL write a row only for an item of a lesson of that course open to the student. A new submit overwrites the row and keeps the `previous_*` columns as answers R21 sets them; an item edit keeps earlier answers. An answer is deleted with its item, part, lesson, course, assignment, student and teacher, and when its item moves to another lesson (items R11).

#### Scenario: answers/R1-S1 A first submit stores the answer, the result and a snapshot of the item
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with the lesson "Greetings" open for her, holding the gap-fill item "Cats" at version 1 with the gaps ("cat", "kitty") and ("sat"), and the injected clock fixed
- **WHEN** Anna submits the answer ["kitty", "sat"] to the item
- **THEN** the response is 200 and `answers` has exactly one row, for Anna and the item, with the course id, the item type "gap-fill", the result `correct`, the answer ["kitty", "sat"], the item version 1, an item snapshot with the type, the title "Cats" and a payload equal to the item payload including its accepted answers, and a submit time equal to the `submittedAt` of the response and to the fixed clock at millisecond precision

#### Scenario: answers/R1-S2 A second submit overwrites the row and recomputes the result
- **GIVEN** a logged-in student with a gap-fill item of an open lesson that has one gap with the accepted answer "cat", the stored answer ["dog"] with the result `wrong`, and the injected clock fixed
- **WHEN** the student submits ["cat"], the clock is advanced by one minute, and the student submits ["bird"]
- **THEN** both responses are 200 with the results `correct` and `wrong`, `answers` still has exactly one row for the student and the item, holding the answer ["bird"], the result `wrong` and a submit time equal to the second `submittedAt` at millisecond precision, which is one minute later than the first, and no row keeps ["dog"] or ["cat"]

#### Scenario: answers/R1-S3 Editing the item keeps the stored answer, the result and the snapshot
- **GIVEN** a logged-in student with the stored answer ["cat"], the result `correct`, the item version 1 and a snapshot, for a gap-fill item whose gap accepts "cat"
- **WHEN** teacher A edits the item to version 2 so that the gap accepts only "dog"
- **THEN** the row is unchanged: the answer ["cat"], the result `correct`, the item version 1 and the old snapshot

#### Scenario: answers/R1-S4 A resubmit after an edit is checked and validated against the current item
- **GIVEN** a logged-in student with the stored answer ["cat"], the result `correct` and the item version 1 for a gap-fill item with one gap accepting "cat", and teacher A then edits the item to version 2 with one gap accepting only "dog"
- **WHEN** the student submits ["cat"], then teacher A edits the item to version 3 with two gaps ("dog") and ("fox"), and the student submits ["dog"] and then ["dog", "fox"]
- **THEN** the first response is 200 with the result `wrong` and the row has the item version 2 and the version 2 payload as the snapshot; the second is 400 with `errors` exactly `[{field: "answer", code: "TOO_SHORT"}]` and the row is unchanged; the third is 200 with the result `correct` and the row has the answer ["dog", "fox"], the item version 3 and the version 3 payload as the snapshot

#### Scenario: answers/R1-S5 Deleting an item, a part, a lesson or a course deletes its answers only
- **GIVEN** teacher A with a course with three lessons, the first two each with a part holding two gap-fill items and the third with a part holding one gap-fill item, and students "Anna" and "Борис" assigned to it, each with an answer to every item, and a second course of teacher A with one answered item
- **WHEN** teacher A deletes one item, then one part, then one of the two first lessons, then the first course
- **THEN** after each step the rows of the deleted item, part and lesson are gone for both students and the rows of every other item are still there, unchanged; after the course delete the rows of the remaining items of the first course, including the third lesson's, are gone too, and only the answers in the second course are left

#### Scenario: answers/R1-S6 Ending an assignment deletes that student's answers in the course only
- **GIVEN** teacher A with two courses and the students "Anna" and "Борис", both assigned to both courses, each with an answer to an item in each course
- **WHEN** teacher A removes Anna's assignment to the first course
- **THEN** Anna's answer in the first course is gone, and Anna's answer in the second course and both answers of Борис are still there

#### Scenario: answers/R1-S7 Removing a student or deactivating the teacher deletes the answers
- **GIVEN** teacher A with the students "Anna" and "Борис", both assigned to a course, each with an answer, and teacher B with a student "Вера" with an answer
- **WHEN** teacher A removes Anna from their students, and then the admin deactivates teacher A
- **THEN** after the first step Anna's answers are gone and the answers of Борис and Вера are still there, after the second step the answers of Борис are gone too, and Вера's answer is still there

#### Scenario: answers/R1-S8 Closing and reopening a lesson keeps the old answer and a resubmit works
- **GIVEN** a logged-in student with a lesson open for them holding a gap-fill item, with the stored answer ["cat"] and the result `correct`, and the teacher's lesson-access endpoints
- **WHEN** the teacher closes the lesson, the student submits ["dog"], the teacher opens the lesson again, and the student submits ["dog"]
- **THEN** the first submit is 404 `NOT_FOUND` and after it the row still has the answer ["cat"] and the result `correct`; the second submit is 200 and the row has the answer ["dog"]

#### Scenario: answers/R1-S9 Two students answering the same item get separate rows
- **GIVEN** the students "Anna" and "Борис" assigned to the same course, with a lesson open for both holding a gap-fill item whose gap accepts "cat"
- **WHEN** Anna submits ["cat"] and "Борис" submits ["dog"]
- **THEN** `answers` has exactly two rows for the item, Anna's with the answer ["cat"] and the result `correct`, Борис's with ["dog"] and `wrong`

#### Scenario: answers/R1-S10 The table refuses a duplicate, an unassigned pair, an unknown item and an unknown result
- **GIVEN** the student "Anna" assigned to the course C1 only, a gap-fill item I1 of C1, an item I2 of the course C2, a second item I3 of C1 with no row, and a row (Anna, I1, C1) stored by the test directly with the result `unchecked`
- **WHEN** the test inserts, directly into the database, a second row (Anna, I1, C1), a row (Anna, I2, C2), a row (Anna, an unknown item id, C1) and a row (Anna, a new item I3 of C1, C1) with the result "maybe"
- **THEN** all four inserts are refused by the database and the table still has exactly the one row with the result `unchecked` (that a row for an item of another course than its `course_id` is never written is proven through the endpoint in R2-S4)

#### Scenario: answers/R1-S11 A resubmit over a reviewed answer overwrites the row and keeps the review as previous in it
- **GIVEN** a logged-in student with a lesson open for them holding a voice-recording item answered with a file at T1, with the verdict `correct` set, and the injected clock fixed
- **WHEN** the clock is advanced by one minute and the student submits a new file
- **THEN** `answers` still has exactly one row for the student and the item, with the new file, the result `unchecked`, `submitted_at` one minute after T1 and no verdict, and `previous_result` `correct` with `previous_submitted_at` equal to T1 (answers R21 sets the rest)
