## ADDED Requirements

### Requirement: R12 The teacher of the student sets, replaces and removes a comment on an answer
`PUT` and `DELETE /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/items/{itemId}/answer/comment` SHALL let the student's teacher, in any lesson, on an answer of any type, set or replace the comment (PUT `{text, submittedAt}`, `text` 1 to 2000 UTF-16 units, not blank) or remove it (DELETE), 204. Refusals in order: 403, 401, 413 as answers R2, 404, 400, 409 `ANSWER_CHANGED`. The answers R1 overwrite clears the comment.

#### Scenario: answers/R12-S1 The teacher sets, replaces and repeats a comment, and only the comment columns change
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), the students "Anna Smith" and "Boris Black" assigned to it, the lesson "Greetings" open for both, holding a voice-recording item "Say hello" that both have answered with a file, a verdict `correct` set on Anna's answer, and the injected clock fixed
- **WHEN** teacher A reads Anna's answers, sends `PUT .../answer/comment` with `{"text": "Good, but say it slower", "submittedAt": <the submittedAt read>}`, the clock is advanced by one minute, teacher A sends `{"text": "Much better", "submittedAt": <the same value>}`, the clock is advanced by one more minute, and teacher A sends "Much better" again with the same `submittedAt`
- **THEN** all three responses are 204 with no body; after the first Anna's row has `comment_text` "Good, but say it slower" and `commented_at` equal to the clock at millisecond precision, after the second "Much better" and `commented_at` one minute later, after the third "Much better" and `commented_at` two minutes after the first (a repeated text renews the time); the result `correct`, `checked_at`, the answer, the snapshot and `submitted_at` of Anna's row are unchanged, and Boris's row has no comment

#### Scenario: answers/R12-S2 A Russian comment is stored as given in an open and in a closed lesson, on any type, and unknown properties are ignored
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target), the student "Анна Иванова" assigned to it, the lesson "Сочинение" closed for her, holding the photo-answer item "Фото тетради" answered with one photo and the gap-fill item "Лес" (gap ("ёлка")) answered with ["сосна"] (result `wrong`), and the injected clock fixed
- **WHEN** teacher A sends `PUT .../answer/comment` for "Фото тетради" with `{"text": "  Хорошо, ёлка 🙂\nНо проверь окончания  ", "submittedAt": <the submittedAt read>, "result": "wrong", "extra": 1}`, sends a comment for "Лес" with "Ёлка, а не сосна", opens the lesson and replaces the comment of "Фото тетради" with "Ещё раз"
- **THEN** all responses are 204; the first row, read after the first PUT, stores the text exactly as sent (leading and trailing spaces, the newline and the emoji kept) and, read again after the replace, stores "Ещё раз", the second row stores "Ёлка, а не сосна" with the result `wrong` and `checked_at` null unchanged (a comment never changes the result), `commented_at` equals the clock in each case, and the unknown properties are ignored and stored nowhere

#### Scenario: answers/R12-S3 DELETE removes the comment, and DELETE with no comment is 204 too
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item answered with a file, with a comment and the verdict `wrong` set, and a gap-fill item answered with ["cat"] with no comment, and the injected clock fixed
- **WHEN** teacher A sends `DELETE .../answer/comment` for the voice item, again for the voice item, and then for the gap-fill item
- **THEN** all three responses are 204 with no body; the voice row has `comment_text` and `commented_at` null and keeps the result `wrong` and its `checked_at`; the gap-fill row is unchanged with the result `correct`; the answers, snapshots and `submitted_at` of both rows are unchanged

