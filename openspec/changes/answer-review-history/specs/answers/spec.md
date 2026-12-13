## ADDED Requirements

### Requirement: R21 The teacher's last review is kept as previous when the student submits again
A submit over an answer with a verdict of the teacher (`checked_at` set) or a comment SHALL keep that review as `previous` in the same row, in the same statement as the overwrite: the verdict part, the comment part (null where absent) and the overwritten `submitted_at`. Over an answer with neither, `previous` stays as it is. The system's own result is never kept. The verdict and comment endpoints never change `previous`.

#### Scenario: answers/R21-S1 A verdict only is kept, and the comment parts are null
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with a lesson open for her holding a voice-recording item answered with a file at the injected clock time T1, and the teacher's verdict `wrong` set on it at T1 plus one minute, with no comment
- **WHEN** the clock is advanced by one more minute and Anna submits a new file
- **THEN** the response is 200 and the row has the result `unchecked`, `checked_at`, `comment_text` and `commented_at` null, `previous_result` `wrong`, `previous_checked_at` equal to the verdict time and `previous_submitted_at` equal to T1 at millisecond precision, and `previous_comment` and `previous_commented_at` null

#### Scenario: answers/R21-S2 A comment only is kept, and the verdict parts are null
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, with a lesson open for her holding a photo-answer item answered with a photo at T1, and the comment "Перепиши ещё раз, ёлка" set on it at T1 plus one minute, with no verdict
- **WHEN** the clock is advanced by one more minute and "Анна Иванова" submits another photo
- **THEN** the response is 200 and the row has `previous_comment` "Перепиши ещё раз, ёлка" exactly, `previous_commented_at` equal to the comment time, `previous_submitted_at` equal to T1, and `previous_result` and `previous_checked_at` null; `comment_text`, `commented_at` and `checked_at` are null

#### Scenario: answers/R21-S3 An auto-checked answer with a comment keeps the comment, and the system's result is never kept
- **GIVEN** a logged-in student with a lesson open for them holding a gap-fill item with one gap accepting "cat", answered with ["cat"] (the result `correct`, `checked_at` null) at T1, and a comment "Good" set on it, and a second gap-fill item answered with ["dog"] (the result `wrong`) with no comment
- **WHEN** the student submits ["bird"] to the first item and ["bird"] to the second
- **THEN** the first row has `previous_comment` "Good", `previous_commented_at` equal to the comment time, `previous_submitted_at` equal to T1, and `previous_result` and `previous_checked_at` null although the old result was `correct`; the second row has all five `previous_*` columns null

#### Scenario: answers/R21-S4 A verdict and a comment are both kept
- **GIVEN** a logged-in student with a lesson open for them holding a voice-recording item answered with a file at T1, the verdict `correct` set at T1 plus one minute and the comment "Nice" set at T1 plus two minutes
- **WHEN** the clock is advanced by one more minute and the student submits a new file
- **THEN** the row has `previous_result` `correct`, `previous_checked_at` equal to the verdict time, `previous_comment` "Nice", `previous_commented_at` equal to the comment time and `previous_submitted_at` equal to T1, and the current review columns (`checked_at`, `comment_text`, `commented_at`) null with the result `unchecked`

#### Scenario: answers/R21-S5 A second resubmit before any new review keeps the first previous
- **GIVEN** a logged-in student with a lesson open for them holding a voice-recording item, answered at T1, reviewed (the verdict `wrong` and the comment "Again") and then answered again at T2, so that `previous_*` hold that review and `previous_submitted_at` equals T1, with no new review
- **WHEN** the clock is advanced and the student submits a third time at T3, and then a fourth time at T4
- **THEN** after each submit the five `previous_*` columns are still the first review, with `previous_submitted_at` equal to T1, and the row holds the answer and `submitted_at` of the latest submit

#### Scenario: answers/R21-S6 A new review replaces previous on the next resubmit, and a verdict-only review wipes an older kept comment
- **GIVEN** a logged-in student with a lesson open for them holding a voice-recording item, with the review R1 (the verdict `wrong` and the comment "First") kept as `previous` after a resubmit at T2, and then the teacher's verdict `correct` set on the answer submitted at T2, with no comment
- **WHEN** the clock is advanced and the student submits again at T3
- **THEN** `previous_result` is `correct`, `previous_checked_at` is the second verdict time, `previous_comment` and `previous_commented_at` are null (the comment "First" is gone), and `previous_submitted_at` equals T2

#### Scenario: answers/R21-S7 A verdict taken back before the resubmit leaves no verdict part, and a row with nothing left changes nothing
- **GIVEN** a logged-in student with a lesson open for them holding two voice-recording items, "Hello" and "Bye", each answered at T1 with the verdict `correct` set; the comment "Keep" is set on "Hello" only, and the teacher then takes both verdicts back with `DELETE .../answer/verdict`; "Bye" had been answered once before at T0 with the verdict `wrong`, so it holds a kept `previous_*` (`previous_result` `wrong`, `previous_submitted_at` T0) from that earlier loop, and "Hello" has none
- **WHEN** the student submits to "Hello" and to "Bye"
- **THEN** "Hello" has `previous_comment` "Keep" with its time and `previous_submitted_at` equal to T1, and `previous_result` and `previous_checked_at` null; "Bye" has the five `previous_*` unchanged (`previous_result` `wrong`, `previous_submitted_at` T0)

