## ADDED Requirements

### Requirement: R9 A signed-in teacher copies a shared course as a new own course
`POST /api/teacher/share/copy-course` with `{token, title}` SHALL deep-copy the course of a valid course link with all lessons, parts and items into a new course of the caller with that title (rules of `courses` R1) and the source's languages, and return 201 with the course-create body. Lessons keep their order. Each distinct library file is copied once, bytes included, into a new file of the caller, counted against their quota. No student data or share link is copied.

#### Scenario: content-sharing/R9-S1 Teacher B copies an English course with two lessons, image and audio, the bytes are copied
- **GIVEN** teacher A with the course "English B1" (instruction "en", target "en") with the lessons "Greetings" (part "Hello" holding a gap-fill item with the stored answer "ZXQ-answer" and an image item with a title and the image file P, PNG, 300 bytes) and "Food" (part "Listen" holding an audio item with the audio file S, MP3, 500 bytes, and a hidden script), with a course link, and a logged-in teacher B with a library of 1000 bytes and one other course
- **WHEN** teacher B copies the course with the course link and the title "My English"
- **THEN** the response is 201 with a new `id`, the title "My English", `instructionLanguage` "en", `targetLanguage` "en", `createdAt` equal to `updatedAt` and exactly the properties of the course-create body; the new course is owned by teacher B and has the lessons "Greetings" at position 1 and "Food" at position 2 with their parts and items in order with the same type, title, payload (including "ZXQ-answer" and the script) and version 1, all ids new; the image and audio items refer to two new files owned by teacher B with the same kind, content type, size and SHA-256 as P and S, new storage keys and equal bytes; the media ids in the payloads and the `item_media` rows of the copy are the new ids; teacher A's course, lessons, files and rows are unchanged; and teacher B's `usedBytes` is 1800

#### Scenario: content-sharing/R9-S2 A Russian course without a target language is copied through a course link, text verbatim
- **GIVEN** teacher A "Ольга Петрова" with the course "Литература 9 класс" (instruction "ru", no target) with the lessons "Сказуемое" and "Басни Крылова: «Ворона и лисица»?" (a part "Разминка" with a free-text item whose payload has Russian text and a picture item with a Russian title and the file P), and a course link, and a logged-in teacher B with a course "Мой русский"
- **WHEN** teacher B copies the course with the title "Литература: копия"
- **THEN** the response is 201 with exactly that title, `instructionLanguage` "ru" and `targetLanguage` `null`; the new course has the two lessons at positions 1 and 2 with their titles byte for byte, the part "Разминка", the Russian item title and payload byte for byte, and its picture item refers to a new file of teacher B with the bytes of P; and "Мой русский" is unchanged

#### Scenario: content-sharing/R9-S3 A file used in several lessons is copied once, and every media id is rewritten
- **GIVEN** teacher A with a course link to a course with the lesson "One" (an image item with the image file P, 200 bytes, and an audio item with the file S, 50 bytes) and the lesson "Two" (a label-pictures item with three labelled pictures, two with the file Q, 100 bytes, and one with P), and a logged-in teacher B with an empty library
- **WHEN** teacher B copies the course with the title "Copy of Two Lessons"
- **THEN** the response is 201, exactly three new files exist for teacher B (copies of P, Q and S, `usedBytes` 350), the media ids in the payloads of the copied image, audio and label-pictures items are the ids of those three files only (the three pictures point to the copies of Q, Q and P), none is an id of teacher A, and the `item_media` rows of the copied items point to those three files

#### Scenario: content-sharing/R9-S4 Nothing of the course level is copied or readable through the link
- **GIVEN** teacher A with the course "English B1" assigned to the students "Анна Иванова" and "Borys", with the lesson "Greetings" open for both, stored answers and results of both, an answer file of "Borys" in A's library, a course link and a lesson link, and a logged-in teacher B
- **WHEN** teacher B copies the course with the title "English copy" and reads the new course and its lessons
- **THEN** the response is 201, its body and the reads contain no student name, id, email, answer, result or assignment, the new course has no `course_assignments` row, its lessons have no `lesson_access` row, no answer, no answer file and no `share_links` row for the new course or its lessons, teacher B's library holds no file with a student, teacher A's assignments, access rows, answers, results, answer file and links are unchanged, and no new file of teacher B has the SHA-256 of the answer file

