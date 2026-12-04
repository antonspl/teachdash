# answers Specification

## Purpose
Stores a student's answer to an item of an open lesson, once per student and item, with the result and a snapshot of the item, and checks gap-fill answers automatically. Answers are deleted by the existing cascades: with the item, part, lesson or course, on unassign, on student removal and on teacher deactivation (see student-enrolment R4 and R7, lesson-access and course-assignment). Reading answers is #129.

## Requirements

### Requirement: R1 An answer is stored once per student and item and goes with its data
The system SHALL keep at most one answer per student and item, with the course, the item type, the result (`correct`, `wrong` or `unchecked`), the answer, the item version, a snapshot of the item (type, title, payload) and the submit time. It SHALL write a row only for an item of a lesson of that course open to the student. A new submit overwrites the row; an item edit keeps earlier answers. An answer is deleted with its item, part, lesson, course, assignment, student and teacher.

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

### Requirement: R2 A student submits an answer to an answerable item of an open lesson
`PUT /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer` SHALL refuse a body over 64 KiB (413), then look the item up in a lesson open for the student, with one identical 404 `NOT_FOUND` for every miss or non-answerable type, and only then parse and validate the body (400), and return 200 `{itemId, result, submittedAt}` only. A teacher or admin gets 403. The lookup locks the access row `FOR SHARE`.

#### Scenario: answers/R2-S1 A correct submit returns only the item, the result and the time
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, with a lesson open for her holding a gap-fill item with the gaps ("кот") and ("сидит", "лежит"), and the injected clock fixed
- **WHEN** "Анна Иванова" submits ["кот", "лежит"] to the item
- **THEN** the response is 200 with exactly the properties `itemId`, `result` and `submittedAt`, `itemId` is the item, `result` is "correct", `submittedAt` equals the fixed clock at millisecond precision, and the body contains none of "кот", "сидит", "лежит", `answer`, `snapshot`, `version` or `courseId`

#### Scenario: answers/R2-S2 A closed, unassigned or unknown lesson, course or item is one 404
- **GIVEN** a logged-in student assigned to a course of teacher A with a lesson "Greetings" open for them and a lesson "Food" closed for them, each with a gap-fill item, a student "Вера" assigned to no course, and an item in a course the student is not assigned to
- **WHEN** the student submits to the item of "Food", to the item of the course they are not assigned to, to an unknown item id, an unknown lesson id and an unknown course id, and to the malformed ids "abc" and "123" in the item, lesson and course places, and "Вера" submits to the item of "Greetings"
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property and bodies equal to each other, none contains a title, and `answers` has no row

#### Scenario: answers/R2-S3 An item of another lesson and an item that cannot be answered are the same 404
- **GIVEN** a logged-in student with the lessons "Greetings" and "Food" open for them, each with a gap-fill item, and "Greetings" also holding a theory item, a gap-fill-word-box item and a test item
- **WHEN** the student submits an answer to the gap-fill item of "Food" through the path of "Greetings", and submits ["cat"] to the theory item, the gap-fill-word-box item, the test item and an unknown item id of "Greetings"
- **THEN** all five responses are 404 `NOT_FOUND` with no `errors` property and equal bodies, and `answers` has no row

#### Scenario: answers/R2-S4 Another teacher's student, course, lesson and item are not found
- **GIVEN** teacher A with the student "Anna" assigned to the course "English B1" with the lesson "Greetings" open and a gap-fill item and a second course "English B2" with an open lesson and a gap-fill item, and teacher B with a student "Борис" assigned to the course "Грамматика" with the lesson "Глагол" open and a gap-fill item
- **WHEN** "Anna" submits to B's item with B's course and lesson ids, with B's lesson and item ids in A's course, with A's lesson and B's course and item ids, with A's course, B's lesson and A's item, and with A's course and lesson ids and the item of A's other course (assigned to Anna, its lesson open); "Борис" submits to A's item with A's ids; and "Anna" submits to A's item
- **THEN** the first six responses are 404 `NOT_FOUND` with no `errors` property, `answers` has only Anna's row for A's item after the last request, and the last response is 200

#### Scenario: answers/R2-S5 A teacher, an admin and a visitor are refused before the lookup
- **GIVEN** teacher A with a student assigned to a course with an open lesson and a gap-fill item, an admin, and a client with no session
- **WHEN** teacher A, the admin and the client submit an answer to the item, and teacher A submits to an unknown item id
- **THEN** the responses of teacher A and the admin are 403 `FORBIDDEN`, the response of the client is 401 `UNAUTHENTICATED`, and `answers` has no row