#### Scenario: answers/R21-S8 A verdict racing a submit, and a comment racing a submit, each end with one outcome and never a 500
- **GIVEN** a logged-in student with a lesson open for them holding a voice-recording item answered at T1 with no review (a second such answered item for the comment case), and the test holding its own database transactions (no production hook)
- **WHEN** in the first case the test holds an uncommitted write of the verdict `wrong` on the row, sends the submit, waits until `pg_blocking_pids` shows the submit waiting (no sleep), commits the verdict and waits for the submit; in the second case, on a fresh answered row with no review, the same with an uncommitted comment write "Keep" in place of the verdict; in the third case the submit completes first and then the teacher sends the verdict `PUT` with the `submittedAt` read before the submit
- **THEN** in the first case the submit is 200 and the row has the new answer, no current verdict and `previous_result` `wrong` with `previous_submitted_at` equal to T1; in the second case the submit is 200 and the row has the new answer, no current comment, `previous_comment` "Keep" with its time, `previous_result` null and `previous_submitted_at` equal to T1; in the third case the verdict is 409 `ANSWER_CHANGED`, the row has no current verdict and its `previous_*` are unchanged; no response is 500

#### Scenario: answers/R21-S9 The verdict and comment endpoints never change previous
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item answered at T2 with `previous_*` set from a review of the answer of T1
- **WHEN** teacher A sends the verdict `PUT` (`correct`, then `wrong`), the comment `PUT` (twice, the second with another text), the comment `DELETE` and the verdict `DELETE`, each with the `submittedAt` of T2
- **THEN** every response is 2xx as for R10 and R12 and after each the five `previous_*` columns equal what they were before the first request

#### Scenario: answers/R21-S10 A restart and a reset delete the row with its previous
- **GIVEN** a logged-in student and their teacher A, a lesson open for the student holding two voice-recording items "Hello" and "Bye", both answered with a kept `previous_*` (and a third answered item of another student with `previous_*` set)
- **WHEN** the student restarts "Hello" (R15), and then teacher A resets the lesson of the student (R16)
- **THEN** after the restart no row exists for "Hello" and "Bye" is unchanged, after the reset no row of the student exists in the lesson, so no `previous_*` is left; a new submit to "Hello" writes a row with all five `previous_*` null; the other student's row is unchanged

#### Scenario: answers/R21-S11 An item edit does not touch previous
- **GIVEN** a logged-in student with a lesson open for them holding a gap-fill item at version 1 answered with ["cat"], a comment kept as `previous_*` after a resubmit, and teacher A
- **WHEN** teacher A edits the item to version 2 with a new title and another gap
- **THEN** the row is unchanged with the same five `previous_*` values and the answer, the snapshot and the item version 1 as before

#### Scenario: answers/R21-S12 The table refuses a result outside correct and wrong, an unpaired verdict or comment part, and a submitted time without a review
- **GIVEN** a row (Anna, I1, C1) stored by the test directly with all five `previous_*` null, and a row stored with a valid full `previous_*` set
- **WHEN** the test updates, directly in the database, each of these on its own: on the all-null row `previous_result` "unchecked" (with `previous_checked_at` set), `previous_result` "maybe" with `previous_checked_at` set, `previous_result` `correct` with `previous_checked_at` null, `previous_checked_at` set with `previous_result` null, `previous_comment` set with `previous_commented_at` null, `previous_commented_at` set with `previous_comment` null, and `previous_submitted_at` set with the four others null; on the full row `previous_submitted_at` null with `previous_comment` and `previous_commented_at` set
- **THEN** all eight updates are refused by the database and both rows are unchanged; an update that sets only the comment pair and `previous_submitted_at`, or only the verdict pair and `previous_submitted_at`, is accepted

### Requirement: R22 The student and the teacher read the kept review as previous
The reads of R8 and R9 SHALL give each entry a `previous`: `{result, checkedAt, comment, commentedAt, answerSubmittedAt}` from the `previous_*` columns, or `null` when none is set. Inside it `result`, `checkedAt`, `comment` and `commentedAt` are null where that part was absent; `answerSubmittedAt` is the `submittedAt` of the answer the review was about, in the time format of the reads. The unchecked list of R14 has no `previous`.

#### Scenario: answers/R22-S1 Both reads give previous null before any review, also after a resubmit with none
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with a lesson open for her holding a voice-recording item answered, then answered again with no review in between
- **WHEN** Anna reads the answers of the lesson and teacher A reads Anna's answers of the lesson
- **THEN** both entries have the property `previous` equal to null

