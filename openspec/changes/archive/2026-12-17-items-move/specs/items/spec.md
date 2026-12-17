## ADDED Requirements

### Requirement: R10 A teacher moves an item to another part, lesson or course
`POST .../items/{itemId}/move` with `{targetCourseId, targetLessonId, targetPartId, position?}` SHALL move the item to an own target part and return 200 with the item as R1; `id`, `version`, media and `createdAt` stay, `updatedAt` is now. `position` is absent, null (the end) or an R6 integer, clamped to the target. Checks in order: 403, 401, bad id 404, input 400, unknown or foreign 404, same part 400 (`INVALID_FORMAT` at `targetPartId`), `LANGUAGE_PAIR_MISMATCH` 409, `ITEM_LIMIT_REACHED` 409.

#### Scenario: items/R10-S1 Move an item to another part of the same lesson, an English and a Russian item
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with the lesson "Present Simple" that has the parts "Warm-up" (items "One", "Two", "Three" of the type `test-note`, "Two" with the title "Second" and a media link) and "Reading" (items "Four" and "Five"), and the course "Литература 9 класс" (instruction "ru", no target) with the lesson "Падежи" that has the parts "Разминка" (items "Один" and "Два") and "Итоги" (the item "Три"), all items created at a time T with `version` 1, a teacher B with a part with two items created at T, and the clock advanced by one hour
- **WHEN** teacher A moves "Two" to the part "Reading" at position 2, and moves "Один" to the part "Итоги" with no `position`
- **THEN** the first response is 200 with the text "Two", the title "Second", `position` 2, `version` 1, `createdAt` T and `updatedAt` T plus one hour, exactly the properties `id`, `type`, `title`, `payload`, `position`, `version`, `createdAt` and `updatedAt`, with the same `id` as before and the same media link; the second is 200 with "Один" at `position` 2; "Warm-up" holds "One" and "Three" at the positions 1 and 2, "Reading" holds "Four", "Two", "Five" at the positions 1 to 3, "Разминка" holds "Два" at position 1 and "Итоги" holds "Три", "Один"; the shifted and closed-over items have `updatedAt` T and `version` 1; the `updatedAt` of the parts, the lessons and the courses and the items of teacher B are unchanged

#### Scenario: items/R10-S2 Move an item to a lesson of another course, the row is updated and not copied
- **GIVEN** a logged-in teacher A with the courses "Грамматика" and "Лексика" (both instruction "ru", no target), the lesson "Падежи" in "Грамматика" with the part "Разминка" holding the items "Один", "Два", "Три" at the positions 1 to 3, each with a media link, and the lesson "Слова" in "Лексика" with the part "Новые" holding the items "Ещё" and "Конец", all created at a time T, and the clock advanced by one hour
- **WHEN** teacher A moves "Два" to "Лексика", "Слова", "Новые" at position 1
- **THEN** the response is 200 with the text "Два", `position` 1, the same `id`, `version` 1, `createdAt` T and `updatedAt` T plus one hour; "Разминка" holds "Один" and "Три" at the positions 1 and 2, "Новые" holds "Два", "Ещё", "Конец" at the positions 1 to 3, the items table holds the same number of rows as before, the media links of "Два" are the same rows, and "Один", "Три", "Ещё" and "Конец" have `updatedAt` T and `version` 1

#### Scenario: items/R10-S3 The position is clamped to the target part, an absent or null position means the end
- **GIVEN** a logged-in teacher A with a part "Source" holding the items "A", "B", "C", "D", "E", "F", a part "Target" holding "X", "Y", "Z" at the positions 1 to 3, a part "Empty" with no items, and a teacher B with a part with three items, all created at a time T
- **WHEN** teacher A moves "A" to "Target" at position 99999999999999999999, then "B" at position -5, then "C" at position 0, then "D" with no `position`, then "E" with `{"position": null}` into "Target", and then moves "F" to "Empty" at position 7
- **THEN** the responses are 200 with the positions 4, 1, 1, 7, 8 and 1, "Target" holds "C", "B", "X", "Y", "Z", "A", "D", "E" at the positions 1 to 8 without gaps, "Source" is empty, "Empty" holds "F" at position 1, and the order and `updatedAt` T of teacher B's items are unchanged

