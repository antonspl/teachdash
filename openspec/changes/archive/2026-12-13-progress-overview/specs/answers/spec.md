## ADDED Requirements

### Requirement: R17 A teacher reads one own assigned student's progress of a course
`GET /api/teacher/courses/{courseId}/students/{studentId}/progress` SHALL return 200 `{lessons, total}` for an own course and assigned student: every lesson in position order, open or not, with `lessonId`, `title`, `position`, `open` and the counts `answerable` (answerable items), `correct`, `wrong`, `unchecked` (stored results), `unanswered`; `total` sums. `no-store`. Any other course or student: one identical 404; student or admin 403; no session or deactivated teacher 401; role check first.

#### Scenario: answers/R17-S1 An English course gives the counts of every result kind, with the exact properties
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), the student "Anna Smith" assigned to it, and the lesson "Greetings" (position 1), open for her, holding the part "Warm-up" with the gap-fill items "Cats" and "Dogs", the free-text items "Essay" and "Letter" and the numeric item "Age", and the part "Notes" with a theory item; Anna has answered "Cats" correctly, "Dogs" wrongly, "Essay" (waiting for the teacher) and "Letter", which teacher A has then set to correct; "Age" and the theory item have no answer
- **WHEN** teacher A reads Anna's progress of "English B1"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store`, exactly the properties `lessons` and `total`, one lesson with exactly `lessonId`, `title`, `position`, `open`, `answerable`, `correct`, `wrong`, `unchecked` and `unanswered`, the values "Greetings", 1, true, 5, 2, 1, 1, 1, and a `total` with exactly `answerable`, `correct`, `wrong`, `unchecked` and `unanswered` of 5, 2, 1, 1, 1

#### Scenario: answers/R17-S2 A Russian course gives the Russian titles unchanged, in position order
- **GIVEN** teacher A with the course "Литература 9 класс" (instruction "ru", no target), the student "Анна Иванова" assigned to it, and the lessons "Лес" and "Дом" created in this order and then "Дом" moved to position 1, so that "Дом" has position 1 and "Лес" position 2, each holding one gap-fill item, "Дом" answered correctly and "Лес" not answered
- **WHEN** teacher A reads her progress of the course
- **THEN** the response is 200 with the lessons "Дом" (position 1, `answerable` 1, `correct` 1, `unanswered` 0) and then "Лес" (position 2, `answerable` 1, `correct` 0, `unanswered` 1) in this order with their titles unchanged, and a `total` of `answerable` 2, `correct` 1, `wrong` 0, `unchecked` 0, `unanswered` 1

#### Scenario: answers/R17-S3 An item that cannot be answered is not counted, and a lesson with none gives zeros
- **GIVEN** teacher A with a student assigned to a course with the lesson "Theory" holding a theory item and a link item, the lesson "Empty" with no parts, and the lesson "Quiz" holding a gap-fill item answered correctly and a theory item
- **WHEN** teacher A reads the student's progress of the course
- **THEN** the response is 200 with "Theory" and "Empty" each with `answerable`, `correct`, `wrong`, `unchecked` and `unanswered` all 0, "Quiz" with `answerable` 1, `correct` 1 and `unanswered` 0, and a `total` of 1, 1, 0, 0, 0

#### Scenario: answers/R17-S4 A closed lesson is listed with its counts and counted in the total
- **GIVEN** teacher A with a student assigned to a course with the lessons "Open one" and "Closed one", each holding a gap-fill item answered correctly by the student, "Open one" open for the student and "Closed one" closed (the student answered it while it was open)
- **WHEN** teacher A reads the student's progress of the course
- **THEN** the response is 200 with "Open one" with `open` true and "Closed one" with `open` false, each with `answerable` 1 and `correct` 1, and a `total` with `answerable` 2 and `correct` 2

#### Scenario: answers/R17-S5 A verdict moves an answer between the counts, and taking it back moves it back
- **GIVEN** teacher A with a student assigned to a course with a lesson open for the student holding the free-text items "Essay" and "Letter", both answered and waiting for a check
- **WHEN** teacher A reads the progress, sets the verdict wrong on "Essay" and reads again, then takes the verdict back and reads again
- **THEN** the first response has `unchecked` 2, `wrong` 0 and `unanswered` 0, the second `unchecked` 1 and `wrong` 1, and the third `unchecked` 2 and `wrong` 0, the lesson and the `total` agreeing each time