#### Scenario: answers/R2-S6 A removed student and the student of a deactivated teacher are not found
- **GIVEN** the students "Anna" of teacher A and "Вера" of teacher B, each assigned to a course with a lesson open for them holding a gap-fill item, and each with a valid session
- **WHEN** teacher A removes Anna from their students and the admin deactivates teacher B, and then each student submits ["cat"] to their item
- **THEN** both responses are 404 `NOT_FOUND` with no `errors` property (as in student-content R4), and `answers` has no row

#### Scenario: answers/R2-S7 A wrong count, a null, a missing or a mistyped answer is a validation error
- **GIVEN** a logged-in student with an open lesson holding a gap-fill item with two gaps
- **WHEN** the student submits `{"answer": ["a"]}`, `{"answer": ["a", "b", "c"]}`, `{"answer": []}`, `{"answer": ["a", null]}`, `{"answer": ["a", 5]}`, `{"answer": "ab"}`, `{"answer": null}`, `{}`, an empty body and the JSON `null`
- **THEN** every response is 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "answer", code: "TOO_SHORT"}]`, `[{field: "answer", code: "TOO_LONG"}]`, `[{field: "answer", code: "TOO_SHORT"}]`, `[{field: "answer[1]", code: "REQUIRED"}]`, `[{field: "answer[1]", code: "INVALID_TYPE"}]`, `[{field: "answer", code: "INVALID_TYPE"}]`, and `[{field: "answer", code: "REQUIRED"}]` for each of the last four, the bodies contain none of the sent values, and `answers` has no row

#### Scenario: answers/R2-S8 A string of 200 UTF-16 code units is accepted and 201 is refused, in English, Russian and emoji
- **GIVEN** a logged-in student with an open lesson holding a gap-fill item with one gap
- **WHEN** the student submits one string of 200 Latin letters "a", one of 200 Cyrillic letters "я", one of 100 emoji "😀" (200 UTF-16 code units), one of 201 Latin letters, one of 201 Cyrillic letters, one of 100 emoji followed by "a" (201 code units), and then a blank string "   "
- **THEN** the first three and the last responses are 200 with the result `wrong`, the fourth to sixth are 400 with `errors` exactly `[{field: "answer[0]", code: "TOO_LONG"}]` and no change to the row, and the stored answer is the blank string "   " exactly

#### Scenario: answers/R2-S9 A NUL or a lone surrogate is refused without echoing the value, and all errors come together
- **GIVEN** a logged-in student with an open lesson holding a gap-fill item with two gaps, and the log output being captured
- **WHEN** the student submits `{"answer": ["a\u0000", "b"]}`, `{"answer": ["a", "b\ud800"]}`, `{"answer": ["a\u0000", "b\ud800"]}` and `{"answer": ["a\u0000", "b", "c"]}`
- **THEN** the responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "answer[0]", code: "INVALID_FORMAT"}]`, `[{field: "answer[1]", code: "INVALID_FORMAT"}]`, both entries sorted by field with list indexes compared as numbers, and `[{field: "answer", code: "TOO_LONG"}, {field: "answer[0]", code: "INVALID_FORMAT"}]` (the count error and the entry errors are reported together; with 12 gaps and 12 bad entries `answer[2]` comes before `answer[10]`), no body contains the sent characters or `rejectedValue`, and `answers` has no row

#### Scenario: answers/R2-S10 The lookup comes before the body is parsed
- **GIVEN** a logged-in student with a lesson "Open" open for them holding a theory item and a gap-fill item, and a lesson "Shut" closed for them holding a gap-fill item
- **WHEN** the student submits the valid body ["cat"], the body `{"answer": 5}`, `{"answer": ["a\u0000"]}`, an empty body, the JSON `null`, the broken JSON `{"answer":`, the JSON with trailing tokens `{"answer":["a"]} xyz` and the text "hello" with the content type `text/plain`, each to the theory item, to an unknown item id and to the item of "Shut"; and, to the gap-fill item of "Open", the broken JSON `{"answer":`, the JSON with trailing tokens `{"answer":["cat"]} xyz` and the text `{"answer": ["cat"]}` with the content type `text/plain`
- **THEN** the twenty-four responses to the theory item, the unknown id and "Shut" are 404 `NOT_FOUND` with no `errors` property and bodies equal to each other; the broken JSON and the JSON with trailing tokens to the gap-fill item of "Open" are 400 `MALFORMED_REQUEST` each with no `errors` property (as api-errors R1-S8); the `text/plain` body with valid JSON text is 200 (the content type is ignored); and `answers` has only the row of the last submit

#### Scenario: answers/R2-S11 After the lesson is closed the submit is not found
- **GIVEN** a logged-in student with a lesson open for them holding a gap-fill item, a stored answer ["cat"], and the teacher's lesson-access endpoints
- **WHEN** the teacher closes the lesson and the student submits ["dog"]
- **THEN** the response is 404 `NOT_FOUND` with no `errors` property and the row is unchanged

