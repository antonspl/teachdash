## MODIFIED Requirements

### Requirement: R2 A teacher lists the lessons of a course
`GET /api/teacher/courses/{courseId}/lessons` SHALL return 200 with the lessons of the caller's course only, as an unpaginated JSON array ordered by `position`, each with the fields R1 returns plus `partCount` (its parts) and `itemCount` (its items in all its parts). No lessons gives an empty array; another teacher's, unknown or malformed course gives 404 `NOT_FOUND`. Checks run in order as R1, without the input and limit steps.

#### Scenario: lessons/R2-S1 Lessons are listed by position
- **GIVEN** a logged-in teacher A with a course with the lessons "Падежи" at position 2, "Present Simple" at position 3 and "Alphabet" at position 1, inserted in that order
- **WHEN** teacher A lists the lessons of the course
- **THEN** the response is 200 with the titles "Alphabet", "Падежи", "Present Simple" in that order, with the positions 1, 2, 3

#### Scenario: lessons/R2-S2 A list item has the lesson fields
- **GIVEN** a logged-in teacher A with a course with the lesson "Падежи" created at one time, with no parts
- **WHEN** teacher A lists the lessons of the course
- **THEN** the item has exactly the properties `id`, `title`, `position`, `createdAt`, `updatedAt`, `partCount` and `itemCount`, with the title "Падежи", `position` 1, `updatedAt` equal to `createdAt`, and `partCount` and `itemCount` both 0

#### Scenario: lessons/R2-S3 A course without lessons gives an empty list
- **GIVEN** a logged-in teacher A with a course with no lessons and another course with one lesson
- **WHEN** teacher A lists the lessons of the first course
- **THEN** the response is 200 with an empty array

#### Scenario: lessons/R2-S4 The list shows only that course's lessons
- **GIVEN** a logged-in teacher A with the courses "English B1" with the lesson "Present Simple" and "Maths" with the lesson "Fractions", and a teacher B with a course with the lesson "Present Simple"
- **WHEN** teacher A lists the lessons of "English B1"
- **THEN** the response is 200 with exactly one item, the lesson "Present Simple" of "English B1"

#### Scenario: lessons/R2-S5 Another teacher's, unknown and malformed course ids are not found
- **GIVEN** teacher A logged in, and a course "Грамматика" of teacher B with the lesson "Падежи"
- **WHEN** teacher A lists the lessons of teacher B's course, of a course with an unknown id and of the course "not-a-uuid"
- **THEN** all three responses are 404 with code `NOT_FOUND` and no `errors` property, and none contains "Грамматика" or "Падежи"

#### Scenario: lessons/R2-S6 Only active teachers list lessons
- **GIVEN** a course of teacher A with a lesson, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, and a client with a CSRF cookie and no session
- **WHEN** each of them lists the lessons of the course
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, and the deactivated teacher's and the client's responses are 401 with code `UNAUTHENTICATED`

#### Scenario: lessons/R2-S7 Checks run in a fixed order
- **GIVEN** a logged-in admin, and a logged-in teacher A who is then deactivated
- **WHEN** the admin and teacher A each list the lessons of the course "not-a-uuid"
- **THEN** the admin's response is 403 with code `FORBIDDEN` and teacher A's is 401 with code `UNAUTHENTICATED`, neither is a 404

#### Scenario: lessons/R2-S8 Each lesson shows its part and item counts
- **GIVEN** a logged-in teacher A with a course with the lesson "Alphabet" with two parts holding 3 and 2 items, the lesson "Падежи" with one part holding 1 item, the lesson "Present Simple" with two parts and no items, and the lesson "Fractions" with no parts
- **WHEN** teacher A lists the lessons of the course
- **THEN** the items in position order have `partCount` and `itemCount` 2 and 5 for "Alphabet", 1 and 1 for "Падежи", 2 and 0 for "Present Simple", and 0 and 0 for "Fractions"

#### Scenario: lessons/R2-S9 The counts include only that lesson's parts and items
- **GIVEN** a logged-in teacher A with a course with the lessons "Alphabet" with one part holding 2 items and "Падежи" with two parts holding 1 and 4 items, and a second course of teacher A with a lesson with one part holding 7 items
- **WHEN** teacher A lists the lessons of the first course
- **THEN** "Alphabet" has `partCount` 1 and `itemCount` 2, and "Падежи" has `partCount` 2 and `itemCount` 5

#### Scenario: lessons/R2-S10 Another teacher's parts and items are not counted
- **GIVEN** a logged-in teacher A with a course with the lesson "Present Simple" with one part holding 1 item, and a teacher B with a course with the lesson "Present Simple" with three parts holding 6 items
- **WHEN** teacher A lists the lessons of the course
- **THEN** the response is 200 with one item with `partCount` 1 and `itemCount` 1

#### Scenario: lessons/R2-S11 The counts follow deleted items and parts
- **GIVEN** a logged-in teacher A with a course with the lesson "Alphabet" with a first part holding 2 items and a second part holding 1 item
- **WHEN** teacher A deletes one item of the first part and lists the lessons of the course, then deletes the second part with its item and lists them again
- **THEN** the first list has `partCount` 2 and `itemCount` 2, and the second list has `partCount` 1 and `itemCount` 1