#### Scenario: content-sharing/R9-S5 The copy and its files survive every change of the original, and the original survives the copy's changes
- **GIVEN** teacher A with the course "English B1" with the lesson "Greetings" with an image item (file P, created longer ago than the cleanup grace) and a course link, teacher B's copy "My English" of it with a student Mila of teacher B assigned and the lesson open for her, the copy's file P' owned by teacher B, and teacher C with a second copy of the same course with the file P'' and no later change
- **WHEN** teacher A renames the course and "Greetings", edits its item, regenerates then disables the link, deletes the course, the clock passes the grace period and media cleanup runs, and then Mila requests `GET /api/media/{P'}`; and teacher C renames the second copy, edits its item and deletes it
- **THEN** teacher B's copy keeps its title, lessons, parts, items and payloads, file P' is still stored and linked, Mila's request is 200 with the bytes of P, teacher A's file P is removed by the cleanup while P' stays, and teacher B's copy is the same as before teacher C's changes

#### Scenario: content-sharing/R9-S6 The copy is readable only by its owner, at every level
- **GIVEN** teacher A with the course "English B1" with a lesson, a part, an image item (file P) and a course link, teacher B's copy "My English" with the copy's lesson, part, item and file P', teacher C, and the three teachers logged in
- **WHEN** teacher B, teacher A and teacher C each read the copy's course, its lesson, its part, its item and `GET /api/media/{P'}`, and teacher A and teacher C try to rename the copy's course and delete its lesson
- **THEN** all five reads of teacher B are 200 (the media read with the bytes of P), all reads of teacher A and teacher C are 404 with code `NOT_FOUND` and no `errors` property, bodies equal apart from `instance` and containing none of the copy's titles, both writes are 404, and the copy is unchanged

#### Scenario: content-sharing/R9-S7 The owner copies their own shared course
- **GIVEN** teacher A with the course "Литература 9 класс" with the lesson "Басни Крылова" with an image item (file P, 100 bytes), a course link and a library of 100 bytes
- **WHEN** teacher A copies the course with the link and the title "Литература 9 класс (копия)"
- **THEN** the response is 201 with exactly that title, the new course has the lesson "Басни Крылова" at position 1 whose image item refers to a new file of teacher A with the bytes of P (not the file P), `usedBytes` is 200, and the course "Литература 9 класс" is unchanged

#### Scenario: content-sharing/R9-S8 A course with no lessons is copied with no quota room
- **GIVEN** teacher A with the empty course "Draft" (instruction "en", target "en") with a course link, and a logged-in teacher B whose library already holds the whole quota (5000 bytes in the test profile)
- **WHEN** teacher B copies the course with the title "Draft copy"
- **THEN** the response is 201 with the title "Draft copy", `instructionLanguage` "en" and `targetLanguage` "en", the new course has no lesson, no file is stored, and `usedBytes` is still 5000

#### Scenario: content-sharing/R9-S9 Reaching the quota exactly is accepted
- **GIVEN** a course link to a course whose lessons use the image file P of 60 bytes in two lessons and the file Q of 40 bytes, and a logged-in teacher B whose library holds 4900 bytes (the quota is 5000 in the test profile)
- **WHEN** teacher B copies the course with the title "Exact fit"
- **THEN** the response is 201, exactly two new files are stored (P once and Q once), and `usedBytes` is exactly 5000

### Requirement: R10 A course share copy is refused as a whole, teachers only, with the shared rate limit
The course copy endpoint SHALL refuse a request as a whole, writing nothing (no row, no stored file), in this order: 429 (the budget of R6), 403, 401, 400, the identical 404 `NOT_FOUND` of R6 (also for a lesson link), 409 `COURSE_LIMIT_REACHED`, 409 `TITLE_TAKEN`, 409 `MEDIA_QUOTA_EXCEEDED`, then 404 for a source file with missing bytes or not an owner library file. A failure while copying rolls back and deletes the new files.

#### Scenario: content-sharing/R10-S1 Every invalid link gives the identical 404 and writes nothing
- **GIVEN** teacher A with the course "English B1" with the lesson "Greetings", a course link C0 (then regenerated to C1, so C0 is old), a second course "Food course" with a course link F1 (then disabled), teacher D with the course "Курс D" with a course link C2 (D is then deactivated), and a logged-in teacher B with two courses
- **WHEN** teacher B copies with the token C0, F1, C2, a random 43-character token and a 64-character token not stored, each with the title "Copy"
- **THEN** all five responses are 404 with code `NOT_FOUND`, no `errors` property, bodies equal apart from `instance`, none contains a title, a teacher name or a language, and teacher B still has exactly two courses and no new lesson, part, item or file; and copying with C1 and the title "Copy" is 201

#### Scenario: content-sharing/R10-S2 A lesson link is not accepted
- **GIVEN** teacher A with the course "English B1" with the lesson "Greetings" and a lesson link G on it, and a logged-in teacher B with two courses
- **WHEN** teacher B copies with the token G and the title "Greetings copy", and with a random unknown token and the same title
- **THEN** both responses are 404 with code `NOT_FOUND`, no `errors` property, bodies equal apart from `instance`, none contains "Greetings" or "English B1", and teacher B still has exactly two courses and no new lesson, part, item or file

#### Scenario: content-sharing/R10-S3 Only active teachers copy, and a missing CSRF token is rejected
- **GIVEN** a valid course link of teacher A, a logged-in admin, a logged-in student of teacher A, a logged-in teacher D who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B with one course
- **WHEN** the admin, the student, teacher D and the client each post the copy with the valid token and a valid title, and teacher B posts it without a CSRF token
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, teacher D's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's is 403 with code `CSRF_INVALID`, no course, lesson or file is created, teacher B still has one course, and none contains content of the link

#### Scenario: content-sharing/R10-S4 Input errors
- **GIVEN** a valid course link of teacher A, and a logged-in teacher B with one course
- **WHEN** teacher B posts with an empty, blank, missing and 65-character token (each with a valid title), with a missing title, a blank title "   ", a title of 201 Cyrillic letters ("Я") and a title "!!!" (each with the valid token), and with no body; and then posts the valid token with the title "  Грамматика​  " (ending in a zero-width space)
- **THEN** the first eight responses are 400 with code `VALIDATION_FAILED` and an `errors` property naming the field (`token` or `title`; for the last three title cases exactly `[{field: "title", code: "REQUIRED"}]`, `[{field: "title", code: "TOO_LONG"}]` and `[{field: "title", code: "INVALID_FORMAT"}]`), the ninth is 400 `MALFORMED_REQUEST` with no `errors`, none contains content of the link, teacher B still has exactly one course before the last request, and the last response is 201 with the title "Грамматика"

#### Scenario: content-sharing/R10-S5 A teacher with 20 courses cannot copy
- **GIVEN** a valid course link to a course with an image (file P), teacher B with 20 courses including one titled "Course 1" and a library of 100 bytes, and teacher E with 19 courses
- **WHEN** teacher B copies with the title "Course 21" and with the title "Course 1", and teacher E copies with the title "Course 20"
- **THEN** teacher B's two responses are 409 with code `COURSE_LIMIT_REACHED` and no `errors` property, teacher B still has 20 courses and `usedBytes` 100 with no new file, and teacher E's response is 201 and teacher E has 20 courses

#### Scenario: content-sharing/R10-S6 A title the teacher already uses is refused, ignoring case
- **GIVEN** a valid course link to a course with an image (file P), and a logged-in teacher B with the courses "Grammar" and "Грамматика" and a library of 100 bytes, and teacher C with a course "Grammar"
- **WHEN** teacher B copies with the titles "GRAMMAR", "  грамматика " and "Grammar", and teacher C copies with the title "Грамматика"
- **THEN** teacher B's three responses are 409 with code `TITLE_TAKEN` and `errors` exactly `[{field: "title", code: "TITLE_TAKEN"}]`, teacher B still has exactly two courses, no lesson or new file and `usedBytes` 100, and teacher C's response is 201

#### Scenario: content-sharing/R10-S7 Parallel copies with the same new title give one course
- **GIVEN** a valid course link to a course with an image of 100 bytes in one lesson, and a logged-in teacher B with one course and a library of 0 bytes
- **WHEN** teacher B copies the course 4 times in parallel (`support/Parallel`) with the title "Shared copy"
- **THEN** exactly one response is 201, the other three are 409 with code `TITLE_TAKEN`, none is 500, teacher B has exactly two courses and one titled "Shared copy", `usedBytes` is 100, and the storage holds exactly one new file

#### Scenario: content-sharing/R10-S8 A copy over the quota is refused as a whole, with nothing stored, and parallel copies cannot exceed it
- **GIVEN** a course link to a course with the image file P (300 bytes) in one lesson and the audio file S (500 bytes) in another, a logged-in teacher B with two courses and a library of 4300 bytes (the quota is 5000), a storage that records every write, and a second course link to a course with one image of 100 bytes and a teacher E with a library of 4750 bytes
- **WHEN** teacher B copies the first course with the title "Too big", and teacher E copies the second course 6 times in parallel (`support/Parallel`) with the titles "Copy 1" to "Copy 6"
- **THEN** teacher B's response is 409 with code `MEDIA_QUOTA_EXCEEDED`, `limitBytes` 5000 and no `errors` property, the storage received no write for it, teacher B still has two courses, no new lesson, part, item, `item_media` or `media_files` row and `usedBytes` 4300; and of teacher E's responses exactly 2 are 201 and 4 are 409 `MEDIA_QUOTA_EXCEEDED`, none is 500, `usedBytes` of teacher E is 4950, and the storage holds exactly 2 new files of teacher E

#### Scenario: content-sharing/R10-S9 A source file with missing bytes refuses the whole copy before any write
- **GIVEN** a course link to a course with the image file P in one lesson and the image file S in another, where the stored bytes of S are missing from the storage, a logged-in teacher B with two courses, and a storage that records every write
- **WHEN** teacher B copies the course with the title "Broken copy"
- **THEN** the response is 404 with code `NOT_FOUND` and no `errors` property, the storage received no write, teacher B still has two courses and no new lesson, part, item, `item_media` or `media_files` row, and `usedBytes` is unchanged

#### Scenario: content-sharing/R10-S10 A failure while copying files rolls everything back
- **GIVEN** a course link to a course with two image files P and Q in different lessons, a storage that fails the second file write (whichever file that is), and a logged-in teacher B with two courses
- **WHEN** teacher B copies the course with the title "Failing copy"
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no internal details in the body, teacher B still has two courses, no new lesson, part, item, `item_media` or `media_files` row exists, no new stored file remains in the storage (the one written before the failure is deleted), and a later copy with the same title and a working storage is 201

#### Scenario: content-sharing/R10-S11 A reference to a file that is not the owner's library file refuses the copy
- **GIVEN** teacher A with a course "Mixed" with a lesson "Good" with an image item (file P) and a lesson "Bad" with a second image item whose payload and `item_media` row (written directly in SQL) refer to teacher C's file X, and a course link; a course "Quiz" whose item refers in the same way to an answer file R of a student of A, with a course link; a course "Payload" whose item has X only in its payload (its `item_media` row is P); a course "Rows" whose item has X only in an `item_media` row (its payload refers to P), each with a course link; and a logged-in teacher B with two courses
- **WHEN** teacher B copies each of the four courses with a new title
- **THEN** all four responses are 404 with code `NOT_FOUND` and no `errors` property, bodies equal apart from `instance`, none contains a title, a name or a language, teacher B still has exactly two courses, nothing else is written (no lesson, part, item, `item_media` or `media_files` row, no stored file, `usedBytes` unchanged), so no payload id or `item_media` row of B equals X, R or any file that was not copied

#### Scenario: content-sharing/R10-S12 The checks run in the documented order
- **GIVEN** teacher A with a course link C to the course "Greetings course" (en, en) with the image file P of 300 bytes, and a course link C2 to a course with the image file M of 300 bytes whose stored bytes are missing, teacher B with 20 courses including one titled "Taken" and a library of 4900 bytes (the quota is 5000), and teacher E with 2 courses including one titled "Taken" and a library of 4900 bytes
- **WHEN** teacher B copies with an unknown token and the title "Taken", with C and a blank title, and with C and the title "Taken"; and teacher E copies with an unknown token and a blank title, with C and the title "Taken", with C and the title "Fresh", and with C2 and the title "Fresh"
- **THEN** the responses are in order 404 `NOT_FOUND` (the link before the course limit), 400 `VALIDATION_FAILED` (the title before the course limit), 409 `COURSE_LIMIT_REACHED` (before the title), then 400 `VALIDATION_FAILED` (the title before the link), 409 `TITLE_TAKEN` (before the quota), 409 `MEDIA_QUOTA_EXCEEDED` and 409 `MEDIA_QUOTA_EXCEEDED` (the quota before the 404 for the missing bytes of M); and teacher B has 20 courses, teacher E has 2 courses, and nothing else is written

#### Scenario: content-sharing/R10-S13 The course copy shares one per-IP budget with the previews and the lesson copy
- **GIVEN** a preview limit of 3 requests per 10 minutes, a valid course link of teacher A with a lesson, and a logged-in teacher B on one IP with one course
- **WHEN** teacher B posts the preview once, copies the course with an unknown token once, copies a lesson with an unknown token once (third request), and then copies the course with the valid token and the title "Budget copy"; then teacher C copies the course from IP 2 with the title "Budget copy"; then 10 minutes pass and teacher B copies the course from IP 1 with the title "Budget copy"
- **THEN** the first three responses are 200, 404 and 404, the fourth is 429 with code `RATE_LIMITED`, a `Retry-After` header between 1 and 600, no content of the link and no course written, teacher C's response is 201, and the last response is 201