#### Scenario: answers/R12-S4 A comment on an answer the student has submitted again is 409 ANSWER_CHANGED, submittedAt is compared in milliseconds and only the strict forms are accepted
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item answered with a file and a photo-answer item answered with a photo at the time "2026-03-01T10:00:00.123Z" (the injected clock), and the voice answer read by teacher A and then answered again by the student after the clock is advanced by a minute
- **WHEN** teacher A sends `PUT .../answer/comment` for the voice item with the `submittedAt` read before the resubmit; and for the photo item with `"submittedAt"` set in turn to "2026-03-01T10:00:00.123987Z", "2026-03-01T10:00:00.124Z", "2026-03-01T10:00:00.123Z", "2026-03-01T11:00:00.123+01:00", then "2026-03-01T10:00:00.123" (no offset), "2026-03-01T10:00:00.1230000000Z" (ten fraction digits), "2026-03-01 10:00:00.123Z" (a space for the T) and "2026-03-01T10:00Z" (no seconds) and, for a year outside 0001 to 9999, "+300000-01-01T00:00:00Z", "-9999-01-01T00:00:00Z" and "+999999999-01-01T00:00:00Z"
- **THEN** the voice request is 409 `ANSWER_CHANGED` with no `errors` property and the voice row has no comment; the photo responses are 204, 409 `ANSWER_CHANGED`, 204 and 204, then seven times 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "submittedAt", code: "INVALID_FORMAT"}]`; the 409 and the 400s change nothing

#### Scenario: answers/R12-S5 A missing or invalid text or submittedAt is 400 VALIDATION_FAILED at that field, the limits count UTF-16 units, and a refused value is never echoed
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item answered with a file and the comment "Старый" already set, and the `submittedAt` read
- **WHEN** teacher A sends `PUT .../answer/comment` with each body in turn, the `submittedAt` read being S: `{"submittedAt": S}`, `{"text": null, ...}`, `{"text": "", ...}`, `{"text": "   ", ...}`, `{"text": "\n\t", ...}`, `{"text": "U+00A0", ...}` (one no-break space, not a plain space), `{"text": 1, ...}`, `{"text": ["a"], ...}`, `{"text": "a\u0000b", ...}`, `{"text": "a\ud800b", ...}`, `{"text": "<2001 times ё>", ...}`, `{"text": "<1001 emoji>", ...}`, `{"text": "ok"}`, `{"text": "ok", "submittedAt": null}`, `{"text": "ok", "submittedAt": "yesterday"}`, `{"text": 1, "submittedAt": "yesterday"}` and `{"text": "a\u0000секретныйсбой", ...}`; and then with the text of 2000 times "ё" and the text of 1000 emoji (2000 units)
- **THEN** every body of the first list gives 400 `VALIDATION_FAILED` with exactly these entries in `errors`: `REQUIRED` at `text` for the first to the sixth, `INVALID_TYPE` at `text` for the seventh and the eighth, `INVALID_FORMAT` at `text` for the ninth, tenth and the last, `TOO_LONG` at `text` for the two long ones, `REQUIRED` at `submittedAt` for the thirteenth and fourteenth, `INVALID_FORMAT` at `submittedAt` for the fifteenth, and both entries for the sixteenth, `INVALID_FORMAT` at `submittedAt` and then `INVALID_TYPE` at `text` (all errors come together, sorted by field); no body contains "секретныйсбой"; the row keeps "Старый" until the last two, which are 204 and store the texts exactly

#### Scenario: answers/R12-S6 An item with no answer row is 404, and the lookup comes before the input check
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item that the student has not answered and a voice-recording item answered with a file
- **WHEN** teacher A sends `PUT .../answer/comment` with a valid body and with the body `{"text": ""}` for the unanswered item, and `DELETE .../answer/comment` for it
- **THEN** all three responses are 404 `NOT_FOUND` with no `errors` property and equal bodies, no row exists for the unanswered item, and the answered item's row is unchanged

#### Scenario: answers/R12-S7 Another teacher's course, student, lesson, item or answer and malformed ids are one identical 404
- **GIVEN** teacher A with the students "Anna" and "Вера" ("Вера" assigned to the course "English B2" only) and the courses "English B1" (Anna assigned, the lessons "Greetings" and "Articles" open for her, each holding an answered voice-recording item) and "English B2" (Anna and "Вера" assigned, the lesson "Travel" with an answered photo-answer item), and teacher B with the course "Грамматика", the lesson "Глагол" with an answered voice-recording item, the student "Борис" assigned to it, a student "Глеб" of teacher B who has been removed
- **WHEN** teacher A sends `PUT` (with a valid body) and `DELETE` on the comment of Anna's item through B's course, B's lesson, B's item, B's student, "Вера" for "Greetings" and the item of "Travel" through "Greetings", the item of "Articles" through "Greetings" and the item of "Greetings" through "Articles", an unknown course, student, lesson and item id, and the malformed ids "abc" and "123" in each place; teacher B sends the same for "Борис" with A's lesson id; and teacher A sends them for the removed "Глеб" and for an unassigned student of A
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property, the bodies are equal to each other and to the 404 of R9-S6, none contains a title, an answer or a comment, and no row of any student has changed

#### Scenario: answers/R12-S8 A student and an admin get 403, a deactivated teacher and a visitor get 401, and the check order holds
- **GIVEN** teacher A and a student assigned to a course with a lesson open for them holding an answered voice-recording item, another student of teacher A, an admin, a client with no session, and teacher B deactivated after login, with a valid session
- **WHEN** the student, the other student and the admin send `PUT` (valid body) and `DELETE` on the comment of the answered item and of an unknown item id; the client and deactivated teacher B send the same; and teacher A sends in turn the body `{"text": ""}` for an unknown item, the body `{"text": ""}` for the item, and a valid body with an older `submittedAt` for the item
- **THEN** the responses of the students and the admin are 403 `FORBIDDEN`, those of the client and teacher B are 401 `UNAUTHENTICATED`, none containing a stored answer; teacher A's three are 404 `NOT_FOUND`, 400 `VALIDATION_FAILED` and 409 `ANSWER_CHANGED` in this order; no row has changed

#### Scenario: answers/R12-S9 A new submit after a comment clears the comment and the verdict, and the old read is refused
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with a lesson open for her holding a voice-recording item answered with a file, a verdict `correct` and the comment "Good" set by teacher A, and the injected clock fixed
- **WHEN** the clock is advanced by a minute, Anna submits the item again with another file, and teacher A sends `PUT .../answer/comment` with `{"text": "Again", "submittedAt": <the submittedAt of the first answer>}`
- **THEN** after the submit Anna's row has the result `unchecked`, `checked_at`, `comment_text` and `commented_at` null, the second file and the new `submitted_at`; the comment request is 409 `ANSWER_CHANGED` and the row still has no comment

#### Scenario: answers/R12-S10 A submit arriving during a comment queues behind it, and the comment does not survive the submit
- **GIVEN** a logged-in student "Anna Smith" assigned to a course of teacher A, with a lesson open for her holding a voice-recording item answered with a file, the answer read by teacher A, the injected clock fixed, and the test holding Anna's answer row `FOR UPDATE` in its own transaction
- **WHEN** teacher A sends `PUT .../answer/comment` with `{"text": "Good", "submittedAt": <the submittedAt read>}`, the test waits until it waits on that lock (`pg_blocking_pids`, no sleep), the clock is advanced by a minute, Anna submits the item again with another file, the test waits until that request waits too, and the test releases the lock
- **THEN** the comment is 204 and the submit is 200, never a 500; the row ends with the second file, the result `unchecked`, no comment, no `commented_at` and the new `submitted_at`

#### Scenario: answers/R12-S11 An unassign, a student removal or a teacher deactivation arriving during a comment queues behind it and never gives a 500
- **GIVEN** teacher A with the students "Anna", "Борис" and teacher B with the student "Вера", each assigned to a course with a lesson open for them holding a voice-recording item answered with a file, a comment request prepared for each, and for each case the test holding the answer row `FOR UPDATE` in its own transaction
- **WHEN** in three separate runs teacher A sends the comment for Anna, the test waits until the request waits on the lock, teacher A removes Anna's assignment, the test waits until that request waits too, and the test releases the lock; the same with the removal of "Борис" from A's students; and the same with teacher B's comment for "Вера" and the admin deactivating teacher B
- **THEN** in each run the comment is 204 and the ending is 204, never a 500; afterwards no answer, `lesson_access` row or assignment of the ended student exists, and other students' answers are unchanged

#### Scenario: answers/R12-S12 No answer, comment or refused value reaches the log
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item with the title "секретныйключ", answered with a file, a gap-fill item with the gap ("секретныйключ") answered with ["секретныйответ"], and the log output being captured
- **WHEN** teacher A sets the comment "секретныйкомментарий" on both answers, replaces and removes the comment of the voice item, and sends the bodies `{"text": "секретныйсбой", "submittedAt": "секретныйсбой"}` and `{"text": "a\u0000секретныйсбой", "submittedAt": <the submittedAt read>}`
- **THEN** the captured log output contains none of "секретныйключ", "секретныйответ", "секретныйкомментарий" and "секретныйсбой", and no snapshot text, and may contain the ids

#### Scenario: answers/R12-S13 A body over 64 KiB, a malformed body and an empty or non-object body are refused with the codes and the order of the submit
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a voice-recording item answered with a file, and the answer read by teacher A
- **WHEN** teacher A sends `PUT .../answer/comment` with a valid body padded with spaces to exactly 65536 bytes and then to 65537 bytes for the item; the same 65537 bytes, the broken JSON `{"text":` and the valid JSON with trailing tokens `{"text": "a", "submittedAt": "..."} xyz` for an unknown item id; the broken JSON and the JSON with trailing tokens for the item; and an empty body, the JSON `null`, `[]`, `"x"`, `5` and `{}` for the item
- **THEN** the first response is 204; the 65537 bytes to the item are 413 `FILE_TOO_LARGE` with `limitBytes` 65536 and no `errors` property; the 65537 bytes to the unknown item id are 413 as well (the size comes before the lookup, as answers R2); the broken JSON and the trailing tokens to the unknown item id are 404 `NOT_FOUND`; the broken JSON and the trailing tokens to the item are 400 `MALFORMED_REQUEST` with no `errors` property; the last six are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "submittedAt", code: "REQUIRED"}, {field: "text", code: "REQUIRED"}]`; only the first request changed the row

### Requirement: R13 The student and the teacher read the comment and when it was set
The reads of R8 and R9 SHALL give `comment` (the stored text) and `commentedAt` (the instant of the last accepted PUT, ISO-8601 UTC, millisecond precision) on every entry, both `null` for an answer with no comment, after a DELETE and after a new submit (answers R1). A verdict set or taken back (R10) leaves them unchanged; a comment leaves `result` and `checkedAt` unchanged.

#### Scenario: answers/R13-S1 After a comment both reads give the text and the time, with the verdict independent of it
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with a lesson open for her holding a voice-recording item "Say hello" answered with a file and the gap-fill item "Cats" (gap ("cat")) answered with ["cat"], the injected clock fixed, teacher A having set the comment "Good" on "Say hello", advanced the clock by a minute, replaced it with "Much better" and set the verdict `wrong` at the later time, and the comment "Nice" on "Cats"
- **WHEN** Anna reads her answers of the lesson and teacher A reads Anna's answers of the lesson
- **THEN** both responses are 200 with `no-store`; "Say hello" has `comment` "Much better", `commentedAt` equal to the time of the replacement as an ISO-8601 instant with milliseconds, the result `wrong` and `checkedAt` the later time; "Cats" has `comment` "Nice", the result `correct` and `checkedAt` null; the student's entries have exactly the properties of R8 and the teacher's those of R9

#### Scenario: answers/R13-S2 A comment on a Russian answer reads the same, an edit of the item changes nothing, and another student's comment is not shown
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A together with the student "Борис Петров", with a lesson open for both holding the photo-answer item "Фото тетради" answered by both, teacher A having set the comment "Хорошо, ёлка 🙂\nНо проверь" on Anna's answer only, and then edited the item title to "Тетрадь"
- **WHEN** "Анна Иванова" and "Борис Петров" read their answers and teacher A reads each student's answers
- **THEN** Anna's entries (both reads) have `comment` "Хорошо, ёлка 🙂\nНо проверь" exactly and `commentedAt` equal to the time of the comment, `itemChanged` true, and the teacher's `item.title` is "Фото тетради"; Boris's entries have `comment` and `commentedAt` null

#### Scenario: answers/R13-S3 After DELETE and after a resubmit the comment is null again, and a verdict taken back keeps it
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" of teacher A, with a lesson open for her holding three voice-recording items "Чтение", "Пересказ" and "Диалог" answered with files, and teacher A having set a comment and the verdict `correct` on each
- **WHEN** teacher A removes the comment of "Чтение", the student submits "Пересказ" again with another file, teacher A takes the verdict back on "Диалог", and then the student and teacher A read the answers of the lesson
- **THEN** both reads are 200; "Чтение" has `comment` and `commentedAt` null and the result `correct`; "Пересказ" has both null, the result `unchecked`, `checkedAt` null, the second file and the time of the second submit as `submittedAt`; "Диалог" has the comment and `commentedAt` of its first comment, the result `unchecked` and `checkedAt` null

### Requirement: R14 The teacher lists the answers of one student that wait for a check
`GET /api/teacher/courses/{courseId}/students/{studentId}/answers/unchecked` SHALL return 200 for an own course and an assigned student: the `unchecked` answers of open and closed lessons, oldest `submittedAt` first (ties by lessonId, itemId in lowercase text order), at most 200, each exactly `lessonId`, `lessonTitle`, `itemId`, `itemType`, `itemTitle` (nullable; both from the snapshot) and `submittedAt`, no content; `[]` if none; `no-store`. Another course or student: one 404; 403, 401 first.

#### Scenario: answers/R14-S1 The list gives the unchecked answers of one student oldest first, with the exact properties and no answer content
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), the students "Anna Smith" and "Boris Black" assigned to it, the lesson "Greetings" open for Anna holding the voice-recording item "Say hello", the gap-fill item "Cats" (gap ("cat")) and the voice-recording item "Say goodbye"; the lesson "Travel" closed for Anna holding the photo-answer item "Photo of your room"; Anna has answered "Photo of your room", then "Say hello", then "Cats" with ["cat"] (result `correct`), then "Say goodbye", the injected clock advanced by a minute before each submit, and teacher A has set the verdict `correct` on "Say goodbye"; Boris has answered "Say hello"
- **WHEN** teacher A reads Anna's unchecked answers of the course
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and two entries in the order "Photo of your room" then "Say hello", each with exactly the properties `lessonId`, `lessonTitle`, `itemId`, `itemType`, `itemTitle` and `submittedAt`; the first has `lessonTitle` "Travel", `itemType` "photo-answer" and the time of its submit, the second "Greetings", "voice-recording" and "Say hello"; the response contains no file id, answer, comment or item payload and nothing of Boris