#### Scenario: items/R10-S4 The position must be an integer
- **GIVEN** a logged-in teacher A with a part "Source" holding the item "A" and a part "Target" holding the item "B"
- **WHEN** teacher A moves "A" to "Target" with the position `"2"`, with `""`, with `{"n": 2}`, with the positions `1.5`, `2.0` and `1e2`, with `true`, and with the bodies `{"targetCourseId":` and no body
- **THEN** the first seven responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "position", code: "INVALID_TYPE"}]`, the last two are 400 with code `MALFORMED_REQUEST` and no `errors` property, and "A" is still in "Source" with `updatedAt` and `version` unchanged

#### Scenario: items/R10-S5 The three target ids are required, canonical and strings
- **GIVEN** a logged-in teacher A with a part "Source" holding the item "A" and a part "Target"
- **WHEN** teacher A moves "A" with the body `{}`, with the three ids `null`, with the three ids `""` and `"   "`, with the three ids `"not-a-uuid"`, with the three ids in upper case, with a valid `targetLessonId` and `targetPartId` and the `targetCourseId` `5`, with a valid `targetCourseId` and `targetPartId` and the `targetLessonId` `true`, with a valid `targetCourseId` and `targetLessonId` and the `targetPartId` `{}`, and with a valid `targetCourseId` and `targetLessonId` and the `targetPartId` `[]`
- **THEN** the responses are 400 with code `VALIDATION_FAILED` and `errors` exactly the three fields `targetCourseId`, `targetLessonId` and `targetPartId` (sorted by field) with the code `REQUIRED` for the first four bodies and `INVALID_FORMAT` for the next two, exactly `[{field: "targetCourseId", code: "INVALID_TYPE"}]`, `[{field: "targetLessonId", code: "INVALID_TYPE"}]` and `[{field: "targetPartId", code: "INVALID_TYPE"}]` for the next three, and `[{field: "targetPartId", code: "INVALID_TYPE"}]` for the last, and "A" is still in "Source" unchanged

#### Scenario: items/R10-S6 Another teacher's, unknown, malformed and misplaced ids are not found at every level
- **GIVEN** teacher A logged in with the courses "English B1" and "Maths", "Maths" with the lessons "Fractions" and "Decimals", "Fractions" with the parts "Halves" and "Quarters", "Decimals" with the part "Tenths", the item "Half" in "Halves", "English B1" with the lesson "Verbs" and its part "Forms", and a course "Грамматика" of teacher B with the lesson "Падежи", the part "Разминка" and its item "Вопрос"
- **WHEN** teacher A moves "Half" under "Maths", "Fractions" and "Halves" to the own target "Maths", "Decimals", "Tenths" with these changes: (1) the source course is teacher B's, (2) the source lesson is teacher B's, (3) the source part is teacher B's, (4) the source part is "Quarters", (5) the source course is "English B1", (6) the source ids are unknown (course, lesson, part, item, one at a time), (7) the source ids are "not-a-uuid" (course, lesson, part, item, one at a time); and with the source unchanged and the target changed: (8) teacher B's course, lesson and part, (9) teacher B's part under the own course and lesson, (10) teacher B's lesson under the own course, (11) an unknown course, lesson or part id (one at a time), (12) the lesson "Verbs" with the course "Maths" (a lesson not in the course), (13) the part "Forms" with the lesson "Decimals" (a part not in the lesson); and teacher A moves teacher B's item "Вопрос" under teacher B's ids to the own target
- **THEN** all responses are 404 with code `NOT_FOUND`, no `errors` property and one identical body, none contains "Грамматика", "Падежи", "Разминка" or "Вопрос", and all items are still in their parts with `updatedAt` and `version` unchanged

#### Scenario: items/R10-S7 Only active teachers move items
- **GIVEN** a part of teacher A with the items "One" and "Two", a part "Target", a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each move "Two" to "Target", and teacher B does so without a CSRF token
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's is 403 with code `CSRF_INVALID`, and "Two" is still in its part

#### Scenario: items/R10-S8 Checks run in a fixed order
- **GIVEN** teacher A logged in with a course C (instruction "en", target "en") with a lesson L that has the parts P (holding the item I) and Q, a course D (instruction "en", target "en") with a part F holding 50 items, a course E (instruction "ru", no target) with a part G holding 50 items, a logged-in teacher B with a course "Грамматика" with the lesson "Падежи", the part "Разминка" and its item "Вопрос", a logged-in admin, and a logged-in teacher A2 who is then deactivated
- **WHEN** teacher A sends (1) the item "not-a-uuid" under C, L and P with the body `{}`, (2) the same with the body `{"position":`, (3) teacher B's item "Вопрос" with the body `{}`, (4) an unknown item id under C, L and P with the body `{}`, (5) I with a valid target Q and the position `"x"`, (6) I with an unknown target part id and the position `"x"`, (7) I with an unknown target part id, (8) I with the target P and a position, (9) I with the target G in the course E, (10) I with the target F, (11) I with the position `"x"` and the `targetCourseId` "not-a-uuid" and valid other target ids; and the admin and the deactivated teacher A2 each send the body `{}` for the item "not-a-uuid" under the part, lesson and course "not-a-uuid"
- **THEN** (1) and (2) are 404 `NOT_FOUND` with no `errors` property, (3) and (4) are 400 `VALIDATION_FAILED` with `errors` exactly the three `REQUIRED` errors for the target ids and do not contain "Падежи", "Разминка" or "Вопрос", (5) and (6) are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "position", code: "INVALID_TYPE"}]`, (7) is 404 `NOT_FOUND`, (8) is 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "targetPartId", code: "INVALID_FORMAT"}]`, (9) is 409 `LANGUAGE_PAIR_MISMATCH` (before the limit, though G is full), (10) is 409 `ITEM_LIMIT_REACHED`, (11) is 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "position", code: "INVALID_TYPE"}]` (a wrong type stops reading the body, as `api-errors` says), the admin's response is 403 `FORBIDDEN` and the deactivated teacher's is 401 `UNAUTHENTICATED`, and I is still in P

