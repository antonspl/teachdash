## ADDED Requirements

### Requirement: R1 An answer is stored once per student and item and goes with its data
The system SHALL keep at most one answer per student and item, with the course, the result (`correct`, `wrong` or `unchecked`), the answer, the item version and a copy of the item payload at submit time, and the submit time. A new submit SHALL overwrite the row. An edit of the item SHALL keep earlier answers and results. An answer SHALL be deleted with its item, part, lesson or course, with the student's assignment, on student removal and on teacher deactivation.

#### Scenario: answers/R1-S1 A first submit stores the answer, the result and a snapshot of the item
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with the lesson "Greetings" open for her, holding a gap-fill item at version 1 with the gaps ("cat", "kitty") and ("sat")
- **WHEN** Anna submits the answer ["kitty", "sat"] to the item
- **THEN** the response is 200 and `answers` has exactly one row, for Anna and the item, with the course id, the result `correct`, the answer ["kitty", "sat"], the item version 1, an item snapshot equal to the item payload including its accepted answers, and a submit time equal to the `submittedAt` of the response

#### Scenario: answers/R1-S2 A second submit overwrites the row and recomputes the result
- **GIVEN** a logged-in student with a gap-fill item of an open lesson that has one gap with the accepted answer "cat", and the stored answer ["dog"] with the result `wrong`
- **WHEN** the student submits ["cat"] and then submits ["bird"]
- **THEN** both responses are 200 with the results `correct` and `wrong`, `answers` still has exactly one row for the student and the item, holding the answer ["bird"], the result `wrong` and the submit time of the last response, which is not earlier than the first, and no row keeps ["dog"] or ["cat"]

#### Scenario: answers/R1-S3 Editing the item keeps the old answer, the result and the snapshot
- **GIVEN** a logged-in student with the stored answer ["cat"], the result `correct`, the item version 1 and a snapshot of the item, for a gap-fill item whose gap accepts "cat", and the item of teacher A is then edited to version 2 with the gap accepting only "dog"
- **WHEN** teacher A edits the item, and then the student submits ["cat"] again
- **THEN** after the edit and before the submit the row is unchanged (answer ["cat"], result `correct`, version 1, the old snapshot); after the submit the response is 200 with the result `wrong`, and the row has the item version 2, the new payload as the snapshot and the result `wrong`

#### Scenario: answers/R1-S4 Deleting an item, a part, a lesson or a course deletes its answers only
- **GIVEN** teacher A with a course with two lessons, each with a part holding two gap-fill items, and students "Anna" and "Борис" assigned to it, each with an answer to every item, and a second course of teacher A with one answered item
- **WHEN** teacher A deletes one item, then one part, then one lesson, then the first course
- **THEN** after each step the rows of the deleted item, part, lesson and course are gone for both students and the rows of every other item are still there, unchanged, and after the last step only the answer in the second course is left

#### Scenario: answers/R1-S5 Ending an assignment deletes that student's answers in the course only
- **GIVEN** teacher A with two courses and the students "Anna" and "Борис", both assigned to both courses, each with an answer to an item in each course
- **WHEN** teacher A removes Anna's assignment to the first course
- **THEN** Anna's answer in the first course is gone, and Anna's answer in the second course and both answers of Борис are still there

#### Scenario: answers/R1-S6 Removing a student or deactivating the teacher deletes the answers
- **GIVEN** teacher A with the students "Anna" and "Борис", both assigned to a course, each with an answer, and teacher B with a student "Вера" with an answer
- **WHEN** teacher A removes Anna from their students, and then the admin deactivates teacher A
- **THEN** after the first step Anna's answers are gone and the answers of Борис and Вера are still there, after the second step the answers of Борис are gone too, and Вера's answer is still there

#### Scenario: answers/R1-S7 The table allows one row per student and item and the three results only
- **GIVEN** a student assigned to a course with a gap-fill item, an item of another course the student is not assigned to, and a row stored by the test directly with the result `unchecked`
- **WHEN** the test inserts a second row for the same student and item, a row for the item of the other course with the student, a row for an unknown item, and a row with the result "maybe"
- **THEN** all four inserts are refused by the database and the table still has exactly the one row with the result `unchecked`

### Requirement: R2 A student submits an answer to an answerable item of an open lesson
`PUT /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer` SHALL be open to a student for an item of a lesson open for them and answerable by its type, and return 200 `{itemId, result, submittedAt}` and nothing else. Any other case, unknown, malformed, closed, unassigned, foreign, or an item of another lesson or not answerable, SHALL be one identical 404 `NOT_FOUND`. A teacher or admin SHALL get 403. An invalid body SHALL be a 400 `VALIDATION_FAILED`.

#### Scenario: answers/R2-S1 A correct submit returns only the item, the result and the time
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, with a lesson open for her holding a gap-fill item with the gaps ("кот") and ("сидит", "лежит")
- **WHEN** "Анна Иванова" submits ["кот", "лежит"] to the item
- **THEN** the response is 200 with exactly the properties `itemId`, `result` and `submittedAt`, `itemId` is the item, `result` is "correct", `submittedAt` is a timestamp, and the body contains none of "кот", "сидит", "лежит", `answer`, `snapshot`, `version` or `courseId`