#### Scenario: answers/R14-S2 A Russian course gives the title of the item as answered and the current lesson title, and a null item title stays null
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target), the student "Анна Иванова" assigned to it, the lesson "Сочинение" closed for her holding the photo-answer item "Фото тетради" and a voice-recording item with no title, both answered by her; teacher A then renames the lesson to "Эссе" and the item "Фото тетради" to "Тетрадь"
- **WHEN** teacher A reads Анна's unchecked answers
- **THEN** the response is 200 with two entries with `lessonTitle` "Эссе" and `itemTitle` "Фото тетради" for the photo item (not "Тетрадь") and the property `itemTitle` present and null for the untitled voice item

#### Scenario: answers/R14-S3 An empty list is 200, a verdict removes the answer from the list and taking it back restores it, and a resubmit and other courses count as they should
- **GIVEN** a logged-in teacher A with the students "Anna" and "Boris" assigned to the courses "English B1" and "English B2", a lesson in each holding a voice-recording item; Anna has answered the item of "English B1" and Boris both, and Anna has no answer in "English B2"
- **WHEN** teacher A reads Anna's unchecked answers of "English B2", reads those of "English B1", sets the verdict `wrong` on Anna's answer and reads again, takes the verdict back and reads again, and after Anna submits the item again with another file reads again
- **THEN** the first response is 200 with `[]`; the second has one entry; the third is `[]` (a verdict removes the answer); the fourth has the entry again with the original `submittedAt`; the fifth has it with the later `submittedAt`; no response shows Boris's answers

