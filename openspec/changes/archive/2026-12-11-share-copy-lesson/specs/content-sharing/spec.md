## ADDED Requirements

### Requirement: R7 A signed-in teacher copies a shared lesson into an own course
`POST /api/teacher/share/copy` with `{token, lessonId, targetCourseId}` SHALL deep-copy the lesson of a valid link (the linked lesson, or a lesson of the linked course) with its parts and items to the end of the caller's own course of the same language pair, and return 201 with the lesson-create body. Content is kept, ids are new. Each library file of the lesson is copied once, bytes included, into a new file of the caller, counted against their quota. No student data is copied.

#### Scenario: content-sharing/R7-S1 Teacher B copies an English lesson with image and audio, the bytes are copied
- **GIVEN** teacher A with the lesson "Greetings" in the course "English B1" (instruction "en", target "en") with the part "Hello" holding a gap-fill item with the stored answer "ZXQ-answer" and an image item with a title and the image file P (PNG, 300 bytes), the part "Listen" holding an audio item with the audio file S (MP3, 500 bytes) and a hidden script, with a lesson link, and a logged-in teacher B with the course "My English" (instruction "en", target "en") holding one lesson and a library of 1000 bytes
- **WHEN** teacher B copies "Greetings" into "My English" with the lesson link
- **THEN** the response is 201 with a new `id`, the title "Greetings", `position` 2 and exactly the lesson-create properties; the copy has the parts "Hello" and "Listen" and the items in order with the same type, title, payload (including "ZXQ-answer" and the script) and version 1, all ids new, owned by teacher B; the image and audio items refer to two new files owned by teacher B with the same kind, content type, size and SHA-256 as P and S, and new storage keys; the bytes of the new files equal the bytes of P and S; the media ids in the image payload and in the audio payload, and the `item_media` rows of the copy, are the new ids; teacher A's lesson, files and rows are unchanged; and teacher B's `usedBytes` is 1800

#### Scenario: content-sharing/R7-S2 A Russian lesson is copied through a course link, text verbatim
- **GIVEN** teacher A "Ольга Петрова" with the course "Литература 9 класс" (instruction "ru", no target) with the lessons "Сказуемое" and "Басни Крылова: «Ворона и лисица»?" (a part "Разминка" with a free-text item whose payload has Russian text and a picture item with a Russian title and the file P), and a course link; and teacher B with the course "Мой русский" (instruction "ru", no target) with two lessons
- **WHEN** teacher B copies "Басни Крылова: «Ворона и лисица»?" into "Мой русский" with the course link
- **THEN** the response is 201 with exactly that title and `position` 3, and the copy has the part "Разминка", the Russian item title and payload byte for byte, and its picture item refers to a new file of teacher B with the bytes of P; the lessons of "Мой русский" are at positions 1, 2, 3 without gaps, and "Сказуемое" was not copied

#### Scenario: content-sharing/R7-S3 A file used by several items is copied once, and every media id of the payload is rewritten
- **GIVEN** teacher A with a lesson link to a lesson whose image item uses the image file P (200 bytes), whose label-pictures item has three labelled pictures, two with the file Q (100 bytes) and one with P, and whose audio item uses the audio file S (50 bytes), and a logged-in teacher B with an empty library and a course of the same language pair
- **WHEN** teacher B copies the lesson into that course
- **THEN** the response is 201, exactly three new files exist for teacher B (copies of P, Q and S, `usedBytes` 350), the media ids in the payloads of the image, label-pictures and audio items of the copy are the ids of those three files only (the three pictures of the label-pictures item point to the copies of Q, Q and P), none is an id of teacher A, and the `item_media` rows of the copy items point to those three files

