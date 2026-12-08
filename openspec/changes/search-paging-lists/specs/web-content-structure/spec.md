## MODIFIED Requirements

### Requirement: R1 Course list

The teacher's page `/teacher` SHALL be the Courses page: the `h1` "Courses", the primary "Add course" in the page header and the teacher's own courses from `GET /api/teacher/courses` in a named table (Title, Language, Actions), newest first, each title a link to the course page `/teacher/courses/{id}`, with a "Rename" row action. The page SHALL load the courses with `?page=&size=100` page by page until it holds as many courses as the response's `total` and show them all in the order received; a failed request or a response that is not a page `{items, total}` SHALL show the error state, never an empty list. It SHALL show loading, empty and error states, fit a phone without horizontal scroll, wrap long titles, and take its text from the translation resources in `en` and `ru`.

#### Scenario: web-content-structure/R1-S1 Each course is shown with its title and language
- **GIVEN** the backend returns, newest first, the course "English B1" (instruction language `en`, no target language) and the course "Russian for beginners" (instruction language `en`, target language `ru`)
- **WHEN** the teacher opens `/teacher` at 64rem and wider
- **THEN** there is one `h1` "Courses", the primary "Add course" button in the header, and a table named "Courses" with the column headers Title, Language and Actions
- **AND** the rows are in the order returned, "English B1" first, and each title is a link whose accessible name is the title and whose target is `/teacher/courses/` followed by that course's id
- **AND** the first row's Language cell reads "English" and the second row's reads "English" with a second muted line "Target language: Russian"
- **AND** every row has a "Rename" button whose accessible name is "Rename: " followed by the course title
- **AND** the rail item "Courses" has `aria-current="page"`

#### Scenario: web-content-structure/R1-S2 The teacher lands on the Courses page
- **GIVEN** a teacher, an admin and a student, one at a time, with a logged-in session
- **WHEN** each opens `/` and then, as the teacher, `/teacher`
- **THEN** the teacher is shown the Courses page at `/teacher`, with no redirect away from it and with no extra path
- **AND** the admin and the student see no "Courses" item in the rail or the phone tab bar, and a student opening `/teacher` is sent to `/student` as web-auth R2-S4 says

#### Scenario: web-content-structure/R1-S3 No courses yet
- **GIVEN** the backend returns a page with no items and `total` 0
- **WHEN** the teacher opens `/teacher`
- **THEN** the header shows the h1 and the primary "Add course" button, and the page body shows the text "No courses yet. Use the button above to add the first one." (Russian «Курсов пока нет. Добавьте первый курс кнопкой выше.») with no table and no second "Add course" button

#### Scenario: web-content-structure/R1-S4 Loading and a failed load
- **GIVEN** the course request is held, and in a second run it fails with a server error
- **WHEN** the teacher opens `/teacher`
- **THEN** while it is held, the body shows the plain text "Loading…" under the header, which already holds the h1 and "Add course", and no skeleton or spinner
- **AND** in the second run the body shows an alert "The courses could not be loaded." with a separate secondary "Try again" button, the header action stays, and pressing "Try again" loads the list and shows the courses

#### Scenario: web-content-structure/R1-S5 The session ends during a request
- **GIVEN** a logged-in teacher on `/teacher`
- **WHEN** the course list request, in one run, and a create or rename request, in another, is answered with 401
- **THEN** in both runs the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-structure/R1-S6 The list fits a 360 px screen
- **GIVEN** the backend returns a course with a 200-letter Cyrillic title without spaces and a course with a short title and a target language, and the UI language is `en` in one run and `ru` in another
- **WHEN** the teacher opens `/teacher` at 360 CSS px
- **THEN** the page has no horizontal scroll, the long title wraps and is never truncated, and each row's "Rename" button is on its own line below the title and language
- **AND** the title bar holds the h1 and the "Add course" button sits under it, and the last row is not hidden by the fixed tab bar

#### Scenario: web-content-structure/R1-S7 Russian actions drop under the title on a narrow main area
- **GIVEN** the UI language is `ru` and the backend returns a course
- **WHEN** the teacher opens `/teacher` at 1024 CSS px and, in a second run, at 1920 CSS px
- **THEN** at 1024 px «Переименовать» sits on its own line directly under the title, starting at the title's left edge
- **AND** at 1920 px it sits beside the title on the same line
- **AND** in both runs the label is not truncated or clipped, and the page has no horizontal scroll

#### Scenario: web-content-structure/R1-S8 Every page of courses is loaded
- **GIVEN** the backend holds 130 courses and answers `GET /api/teacher/courses` with pages of at most 100 items, newest first, and `total` 130
- **WHEN** the teacher opens `/teacher`
- **THEN** the page requests `page=0&size=100` and `page=1&size=100`, and shows 130 rows, the first page's courses before the second page's
- **AND** no pager and no search field are shown

#### Scenario: web-content-structure/R1-S9 A body that is not a page shows the error state
- **GIVEN** the backend answers `GET /api/teacher/courses` with a bare JSON array
- **WHEN** the teacher opens `/teacher`
- **THEN** the body shows the alert "The courses could not be loaded." with the secondary "Try again" button, and neither the table nor the "No courses yet" text is shown
