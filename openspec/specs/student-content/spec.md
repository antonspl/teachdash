# student-content Specification

## Purpose
Lets a student read the content of the lessons open for them, in position order, with answers never sent. Requirements R1-R2 are reserved for #124 and come with it.

## Requirements

### Requirement: R3 A student reads an open lesson
`GET /api/student/courses/{courseId}/lessons/{lessonId}` SHALL return 200 for a lesson open for the logged-in student: `{id, title, parts}`, parts `{id, title, items}`, items `{id, type, title, content}`, in position order, nothing else. `content` SHALL be the type's student view, so answers are never sent. The response SHALL have `no-store` in `Cache-Control`. An item that cannot be projected makes the request a 500 `INTERNAL_ERROR` with no stored value in the body or log.

#### Scenario: student-content/R3-S1 An English lesson is returned in position order with the exact properties
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, the lesson "Greetings" open for her, with the parts "Hello" (position 1) and "Goodbye" (position 2) created in the order "Goodbye", "Hello" and then "Hello" moved to position 1, "Hello" holding a theory item "Rule" and a link item without a title, "Goodbye" holding one item, and another lesson "Food" of the course that is closed
- **WHEN** Anna reads "Greetings"
- **THEN** the response is 200 with a `Cache-Control` containing `no-store`; its properties are exactly `id`, `title` and `parts`; the parts are "Hello" then "Goodbye", each with exactly `id`, `title` and `items`; the items of "Hello" are in position order, each with exactly `id`, `type`, `title` and `content`, the item title "Rule" is present and the title of the link item is present and null; there is no `position`, `createdAt`, `updatedAt`, `version`, `teacherId`, `courseId` or `payload` anywhere in the body; and nothing about "Food" appears

#### Scenario: student-content/R3-S2 A Russian lesson with Cyrillic content is returned unchanged
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, the lesson "Басни Крылова" open for her, with the part "Ворона и лисица" holding a theory item "Сыр" whose text is Cyrillic
- **WHEN** "Анна Иванова" reads the lesson
- **THEN** the response is 200, and the lesson title, the part title, the item title and the item `content` are returned with the Cyrillic text exactly as stored, readable as UTF-8

#### Scenario: student-content/R3-S3 An empty lesson and an empty part
- **GIVEN** a logged-in student assigned to a course of teacher A, with two lessons open for them: "Empty" with no parts, and "Half" with a part "Nothing here" with no items and a part "Something" with one item
- **WHEN** the student reads "Empty" and then "Half"
- **THEN** both responses are 200; "Empty" has `parts` equal to an empty array; in "Half" the part "Nothing here" has `items` equal to an empty array and "Something" has its one item

#### Scenario: student-content/R3-S4 Every item type returns its student view and no stored answer
- **GIVEN** a logged-in student assigned to a course of teacher A, with a lesson open for them that holds one item of each of the 19 item types (theory, link, video, image, audio, embed, free-text, gap-fill, gap-fill-word-box, dropdown, test, numeric, true-false, matching, sort, reorder, label-pictures, voice-recording, photo-answer), where in each type that has answers the stored answer values are distinctive strings that appear nowhere else, the `audio` item has `scriptHidden` true and a distinctive script string that appears nowhere else, the `label-pictures` item has the mode "pick", three pictures with distinctive labels and one distinctive extra label, the `voice-recording` item has a prompt, a text and a time limit of 90, and the `photo-answer` item has a prompt and `maxPhotos` 3
- **WHEN** the student reads the lesson
- **THEN** the response is 200, the `content` of each item equals that item type's student view of its stored payload (for `image`: exactly `url` "/api/media/{mediaId}", with `caption` and `alt` when stored; for `audio`: exactly `url` "/api/media/{mediaId}", with `script` when stored and not hidden, and never `scriptHidden`; for `label-pictures`: exactly `mode`, `pictures` (each exactly `url` and, when stored, `alt`) and `labels`, with `labels` holding the stored labels and extra labels once each, compared as a multiset without order because the view shuffles them on every call), and none of the distinctive answer strings and not the hidden audio script appears anywhere in the body, no answer key such as `correct` appears, and the labels of the `label-pictures` item appear only in its `labels` array, not next to any picture; for `voice-recording`: exactly `prompt`, `text` and `timeLimitSeconds`, and no media id; for `photo-answer`: exactly `prompt` and `maxPhotos`, and no media id

#### Scenario: student-content/R3-S5 A corrupt stored item makes the whole request fail
- **GIVEN** a logged-in student assigned to a course of teacher A, with a lesson open for them with two parts, a valid item in the first and, in the second, an item whose stored payload its type cannot project, written directly to the database, with a distinctive text in that payload, and the log output being captured
- **WHEN** the student reads the lesson
- **THEN** the response is 500 with code `INTERNAL_ERROR` and a `Cache-Control` containing `no-store`, the body contains no part or item of the lesson and none of the stored payload text, the captured log output contains none of the stored payload text, and the valid item is not returned alone

