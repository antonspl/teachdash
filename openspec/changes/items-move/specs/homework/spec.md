## MODIFIED Requirements

### Requirement: R2 The teacher edits a homework, changes its items and deletes it
`PATCH /{homeworkId}` SHALL replace `title`, `instruction` and `dueDate` (all present, `null` clears); the item `PUT` SHALL add an item at the end and `DELETE` remove it, 200 with the homework; `DELETE /{homeworkId}` SHALL delete it, 204. A homework left with no items, or ended with its assignment, course, student or teacher, is deleted. An item moved to another lesson (items R11) is removed from every homework. These endpoints never delete answers.

#### Scenario: homework/R2-S1 PATCH replaces the three fields, null clears them, and the time of the change is renewed
- **GIVEN** teacher A with a student assigned to a course, a homework of theirs with the title "Неделя 1", the instruction "Do it" and the due date "2026-03-20", created directly at 10:00, and the injected clock at 11:00
- **WHEN** teacher A sends `PATCH .../homework/{homeworkId}` with `{"title": "Week 2", "instruction": "Сделай всё 🙂", "dueDate": "2026-04-01"}` and then with `{"title": null, "instruction": null, "dueDate": null}`
- **THEN** both responses are 200 with the homework, the first holding the new values, the second all three null, the items and `status` "new" unchanged in both; the row has `updated_at` 11:00 after the first and `created_at` 10:00 throughout, and the list of R1-S4 shows the title and due date as stored

#### Scenario: homework/R2-S2 PATCH with a missing or invalid field is 400 and changes nothing
- **GIVEN** teacher A with a homework with the title "Неделя 1", the instruction "Do it" and the due date "2026-03-20"
- **WHEN** teacher A sends `PATCH` with `{"title": "A", "instruction": "B"}`, `{"title": null, "dueDate": null}`, `{"title": "  ", "instruction": "", "dueDate": "2026-02-30"}` `{"title": 1, "instruction": ["a"], "dueDate": true}` and `{"title": "A", "instruction": "B", "dueDate": "+2026-03-20"}`
- **THEN** all five are 400 `VALIDATION_FAILED` with `errors` exactly `[{dueDate, REQUIRED}]`, `[{instruction, REQUIRED}]`, `[{dueDate, INVALID_FORMAT}, {instruction, REQUIRED}, {title, REQUIRED}]` and `[{dueDate, INVALID_TYPE}, {instruction, INVALID_TYPE}, {title, INVALID_TYPE}]` and `[{dueDate, INVALID_FORMAT}]` (sorted by field), and the row keeps its values and `updated_at`

#### Scenario: homework/R2-S3 PUT adds an item at the end
- **GIVEN** teacher A with a student assigned to a course, a lesson open for them holding the gap-fill items "One", "Two" and "Три", and a homework holding "One" at position 1 and "Two" at position 5 (a gap left by removals), the clock at 12:00
- **WHEN** teacher A sends `PUT .../homework/{homeworkId}/items/{id of "Три"}`
- **THEN** the response is 200 with the homework and three items in the order "One", "Two", "Три", the last with `state` "todo" and position 6 in the row, `updated_at` 12:00

#### Scenario: homework/R2-S4 PUT of an item already in the homework is 200 and changes nothing, whatever else is wrong with it
- **GIVEN** teacher A with a student assigned to a course, a homework holding a gap-fill item whose lesson has since been closed and a second item, with `updated_at` at 10:00, and the clock at 11:00
- **WHEN** teacher A sends `PUT .../homework/{homeworkId}/items/{id of the first item}`
- **THEN** the response is 200 with the homework as it was, and the rows (items, positions, states, `updated_at` 10:00) are unchanged

#### Scenario: homework/R2-S5 DELETE of an item removes it, and an item not in the homework is 404
- **GIVEN** teacher A with a student assigned to a course, a lesson open for them holding the gap-fill items "One", "Two", "Three" (answered by the student) and "Four", a homework holding the first three, a second homework of the same student holding "Four" and a homework of another student holding "One", and the clock at 12:00
- **WHEN** teacher A sends `DELETE .../homework/{homeworkId}/items/{id of "Two"}` and then the same again, and `DELETE` for "Four" through the first homework
- **THEN** the first response is 200 with the homework holding "One" and "Three" in that order, `updated_at` 12:00; the second and the third are 404 `NOT_FOUND` with no `errors` property and change nothing; the item "Two" still exists with its answer, the other homework are unchanged