#### Scenario: answers/R22-S2 Both reads give the kept verdict and comment with the time of the earlier answer
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" of teacher A, with a lesson open for her holding a voice-recording item, answered at the clock time T1, the verdict `wrong` set at T1 plus one minute and the comment "Say it slowly" at T1 plus two minutes, and answered again at T1 plus three minutes
- **WHEN** Anna reads the answers of the lesson and teacher A reads Anna's answers of the lesson
- **THEN** both entries have `previous` with exactly the properties `result`, `checkedAt`, `comment`, `commentedAt` and `answerSubmittedAt`, equal to `wrong`, the verdict time, "Say it slowly", the comment time and T1 (the earlier answer's `submittedAt`, at millisecond precision, formatted as `submittedAt` is), while `submittedAt` is T1 plus three minutes and `checkedAt`, `comment` and `commentedAt` of the entry are null

#### Scenario: answers/R22-S3 A kept verdict only and a kept Russian comment only have the other parts null
- **GIVEN** teacher A with the course "English B1" and the student "Anna Smith" and the course "Литература 9 класс" (instruction "ru", no target) and the student "Анна Иванова", each with a lesson open holding an answered photo-answer item; the English answer has the verdict `correct` and the Russian answer the comment "Хорошо, но перепиши ёжика"; each is then answered again
- **WHEN** each student reads the answers of the lesson and teacher A reads each student's answers
- **THEN** the English `previous` has `result` `correct`, `checkedAt` set, `comment` null and `commentedAt` null; the Russian `previous` has `result` null, `checkedAt` null, `comment` "Хорошо, но перепиши ёжика" and `commentedAt` set, both with `answerSubmittedAt` equal to the time of the earlier answer; the student's and the teacher's reads give the same `previous` for each

## MODIFIED Requirements

### Requirement: R1 An answer is stored once per student and item and goes with its data
The system SHALL keep at most one answer per student and item, with the course, the item type, the result (`correct`, `wrong` or `unchecked`), the answer, the item version, a snapshot of the item (type, title, payload) and the submit time. It SHALL write a row only for an item of a lesson of that course open to the student. A new submit overwrites the row and keeps the `previous_*` columns as answers R21 sets them; an item edit keeps earlier answers. An answer is deleted with its item, part, lesson, course, assignment, student and teacher.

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

### Requirement: R2 A student submits an answer to an answerable item of an open lesson
`PUT /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer` SHALL refuse a body over 64 KiB (413), then look the item up in a lesson open for the student, with one identical 404 `NOT_FOUND` for every miss or non-answerable type, and only then parse and validate the body (400), and return 200 `{itemId, result, submittedAt}` only. A refused submit changes nothing, `previous_*` included. A teacher or admin gets 403. The lookup locks the access row `FOR SHARE`.

#### Scenario: answers/R2-S1 A correct submit returns only the item, the result and the time
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, with a lesson open for her holding a gap-fill item with the gaps ("кот") and ("сидит", "лежит"), and the injected clock fixed
- **WHEN** "Анна Иванова" submits ["кот", "лежит"] to the item
- **THEN** the response is 200 with exactly the properties `itemId`, `result` and `submittedAt`, `itemId` is the item, `result` is "correct", `submittedAt` equals the fixed clock at millisecond precision, and the body contains none of "кот", "сидит", "лежит", `answer`, `snapshot`, `version` or `courseId`

#### Scenario: answers/R2-S2 A closed, unassigned or unknown lesson, course or item is one 404
- **GIVEN** a logged-in student assigned to a course of teacher A with a lesson "Greetings" open for them and a lesson "Food" closed for them, each with a gap-fill item, a student "Вера" assigned to no course, and an item in a course the student is not assigned to
- **WHEN** the student submits to the item of "Food", to the item of the course they are not assigned to, to an unknown item id, an unknown lesson id and an unknown course id, and to the malformed ids "abc" and "123" in the item, lesson and course places, and "Вера" submits to the item of "Greetings"
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property and bodies equal to each other, none contains a title, and `answers` has no row

#### Scenario: answers/R2-S3 An item of another lesson and an item that cannot be answered are the same 404
- **GIVEN** a logged-in student with the lessons "Greetings" and "Food" open for them, each with a gap-fill item, and "Greetings" also holding a theory item, an embed item and a link item
- **WHEN** the student submits an answer to the gap-fill item of "Food" through the path of "Greetings", and submits ["cat"] to the theory item, the embed item, the link item and an unknown item id of "Greetings"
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

#### Scenario: answers/R2-S15 A refused submit changes nothing, previous included
- **GIVEN** a logged-in student with a lesson open for them holding a gap-fill item with two gaps, answered, reviewed by the teacher with the comment "Check" and answered again, so the row has the current answer and `previous_*` set, and a lesson "Shut" closed for them holding a gap-fill item with a row of the same kind
- **WHEN** the student submits a body of 65537 bytes to the item, the answer ["a"] and the answer `{"answer": 5}` to it, and ["cat", "dog"] to the item of "Shut"
- **THEN** the responses are 413 `FILE_TOO_LARGE`, 400 `VALIDATION_FAILED`, 400 `VALIDATION_FAILED` and 404 `NOT_FOUND`, and both rows are unchanged, with the same answer, result, `submitted_at` and five `previous_*` columns

### Requirement: R8 A student reads their own results of an open lesson, with the accepted answers of what they answered
`GET /api/student/courses/{courseId}/lessons/{lessonId}/answers` SHALL give 200 for the student's open lesson: an array in part and item order, `[]` if none, one entry per answered item, exactly `itemId`, `result`, `answer`, `submittedAt`, `itemChanged`, `acceptedAnswers`, `marks`, `checkedAt`, `comment`, `commentedAt`, `previous` (R22); `acceptedAnswers` and `marks` come from the snapshot by the type's projection, one value per unit, `null` without units. `no-store`. Not open: 404; teacher or admin 403, no session 401, first.

#### Scenario: answers/R8-S1 An English lesson gives the answered items in position order with the exact properties and all three results
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with the lesson "Greetings" open for her, holding the part "Warm-up" (position 1) with the gap-fill item "Cats" (position 1, gaps ("cat", "kitty") and ("mat", "rug")) and the voice-recording item with no title and no `text` (position 2), and the part "Practice" (position 2) with the photo-answer item "Photo of your room"; Anna has answered "Photo of your room" with one file, then the untitled voice item with one file, then "Cats" with ["kitty", "rug"] and then "Cats" again with ["dog", "rug"], the injected clock advanced by a minute before each submit
- **WHEN** Anna reads the answers of "Greetings"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and three entries in the order "Cats", the untitled voice item, "Photo of your room", each with exactly the properties `itemId`, `result`, `answer`, `submittedAt`, `itemChanged`, `acceptedAnswers`, `marks`, `checkedAt`, `comment`, `commentedAt` and `previous`, the last four being null in all three; the first has the result `wrong`, the answer ["dog", "rug"], `itemChanged` false, `acceptedAnswers` [["cat", "kitty"], ["mat", "rug"]] and `marks` ["wrong", "correct"]; the second has the result `unchecked`, the answer `{mediaId}` of its file, `acceptedAnswers` null and `marks` null; the third has the result `unchecked`, the answer `{mediaIds}` of its file, `acceptedAnswers` null and `marks` null; `submittedAt` of "Photo of your room" and of the voice item equals the time of their submit, and that of "Cats" the time of its second submit, which is later than the first

#### Scenario: answers/R8-S2 A Russian lesson gives a correct result with the accepted answers in Cyrillic, and a move changes the order
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, with a lesson open for her holding one part with the gap-fill items "Лес" (gaps ("ёлка") and ("Ёж", "ёж")) and "Дом" (gap ("кот")) in this order, answered with ["ёлка", "ёж"] and ["кот"], and teacher A then moves "Дом" before "Лес" in the same part
- **WHEN** "Анна Иванова" reads the answers of the lesson
- **THEN** the response is 200 with the entries "Дом" and "Лес" in this order, both with the result `correct` and `itemChanged` false, and `acceptedAnswers` [["кот"]] and [["ёлка"], ["Ёж", "ёж"]]

#### Scenario: answers/R8-S3 A lesson without answers and a lesson without parts give an empty list
- **GIVEN** a logged-in student assigned to a course with the lesson "Greetings" open for them, holding a gap-fill item the student has not answered, and the lesson "Food" open for them with no parts
- **WHEN** the student reads the answers of "Greetings" and of "Food"
- **THEN** both responses are 200 with an empty array

#### Scenario: answers/R8-S4 Only this student's answers of this lesson are listed
- **GIVEN** the students "Anna" and "Борис" of teacher A, both assigned to the course "English B1" with the lessons "Greetings" and "Food" open for both, each lesson holding one gap-fill item; Anna has answered both items and "Борис" has answered the item of "Greetings" with an answer other than Anna's
- **WHEN** Anna reads the answers of "Greetings" and of "Food", and "Борис" reads the answers of "Greetings" and of "Food"
- **THEN** Anna's responses each have one entry, of the item of that lesson, with her own answer; "Борис" gets one entry for "Greetings" with his own answer and an empty array for "Food"; no response holds an answer of the other student

#### Scenario: answers/R8-S5 An item the student has not answered has no entry and no accepted answers, and the lesson read and the submit response carry none
- **GIVEN** a logged-in student with an open lesson holding the gap-fill items "Cats" (gap ("cat")) and "Dogs" (gap ("dog")), who has answered "Cats" only
- **WHEN** the student reads the answers, reads the lesson, and submits ["cat"] to "Cats"
- **THEN** the answers have exactly one entry, for "Cats", with `acceptedAnswers` [["cat"]], and nothing for "Dogs", so "dog" is nowhere in the body; the lesson read has no `acceptedAnswers` and no `marks` property and no accepted answer of either item; the submit response has exactly `itemId`, `result` and `submittedAt`

#### Scenario: answers/R8-S6 A type without a projection gives null, a gap-fill answer gives one array per gap, and a corrupt payload fails
- **GIVEN** an item type that overrides none of the accepted-answers hook, the marks hook and the auto-checked flag, the voice-recording, photo-answer, dropdown, test and true-false types, a gap-fill payload with the gaps ("cat", "kitty"), ("sat") and ("mat") with the answer ["kitty", "dog", "mat"] and an `en` course normalisation, and the gap-fill payloads with no segments, with a segment of an unknown type, with a gap whose `answers` is null and with a gap whose `answers` is empty
- **WHEN** the accepted-answers hook (payload and answer), the marks hook (payload, answer and context) and the auto-checked flag are read from the type with no overrides and from the gap-fill payloads, and the flag alone from the five named types
- **THEN** the first gives null, null and false; the flag is false for voice-recording and photo-answer and true for dropdown, test and true-false; the second gives [["cat", "kitty"], ["sat"], ["mat"]], strings only, in gap order, and none of the other payload properties, the marks ["correct", "wrong", "correct"] (the answers R4 match of each gap) and true; for each corrupt payload both hooks throw

#### Scenario: answers/R8-S7 After an edit the old accepted answers and itemChanged show for a correct and a wrong answer, and a resubmit shows the new ones
- **GIVEN** a logged-in student with an open lesson holding in one part the gap-fill items "Cats" (position 1, one gap ("cat")) and "Dogs" (position 2, one gap ("dog")), answered with ["cat"] (correct) and [""] (a blank answer, wrong) at version 1; teacher A then edits "Cats" to version 2 with the title "Lions" and two gaps ("lion") and ("tiger"), and edits "Dogs" to version 2 with the gap ("wolf")
- **WHEN** the student reads the answers, then teacher A moves "Dogs" before "Lions" and the student reads again, then the clock is advanced, the student submits ["lion", "tiger"] to "Lions" and reads again
- **THEN** the first read has the entries "Cats" (result `correct`, answer ["cat"], `itemChanged` true, `acceptedAnswers` [["cat"]], one array although the item now has two gaps) and "Dogs" (result `wrong`, answer [""], `itemChanged` true, `acceptedAnswers` [["dog"]]); the second read has the same two entries in the order "Dogs", "Cats" (a move does not change `itemChanged`); the third has "Lions" with the result `correct`, the answer ["lion", "tiger"], `itemChanged` false, `acceptedAnswers` [["lion"], ["tiger"]] and a `submittedAt` equal to the resubmit time, and "Dogs" unchanged; the entries have `marks` ["correct"] and ["wrong"] in the first and second reads (one mark although "Cats" now has two gaps), and ["correct", "correct"] and ["wrong"] in the third; no response before the resubmit contains "lion", "tiger" or "wolf"

#### Scenario: answers/R8-S8 A voice and a photo answer give their file ids, and the student reads the files by them
- **GIVEN** a logged-in student with an open lesson holding a voice-recording item with a `text` and a photo-answer item, with the student's answers linking one audio file and two photos, and the files' ids returned by the upload endpoint
- **WHEN** the student reads the answers and then reads each file by its id through `GET /api/media/{id}`
- **THEN** the voice entry has the answer `{mediaId}` with the id of the audio file, the photo entry has `{mediaIds}` with the ids of the two photos in the order given at submit, and the media reads are 200 with the uploaded bytes

#### Scenario: answers/R8-S9 A closed lesson is not found and shows no accepted answers, and a reopened lesson shows them again
- **GIVEN** a logged-in student with a lesson open for them holding a gap-fill item with the gap ("cat"), answered with ["dog"], and the teacher's lesson-access endpoints
- **WHEN** the teacher closes the lesson, the student reads the answers, the teacher opens the lesson again, and the student reads the answers
- **THEN** the first read is 404 `NOT_FOUND` with no `errors` property, a `Cache-Control` containing `no-store` and a body containing neither "cat", "dog" nor `marks`; the second read is 200 with one entry holding the answer ["dog"], the result `wrong` and `acceptedAnswers` [["cat"]]

#### Scenario: answers/R8-S10 A lesson that is not open for the student is one 404, whatever id is wrong
- **GIVEN** teacher A with the students "Anna" and "Вера" ("Вера" assigned to no course) and the courses "English B1" (Anna assigned; the lesson "Greetings" open for her, the lesson "Food" closed, each with an answered gap-fill item) and "English B2" (Anna assigned, the lesson "Travel" open for her with an answered item), and teacher B with a course "Грамматика" with the lesson "Глагол" open for their student "Борис"
- **WHEN** Anna reads the answers of "Food", of "Travel" through the course of "Greetings", of "Greetings" through the course of "English B2", of "Глагол" through B's course, of "Глагол" through A's course and of "Greetings" through B's course, of an unknown lesson id and of an unknown course id, and of the malformed ids "abc" and "123" in the lesson and the course places; and "Вера" reads the answers of "Greetings"; and "Борис" reads the answers of "Greetings" through A's course
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property and a `Cache-Control` containing `no-store`, the bodies are equal to each other, and none contains a title or an answer

#### Scenario: answers/R8-S11 A removed student and the student of a deactivated teacher are not found
- **GIVEN** the students "Anna" of teacher A and "Вера" of teacher B, each assigned to a course with a lesson open for them and an answered item, and each with a valid session
- **WHEN** teacher A removes Anna from their students and the admin deactivates teacher B, and then each student reads the answers of their lesson
- **THEN** both responses are 404 `NOT_FOUND` with no `errors` property and no stored answer in the body

#### Scenario: answers/R8-S12 A teacher, an admin and a visitor are refused before the lookup
- **GIVEN** teacher A with a student assigned to a course with an open lesson holding an answered item, an admin, and a client with no session
- **WHEN** teacher A, the admin and the client read the answers of the lesson as a student, and teacher A reads an unknown lesson id
- **THEN** the responses of teacher A and of the admin are 403 `FORBIDDEN` and the response of the client is 401 `UNAUTHENTICATED`, and none contains a stored answer

#### Scenario: answers/R8-S13 No answer or accepted answer reaches the log, and any snapshot that cannot be projected is a 500 without it
- **GIVEN** a logged-in student with an open lesson holding a gap-fill item with the gap ("секретныйключ"), answered with ["секретныйответ"], a voice-recording item answered with a file, and a second answered gap-fill item, and the log output being captured; the stored data of the second item is then corrupted directly in the database, one corruption at a time: its snapshot gap has `answers` as the string "секретныйсбой", its `item_type` is the unregistered code "секретныйсбой", a snapshot without a payload, a gap with `answers` null, and a segment of the unknown type "секретныйсбой"; and the same snapshot without a payload on the voice-recording answer
- **WHEN** the student reads the answers of the lesson after each corruption, and then reads them again after the corrupted item is deleted
- **THEN** each first response is 500 `INTERNAL_ERROR` with no stored value in the body, and the last is 200 with the entries of the other items; the captured log output contains none of "секретныйключ", "секретныйответ" and "секретныйсбой", no snapshot text, no marks of the answered items and no exception message that quotes a value, and may contain the ids

#### Scenario: answers/R8-S14 The marks of a gap-fill answer follow the answers R4 match of each gap with the course normalisation, and a type without units has none
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, with a lesson open for her holding the gap-fill item "Лес" (gaps ("ёлка") and ("Ёж", "ёж")) answered with ["Елка", "уж"], and a voice-recording item answered with a file
- **WHEN** "Анна Иванова" reads the answers of the lesson
- **THEN** the entry of "Лес" has the result `wrong`, `marks` ["correct", "wrong"] (the first gap matches through `yo-fold` and case folding) and `acceptedAnswers` [["ёлка"], ["Ёж", "ёж"]]; the entry of the voice item has `marks` null and `acceptedAnswers` null

#### Scenario: answers/R8-S15 A closed lesson gives no previous, and a reopened lesson gives it again
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" of teacher A, with a lesson open for her holding a voice-recording item answered, commented "Секретная правка" and answered again, and the teacher's lesson-access endpoints
- **WHEN** the teacher closes the lesson, the student reads the answers, the teacher opens the lesson again, and the student reads the answers
- **THEN** the first read is 404 `NOT_FOUND` with no `errors` property and a body containing neither "Секретная правка" nor `previous`; the second read is 200 with one entry whose `previous.comment` is "Секретная правка"

### Requirement: R9 A teacher reads one own student's results of a lesson, with the item as answered
`GET /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/answers` SHALL return 200 for a lesson of the caller's course and an assigned student, open or closed: an array as in R8, each entry with the properties of R8 (`previous` included) and `item`, `{type, title, payload}` from the answer's snapshot. It SHALL have `no-store`. Any other course, student or lesson gives one identical 404; a student or admin 403; a deactivated teacher or no session 401; the role check first.

#### Scenario: answers/R9-S1 An English lesson gives the answered items with the exact properties, the item as answered and all three results
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), the student "Anna Smith" assigned to it, and the lesson "Greetings" holding the part "Warm-up" (position 1) with the gap-fill item "Cats" (gaps ("cat", "kitty") and ("mat", "rug")) and the voice-recording item with no title and no `text`, and the part "Practice" (position 2) with the photo-answer item "Photo of your room"; Anna has answered all three, "Cats" with ["kitty", "dog"], and the lesson is open for her
- **WHEN** teacher A reads Anna's answers of "Greetings"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and three entries in the order "Cats", the untitled voice item, "Photo of your room", each with exactly the properties `itemId`, `result`, `answer`, `submittedAt`, `itemChanged`, `acceptedAnswers`, `marks`, `checkedAt`, `comment`, `commentedAt`, `previous` and `item`, `checkedAt`, `comment`, `commentedAt` and `previous` being null in all three; `item` has exactly `type`, `title` and `payload`; the first has the result `wrong`, the answer ["kitty", "dog"], `acceptedAnswers` [["cat", "kitty"], ["mat", "rug"]], `marks` ["correct", "wrong"], `item.type` "gap-fill", `item.title` "Cats" and a payload equal to the item payload with the accepted answers ("cat", "kitty") and ("mat", "rug"); the others have the result `unchecked`, `acceptedAnswers` null, `marks` null and the types "voice-recording" (with `item.title` present and null and a payload without `text`) and "photo-answer"

