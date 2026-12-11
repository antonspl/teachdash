## ADDED Requirements

### Requirement: R1 A teacher copies an own lesson into an own course
`POST /api/teacher/courses/{courseId}/lessons/copy` with `{sourceLessonId}` SHALL deep-copy one lesson of the caller, with its parts and items, into the caller's course `{courseId}` (the same course is allowed) and return 201 with the same body as lesson create: `{id, title, position, createdAt, updatedAt}`. The copy SHALL be appended at the end of the target course (`position` last + 1) with the title of the original (titles are not unique, lessons R1). Parts and items SHALL keep their order, title and positions 1..n, and items keep their type and payload as stored, with version 1, new ids and the current time as `createdAt` and `updatedAt`. Media SHALL be reused: the copied items point to the same media files, each copied item has its own media references, so the files stay served for the copy and are not removed by media cleanup while the copy exists, even after the original lesson is deleted. The copy SHALL be independent: later changes to the original do not change the copy and the other way round. Nothing student-related SHALL be copied (lesson access, answers, assignments), and no share-link rows are created. The target course and the original keep their other data unchanged.

#### Scenario: content-copy/R1-S1 Copy an English lesson into another course
- **GIVEN** a logged-in teacher A with the courses "English B1" (instruction "en", target "en") and "English B2" (instruction "en", target "en"), where "English B2" has the lesson "Intro", and "English B1" has the lesson "Present Simple" with the part "Warm-up" holding the items "true-false" and "free-text" in this order and the part "Practice" holding one "gap-fill" item, with payloads as stored
- **WHEN** teacher A copies "Present Simple" into "English B2"
- **THEN** the response is 201 with a new `id`, the title "Present Simple", `position` 2, `createdAt` and `updatedAt` equal, exactly the lesson-create properties; the copy has the parts "Warm-up" at position 1 and "Practice" at position 2, and the items in the same order with the same type and payload as the original, version 1, all ids different from the original ones; the original lesson, its parts and items are unchanged, and "Intro" is unchanged at position 1

#### Scenario: content-copy/R1-S2 Copy a Russian lesson into the same course
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) holding the lessons "Падежи: именительный, родительный?" and "Сказуемое", the first having the part "Разминка" with a "free-text" item whose payload has Russian text
- **WHEN** teacher A copies "Падежи: именительный, родительный?" into "Литература 9 класс"
- **THEN** the response is 201 with exactly that title and `position` 3, the course has the lessons at positions 1, 2, 3 without gaps, and the copy has the part "Разминка" and the item with the same Russian payload byte for byte, with new ids

#### Scenario: content-copy/R1-S3 An empty lesson and a lesson with an empty part are copied
- **GIVEN** a logged-in teacher A with a course holding the lesson "Empty" with no parts and the lesson "Parts only" with one part "Notes" and no items
- **WHEN** teacher A copies "Empty" and then "Parts only" into the same course
- **THEN** both responses are 201 with the same titles and the `position` values 3 and 4, the first copy has no parts, and the second has the part "Notes" with no items

#### Scenario: content-copy/R1-S4 Media is reused and kept after the original is deleted
- **GIVEN** a logged-in teacher A with a lesson whose "image" item refers to the media file M (stored once, owned by teacher A), and a copy of it made into another course of teacher A
- **WHEN** teacher A deletes the original lesson and then the copied lesson is read, and media cleanup runs
- **THEN** the copy has its own media reference to the same media file M (no new media file is stored), file M is still served to teacher A through the copy, and file M is still stored after cleanup; once the copied lesson is deleted too, cleanup removes file M

#### Scenario: content-copy/R1-S5 The copy and the original are independent
- **GIVEN** a logged-in teacher A with the lesson "Grammar" with one part and one item, and its copy "Grammar" in the same course
- **WHEN** teacher A renames the original to "Grammar 1", edits the item of the original, adds a part to the original, and then deletes the original; and in a second case edits the copy, adds an item to it and deletes the copy
- **THEN** in the first case the copy keeps its title "Grammar", its item and its parts as copied and its position follows the normal gap closing; in the second case the original is unchanged

#### Scenario: content-copy/R1-S6 Student data and access are not copied
- **GIVEN** a logged-in teacher A with the course "English B1" assigned to the student Mila, the lesson "Present Simple" open for Mila, and an answer of Mila to one of its items
- **WHEN** teacher A copies "Present Simple" into "English B1"
- **THEN** the response is 201, the copy is closed for Mila (no `lesson_access` row for the copy), the copy has no answers and no answer media, the original's access row and answer are unchanged, and the student's lesson list shows only the original

