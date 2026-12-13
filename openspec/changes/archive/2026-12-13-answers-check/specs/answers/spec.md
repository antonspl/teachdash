## ADDED Requirements

### Requirement: R10 The teacher of the student sets and takes back the verdict on an answer the system does not check
`PUT` and `DELETE /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/items/{itemId}/answer/verdict` SHALL let the student's teacher, in any lesson, on a type not auto-checked, set `result` `correct` or `wrong` (PUT `{result, submittedAt}`) or reset it (DELETE), 204, setting or clearing `checkedAt`. Refusals in order: 403, 401, 413 as answers R2, 404, 400, 409 `ANSWER_AUTO_CHECKED`, 409 `ANSWER_CHANGED`. A repeated PUT renews `checkedAt`; the answers R1 overwrite clears it.

#### Scenario: answers/R10-S1 The teacher sets a verdict on a voice answer, changes and repeats it, and only the verdict columns change
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), the students "Anna Smith" and "Boris Black" assigned to it, the lesson "Greetings" open for both, holding a voice-recording item "Say hello" that both have answered with a file, and the injected clock fixed
- **WHEN** teacher A reads Anna's answers, sends `PUT .../answer/verdict` with `{"result": "correct", "submittedAt": <the submittedAt read>}`, the clock is advanced by one minute, teacher A sends `{"result": "wrong", "submittedAt": <the same value>}`, the clock is advanced by one more minute, and teacher A sends `wrong` again with the same `submittedAt`
- **THEN** all three responses are 204 with no body; after the first Anna's row has the result `correct` and `checked_at` equal to the clock at millisecond precision, after the second the result `wrong` and `checked_at` one minute later, after the third (the same result) the result `wrong` and `checked_at` two minutes after the first; the answer, the item version, the snapshot and `submitted_at` of Anna's row are unchanged, and Boris's row is unchanged with the result `unchecked` and `checked_at` null

#### Scenario: answers/R10-S2 A verdict on a Russian photo answer is stored, and unknown properties are ignored
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target), the student "Анна Иванова" assigned to it, the lesson "Сочинение" open for her, holding the photo-answer item "Фото тетради" with the title in Cyrillic, answered with one photo, and the injected clock fixed
- **WHEN** teacher A sends `PUT .../answer/verdict` with `{"result": "wrong", "submittedAt": <the submittedAt read>, "comment": "ёлка", "extra": 1}`
- **THEN** the response is 204 and the row has the result `wrong` and `checked_at` equal to the clock; the unknown properties are ignored and stored nowhere, and the item title, the answer and the snapshot are unchanged

#### Scenario: answers/R10-S3 DELETE takes the verdict back, and DELETE on an unchecked answer is 204 too
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item answered with a file and a photo-answer item answered with a photo, with a verdict `correct` set on the voice answer, and the injected clock fixed
- **WHEN** teacher A sends `DELETE .../answer/verdict` for the voice item, then again for the voice item, and then for the photo item, which has no verdict
- **THEN** all three responses are 204 with no body; the voice row has the result `unchecked` and `checked_at` null, the photo row is unchanged with the result `unchecked` and `checked_at` null, and the answers, snapshots and `submitted_at` of both rows are unchanged

#### Scenario: answers/R10-S4 A verdict on an answer of an auto-checked type is 409 ANSWER_AUTO_CHECKED, for PUT and DELETE, and stores nothing
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a gap-fill item answered with ["cat"] (result `correct`) and a gap-fill item answered with ["dog"] (result `wrong`)
- **WHEN** teacher A sends `PUT .../answer/verdict` with `{"result": "wrong", "submittedAt": <the submittedAt read>}` for the first item, with `{"result": "correct", "submittedAt": <the submittedAt of an older version of the answer>}` for the second item, and `DELETE .../answer/verdict` for both
- **THEN** all four responses are 409 with the code `ANSWER_AUTO_CHECKED` (the second PUT too, not `ANSWER_CHANGED`) and no `errors` property; both rows are unchanged with their results and `checked_at` null