#### Scenario: content-sharing/R7-S4 No student data is copied or readable through the link
- **GIVEN** teacher A with the course "English B1" assigned to the students "Анна Иванова" and "Borys" with the lesson "Greetings" open for both, stored answers and results of both, an answer file of "Borys" in A's library, a lesson link, and a logged-in teacher B with a course of the same language pair
- **WHEN** teacher B copies "Greetings" and reads the copy
- **THEN** the response is 201, its body and the read of the copy contain no student name, id, email, answer, result or assignment, the copy has no `lesson_access` row, no answer and no answer file, teacher B's library holds no file with a student, A's answers, results, access rows and answer file are unchanged, and no new file of teacher B has the SHA-256 of the answer file

#### Scenario: content-sharing/R7-S5 The copy and its files survive every change of the original and of the link
- **GIVEN** teacher A with a lesson "Greetings" with an image item (file P, created longer ago than the cleanup grace) and a lesson link, teacher B's copy of it in the course "My English" with a student Mila of teacher B assigned and the copy open for her, and the copy's file P' owned by teacher B
- **WHEN** teacher A renames "Greetings", edits its item, regenerates then disables the link, deletes the lesson, the clock passes the grace period and media cleanup runs, and then Mila requests `GET /api/media/{P'}`
- **THEN** the copy keeps its title, parts, items and payload, file P' is still stored and linked, Mila's request is 200 with the bytes of P, and teacher A's file P is removed by the cleanup while P' stays

#### Scenario: content-sharing/R7-S6 A lesson with no media needs no quota room
- **GIVEN** a lesson link to a lesson with one part and a free-text item and no media, and a logged-in teacher B whose library already holds the whole quota (5000 bytes in the test profile) and a course of the same language pair
- **WHEN** teacher B copies the lesson
- **THEN** the response is 201 with the part and the item, no file is stored, and `usedBytes` is still 5000

#### Scenario: content-sharing/R7-S7 Reaching the quota exactly is accepted
- **GIVEN** a lesson link to a lesson with the image file P of 100 bytes, and a logged-in teacher B whose library holds 4900 bytes (the quota is 5000 in the test profile)
- **WHEN** teacher B copies the lesson
- **THEN** the response is 201, the new file is stored, and `usedBytes` is exactly 5000

#### Scenario: content-sharing/R7-S8 The owner copies their own shared lesson
- **GIVEN** teacher A with the lesson "Басни Крылова" in the course "Литература 9 класс" with an image item (file P, 100 bytes), a lesson link, and a library of 100 bytes
- **WHEN** teacher A copies the lesson into the same course with the link
- **THEN** the response is 201 with the title "Басни Крылова" and `position` 2, the copy refers to a new file of teacher A with the bytes of P (not the file P), and `usedBytes` is 200

#### Scenario: content-sharing/R7-S9 Changes and deletion of the copy do not touch the original
- **GIVEN** teacher A with a lesson "Greetings" with an image item (file P) and a lesson link, and teacher B's copy of it in the course "My English" with the copy's file P'
- **WHEN** teacher B renames the copy, edits its item and then deletes the copy, and then teacher A previews the link
- **THEN** teacher A's lesson keeps its title, parts, item and payload, file P is still stored, linked and readable by teacher A, the link still works (the preview is 200), and no row or file of teacher A changed

### Requirement: R8 A share copy is refused as a whole, teachers only, with a shared rate limit
The copy endpoint SHALL refuse a request as a whole, writing nothing, in this order: 429 (the budget of R6), 403, 401, 400, the identical 404 `NOT_FOUND` of R6 (link, lesson, target course), 409 `LANGUAGE_PAIR_MISMATCH`, 409 `LESSON_LIMIT_REACHED`, 404 for a reference to a file that is not an owner library file or for an item that cannot be read (corrupt payload, unknown type; the same 404, detected while the source file list is built), 409 `MEDIA_QUOTA_EXCEEDED`, then 404 for a source file with missing bytes or whose stored bytes differ in size from its row (detected while copying). A failure while copying rolls back and deletes the new files.

