## ADDED Requirements

### Requirement: R8 A student reads their own results of an open lesson, with the accepted answers of what they answered
`GET /api/student/courses/{courseId}/lessons/{lessonId}/answers` SHALL return 200 for a lesson open for the student: an array in part and item order, one entry per answered item, `[]` if none. An entry has exactly `itemId`, `result`, `answer`, `submittedAt`, `itemChanged` and `acceptedAnswers`, taken from that answer's snapshot by a per-type projection, `null` without one. It SHALL have `no-store`. A lesson not open gives 404 `NOT_FOUND`; a teacher or admin 403, no session 401, before the 404.

#### Scenario: answers/R8-S1 An English lesson gives the answered items in position order with the exact properties and all three results
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, with the lesson "Greetings" open for her, holding the part "Warm-up" (position 1) with the gap-fill item "Cats" (position 1, gaps ("cat", "kitty") and ("mat", "rug")) and the voice-recording item with no title and no `text` (position 2), and the part "Practice" (position 2) with the photo-answer item "Photo of your room"; Anna has answered "Photo of your room" with one file, then the untitled voice item with one file, then "Cats" with ["kitty", "rug"] and then "Cats" again with ["dog", "rug"], the injected clock advanced by a minute before each submit
- **WHEN** Anna reads the answers of "Greetings"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and three entries in the order "Cats", the untitled voice item, "Photo of your room", each with exactly the properties `itemId`, `result`, `answer`, `submittedAt`, `itemChanged` and `acceptedAnswers`; the first has the result `wrong`, the answer ["dog", "rug"], `itemChanged` false and `acceptedAnswers` [["cat", "kitty"], ["mat", "rug"]]; the second has the result `unchecked`, the answer `{mediaId}` of its file and `acceptedAnswers` null; the third has the result `unchecked`, the answer `{mediaIds}` of its file and `acceptedAnswers` null; `submittedAt` of "Photo of your room" and of the voice item equals the time of their submit, and that of "Cats" the time of its second submit, which is later than the first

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
- **THEN** the answers have exactly one entry, for "Cats", with `acceptedAnswers` [["cat"]], and nothing for "Dogs", so "dog" is nowhere in the body; the lesson read has no `acceptedAnswers` property and no accepted answer of either item; the submit response has exactly `itemId`, `result` and `submittedAt`

#### Scenario: answers/R8-S6 A type without a projection gives null, a gap-fill answer gives one array per gap, and a corrupt payload fails
- **GIVEN** an item type that does not override the accepted-answers hook, a gap-fill payload with the gaps ("cat", "kitty"), ("sat") and ("mat"), and the gap-fill payloads with no segments, with a segment of an unknown type, with a gap whose `answers` is null and with a gap whose `answers` is empty
- **WHEN** the hook is called on all of them
- **THEN** it gives null for the first, and for the second [["cat", "kitty"], ["sat"], ["mat"]], strings only, in gap order, and none of the other payload properties; for each corrupt payload it throws

#### Scenario: answers/R8-S7 After an edit the old accepted answers and itemChanged show for a correct and a wrong answer, and a resubmit shows the new ones
- **GIVEN** a logged-in student with an open lesson holding in one part the gap-fill items "Cats" (position 1, one gap ("cat")) and "Dogs" (position 2, one gap ("dog")), answered with ["cat"] (correct) and [""] (a blank answer, wrong) at version 1; teacher A then edits "Cats" to version 2 with the title "Lions" and two gaps ("lion") and ("tiger"), and edits "Dogs" to version 2 with the gap ("wolf")
- **WHEN** the student reads the answers, then teacher A moves "Dogs" before "Lions" and the student reads again, then the clock is advanced, the student submits ["lion", "tiger"] to "Lions" and reads again
- **THEN** the first read has the entries "Cats" (result `correct`, answer ["cat"], `itemChanged` true, `acceptedAnswers` [["cat"]], one array although the item now has two gaps) and "Dogs" (result `wrong`, answer [""], `itemChanged` true, `acceptedAnswers` [["dog"]]); the second read has the same two entries in the order "Dogs", "Cats" (a move does not change `itemChanged`); the third has "Lions" with the result `correct`, the answer ["lion", "tiger"], `itemChanged` false, `acceptedAnswers` [["lion"], ["tiger"]] and a `submittedAt` equal to the resubmit time, and "Dogs" unchanged; no response before the resubmit contains "lion", "tiger" or "wolf"