#### Scenario: answers/R14-S4 The list holds at most 200 entries, oldest first, ties by lesson id and item id in their lowercase text order
- **GIVEN** a logged-in teacher A with a student assigned to a course, 201 unchecked voice-recording answers of the student in three lessons, all with the same `submitted_at` except the newest, one millisecond later (rows set up directly, with fixed lesson and item ids, so that their lowercase text order is known)
- **WHEN** teacher A reads the student's unchecked answers
- **THEN** the response is 200 with exactly 200 entries, the 200 older ones sorted by lesson id and then item id, each compared in its canonical lowercase text order, and the newest answer is not in the list

#### Scenario: answers/R14-S5 Another teacher's course, an unassigned or removed student and malformed ids are one identical 404
- **GIVEN** teacher A with the courses "English B1" (Anna assigned, with an unchecked answer) and "English B2" (Anna not assigned there, "Вера" assigned), a student of A not assigned to any course, and teacher B with the course "Грамматика", the student "Борис" assigned to it with an unchecked answer, a student "Глеб" of teacher B who has been removed
- **WHEN** teacher A reads the unchecked answers for Anna through B's course, for "Борис" through A's course, for Anna through "English B2", for an unassigned student, for "Глеб", for unknown course and student ids and for the malformed ids "abc" and "123" in each place; and teacher B reads them for Anna through "English B1"
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property and equal bodies, equal to the 404 of R9-S6, none containing a title or an id of the answers; the same student with no answers in a course of the caller is 200 `[]`, not 404