### Requirement: R2 A copy is refused unless the caller owns both ends and the language pairs match
The copy endpoint SHALL refuse a request without writing anything. Checks run in order: CSRF and role (403), deactivated (401), malformed course id in the path (404), input (400: a missing `sourceLessonId` gives `REQUIRED`, a malformed one `INVALID_FORMAT`), an unknown or foreign target course (404), an unknown or foreign source lesson (404), a language pair mismatch (409 `LANGUAGE_PAIR_MISMATCH`), a target course at the lesson limit (409 `LESSON_LIMIT_REACHED`). A 404 body never reveals another teacher's data. The language pair of two courses matches when their instruction languages are equal and their target languages are equal, where two missing target languages are equal and a missing one never equals a present one. The copy reads the source lesson's parts, items and media only through that lesson, owned by the caller; no other teacher's data is reachable through it.

#### Scenario: content-copy/R2-S1 Another teacher's target course or source lesson is not found
- **GIVEN** logged-in teacher A with the course "English B1" and the lesson "Mine", and teacher B with the course "Course of B" and the lesson "Secret of B", where "Secret of B" has a part and an item with media
- **WHEN** teacher A copies "Mine" into "Course of B", copies "Secret of B" into "English B1", copies "Secret of B" into "Course of B", copies "Mine" into a random unknown course id, copies an unknown lesson id into "English B1", and copies "Mine" into the course id "not-a-uuid"
- **THEN** every response is 404 with code `NOT_FOUND` and no `errors` property, no body contains "Course of B", "Secret of B" or "Mine", and no lesson, part, item or media reference is created for either teacher

#### Scenario: content-copy/R2-S2 Input errors
- **GIVEN** a logged-in teacher A with the course "English B1" and the lesson "Mine"
- **WHEN** teacher A copies into "English B1" with the body `{}`, with `{"sourceLessonId": null}`, with `{"sourceLessonId": "abc"}`, with `{"sourceLessonId": 123}` and with no body
- **THEN** the first and second responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "sourceLessonId", code: "REQUIRED"}]`, the third is `[{field: "sourceLessonId", code: "INVALID_FORMAT"}]`, the fourth is 400 `VALIDATION_FAILED` with `[{field: "sourceLessonId", code: "INVALID_TYPE"}]`, the fifth is 400 with code `MALFORMED_REQUEST` and no `errors` property, and "English B1" still has one lesson

#### Scenario: content-copy/R2-S3 A language pair mismatch is refused
- **GIVEN** a logged-in teacher A with the lesson "Mine" in the course "English B1" (instruction "en", target "en"), and the courses "Russian for English speakers" (instruction "en", target "ru"), "Английский B1" (instruction "ru", target "en"), "Литература" (instruction "ru", no target) and "Reading" (instruction "en", no target), each holding one lesson
- **WHEN** teacher A copies "Mine" into each of these four courses, and copies a lesson of "Литература" into "Reading" and a lesson of "Reading" into "English B1"
- **THEN** every response is 409 with code `LANGUAGE_PAIR_MISMATCH` and no `errors` property, and none of the five courses gains a lesson

#### Scenario: content-copy/R2-S4 Courses with no target language and the same instruction language match
- **GIVEN** a logged-in teacher A with the courses "Литература 9 класс" and "Литература 10 класс" (both instruction "ru", no target), the first holding the lesson "Сказуемое" with one part and one item
- **WHEN** teacher A copies "Сказуемое" into "Литература 10 класс"
- **THEN** the response is 201 with the title "Сказуемое" and `position` 1, and the copy has its part and item

#### Scenario: content-copy/R2-S5 A target course at the lesson limit is refused
- **GIVEN** a logged-in teacher A with the course "Full" holding the maximum number of lessons (100) and the lesson "Mine" with one part and one item in the course "Other" of the same language pair
- **WHEN** teacher A copies "Mine" into "Full", and then copies a lesson of "Full" into "Full"
- **THEN** both responses are 409 with code `LESSON_LIMIT_REACHED`, "Full" still has 100 lessons, and after teacher A deletes one lesson of "Full" a copy into "Full" is 201 with `position` 100

#### Scenario: content-copy/R2-S6 The checks run in the documented order
- **GIVEN** a logged-in teacher A with the full course "Full" (100 lessons, instruction "en", target "en"), the course "Литература" (instruction "ru", no target) and the lesson "Mine" in "Литература", and teacher B with the lesson "Secret of B"
- **WHEN** teacher A copies "Mine" into "Full" (both a mismatch and a full course), "Secret of B" into "Full", and a body `{}` into "Full"
- **THEN** the responses are 409 `LANGUAGE_PAIR_MISMATCH`, 404 `NOT_FOUND` and 400 `VALIDATION_FAILED` with `[{field: "sourceLessonId", code: "REQUIRED"}]`

#### Scenario: content-copy/R2-S7 Roles, CSRF and a deactivated teacher
- **GIVEN** a course and a lesson of teacher A, a logged-in student, an admin, and a deactivated teacher with a still valid session
- **WHEN** the student, the admin and an unauthenticated caller each copy the lesson, teacher A copies it without the CSRF token, and the deactivated teacher copies their own lesson into their own course
- **THEN** the student and the admin responses are 403, the unauthenticated one is 401, the one without the token is 403, the deactivated teacher's is 401, and no lesson is created in any course