#### Scenario: answers/R10-S5 A verdict on an answer the student has submitted again is 409 ANSWER_CHANGED and stores nothing
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item answered with a file, the answer read by teacher A, and then answered again by the student with another file after the clock is advanced by a minute
- **WHEN** teacher A sends `PUT .../answer/verdict` with `{"result": "correct", "submittedAt": <the submittedAt read before the resubmit>}`
- **THEN** the response is 409 with the code `ANSWER_CHANGED` and no `errors` property, and the row is unchanged: the result `unchecked`, `checked_at` null and the second file

#### Scenario: answers/R10-S6 submittedAt is compared at millisecond precision
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a photo-answer item answered with a photo at the time "2026-03-01T10:00:00.123Z" (the injected clock), and the item row's `submitted_at` stored at that millisecond
- **WHEN** teacher A sends `PUT .../answer/verdict` with `"submittedAt": "2026-03-01T10:00:00.123987Z"`, then with `"2026-03-01T10:00:00.124Z"`, then with `"2026-03-01T10:00:00.123Z"`
- **THEN** the first response is 204 (the digits below the millisecond are cut off) and sets the verdict `correct`; the second is 409 `ANSWER_CHANGED` and the row keeps the verdict of the first; the third is 204

#### Scenario: answers/R10-S7 A missing or invalid result or submittedAt is 400 VALIDATION_FAILED at that field, and a refused value is never echoed
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item answered with a file, with the verdict `correct` already set
- **WHEN** teacher A sends `PUT .../answer/verdict` with each body in turn: `{"submittedAt": <the submittedAt read>}`, `{"result": null, "submittedAt": ...}`, `{"result": "unchecked", "submittedAt": ...}`, `{"result": "Correct", "submittedAt": ...}`, `{"result": 1, "submittedAt": ...}`, `{"result": "секретныйсбой", "submittedAt": ...}`, `{"result": "wrong"}`, `{"result": "wrong", "submittedAt": null}`, `{"result": "wrong", "submittedAt": "yesterday"}`, `{"result": "wrong", "submittedAt": 1767225600000}`, `{"result": "wrong", "submittedAt": "2026-03-01"}`, `{"result": "bad", "submittedAt": "yesterday"}`, `{"result": 1}` and, for a year outside 0001 to 9999, `{"result": "wrong", "submittedAt": "+300000-01-01T00:00:00Z"}`, `{"result": "wrong", "submittedAt": "-9999-01-01T00:00:00Z"}` and `{"result": "wrong", "submittedAt": "+999999999-01-01T00:00:00Z"}`
- **THEN** every response is 400 `VALIDATION_FAILED`; the first eleven have exactly one entry in `errors`: `REQUIRED` at `result` for the first and second body, `INVALID_FORMAT` at `result` for the third to sixth, `REQUIRED` at `submittedAt` for the seventh and eighth and `INVALID_FORMAT` at `submittedAt` for the ninth to eleventh; the twelfth has both entries, `INVALID_FORMAT` at `result` and then `INVALID_FORMAT` at `submittedAt`, the thirteenth `INVALID_FORMAT` at `result` and then `REQUIRED` at `submittedAt`, and the last three (a year outside 0001 to 9999) exactly one entry, `INVALID_FORMAT` at `submittedAt` (all errors come together, sorted by field, as answers R2-S9); no body contains "секретныйсбой", and the row is unchanged with the result `correct`

#### Scenario: answers/R10-S8 An item with no answer row is 404, and the lookup comes before the input check
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item that the student has not answered and a voice-recording item answered with a file
- **WHEN** teacher A sends `PUT .../answer/verdict` with a valid body and with the body `{"result": "bad"}` for the unanswered item, and `DELETE .../answer/verdict` for it
- **THEN** all three responses are 404 `NOT_FOUND` with no `errors` property and equal bodies, no row exists for the unanswered item, and the answered item's row is unchanged