#### Scenario: answers/R17-S6 A stored result is not re-checked after an item edit, and a removed item is not counted
- **GIVEN** teacher A with a student assigned to a course with a lesson open for the student holding the gap-fill items "Cats" (gap ("cat")) and "Dogs", both answered correctly with the answer "cat" and "dog"; teacher A then edits "Cats" to the gap ("lion") and deletes "Dogs"
- **WHEN** teacher A reads the student's progress of the course
- **THEN** the lesson has `answerable` 1, `correct` 1, `wrong` 0, `unchecked` 0 and `unanswered` 0, equal to the `total`

#### Scenario: answers/R17-S7 Only this student's answers are counted, and a course with no lessons gives zeros
- **GIVEN** teacher A with the students "Anna" and "Борис" assigned to the course "English B1" with a lesson holding two gap-fill items, answered by "Борис" only (both correctly), and an assigned course "Empty course" with no lessons
- **WHEN** teacher A reads the progress of Anna and of "Борис" for "English B1" and of Anna for "Empty course"
- **THEN** the first response has `answerable` 2, `correct` 0 and `unanswered` 2, the second `answerable` 2, `correct` 2 and `unanswered` 0, and the third is 200 with `lessons` [] and a `total` of 0, 0, 0, 0, 0

#### Scenario: answers/R17-S8 Another teacher's course and student, an unassigned student and unknown ids are one 404
- **GIVEN** teacher A with the students "Anna" and "Вера" ("Вера" assigned to the course "English B2" only) and the courses "English B1" (Anna assigned) and "English B2" (Anna and "Вера" assigned), and teacher B with the course "Грамматика" and the student "Борис" assigned to it
- **WHEN** teacher A reads the progress of Anna through B's course, of "Борис" through B's course and through A's course, of "Вера" through "English B1", of an unknown student id and course id, and with the malformed ids "abc" and "123" in each place; and teacher B reads the progress of Anna through A's course
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property and a `Cache-Control` containing `no-store`, the bodies are equal to each other, and none contains a title or a count

#### Scenario: answers/R17-S9 A removed student is not found, and a deactivated teacher is unauthenticated
- **GIVEN** the teachers A and B, each with a student assigned to a course, and each with a valid session
- **WHEN** teacher A removes their student, the admin deactivates teacher B, and each teacher reads their student's progress
- **THEN** the response of teacher A is 404 `NOT_FOUND` with no `errors` property and the response of teacher B is 401 `UNAUTHENTICATED`

#### Scenario: answers/R17-S10 A student, an admin and a visitor are refused before the lookup
- **GIVEN** teacher A with a student assigned to a course, an admin, and a client with no session
- **WHEN** the student, the admin and the client read the progress through the teacher endpoint, and the student and the admin read it for an unknown course id
- **THEN** the responses of the student and the admin are 403 `FORBIDDEN` and the response of the client is 401 `UNAUTHENTICATED`, and none contains a title or a count

### Requirement: R18 A student reads own progress of an assigned course
`GET /api/student/courses/{courseId}/progress` SHALL return 200 `{lessons, total}` for the student's assigned course: every lesson in position order with `lessonId`, `title`, `position`, `open`; an open lesson also with the five counts of R17, a closed one without them; `total` sums the open lessons. `no-store`. An unknown, foreign or unassigned course, or a removed student: one identical 404; teacher or admin 403; no session 401; role check first.