#### Scenario: answers/R9-S2 A Russian lesson shows the item as answered after an edit, and the order follows the moves
- **GIVEN** teacher A with the course "Литература 9 класс" (instruction "ru", no target), the student "Анна Иванова" assigned to it, and a lesson holding in one part the gap-fill items "Лес" (gaps ("ёлка") and ("Ёж", "ёж")) and "Дом" (gap ("кот")) in this order, both answered by her with correct answers; teacher A then edits "Лес" to the title "Бор" and the gaps ("сосна") and ("ёж"), and moves "Дом" before "Бор" in the same part
- **WHEN** teacher A reads her answers of the lesson
- **THEN** the response is 200 with the entries "Дом" and then "Лес" in this order; "Дом" has `itemChanged` false and the item "Дом" with the gap ("кот"); "Лес" has `itemChanged` true, `item.title` "Лес" and the payload with the gaps ("ёлка") and ("Ёж", "ёж"), not "Бор" or "сосна"

#### Scenario: answers/R9-S3 A closed lesson is still read, and an open one gives the same entries
- **GIVEN** teacher A with a student assigned to a course, a lesson holding an answered gap-fill item, closed for the student, and the lesson-access endpoints
- **WHEN** teacher A reads the answers of the closed lesson, opens the lesson and reads again, and closes it and reads again
- **THEN** the three responses are 200 with the same one entry