#### Scenario: answers/R2-S2 A closed, unassigned or unknown lesson, course or item is one 404
- **GIVEN** a logged-in student assigned to a course of teacher A with a lesson "Greetings" open for them and a lesson "Food" closed for them, each with a gap-fill item, a student "Вера" assigned to no course, and an item in a course the student is not assigned to
- **WHEN** the student submits to the item of "Food", to the item of the course they are not assigned to, to an unknown item id, an unknown lesson id and an unknown course id, and to the malformed ids "abc" and "123" in the item, lesson and course places, and "Вера" submits to the item of "Greetings"
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property and bodies equal to each other, none contains a title, and `answers` has no row

#### Scenario: answers/R2-S3 An item of another lesson and an item that cannot be answered are the same 404
- **GIVEN** a logged-in student with the lessons "Greetings" and "Food" open for them, each with a gap-fill item, and "Greetings" also holding a theory item, a gap-fill-word-box item and a test item
- **WHEN** the student submits an answer to the gap-fill item of "Food" through the path of "Greetings", and submits ["cat"] to the theory item, the gap-fill-word-box item, the test item and an unknown item id of "Greetings"
- **THEN** all five responses are 404 `NOT_FOUND` with no `errors` property and equal bodies, and `answers` has no row

#### Scenario: answers/R2-S4 Another teacher's student, course, lesson and item are not found
- **GIVEN** teacher A with the student "Anna" assigned to the course "English B1" with the lesson "Greetings" open and a gap-fill item, and teacher B with a student "Борис" assigned to the course "Грамматика" with the lesson "Глагол" open and a gap-fill item
- **WHEN** "Anna" submits to B's item with B's course and lesson ids, with B's lesson and item ids in A's course, with A's lesson and B's course and item ids; "Борис" submits to A's item with A's ids; and "Anna" submits to A's item
- **THEN** the first four responses are 404 `NOT_FOUND` with no `errors` property, `answers` has only Anna's row for A's item after the last request, and the last response is 200

#### Scenario: answers/R2-S5 A teacher, an admin and a visitor are refused before the lookup
- **GIVEN** teacher A with a student assigned to a course with an open lesson and a gap-fill item, an admin, and a client with no session
- **WHEN** teacher A, the admin and the client submit an answer to the item, and teacher A submits to an unknown item id
- **THEN** the responses of teacher A and the admin are 403 `FORBIDDEN`, the response of the client is 401 `UNAUTHENTICATED`, and `answers` has no row

#### Scenario: answers/R2-S6 A wrong count, a null, a missing or a mistyped answer is a validation error
- **GIVEN** a logged-in student with an open lesson holding a gap-fill item with two gaps
- **WHEN** the student submits `{"answer": ["a"]}`, `{"answer": ["a", "b", "c"]}`, `{"answer": []}`, `{"answer": ["a", null]}`, `{"answer": ["a", 5]}`, `{"answer": "ab"}`, `{"answer": null}` and `{}`
- **THEN** every response is 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "answer", code: "TOO_SHORT"}]`, `[{field: "answer", code: "TOO_LONG"}]`, `[{field: "answer", code: "TOO_SHORT"}]`, `[{field: "answer[1]", code: "REQUIRED"}]`, `[{field: "answer[1]", code: "INVALID_TYPE"}]`, `[{field: "answer", code: "INVALID_TYPE"}]`, `[{field: "answer", code: "REQUIRED"}]` and `[{field: "answer", code: "REQUIRED"}]`, the bodies contain none of the sent values, and `answers` has no row

#### Scenario: answers/R2-S7 A string of 200 characters is accepted and 201 is refused, in English and in Russian
- **GIVEN** a logged-in student with an open lesson holding a gap-fill item with one gap
- **WHEN** the student submits one string of 200 Latin letters "a", one of 200 Cyrillic letters "я", one of 201 Latin letters and one of 201 Cyrillic letters, and then a blank string "   "
- **THEN** the first, second and last responses are 200 with the result `wrong`, the third and fourth are 400 with `errors` exactly `[{field: "answer[0]", code: "TOO_LONG"}]` and no change to the row, and the stored answer is the blank string "   " exactly

#### Scenario: answers/R2-S8 Closing the lesson stops the submit, and no answer text reaches the log
- **GIVEN** a logged-in student with a lesson "Open" open for them and a lesson "Shut" closed for them, each holding a gap-fill item, the teacher's lesson-access endpoints, and the log output being captured
- **WHEN** the student submits the distinctive answer ["секретныйответ"] to the item of "Open", submits ["secretanswer2"] to the item of "Shut", submits a string "badsecret" repeated 201 times to the item of "Open", the teacher closes "Open", and the student submits ["secretanswer3"] to the item of "Open"
- **THEN** the responses are 200, 404, 400, and 404 for the last, `answers` has the one row of the first submit and no row for "Shut", and the captured log output contains none of "секретныйответ", "secretanswer2", "secretanswer3", "badsecret" and no item payload text, and it may contain the ids, the result and the sizes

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