#### Scenario: content-sharing/R8-S1 Every invalid link gives the identical 404 and writes nothing
- **GIVEN** teacher A with the course "English B1" holding the lessons "Greetings" and "Food", a course link C0 (then regenerated to C1, so C0 is old), a lesson link L1 on "Food" (then disabled), teacher D with the course "Курс D" holding the lesson "Drinks D" and a course link C2 (D is then deactivated), and a logged-in teacher B with a course of the same language pair
- **WHEN** teacher B copies "Greetings" with the token C0, "Food" with L1, "Drinks D" with C2, "Greetings" with a random 43-character token and "Greetings" with a 64-character token not stored
- **THEN** all five responses are 404 with code `NOT_FOUND`, no `errors` property, bodies equal apart from `instance`, none contains a title, a teacher name or a language, and teacher B's course gains no lesson, part, item or file; and copying "Greetings" with C1 is 201

#### Scenario: content-sharing/R8-S2 A lesson not in the link is not found, at the course and lesson level
- **GIVEN** teacher A with the courses "English B1" (course link C1, lesson "Greetings", lesson link G on "Food", no link on "Drinks") and "Maths" (lesson "Algebra", no link), teacher B's own course "Грамматика" with the lesson "Падежи" and its own link, teacher B's course "My English", and a logged-in teacher B
- **WHEN** teacher B copies into "My English" with C1 the lessons "Algebra", "Падежи" and an unknown lesson id, and with G the lessons "Greetings" and "Drinks"
- **THEN** all five responses are 404 with code `NOT_FOUND` and no `errors` property, equal apart from `instance`, none contains "Algebra", "Падежи", "Грамматика" or "Drinks", nothing is written, and copying "Greetings" with C1 and "Food" with G are 201