#### Scenario: answers/R9-S4 A voice and a photo answer give their file ids, and the teacher reads the files by them
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson with a voice-recording item with a `text` and a photo-answer item, and the student's answers linking one audio file and two photos
- **WHEN** teacher A reads the student's answers of the lesson and then reads each file by its id through `GET /api/media/{id}`
- **THEN** the voice entry has the answer `{mediaId}` and the photo entry `{mediaIds}` with the ids of the files, and the media reads are 200 with the uploaded bytes

#### Scenario: answers/R9-S5 An empty list for no answers, and only this student's answers of this lesson
- **GIVEN** teacher A with the students "Anna" and "Борис" assigned to the course "English B1" with the lessons "Greetings" and "Food", each lesson holding one gap-fill item, and a lesson "Travel" with no parts; Anna has answered both items and "Борис" has answered the item of "Greetings"
- **WHEN** teacher A reads the answers of "Greetings" for Anna and for "Борис", of "Food" for "Борис" and of "Travel" for Anna
- **THEN** the first response has one entry with Anna's answer, the second one entry with the answer of "Борис", and the other two are 200 with an empty array

#### Scenario: answers/R9-S6 Another teacher's course, student and lesson, a lesson of another course and an unassigned student are one 404
- **GIVEN** teacher A with the students "Anna" and "Вера" ("Вера" assigned to the course "English B2" only) and the courses "English B1" (Anna assigned, the lesson "Greetings" with an answered item) and "English B2" (Anna and "Вера" assigned, the lesson "Travel" with an answered item), and teacher B with the course "Грамматика", the lesson "Глагол" and the student "Борис" assigned to it with an answered item
- **WHEN** teacher A reads Anna's answers of B's lesson through B's course, of B's lesson through A's course, of "Greetings" through B's course, and of "Travel" through the course "English B1"; reads the answers of "Борис" through B's course and B's lesson, through A's course and lesson and through B's course and A's lesson, of "Вера" for "Greetings", of an unknown student id, lesson id and course id, and with the malformed ids "abc" and "123" in each place; and teacher B reads "Борис" with A's lesson id
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property and a `Cache-Control` containing `no-store`, the bodies are equal to each other, and none contains a title or an answer