#### Scenario: answers/R10-S9 Another teacher's course, student, lesson, item or answer and malformed ids are one identical 404
- **GIVEN** teacher A with the students "Anna" and "Вера" ("Вера" assigned to the course "English B2" only) and the courses "English B1" (Anna assigned, the lessons "Greetings" and "Articles" open for her, each holding an answered voice-recording item) and "English B2" (Anna and "Вера" assigned, the lesson "Travel" with an answered photo-answer item), and teacher B with the course "Грамматика", the lesson "Глагол" with an answered voice-recording item, the student "Борис" assigned to it, and a student "Глеб" of teacher B who has been removed
- **WHEN** teacher A sends `PUT` (with a valid body) and `DELETE` on the verdict of Anna's item through B's course, B's lesson, B's item, B's student, "Вера" for "Greetings" and the item of "Travel" through "Greetings", the item of "Articles" through "Greetings" and the item of "Greetings" through "Articles" (one course, one student, the lesson and the item not matching), an unknown course, student, lesson and item id, and the malformed ids "abc" and "123" in each place; teacher B sends the same for "Борис" with A's lesson id; and teacher A sends them for the removed "Глеб" and for an unassigned student of A
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property, the bodies are equal to each other and to the 404 of R9-S6, none contains a title or an answer, and no row of any student has changed

#### Scenario: answers/R10-S10 The verdict works in an open and in a closed lesson
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson holding a voice-recording item answered with a file, closed for the student, and the lesson-access endpoints
- **WHEN** teacher A sets the verdict `wrong` on the closed lesson, opens the lesson and sets `correct`, closes it again and takes the verdict back
- **THEN** the three responses are 204 and the row shows `wrong`, `correct` and then `unchecked`, with `checked_at` null after the last step

#### Scenario: answers/R10-S11 A student and an admin get 403, a deactivated teacher and a visitor get 401, and the check order holds
- **GIVEN** teacher A and a student assigned to a course with a lesson open for them holding an answered voice-recording item and an answered gap-fill item, another student of teacher A, an admin, a client with no session, and teacher B deactivated after login, with a valid session
- **WHEN** the student, the other student and the admin send `PUT` (valid body) and `DELETE` on the verdict of the answered voice item and of an unknown item id; the client and deactivated teacher B send the same; and teacher A sends in turn the body `{"result": "bad"}` for an unknown item, the body `{"result": "bad"}` for the gap-fill item, and a valid body with an older `submittedAt` for the gap-fill item
- **THEN** the responses of the students and the admin are 403 `FORBIDDEN`, those of the client and teacher B are 401 `UNAUTHENTICATED`, none containing a stored answer; teacher A's three are 404 `NOT_FOUND`, 400 `VALIDATION_FAILED` and 409 `ANSWER_AUTO_CHECKED` in this order; no row has changed

#### Scenario: answers/R10-S12 A new submit after a verdict resets the result to the type's check and checkedAt to null, and the old read is refused
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with a lesson open for her holding a voice-recording item answered with a file, and a verdict `correct` set by teacher A on that answer, with the injected clock fixed
- **WHEN** the clock is advanced by a minute, Anna submits the item again with another file, and teacher A sends `PUT .../answer/verdict` with `{"result": "wrong", "submittedAt": <the submittedAt of the first answer>}`
- **THEN** after the submit Anna's row has the result `unchecked`, `checked_at` null, the second file and the new `submitted_at`; the verdict request is 409 `ANSWER_CHANGED` and the row is still `unchecked` with `checked_at` null

#### Scenario: answers/R10-S13 A submit arriving during a verdict queues behind it, and the verdict does not survive the submit
- **GIVEN** a logged-in student "Anna Smith" assigned to a course of teacher A, with a lesson open for her holding a voice-recording item answered with a file, the answer read by teacher A, the injected clock fixed, and the test holding Anna's answer row `FOR UPDATE` in its own transaction
- **WHEN** teacher A sends `PUT .../answer/verdict` with `{"result": "correct", "submittedAt": <the submittedAt read>}`, the test waits until it waits on that lock (`pg_blocking_pids`, no sleep), the clock is advanced by a minute, Anna submits the item again with another file, the test waits until that request waits too, and the test releases the lock
- **THEN** the verdict is 204 (it holds the earlier locks and the row lock queue serves it first) and the submit is 200, never a 500; the row ends with the second file, the result `unchecked`, `checked_at` null and the new `submitted_at`

