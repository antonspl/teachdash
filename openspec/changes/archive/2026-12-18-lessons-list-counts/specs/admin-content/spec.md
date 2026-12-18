## MODIFIED Requirements

### Requirement: R2 An admin lists the lessons of a teacher's course
`GET /api/admin/teachers/{teacherId}/courses/{courseId}/lessons` SHALL return the lessons of that teacher's course as an unpaginated array ordered by `position`, each with the fields `id`, `title`, `position`, `createdAt` and `updatedAt`, and `[]` for a course with none; the common rules of R1 apply.

#### Scenario: admin-content/R2-S1 The lessons are listed by position, in en and ru
- **GIVEN** a logged-in admin, teacher A with the course "English B1" with the lessons "Food" (position 2) and "Greetings" (position 1), the course "Литература 9 класс" with the lesson "Басни Крылова", and the course "Empty" with no lessons
- **WHEN** the admin lists the lessons of each course under teacher A
- **THEN** the responses are 200 with "Greetings" then "Food", with "Басни Крылова", and with `[]`; each element has exactly the properties `id`, `title`, `position`, `createdAt` and `updatedAt`

#### Scenario: admin-content/R2-S2 An unknown, malformed or foreign course is not found
- **GIVEN** a logged-in admin, teacher A with the course "English B1" and teacher B with the course "Грамматика" with the lesson "Падежи"
- **WHEN** the admin lists the lessons of an unknown course uuid, of "not-a-uuid" and of "Грамматика", all under teacher A
- **THEN** all three responses are 404 `NOT_FOUND` without `errors`, equal apart from `instance`, and none contains "Падежи"