#### Scenario: homework/R2-S6 Removing the last item deletes the homework with 204 and keeps the answer
- **GIVEN** teacher A with a student assigned to a course, a homework holding one gap-fill item the student has answered, and a second homework of the same student
- **WHEN** teacher A sends `DELETE .../homework/{homeworkId}/items/{itemId}` and then `GET .../homework/{homeworkId}`
- **THEN** the delete is 204 with no body, the `homework` and `homework_items` rows of that homework are gone, the read is 404 `NOT_FOUND`, the item and its answer are unchanged and the second homework is unchanged

#### Scenario: homework/R2-S7 DELETE of a homework is 204, removes only it, and keeps items and answers
- **GIVEN** teacher A with a student assigned to a course, two homework of theirs (the first holding two answered gap-fill items) and a homework of another student holding the same items
- **WHEN** teacher A sends `DELETE .../homework/{homeworkId}` for the first and then again
- **THEN** the first response is 204 with no body and the second is 404 `NOT_FOUND`; the first homework and its item rows are gone, the items and their answers exist, and the other two homework are unchanged

#### Scenario: homework/R2-S8 Deleting an item removes it from every homework and deletes a homework left empty
- **GIVEN** teacher A with the students "Anna" and "Boris" assigned to a course, a lesson open for both holding the gap-fill items "One" and "Two", a homework of Anna holding "One" and "Two", a homework of Boris holding only "One", and an answered "One" for both
- **WHEN** teacher A deletes the item "One" from its part
- **THEN** the deletion succeeds; Anna's homework exists with "Two" only, Boris's homework and its item rows are gone, and the answers of "One" are gone with the item as the answers rules say

#### Scenario: homework/R2-S9 Deleting a part deletes the homework that held only its items
- **GIVEN** teacher A with a student assigned to a course, a lesson open for them with the parts "Warm-up" (items "One" and "Two") and "Reading" (item "Three"), a homework holding "One" and "Two", a homework holding "Two" and "Three" (created directly, so that "Two" is in both), and a homework of another student holding only "One"
- **WHEN** teacher A deletes the part "Warm-up"
- **THEN** the part is deleted; the first homework and the other student's are gone with their item rows, the second homework exists holding "Three" only, and the item "Three" and its answers are unchanged

#### Scenario: homework/R2-S10 Ending the assignment, deleting the course, removing the student or deactivating the teacher deletes the student's homework
- **GIVEN** teacher A with the students "Anna" and "Борис" and teacher B with the student "Вера", each assigned to a course with a lesson open for them holding an answered gap-fill item and a homework holding it, and Anna also assigned to a second course of teacher A with a homework there
- **WHEN** in four separate runs teacher A removes Anna's assignment to the first course, teacher A deletes Anna's second course, teacher A removes "Борис" from their students, and the admin deactivates teacher B
- **THEN** after each run the homework and item rows of that student (of "Вера" and of teacher B) are gone, Anna's homework in the second course exists after the first run and is gone after its course is deleted, the other teacher's and student's homework are unchanged, and each answer exists or is gone as the answers and enrolment rules say (answers are deleted by their own cascade, not by the homework)

#### Scenario: homework/R2-S11 Moving an item to another lesson removes it from the homework, and the remaining homework is read as usual
- **GIVEN** teacher A with the students "Anna" and "Борис" assigned to a course, the lesson "Verbs" open for both holding the gap-fill items "One" and "Два", the lesson "Nouns" with a part, a homework of Anna holding "One" and "Два", a homework of Борис holding only "One", an answered "One" for both, and "Nouns" open for Anna
- **WHEN** teacher A moves "One" to the part of "Nouns", then reads Anna's homework and Борис's homework, and sends `PUT .../homework/{homeworkId}/items/{id of "One"}` for Anna's homework while "Nouns" is open for her
- **THEN** the move is 200; the read of Anna's homework is 200 with "Два" only, the read of Борис's homework is 404 `NOT_FOUND`, the `PUT` is 200 with "Два" and then "One" and no answer of "One" exists (the answers rules of the move delete them, the homework endpoints do not)

#### Scenario: homework/R2-S12 Moving an item inside one lesson leaves the homework as it is
- **GIVEN** teacher A with a student assigned to a course, a lesson open for them with the parts "Warm-up" and "Reading", the gap-fill item "One" in "Warm-up", a homework holding only "One" with `updated_at` at 10:00, and the injected clock at 10:00
- **WHEN** teacher A moves "One" to "Reading" at 11:00
- **THEN** the homework exists holding "One" with `updated_at` 10:00