#### Scenario: answers/R9-S7 A removed student is not found, and a deactivated teacher is unauthenticated
- **GIVEN** the teachers A and B, each with a student assigned to a course with a lesson and an answered item, and each with a valid session
- **WHEN** teacher A removes their student, the admin deactivates teacher B, and each teacher reads their student's answers of the lesson
- **THEN** the response of teacher A is 404 `NOT_FOUND` with no `errors` property and no stored answer, and the response of teacher B is 401 `UNAUTHENTICATED`

#### Scenario: answers/R9-S8 A student, an admin and a visitor are refused before the lookup
- **GIVEN** teacher A with a student assigned to a course with a lesson holding an answered item, an admin, and a client with no session
- **WHEN** the student, the admin and the client read the answers of the student's lesson through the teacher endpoint, and the student and the admin read an unknown lesson id
- **THEN** the responses of the student and the admin are 403 `FORBIDDEN` and the response of the client is 401 `UNAUTHENTICATED`, and none contains a stored answer

#### Scenario: answers/R9-S9 No answer reaches the log, and a snapshot that cannot be read is a 500 without it
- **GIVEN** teacher A with a student assigned to a course with a lesson open for them, holding a gap-fill item with the gap ("секретныйключ") answered with ["секретныйответ"] and a second answered item, and the log output being captured; the stored snapshot of the second item is then changed directly in the database, one change at a time: to `{}`, to one with a type and a payload but no `title` property, to one whose `title` is an array containing "секретныйсбой", to one whose `type` is a number, and to one whose `payload` is the string "секретныйсбой"
- **WHEN** teacher A reads the student's answers of the lesson after each change, and then reads them again after the second item is deleted
- **THEN** each first response is 500 `INTERNAL_ERROR` with no stored value in the body, and the last is 200 with one entry; the captured log output contains none of "секретныйключ", "секретныйответ" and "секретныйсбой", no snapshot text, no marks of the answered items and no exception message that quotes a value, and may contain the ids