#### Scenario: answers/R8-S8 A voice and a photo answer give their file ids, and the student reads the files by them
- **GIVEN** a logged-in student with an open lesson holding a voice-recording item with a `text` and a photo-answer item, with the student's answers linking one audio file and two photos, and the files' ids returned by the upload endpoint
- **WHEN** the student reads the answers and then reads each file by its id through `GET /api/media/{id}`
- **THEN** the voice entry has the answer `{mediaId}` with the id of the audio file, the photo entry has `{mediaIds}` with the ids of the two photos in the order given at submit, and the media reads are 200 with the uploaded bytes

#### Scenario: answers/R8-S9 A closed lesson is not found and shows no accepted answers, and a reopened lesson shows them again
- **GIVEN** a logged-in student with a lesson open for them holding a gap-fill item with the gap ("cat"), answered with ["dog"], and the teacher's lesson-access endpoints
- **WHEN** the teacher closes the lesson, the student reads the answers, the teacher opens the lesson again, and the student reads the answers
- **THEN** the first read is 404 `NOT_FOUND` with no `errors` property, a `Cache-Control` containing `no-store` and a body containing neither "cat" nor "dog"; the second read is 200 with one entry holding the answer ["dog"], the result `wrong` and `acceptedAnswers` [["cat"]]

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
- **THEN** each first response is 500 `INTERNAL_ERROR` with no stored value in the body, and the last is 200 with the entries of the other items; the captured log output contains none of "секретныйключ", "секретныйответ" and "секретныйсбой", no snapshot text and no exception message that quotes a value, and may contain the ids

### Requirement: R9 A teacher reads one own student's results of a lesson, with the item as answered
`GET /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/answers` SHALL return 200 for a lesson of the caller's course and an assigned student, open or closed: an array as in R8, each entry with the properties of R8 but `acceptedAnswers`, and `item`, `{type, title, payload}` from the answer's snapshot. It SHALL have `no-store`. Any other course, student or lesson gives one identical 404; a student or admin 403; a deactivated teacher or no session 401; the role check first.

#### Scenario: answers/R9-S1 An English lesson gives the answered items with the exact properties, the item as answered and all three results
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), the student "Anna Smith" assigned to it, and the lesson "Greetings" holding the part "Warm-up" (position 1) with the gap-fill item "Cats" (gaps ("cat", "kitty") and ("mat", "rug")) and the voice-recording item with no title and no `text`, and the part "Practice" (position 2) with the photo-answer item "Photo of your room"; Anna has answered all three, "Cats" with ["kitty", "dog"], and the lesson is open for her
- **WHEN** teacher A reads Anna's answers of "Greetings"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and three entries in the order "Cats", the untitled voice item, "Photo of your room", each with exactly the properties `itemId`, `result`, `answer`, `submittedAt`, `itemChanged` and `item`; `item` has exactly `type`, `title` and `payload`; the first has the result `wrong`, the answer ["kitty", "dog"], `item.type` "gap-fill", `item.title` "Cats" and a payload equal to the item payload with the accepted answers ("cat", "kitty") and ("mat", "rug"); the others have the result `unchecked` and the types "voice-recording" (with `item.title` present and null and a payload without `text`) and "photo-answer"; no entry has `acceptedAnswers`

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
- **THEN** each first response is 500 `INTERNAL_ERROR` with no stored value in the body, and the last is 200 with one entry; the captured log output contains none of "секретныйключ", "секретныйответ" and "секретныйсбой", no snapshot text and no exception message that quotes a value, and may contain the ids