#### Scenario: answers/R14-S6 A student and an admin get 403, a deactivated teacher and a visitor get 401, and the check order holds
- **GIVEN** teacher A and a student assigned to a course with an unchecked answer, another student of teacher A, an admin, a client with no session, and teacher B deactivated after login, with a valid session
- **WHEN** the student, the other student and the admin read the unchecked answers of the student, and of an unknown student id; the client and teacher B read the same; and teacher A reads those of the unknown student
- **THEN** the responses of the students and the admin are 403 `FORBIDDEN`, those of the client and teacher B are 401 `UNAUTHENTICATED`, none containing an answer or a title; teacher A's response is 404 `NOT_FOUND`

## MODIFIED Requirements

### Requirement: R8 A student reads their own results of an open lesson, with the accepted answers of what they answered
`GET /api/student/courses/{courseId}/lessons/{lessonId}/answers` SHALL give 200 for the student's open lesson: an array in part and item order, `[]` if none, one entry per answered item, exactly `itemId`, `result`, `answer`, `submittedAt`, `itemChanged`, `acceptedAnswers`, `marks`, `checkedAt`, `comment`, `commentedAt`; `acceptedAnswers` and `marks` come from the snapshot by the type's projection, one value per unit, `null` without units. `no-store`. Not open: 404; teacher or admin 403, no session 401, first.