#### Scenario: answers/R9-S10 The teacher reads previous with the item as answered, closed or open, and another teacher gets no previous
- **GIVEN** teacher A with the course "English B1", the student "Anna Smith" assigned to it and a lesson holding a gap-fill item answered by her, commented "Add the article" and answered again, closed for her, and teacher B with a student and a course
- **WHEN** teacher A reads Anna's answers of the lesson (closed), the lesson is opened and teacher A reads again, and teacher B reads Anna's answers through A's course and lesson ids
- **THEN** the first two reads are 200 with the same one entry, whose `previous` has `comment` "Add the article" and `result` null and whose `item` is the item as answered last; teacher B's response is 404 `NOT_FOUND` with no `errors` property and a body containing neither "Add the article" nor `previous`

### Requirement: R11 The student and the teacher read when the verdict was set
The reads of R8 and R9 SHALL give `checkedAt` on every entry: the instant of the teacher's verdict (ISO-8601 UTC, millisecond precision), and `null` for an answer checked by its type, for an answer whose verdict was taken back (R10 DELETE) and for an answer submitted again after a verdict. Apart from `previous` (answers R22), which describes the earlier answer, the student's read has no other property of the verdict.

#### Scenario: answers/R11-S1 An answer checked by its type and an answer without a verdict have checkedAt null in both reads
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with a lesson open for her holding a gap-fill item "Cats" (gap ("cat")) answered with ["cat"] and a voice-recording item answered with a file, and no verdict
- **WHEN** Anna reads her answers of the lesson and teacher A reads Anna's answers of the lesson
- **THEN** both responses are 200 with two entries, each with the property `checkedAt` present and null; the entry of "Cats" has the result `correct` and the voice entry the result `unchecked`

