## MODIFIED Requirements

### Requirement: R2 Teacher sees only own students
`GET /api/teacher/students` SHALL return a page `{items, total}` (list-paging R1) of exactly the students assigned to that teacher,
in name order and then by `id`, each item with id, name, email, time zone, active flag and native language (R15); `q` matches a student's name or email. Name order ignores case and follows each alphabet. Any teacher request about an
id that is not a student assigned to them, including a malformed id, MUST return 404. Teacher endpoints SHALL be
allowed only for teachers.

#### Scenario: student-enrolment/R2-S1 List shows only own students
- **GIVEN** teacher A with students S1 and S2, and teacher B with student S3
- **WHEN** teacher A lists students
- **THEN** `items` contain S1 and S2 only, ordered by name, and `total` is 2

#### Scenario: student-enrolment/R2-S2 Another teacher's student is not found
- **GIVEN** a student assigned only to teacher B
- **WHEN** teacher A requests that student's details, and then the details of an id with no account
- **THEN** both responses are 404 with code `NOT_FOUND`

#### Scenario: student-enrolment/R2-S3 Student cannot call teacher endpoints
- **GIVEN** a logged-in student
- **WHEN** the student calls the teacher endpoint that lists students
- **THEN** the response is 403

#### Scenario: student-enrolment/R2-S4 Teacher reads own student's details
- **GIVEN** a student assigned to teacher A
- **WHEN** teacher A requests that student's details
- **THEN** the response is 200 with the student's id, name, email and time zone

#### Scenario: student-enrolment/R2-S5 Admin cannot call teacher endpoints
- **GIVEN** a logged-in admin
- **WHEN** the admin calls the teacher endpoint that lists students
- **THEN** the response is 403

#### Scenario: student-enrolment/R2-S6 Malformed id is not found
- **GIVEN** a logged-in teacher
- **WHEN** the teacher requests the details of the id "not-a-uuid"
- **THEN** the response is 404 with code `NOT_FOUND`

#### Scenario: student-enrolment/R2-S7 Students and admins cannot register or read details
- **GIVEN** a logged-in student and a logged-in admin
- **WHEN** each registers a student and requests a student's details
- **THEN** all responses are 403, and no account is created

#### Scenario: student-enrolment/R2-S8 Teacher endpoints require a session
- **GIVEN** no session
- **WHEN** a client calls the teacher endpoints that list students and read details
- **THEN** both responses are 401 with code `UNAUTHENTICATED`

#### Scenario: student-enrolment/R2-S9 Name order ignores case and follows the alphabet
- **GIVEN** a teacher with students "Boris", "anna", "Ёлка", "Анна" and "яна"
- **WHEN** the teacher lists students
- **THEN** the order of `items` is "anna", "Boris", "Анна", "Ёлка", "яна"

#### Scenario: student-enrolment/R2-S10 A teacher searches their students by name or email
- **GIVEN** teacher A with the students "Анна Петрова" (anna@example.com), "Boris Smith" (petrov.b@example.com) and "Clara Jones" (clara@example.com)
- **WHEN** teacher A lists students with `q` "ПЕТР", and then with `q` "petrov.b@"
- **THEN** the first response is 200 with `items` "Анна Петрова" only and `total` 1, and the second is 200 with `items` "Boris Smith" only and `total` 1

#### Scenario: student-enrolment/R2-S11 Search and paging never return another teacher's students
- **GIVEN** teacher A with the students "Anna 1", "Anna 2" and "Anna 3", and teacher B with the students "Anna B" and "Анна"
- **WHEN** teacher A lists students with `q` "anna", `size` 2 and `page` 0, then `page` 1, and then with no `q`
- **THEN** the first two responses hold two and one items, all assigned to teacher A, with `total` 3, and the third has `total` 3, so no student of teacher B is returned or counted

#### Scenario: student-enrolment/R2-S12 Name order holds across pages
- **GIVEN** teacher A with the students "Boris", "anna", "Ёлка", "Анна" and "яна"
- **WHEN** teacher A lists students with `size` 2 and `page` 0, 1 and 2
- **THEN** the pages hold "anna" and "Boris", then "Анна" and "Ёлка", then "яна", with `total` 5 each time

#### Scenario: student-enrolment/R2-S13 The admin's list of one teacher's students is not paged
- **GIVEN** a logged-in admin and a teacher with 25 students
- **WHEN** the admin lists that teacher's students (R3)
- **THEN** the response is 200 with a JSON array of all 25 students in name order, not an object with `items` and `total`