#### Scenario: content-sharing/R8-S3 Another teacher's target course, and a target course of the owner, are not found
- **GIVEN** teacher A "Ольга Петрова" with the course "English B1" with a valid course link and the lesson "Greetings", teacher B with the course "My English" and teacher C with the course "Course of C", and a logged-in teacher B
- **WHEN** teacher B copies "Greetings" with the link into "Course of C", into "English B1" (teacher A's course) and into a random unknown course id
- **THEN** all three responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Course of C", "English B1" or "Ольга Петрова", and no lesson, part, item, media row or file is created for any teacher; and the copy into "My English" is 201

#### Scenario: content-sharing/R8-S4 Only the linked lesson's own files are copied
- **GIVEN** teacher A with the lessons "Greetings" (image file P) and "Food" (image file Q) in one course with a course link, an unreferenced file U in A's library, an answer file R of a student of A, and a logged-in teacher B with a course of the same language pair
- **WHEN** teacher B copies "Greetings" with the link
- **THEN** the response is 201, teacher B owns exactly one new file with the bytes of P, no copy of Q, U or R exists in B's library or storage, no payload id or `item_media` row of the copy equals Q, U or R, and the items of "Food" and of every other lesson of A are not in B's course

#### Scenario: content-sharing/R8-S14 A reference to a file that is not the owner's library file refuses the copy
- **GIVEN** teacher A with the lesson "Greetings" with an image item (file P) and a second image item whose payload and `item_media` row (written directly in SQL) refer to teacher C's file X, a lesson "Quiz" whose item refers in the same way to an answer file R of a student of A, a lesson "Payload" whose item has X only in its payload (its `item_media` row is P), a lesson "Rows" whose item has X only in an `item_media` row (its payload refers to P), a course link, and a logged-in teacher B with a course of the same language pair
- **WHEN** teacher B copies "Greetings", "Quiz", "Payload" and "Rows" with the link
- **THEN** all four responses are 404 with code `NOT_FOUND` and no `errors` property, bodies equal apart from `instance`, none contains a title, a name or a language, nothing is written (no lesson, part, item, `item_media` or `media_files` row, no stored file, `usedBytes` unchanged), so no payload id or `item_media` row of any copy equals X, R or any file that was not copied

#### Scenario: content-sharing/R8-S15 A reference to a file that is not the owner's library file is refused before the quota
- **GIVEN** teacher A with a lesson link to the lesson "Greetings" (instruction "en", target "en") with an image item (file P, 300 bytes) and a second image item whose payload and `item_media` row (written directly in SQL) refer to teacher C's file X, and a logged-in teacher B with the course "Free" (en, en) and a library of 4900 bytes (the quota is 5000 in the test profile)
- **WHEN** teacher B copies "Greetings" with the link into "Free"
- **THEN** the response is 404 with code `NOT_FOUND` and no `errors` property (not 409 `MEDIA_QUOTA_EXCEEDED`), and nothing is written (no lesson, part, item, `item_media` or `media_files` row, no stored file, `usedBytes` still 4900)

#### Scenario: content-sharing/R8-S16 A source file whose stored bytes differ in size from its row is a 404 and leaves no new bytes
- **GIVEN** teacher A with a lesson link to a lesson with an image item whose stored bytes are shorter than its `media_files` row says, a lesson link to a second lesson whose image file's stored bytes are longer than its row says, and a logged-in teacher B with a course of the same language pair
- **WHEN** teacher B copies each lesson with its link
- **THEN** each response is 404 with code `NOT_FOUND` and no `errors` property, nothing is written and no new stored file remains (the partly written copy is deleted on rollback)

#### Scenario: content-sharing/R8-S17 An item with a corrupt payload or an unknown type refuses the copy with the uniform 404
- **GIVEN** teacher A with lessons whose item payload has a `mediaId` that is not a UUID, a null `mediaId`, a label-pictures item with `"pictures": null` or a null picture element, or an item with an unknown type, a link to each, and a logged-in teacher B with a course of the same language pair
- **WHEN** teacher B copies each lesson with the link
- **THEN** each response is the uniform 404 `NOT_FOUND` of R6 and nothing is written

#### Scenario: content-sharing/R8-S5 Input errors
- **GIVEN** a valid link of teacher A with a lesson, and a logged-in teacher B with the course "My English"
- **WHEN** teacher B posts with an empty, blank, missing and 65-character token, with no `lessonId`, with `lessonId` "not-a-uuid", with no `targetCourseId`, with `targetCourseId` "not-a-uuid", and with no body
- **THEN** the first eight responses are 400 with code `VALIDATION_FAILED` and an `errors` property naming the field, the last is 400 `MALFORMED_REQUEST` with no `errors`, none contains content of the link, and "My English" gains nothing

#### Scenario: content-sharing/R8-S6 A language pair mismatch and a full course are refused
- **GIVEN** teacher A with the lesson "Greetings" (instruction "en", target "en") with a link and the lesson "Басни Крылова" (instruction "ru", no target) with a link, and teacher B with the courses "English B1" (en, en), "Английский B1" (ru, en), "Reading" (en, no target), "Литература" (ru, no target), and "Full" (en, en) holding 100 lessons
- **WHEN** teacher B copies "Greetings" into "Английский B1", "Reading" and "Литература", "Басни Крылова" into "English B1", and "Greetings" into "Full"
- **THEN** the first four responses are 409 with code `LANGUAGE_PAIR_MISMATCH`, the fifth is 409 with code `LESSON_LIMIT_REACHED`, none has an `errors` property, nothing is written, and the copy of "Greetings" into "English B1" and of "Басни Крылова" into "Литература" is 201

#### Scenario: content-sharing/R8-S7 A copy over the quota is refused as a whole, with nothing stored
- **GIVEN** a lesson link to a lesson with the image file P (300 bytes) and the audio file S (500 bytes) in two items, a logged-in teacher B whose library holds 4300 bytes (the quota is 5000), and a storage that records every write
- **WHEN** teacher B copies the lesson
- **THEN** the response is 409 with code `MEDIA_QUOTA_EXCEEDED`, `limitBytes` 5000 and no `errors` property, the storage received no write, no lesson, part, item, `item_media` or file row was created and `usedBytes` is still 4300

#### Scenario: content-sharing/R8-S8 A source file with missing bytes refuses the whole copy before any write
- **GIVEN** a lesson link to a lesson with the image files P and S in two items, where the stored bytes of S are missing from the storage, a logged-in teacher B with a course of the same language pair, and a storage that records every write
- **WHEN** teacher B copies the lesson
- **THEN** the response is 404 with code `NOT_FOUND` and no `errors` property, the storage received no write, no lesson, part, item, `item_media` or `media_files` row is created, and `usedBytes` is unchanged

#### Scenario: content-sharing/R8-S9 A failure while copying files rolls everything back
- **GIVEN** a lesson link to a lesson with two image items (files P and Q), a storage that fails the second file write (whichever file that is), and a logged-in teacher B with a course of the same language pair
- **WHEN** teacher B copies the lesson
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no internal details in the body, no lesson, part, item, `item_media` or `media_files` row is created, no new stored file remains in the storage (the one written before the failure is deleted), and a later copy with a working storage is 201

#### Scenario: content-sharing/R8-S10 Parallel copies cannot exceed the quota
- **GIVEN** a lesson link to a lesson with one image of 100 bytes, a logged-in teacher B whose library holds 4750 bytes (the quota is 5000), and a course of the same language pair with room for 6 lessons
- **WHEN** teacher B copies the lesson 6 times in parallel (`support/Parallel`)
- **THEN** exactly 2 responses are 201, the other 4 are 409 `MEDIA_QUOTA_EXCEEDED`, none is 500, `usedBytes` is 4950, and the storage holds exactly 2 new files

#### Scenario: content-sharing/R8-S11 Only active teachers copy, and a missing CSRF token is rejected
- **GIVEN** a valid link of teacher A with a lesson, a logged-in admin, a logged-in student of teacher A, a logged-in teacher D who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B with a course of the same language pair
- **WHEN** the admin, the student, teacher D and the client each post the copy with the valid token, a valid lesson and a target course, and teacher B posts it without a CSRF token
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, teacher D's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's is 403 with code `CSRF_INVALID`, nothing is written, and none contains content of the link

#### Scenario: content-sharing/R8-S12 The copy shares one per-IP budget with the previews
- **GIVEN** a preview limit of 3 requests per 10 minutes, a valid course link of teacher A with a lesson, and a logged-in teacher B on one IP with a course of the same language pair
- **WHEN** teacher B posts the preview once, copies with an unknown token once, previews the lesson once (third request), and then copies with the valid token; then teacher C copies from IP 2; then 10 minutes pass and teacher B copies from IP 1
- **THEN** the first three responses are 200, 404 and 200, the fourth is 429 with code `RATE_LIMITED`, a `Retry-After` header between 1 and 600, no content of the link and no lesson written, teacher C's response is 201, and the last response is 201

#### Scenario: content-sharing/R8-S13 The checks run in the documented order
- **GIVEN** teacher A with a lesson link L to the lesson "Greetings" (instruction "en", target "en") with the image file P of 300 bytes and a lesson link L2 to the lesson "Broken" (en, en) with the image file M of 300 bytes whose stored bytes are missing, and teacher B with the course "Литература" (instruction "ru", no target), the full course "Full" (en, en, 100 lessons), the full course "Полный" (ru, no target, 100 lessons), the course "Free" (en, en) and a library of 4900 bytes (the quota is 5000), and teacher C's course "Course of C"
- **WHEN** teacher B copies with L an unknown lesson id into "Free"; "Greetings" into "Course of C"; "Greetings" into "Литература"; into "Полный"; into "Full"; into "Free"; and with L2 "Broken" into "Free"
- **THEN** the responses are in order 404 `NOT_FOUND` (the lesson), 404 `NOT_FOUND` (the target, whose language pair is unknown to B), 409 `LANGUAGE_PAIR_MISMATCH`, 409 `LANGUAGE_PAIR_MISMATCH` (the full course with the wrong pair, so the pair comes before the lesson limit), 409 `LESSON_LIMIT_REACHED` (before the quota) and 409 `MEDIA_QUOTA_EXCEEDED` and 409 `MEDIA_QUOTA_EXCEEDED` (the quota before the 404 for the missing bytes of M); and nothing is written