#### Scenario: answers/R11-S2 After a verdict both reads give the result and the time of the verdict
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with a lesson open for her holding a voice-recording item answered with a file and the injected clock fixed, and teacher A having set the verdict `wrong` at the fixed time, then having advanced the clock by a minute and set `correct`
- **WHEN** Anna reads her answers of the lesson and teacher A reads Anna's answers of the lesson
- **THEN** both entries have the result `correct`, `checkedAt` equal to the time of the second verdict as an ISO-8601 instant with milliseconds, `submittedAt` unchanged and `itemChanged` false; the student's entry has exactly the properties of R8 and the teacher's those of R9

#### Scenario: answers/R11-S3 A verdict on a Russian answer reads the same, and an edit of the item changes nothing
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, with a lesson open for her holding the photo-answer item "Фото тетради" answered with one photo, a verdict `wrong` set by teacher A, and then teacher A editing the item title to "Тетрадь"
- **WHEN** "Анна Иванова" reads her answers of the lesson and teacher A reads her answers
- **THEN** both entries have the result `wrong`, `checkedAt` equal to the time of the verdict and `itemChanged` true; the teacher's `item.title` is "Фото тетради"

#### Scenario: answers/R11-S4 After DELETE and after a resubmit checkedAt is null again, in both reads
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" of teacher A, with a lesson open for her holding two voice-recording items "Чтение" and "Пересказ" answered with files, and a verdict `correct` set by teacher A on both answers
- **WHEN** teacher A takes the verdict back on "Чтение", the student submits "Пересказ" again with another file, and then the student and teacher A read the answers of the lesson
- **THEN** both reads are 200 with the result `unchecked` and `checkedAt` null on both entries, and "Пересказ" has the second file and the time of the second submit as `submittedAt`