### Requirement: R4 A student reads only what is open for them
The same endpoint SHALL return 404 `NOT_FOUND` with no `errors` property and a `Cache-Control` containing `no-store` for every lesson that is not open for the logged-in student (closed, unassigned, foreign, of another course, unknown or malformed id, removed student, deactivated teacher), without any name or title of the hidden content. A teacher or admin gets 403 `FORBIDDEN` and no session gets 401 `UNAUTHENTICATED`, both before the 404.

#### Scenario: student-content/R4-S1 A lesson is closed by default and closed lessons are not found
- **GIVEN** a logged-in student "Anna" and a student "Борис" of the same teacher A, both assigned to the course "English B1" with the lessons "Greetings" and "Food", and "Greetings" open for "Anna" only
- **WHEN** "Anna" reads "Food", "Борис" reads "Greetings", and "Anna" reads "Greetings"
- **THEN** the first two responses are 404 `NOT_FOUND` with no `errors` property and with a `Cache-Control` containing `no-store`, neither contains "Greetings" or "Food", and the third is 200

#### Scenario: student-content/R4-S2 Closing a lesson makes the next read not found
- **GIVEN** a logged-in student with a lesson open for them, and the teacher's lesson-access endpoints
- **WHEN** the student reads the lesson, the teacher closes it, the student reads it again, the teacher opens it again, and the student reads it a third time
- **THEN** the first and the third responses are 200 and the second is 404 `NOT_FOUND` with no `errors` property, with a `Cache-Control` containing `no-store` and none of the lesson's titles in the body

#### Scenario: student-content/R4-S3 A lesson of a course the student is not assigned to is not found
- **GIVEN** teacher A with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra") and the students "Anna" (assigned to "Maths" only, with "Algebra" open), "Вера" (assigned to no course) and "Дина" (assigned to "English B1" with "Greetings" open)
- **WHEN** "Anna" reads "Greetings" in "English B1"; "Вера" reads "Greetings" in "English B1"; "Дина" reads "Algebra" in "English B1"; and "Дина" reads "Algebra" in "Maths"
- **THEN** all four responses are 404 `NOT_FOUND` with no `errors` property, and none contains "Greetings", "Algebra", "English B1" or "Maths"

#### Scenario: student-content/R4-S4 Another teacher's data is not found at any level
- **GIVEN** teacher A with the student "Anna" assigned to the course "English B1" with the lesson "Greetings" open (a part "Hello" with an item "Rule"), and teacher B with a student "Борис" assigned to the course "Грамматика" with the lesson "Глагол" open (a part "Формы" with an item "Спряжение")
- **WHEN** "Anna" reads "Глагол" in "Грамматика"; "Anna" reads "Greetings" in "Грамматика"; "Anna" reads "Глагол" in "English B1"; "Борис" reads "Greetings" in "English B1"; and "Anna" reads "Greetings" in "English B1"
- **THEN** the first four responses are 404 `NOT_FOUND` with no `errors` property, and none contains "Глагол", "Грамматика", "Формы", "Спряжение", "Greetings", "Hello" or "Rule"; and the last is 200 and contains only teacher A's part "Hello" and item "Rule", nothing of teacher B's

#### Scenario: student-content/R4-S5 Unknown and malformed ids are not found
- **GIVEN** a logged-in student with a lesson open for them in an assigned course
- **WHEN** the student reads that lesson in an unknown course id, in the course id "not-a-uuid", reads an unknown lesson id in the assigned course, and the lesson id "not-a-uuid"
- **THEN** all four responses are 404 `NOT_FOUND` with no `errors` property and none contains a title of the course or the lesson

#### Scenario: student-content/R4-S6 A removed student and a student of a deactivated teacher get not found
- **GIVEN** teacher A with two students "Anna" and "Борис" assigned to a course with a lesson open for both, and teacher B with a student "Вера" assigned to a course with a lesson open for her
- **WHEN** teacher A removes "Борис" as a student, the admin deactivates teacher B, and then "Борис" reads teacher A's lesson, "Вера" reads teacher B's lesson, and "Anna" reads teacher A's lesson
- **THEN** the responses for "Борис" and "Вера" are 404 `NOT_FOUND` with no `errors` property and contain no title of the lesson or the course, and the response for "Anna" is 200

#### Scenario: student-content/R4-S7 Only active students read, and a role or session error comes before a malformed id
- **GIVEN** a course with an open lesson for an assigned student, a logged-in teacher A, a logged-in admin, a client with no session, and a second logged-in student of the same course with the lesson open whose account is then set inactive directly in the database
- **WHEN** teacher A, the admin and the client each read the lesson, then each reads the lesson "not-a-uuid" in the course "not-a-uuid", and that second student reads the still-open lesson with the old session
- **THEN** the teacher's and the admin's responses are 403 `FORBIDDEN`, the client's responses are 401 `UNAUTHENTICATED`, in both calls, none is a 404, and the second student's response is 401 `UNAUTHENTICATED`

#### Scenario: student-content/R4-S8 A read in parallel with a close gives the whole lesson or not found
- **GIVEN** a logged-in student with a lesson open for them with 3 parts of 5 items each, and the teacher logged in
- **WHEN** the student reads the lesson several times in parallel with the teacher closing it
- **THEN** every read is either 200 with all 3 parts and all 15 items or 404 `NOT_FOUND`, none is a 500 or a partial lesson, and a read after the close is 404