#### Scenario: answers/R2-S12 A close waits for a submit in progress, and a submit waits for a close in progress
- **GIVEN** a logged-in student with a lesson open for them holding a gap-fill item, and a second student with another lesson open for them holding a gap-fill item (no production hook: the test holds its own database transactions)
- **WHEN** in the first case the test holds an uncommitted lock on the `lesson_access` row that conflicts with `FOR SHARE`, sends the submit, waits until a `pg_locks` or `pg_stat_activity` query shows the submit waiting (no sleep), then lets it go and sends the close; in the second case the test holds an uncommitted DELETE of the second student's `lesson_access` row (the close), sends the submit, waits until the query shows the submit waiting, commits the delete, and waits for the submit to complete
- **THEN** in the first case the submit is 200 and its row exists; in the second case, only after the submit has completed, it is 404 `NOT_FOUND` and no row exists for the closed lesson (answers submitted before a close stay; none is written after the close commits)

#### Scenario: answers/R2-S13 A body over 64 KiB is refused before the lookup
- **GIVEN** a logged-in student with a lesson "Open" open for them holding a gap-fill item and a theory item, and a lesson "Shut" closed for them holding a gap-fill item
- **WHEN** the student submits a body of exactly 65536 bytes (the valid JSON `{"answer": ["cat"]}` padded with spaces) to the gap-fill item of "Open", and a body of 65537 bytes to that item, to the theory item, to an unknown item id and to the item of "Shut", and a form-urlencoded body (`application/x-www-form-urlencoded`) of 65537 bytes to that item
- **THEN** the first response is 200, the other five are 413 `FILE_TOO_LARGE` with `limitBytes` 65536, no `errors` property and equal bodies (the existing too-large code and shape of media-files R2), and `answers` has only the row of the first submit

#### Scenario: answers/R2-S14 No answer text reaches the log
- **GIVEN** a logged-in student with an open lesson holding a gap-fill item, and the log output being captured
- **WHEN** the student submits the distinctive answer ["секретныйответ"], a string "badsecret" repeated 201 times, `{"answer": 5}`, the broken JSON `{"answer": ["brokensecret"` and, after the teacher closes the lesson, ["secretanswer3"]
- **THEN** the responses are 200, 400, 400, 400 and 404, and the captured log output contains none of "секретныйответ", "secretanswer3", "badsecret", "brokensecret" and no item payload text, and it may contain the ids, the result and the sizes

### Requirement: R3 A gap-fill answer is correct only if every gap matches exactly
The system SHALL check a gap-fill answer automatically into `correct` or `wrong`: correct iff the answer has one string per gap and each string is exactly equal, character by character, to one of that gap's accepted answers. There is no trimming, case folding or Unicode normalisation (per-language normalisation is #127). A blank string equals no accepted answer.

#### Scenario: answers/R3-S1 Every gap matched by any of its accepted answers is correct
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item "The ___ sat on the ___." with the gaps ("cat", "kitty") and ("mat", "rug", "carpet")
- **WHEN** the student submits ["cat", "mat"], ["kitty", "carpet"], and ["kitty", "rug"]
- **THEN** all three responses are 200 with the result "correct"

#### Scenario: answers/R3-S2 One wrong gap, a swapped order or a blank string is wrong
- **GIVEN** a logged-in student with an open lesson holding the English gap-fill item with the gaps ("cat", "kitty") and ("mat", "rug")
- **WHEN** the student submits ["cat", "dog"], ["mat", "cat"], ["cat", ""], ["", ""] and ["cat", "   "]
- **THEN** all five responses are 200 with the result "wrong", and the stored answer of the last submit is ["cat", "   "] with the result `wrong`

#### Scenario: answers/R3-S3 The comparison is raw: case and spaces matter
- **GIVEN** a logged-in student with an open lesson holding a gap-fill item with the single gap ("cat")
- **WHEN** the student submits ["Cat"], ["CAT"], [" cat"], ["cat "], ["c at"] and then ["cat"]
- **THEN** the first five responses are 200 with the result "wrong" and the last is 200 with the result "correct"

#### Scenario: answers/R3-S4 A Russian item is compared exactly, "ёлка" and "елка" differ
- **GIVEN** a logged-in student "Анна Иванова" assigned to a course with the instruction language "ru" and no target language, with an open lesson holding a gap-fill item "В лесу выросла ___ и ___" with the gaps ("ёлка") and ("Ёж", "ёж")
- **WHEN** "Анна Иванова" submits ["ёлка", "ёж"], ["елка", "ёж"], ["Ёлка", "ёж"], ["ёлка", "еж"], ["ёлка ", "Ёж"] and ["ёлка", "Ёж"]
- **THEN** the first and the last responses are 200 with the result "correct" and the other four are 200 with the result "wrong"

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