#### Scenario: answers/R10-S14 An unassign, a student removal or a teacher deactivation arriving during a verdict queues behind it and never gives a 500
- **GIVEN** teacher A with the students "Anna", "Борис" and teacher B with the student "Вера", each assigned to a course with a lesson open for them holding a voice-recording item answered with a file, a verdict request prepared for each, and for each case the test holding the answer row `FOR UPDATE` in its own transaction
- **WHEN** in three separate runs teacher A sends the verdict for Anna, the test waits until the request waits on the lock, teacher A removes Anna's assignment, the test waits until that request waits too, and the test releases the lock; the same with the removal of "Борис" from A's students; and the same with teacher B's verdict for "Вера" and the admin deactivating teacher B
- **THEN** in each run the verdict is 204 (it holds the teacher, course and assignment locks, so the ending waits behind it) and the ending is 204, never a 500; afterwards no answer, `lesson_access` row or assignment of the ended student exists, and other students' answers are unchanged

#### Scenario: answers/R10-S15 No answer, comment or refused value reaches the log
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item with the title "секретныйключ", answered with a file, a gap-fill item with the gap ("секретныйключ") answered with ["секретныйответ"], and the log output being captured
- **WHEN** teacher A sets a verdict, takes it back, sends the body `{"result": "секретныйсбой", "submittedAt": "секретныйсбой"}`, and sends a verdict for the gap-fill item
- **THEN** the captured log output contains none of "секретныйключ", "секретныйответ" and "секретныйсбой", and no snapshot text, and may contain the ids

#### Scenario: answers/R10-S16 A body over 64 KiB, a malformed body and an empty or non-object body are refused with the codes and the order of the submit
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item answered with a file, and the answer read by teacher A
- **WHEN** teacher A sends `PUT .../answer/verdict` with a valid body padded with spaces to exactly 65536 bytes and then to 65537 bytes for the item; the same 65537 bytes, the broken JSON `{"result":` and the valid JSON with trailing tokens `{"result": "correct", "submittedAt": "..."} xyz` for an unknown item id; the broken JSON and the JSON with trailing tokens for the item; and an empty body, the JSON `null`, `[]`, `"x"`, `5` and `{}` for the item
- **THEN** the first response is 204; the 65537 bytes to the item are 413 `FILE_TOO_LARGE` with `limitBytes` 65536 and no `errors` property; the 65537 bytes to the unknown item id are 413 as well (the size comes before the lookup, as answers R2); the broken JSON and the trailing tokens to the unknown item id are 404 `NOT_FOUND` (the lookup comes before parsing); the broken JSON and the trailing tokens to the item are 400 `MALFORMED_REQUEST` with no `errors` property; the last six are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "result", code: "REQUIRED"}, {field: "submittedAt", code: "REQUIRED"}]`; only the first request changed the row

#### Scenario: answers/R10-S17 submittedAt accepts Z or a numeric offset and 0 to 9 fraction digits, and is compared in milliseconds
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a photo-answer item answered with a photo at the time "2026-03-01T10:00:00.000Z" (the injected clock)
- **WHEN** teacher A sends `PUT .../answer/verdict` with `"submittedAt"` set in turn to "2026-03-01T10:00:00Z", "2026-03-01T11:00:00.0+01:00", "2026-03-01T10:00:00.000000000Z", then "2026-03-01T10:00:00" (no offset), "2026-03-01T10:00:00.0000000000Z" (ten fraction digits) and "2026-03-01 10:00:00Z" (a space for the T)
- **THEN** the first three responses are 204 and set the verdict; the last three are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "submittedAt", code: "INVALID_FORMAT"}]`; the row is unchanged by the last three

### Requirement: R11 The student and the teacher read when the verdict was set
The reads of R8 and R9 SHALL give `checkedAt` on every entry: the instant of the teacher's verdict (ISO-8601 UTC, millisecond precision), and `null` for an answer checked by its type, for an answer whose verdict was taken back (R10 DELETE) and for an answer submitted again after a verdict. The student's read has no other property of the verdict.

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