#### Scenario: answers/R8-S1 An English lesson gives the answered items in position order with the exact properties and all three results
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with the lesson "Greetings" open for her, holding the part "Warm-up" (position 1) with the gap-fill item "Cats" (position 1, gaps ("cat", "kitty") and ("mat", "rug")) and the voice-recording item with no title and no `text` (position 2), and the part "Practice" (position 2) with the photo-answer item "Photo of your room"; Anna has answered "Photo of your room" with one file, then the untitled voice item with one file, then "Cats" with ["kitty", "rug"] and then "Cats" again with ["dog", "rug"], the injected clock advanced by a minute before each submit
- **WHEN** Anna reads the answers of "Greetings"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and three entries in the order "Cats", the untitled voice item, "Photo of your room", each with exactly the properties `itemId`, `result`, `answer`, `submittedAt`, `itemChanged`, `acceptedAnswers`, `marks`, `checkedAt`, `comment` and `commentedAt`, the last three being null in all three; the first has the result `wrong`, the answer ["dog", "rug"], `itemChanged` false, `acceptedAnswers` [["cat", "kitty"], ["mat", "rug"]] and `marks` ["wrong", "correct"]; the second has the result `unchecked`, the answer `{mediaId}` of its file, `acceptedAnswers` null and `marks` null; the third has the result `unchecked`, the answer `{mediaIds}` of its file, `acceptedAnswers` null and `marks` null; `submittedAt` of "Photo of your room" and of the voice item equals the time of their submit, and that of "Cats" the time of its second submit, which is later than the first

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
`GET /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/answers` SHALL return 200 for a lesson of the caller's course and an assigned student, open or closed: an array as in R8, each entry with the properties of R8 and `item`, `{type, title, payload}` from the answer's snapshot. It SHALL have `no-store`. Any other course, student or lesson gives one identical 404; a student or admin 403; a deactivated teacher or no session 401; the role check first.

#### Scenario: answers/R9-S1 An English lesson gives the answered items with the exact properties, the item as answered and all three results
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), the student "Anna Smith" assigned to it, and the lesson "Greetings" holding the part "Warm-up" (position 1) with the gap-fill item "Cats" (gaps ("cat", "kitty") and ("mat", "rug")) and the voice-recording item with no title and no `text`, and the part "Practice" (position 2) with the photo-answer item "Photo of your room"; Anna has answered all three, "Cats" with ["kitty", "dog"], and the lesson is open for her
- **WHEN** teacher A reads Anna's answers of "Greetings"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and three entries in the order "Cats", the untitled voice item, "Photo of your room", each with exactly the properties `itemId`, `result`, `answer`, `submittedAt`, `itemChanged`, `acceptedAnswers`, `marks`, `checkedAt`, `comment`, `commentedAt` and `item`, `checkedAt`, `comment` and `commentedAt` being null in all three; `item` has exactly `type`, `title` and `payload`; the first has the result `wrong`, the answer ["kitty", "dog"], `acceptedAnswers` [["cat", "kitty"], ["mat", "rug"]], `marks` ["correct", "wrong"], `item.type` "gap-fill", `item.title` "Cats" and a payload equal to the item payload with the accepted answers ("cat", "kitty") and ("mat", "rug"); the others have the result `unchecked`, `acceptedAnswers` null, `marks` null and the types "voice-recording" (with `item.title` present and null and a payload without `text`) and "photo-answer"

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