#### Scenario: items/R10-S9 The target part is the source part
- **GIVEN** a logged-in teacher A with a part "Main" holding the items "A", "B", "C" at the positions 1 to 3 created at a time T, and the clock advanced by one hour
- **WHEN** teacher A moves "A" to the part "Main" (the same course, lesson and part ids) at position 3, and moves "B" to "Main" with no `position`
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "targetPartId", code: "INVALID_FORMAT"}]`, and the order is "A", "B", "C" with `updatedAt` T and `version` 1; the position endpoint (R6) is the way to reorder inside a part

#### Scenario: items/R10-S10 Courses with different language pairs are refused
- **GIVEN** a logged-in teacher A with the courses "English B1" (instruction "en", target "en"), "Russian for English speakers" (instruction "en", target "ru"), "Литература 9 класс" (instruction "ru", no target) and "English B2" (instruction "en", target "en"), each with a lesson and a part, the part of "English B1" holding the item "One"
- **WHEN** teacher A moves "One" to the part of "Russian for English speakers", then to the part of "Литература 9 класс", and then to the part of "English B2"
- **THEN** the first two responses are 409 with code `LANGUAGE_PAIR_MISMATCH` and no `errors` property and the third is 200; before the third, "One" was still in "English B1" with `updatedAt` and `version` unchanged and the target parts had no item

#### Scenario: items/R10-S11 A target part with 50 items is full, with 49 the move is accepted
- **GIVEN** a logged-in teacher A with a part "Source" holding the items "A" and "B", a part "Full" holding 50 items and a part "Almost" holding 49 items
- **WHEN** teacher A moves "A" to "Full" at position 1, and then moves "B" to "Almost" at position 1
- **THEN** the first response is 409 with code `ITEM_LIMIT_REACHED` and no `errors` property, "A" is still in "Source" and "Full" still has 50 items; the second is 200, "Almost" has 50 items with "B" first, and moving "A" to "Almost" afterwards is 409 `ITEM_LIMIT_REACHED`

#### Scenario: items/R10-S12 Parallel moves in opposite directions end with dense positions and no error
- **GIVEN** a logged-in teacher A with the parts "P1" and "P2" in two lessons of two courses of the same language pair, each holding 5 items at the positions 1 to 5, whose ids are read in GIVEN
- **WHEN** teacher A sends 10 move requests at the same time (`support.Parallel.run`), each moving a different item to the other part at position 1, so that five go from "P1" to "P2" and five from "P2" to "P1"
- **THEN** every response is 200, the two parts together hold the 10 items, and each part holds the positions 1..count without gaps and without duplicates

### Requirement: R11 A move to another lesson deletes the answers and homework of the item
A move inside one lesson SHALL keep the answers and homework of the item. A move to another lesson (of the same or another course) SHALL delete the answers to the item of every student, also with the lesson closed, with their media links and files, and remove the item from every homework (a homework left empty is deleted); other answers and homework are unchanged. A live focus on the moved item is cleared.

#### Scenario: items/R11-S1 A move inside one lesson keeps the answers and the homework
- **GIVEN** a logged-in teacher A with the student "Anna" assigned to the course "English B1" (instruction "en", target "en"), the lesson "Present Simple" open for her with the parts "Warm-up" (the photo-answer item "One" answered by Anna with a photo and its file) and "Reading" (the item "Two"), and a homework of Anna holding "One"
- **WHEN** teacher A moves "One" to "Reading" at position 1
- **THEN** the response is 200; Anna's answer to "One" still exists with its verdict, comments and media link and its file, her homework still holds "One" with its position, and the answer's `course_id` is unchanged

#### Scenario: items/R11-S2 A move to another lesson of the same course deletes the answers of every student
- **GIVEN** a logged-in teacher A with the students "Anna" (lesson "Падежи" open) and "Борис" (the lesson closed after answering, the answer kept by answers R1-S8) assigned to the course "Литература 9 класс" (instruction "ru", no target) with the lessons "Падежи" (part "Разминка" holding the photo-answer item "Один" and the gap-fill item "Два", both answered by both students, "Один" with a photo and its file for Anna) and "Слова" (part "Новые" holding "Три"), and the answer of Anna to "Три" and a student "Вера" of teacher B assigned to a course with an answer
- **WHEN** teacher A moves "Один" to "Слова", "Новые"
- **THEN** the response is 200; the answers of Anna and "Борис" to "Один" are gone, with the answer media link rows and, after the response, the media file; their answers to "Два" and "Три" are unchanged, as are "Вера"'s answer and the lesson access rows of both students

#### Scenario: items/R11-S3 A move to a lesson of another course deletes the answers
- **GIVEN** a logged-in teacher A with the student "Anna" assigned to the courses "English B1" and "English B2" (both instruction "en", target "en"), each with a lesson open for her and a part, the part of "English B1" holding the photo-answer item "One" and the gap-fill item "Two", both answered by Anna, "One" with a photo and its file, and the part of "English B2" holding the item "Three" answered by Anna
- **WHEN** teacher A moves "One" to the part of "English B2" at position 1
- **THEN** the response is 200, Anna's answer to "One" and its media links and file are gone, her answers to "Two" and "Three" are unchanged, and Anna reads "One" in "English B2" as not answered

#### Scenario: items/R11-S4 A move to another lesson removes the item from every homework and deletes a homework left empty
- **GIVEN** a logged-in teacher A with the students "Anna" and "Boris" assigned to a course, the lesson "Verbs" open for both holding the items "One" and "Two", the lesson "Nouns" with a part, a homework of Anna in the status "new" holding "One" and "Two", a homework of Anna in the status "returned" holding "One", a homework of Boris in the status "review" holding "One", a homework of Boris in the status "completed" holding "One" and "Two", and a homework of Boris holding only "Two"
- **WHEN** teacher A moves "One" to the lesson "Nouns"
- **THEN** the response is 200; the homework of Anna "new" holds "Two" only, the homework of Boris "completed" holds "Two" only, the "returned" homework of Anna and the "review" homework of Boris and their item rows are gone, Boris's homework holding only "Two" is unchanged, and the statuses and `updated_at` of the remaining homework are unchanged

#### Scenario: items/R11-S5 A move to another lesson clears a focus on the item and drops its drafts
- **GIVEN** an active live session of teacher A on the lesson "Past simple" whose stored state is the part "Reading" and the item "Exercise 2" (set directly in the database, `state_updated_at` at a known time), an open teacher stream and an open stream of the student "Anna" who has sent a draft for "Exercise 2", the item "Exercise 1" in "Reading", a lesson "Future" with a part, and teacher B with an active session and an open stream
- **WHEN** teacher A moves "Exercise 1" to the part of "Future", and then moves "Exercise 2" to it
- **THEN** both responses are 200; after the first the stored state is unchanged and no `state-changed` was sent; after the second the streams of teacher A and "Anna" each receive `state-changed` with `partId` of "Reading" and `itemId` null, sent by the move and not by a heartbeat, teacher B's stream is read until the second keepalive after the response and holds no `state-changed`, the stored state is "Reading" with no item and the same `updatedAt` as before, and the teacher reads no draft for "Exercise 2"

#### Scenario: items/R11-S6 A move inside one lesson clears a focus on the moved item and keeps its drafts
- **GIVEN** an active live session of teacher A on the lesson "Past simple" focused on the part "Reading" and the item "Exercise 2", the lesson's parts "Reading" and "Writing", and an open stream of the student "Anna" who has sent a draft for "Exercise 2"
- **WHEN** teacher A moves "Exercise 2" to the part "Writing"
- **THEN** the response is 200, "Anna"'s stream receives `state-changed` with `partId` of "Reading" and `itemId` null, the stored state is "Reading" with no item and the same `updatedAt` as before, and the teacher still reads the draft for "Exercise 2"

#### Scenario: items/R11-S7 A submit racing a move to another lesson ends without deadlock and with no answer to the moved item
- **GIVEN** a logged-in teacher A with the student "Anna" assigned to a course, the lesson "Verbs" open for her holding the gap-fill item "One", the lesson "Nouns" with a part, and "One" unanswered
- **WHEN** Anna submits an answer to "One" and teacher A moves "One" to "Nouns" at the same time (`support.Parallel.run`), repeated for 10 fresh items
- **THEN** no response is a server error, each move is 200, each submit is a success or a 404 `NOT_FOUND` (the item left the lesson), and after all requests no answer row of any moved item exists

#### Scenario: items/R11-S9 A first answer in flight when a move to another lesson starts is removed by the move
- **GIVEN** a logged-in teacher A with the student "Anna" assigned to a course, the lesson "Verbs" open for her holding the gap-fill item "One" with no answer, and the lesson "Nouns" with a part
- **WHEN** a transaction of Anna's first answer to "One" has locked the item as the answer submit does and inserted the answer but not committed, and teacher A moves "One" to "Nouns"
- **THEN** the move does not finish while that transaction is open, and after it commits the move is 200 and no answer row of "One" exists

#### Scenario: items/R11-S8 Other teachers' content and answers are not touched by a move
- **GIVEN** teacher A with the student "Anna" and the answered item "One" in the lesson "Verbs", the lesson "Nouns" with a part, and teacher B with a student "Вера" with an answered item "Вопрос" and a homework holding it
- **WHEN** teacher B moves "One" (teacher A's item) under teacher B's own session, and then teacher A moves "One" to "Nouns"
- **THEN** teacher B's move is 404 `NOT_FOUND` and changes nothing, teacher A's is 200, and "Вера"'s answer to "Вопрос" and her homework are unchanged