## MODIFIED Requirements

### Requirement: R8 A student reads their own results of an open lesson, with the accepted answers of what they answered
`GET /api/student/courses/{courseId}/lessons/{lessonId}/answers` SHALL give 200 for the student's open lesson: an array in part and item order, `[]` if none, one entry per answered item, exactly `itemId`, `result`, `answer`, `submittedAt`, `itemChanged`, `acceptedAnswers`, `marks`, `checkedAt`; `acceptedAnswers` and `marks` are from the snapshot by the type's projection, one value per unit, `null` for a type without units. `no-store`. Not open: 404; teacher or admin 403, no session 401, first.

#### Scenario: answers/R8-S1 An English lesson gives the answered items in position order with the exact properties and all three results
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with the lesson "Greetings" open for her, holding the part "Warm-up" (position 1) with the gap-fill item "Cats" (position 1, gaps ("cat", "kitty") and ("mat", "rug")) and the voice-recording item with no title and no `text` (position 2), and the part "Practice" (position 2) with the photo-answer item "Photo of your room"; Anna has answered "Photo of your room" with one file, then the untitled voice item with one file, then "Cats" with ["kitty", "rug"] and then "Cats" again with ["dog", "rug"], the injected clock advanced by a minute before each submit
- **WHEN** Anna reads the answers of "Greetings"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and three entries in the order "Cats", the untitled voice item, "Photo of your room", each with exactly the properties `itemId`, `result`, `answer`, `submittedAt`, `itemChanged`, `acceptedAnswers`, `marks` and `checkedAt`, `checkedAt` being null in all three; the first has the result `wrong`, the answer ["dog", "rug"], `itemChanged` false, `acceptedAnswers` [["cat", "kitty"], ["mat", "rug"]] and `marks` ["wrong", "correct"]; the second has the result `unchecked`, the answer `{mediaId}` of its file, `acceptedAnswers` null and `marks` null; the third has the result `unchecked`, the answer `{mediaIds}` of its file, `acceptedAnswers` null and `marks` null; `submittedAt` of "Photo of your room" and of the voice item equals the time of their submit, and that of "Cats" the time of its second submit, which is later than the first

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

### Requirement: R9 A teacher reads one own student's results of a lesson, with the item as answered
`GET /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/answers` SHALL return 200 for a lesson of the caller's course and an assigned student, open or closed: an array as in R8, each entry with the properties of R8, `checkedAt` included, and `item`, `{type, title, payload}` from the answer's snapshot. It SHALL have `no-store`. Any other course, student or lesson gives one identical 404; a student or admin 403; a deactivated teacher or no session 401; the role check first.

#### Scenario: answers/R9-S1 An English lesson gives the answered items with the exact properties, the item as answered and all three results
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), the student "Anna Smith" assigned to it, and the lesson "Greetings" holding the part "Warm-up" (position 1) with the gap-fill item "Cats" (gaps ("cat", "kitty") and ("mat", "rug")) and the voice-recording item with no title and no `text`, and the part "Practice" (position 2) with the photo-answer item "Photo of your room"; Anna has answered all three, "Cats" with ["kitty", "dog"], and the lesson is open for her
- **WHEN** teacher A reads Anna's answers of "Greetings"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and three entries in the order "Cats", the untitled voice item, "Photo of your room", each with exactly the properties `itemId`, `result`, `answer`, `submittedAt`, `itemChanged`, `acceptedAnswers`, `marks`, `checkedAt` and `item`, `checkedAt` being null in all three; `item` has exactly `type`, `title` and `payload`; the first has the result `wrong`, the answer ["kitty", "dog"], `acceptedAnswers` [["cat", "kitty"], ["mat", "rug"]], `marks` ["correct", "wrong"], `item.type` "gap-fill", `item.title` "Cats" and a payload equal to the item payload with the accepted answers ("cat", "kitty") and ("mat", "rug"); the others have the result `unchecked`, `acceptedAnswers` null, `marks` null and the types "voice-recording" (with `item.title` present and null and a payload without `text`) and "photo-answer"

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