#### Scenario: answers/R18-S1 An English course gives the counts of the open lessons and no counts for a closed one
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with the lesson "Greetings" (position 1) open for her, holding the gap-fill items "Cats" and "Dogs", the free-text item "Essay", the numeric item "Age" and a theory item, answered with "Cats" correct, "Dogs" wrong and "Essay" waiting for the teacher, and the lesson "Food" (position 2), closed for her and holding one gap-fill item
- **WHEN** Anna reads her progress of "English B1"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store`, exactly `lessons` and `total`; "Greetings" with exactly `lessonId`, `title`, `position`, `open`, `answerable`, `correct`, `wrong`, `unchecked` and `unanswered` of "Greetings", 1, true, 4, 1, 1, 1, 1; "Food" with exactly `lessonId`, `title`, `position` and `open` of "Food", 2 and false, and no count property; and a `total` of 4, 1, 1, 1, 1

#### Scenario: answers/R18-S2 A Russian course gives the Russian titles unchanged, in position order
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target), with the lessons "Лес" and "Дом" created in this order and then "Дом" moved to position 1, so that "Дом" has position 1 and "Лес" position 2, both open for her, each holding one gap-fill item, "Дом" answered wrongly and "Лес" not answered
- **WHEN** she reads her progress of the course
- **THEN** the response is 200 with "Дом" (position 1, `wrong` 1, `unanswered` 0) and then "Лес" (position 2, `wrong` 0, `unanswered` 1) in this order with their titles unchanged, and a `total` of `answerable` 2, `correct` 0, `wrong` 1, `unchecked` 0, `unanswered` 1

#### Scenario: answers/R18-S3 A lesson closed after the student answered it has no counts and is not in the total, and opening it brings them back
- **GIVEN** a logged-in student assigned to a course with the lessons "One" and "Two", each holding a gap-fill item answered correctly, both open for the student; teacher A then closes "Two"
- **WHEN** the student reads the progress, and again after teacher A opens "Two" again
- **THEN** the first response has "One" with `correct` 1, "Two" with `open` false and no count property, and a `total` with `answerable` 1 and `correct` 1; the second has both lessons open with `correct` 1 and a `total` with `answerable` 2 and `correct` 2

#### Scenario: answers/R18-S4 Zeros for a lesson with nothing to answer, and an empty list for a course with no lessons
- **GIVEN** a logged-in student assigned to the course "Theory course" with an open lesson holding only a theory item, and assigned to the course "Empty course" with no lessons
- **WHEN** the student reads the progress of each course
- **THEN** the first response is 200 with the lesson having `answerable`, `correct`, `wrong`, `unchecked` and `unanswered` all 0 and a `total` of zeros, and the second is 200 with `lessons` [] and a `total` of 0, 0, 0, 0, 0

#### Scenario: answers/R18-S5 Only the student's own answers are counted, and a stored result is not re-checked after an item edit
- **GIVEN** students "Anna" and "Борис" assigned to one course with an open lesson for both holding the gap-fill items "Cats" (gap ("cat")) and "Dogs", "Борис" having answered both correctly and Anna "Cats" correctly with "cat"; teacher A then edits "Cats" to the gap ("lion")
- **WHEN** Anna and "Борис" read their progress of the course
- **THEN** Anna has `answerable` 2, `correct` 1 and `unanswered` 1, "Борис" has `answerable` 2, `correct` 2 and `unanswered` 0

#### Scenario: answers/R18-S6 A foreign, unassigned, unassigned-later or unknown course is one 404
- **GIVEN** the student "Anna" of teacher A assigned to the course "English B1" and, until the unassign, to "English B2", a course "English B3" of teacher A she is not assigned to, the course "Грамматика" of teacher B with the student "Борис" assigned to it
- **WHEN** Anna reads the progress of "English B3", of "Грамматика", of an unknown course id and of the malformed ids "abc" and "123", teacher A unassigns her from "English B2" and she reads it, and the admin deactivates teacher A and she reads "English B1"
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property and a `Cache-Control` containing `no-store`, the bodies are equal to each other, and none contains a title or a count

#### Scenario: answers/R18-S7 A teacher, an admin and a visitor are refused before the lookup
- **GIVEN** a student assigned to a course, a teacher, an admin, and a client with no session
- **WHEN** the teacher and the admin read the progress through the student endpoint, for the course and for an unknown course id, and the client reads it
- **THEN** the responses of the teacher and the admin are 403 `FORBIDDEN` and the response of the client is 401 `UNAUTHENTICATED`, and none contains a title or a count

#### Scenario: answers/R18-S8 A removed student is not found
- **GIVEN** the student "Anna" assigned to a course of teacher A with an open lesson holding an answered item, with a valid session
- **WHEN** teacher A removes Anna from their students and she reads her progress of the course
- **THEN** the response is 404 `NOT_FOUND` with no `errors` property and no title or count in the body
