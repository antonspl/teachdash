# web-student-content Specification

## Purpose
The student's courses and lessons in the web client: the course list on the student's Home
page and the lesson list of one course, in English and Russian, on desktop and phones, and by
keyboard.

## Requirements

### Requirement: R1 The student's course list

`/student` SHALL keep its heading, banner and join status and SHALL list the courses from `GET /api/student/courses` as a short link list capped at `--home-width`: one row per course in the backend's order, the title only, as a link to `/student/courses/<id>`. It SHALL show loading, empty (generic text, no link) and load-error states (a non-list 200 is a load error), and fit 360 and 320 CSS px in `en` and `ru`.

#### Scenario: web-student-content/R1-S1 The student's courses are listed as links
- **GIVEN** the backend returns three courses for a logged-in student
- **WHEN** the student opens `/student`
- **THEN** the page shows the h1 "Student cabinet" (Russian «Кабинет ученика») and under it a list named "Your courses" (Russian «Ваши курсы») with three rows in the order the backend returned them, each row showing only the course title as a link to `/student/courses/<id>`
- **AND** each link has the accent colour, weight 600 and the underline offset of the Courses table link, its accessible name equals the visible title, and no row shows a language, a count or an icon-only control
- **AND** the list is no wider than `--home-width` (44rem) plus one `--space-group` on each side, and the rail's Home item has `aria-current="page"` (web-client R36-S29)
- **AND** exactly one `GET /api/student/courses` request is sent

#### Scenario: web-student-content/R1-S2 A course link opens the lesson list
- **GIVEN** the student's course list is shown
- **WHEN** the student activates a course link with a plain click or with Enter
- **THEN** `/student/courses/<id>` is shown without a page reload and its h1 is focused (web-client R36-S9)
- **AND** a click with Cmd, Ctrl or the middle button is not intercepted, so the browser opens the link itself

#### Scenario: web-student-content/R1-S3 The courses are loading
- **GIVEN** the courses response is held
- **WHEN** the student opens `/student`
- **THEN** the h1 is shown with the plain localized loading text under it and no list, and the empty text is not shown
- **AND** the empty text appears only if the response is an empty list

#### Scenario: web-student-content/R1-S4 A student with no courses sees a generic text
- **GIVEN** the backend returns `[]`
- **WHEN** the student opens `/student`
- **THEN** the page shows "No courses have been assigned to you yet. Your teacher assigns them." (Russian «Вам пока не назначены курсы. Курсы назначает учитель.») under the h1, with no list, no box, no button and no link to Teachers

#### Scenario: web-student-content/R1-S5 The courses fail to load and Try again works
- **GIVEN** the request fails with a server error
- **WHEN** the student opens `/student`
- **THEN** an alert "Your courses could not be loaded." (Russian «Не удалось загрузить курсы.») and a separate secondary "Try again" button are shown under the h1, with no list
- **AND** while the retry is pending the alert and the button stay, the button keeps its label, is marked `aria-disabled="true"` (not natively disabled), a press sends no second request, and focus stays on it
- **AND** a successful retry shows the list or the empty text and moves focus to the h1, not to `<body>`
- **AND** a failed retry keeps the alert and the button, and focus is on "Try again"

#### Scenario: web-student-content/R1-S6 A response that is not a list is a load error
- **GIVEN** the backend answers 200 with a body that is not a list
- **WHEN** the student opens `/student`
- **THEN** the page shows the load-error alert and "Try again" of R1-S5, never the empty text or a list

#### Scenario: web-student-content/R1-S7 The join status stays above the list
- **GIVEN** a student who has just joined a teacher by the join link, with two courses
- **WHEN** `/student` is shown
- **THEN** the join status message is shown under the h1, above the course list, and the h1 takes focus as before
- **AND** the list is shown below it

#### Scenario: web-student-content/R1-S8 The page fits a phone screen
- **GIVEN** a course title of 200 characters without spaces and two ordinary titles
- **WHEN** `/student` is shown 360 and 320 CSS px wide in English and Russian, with the tab bar below
- **THEN** the long title wraps inside its row and is not clipped, the rows form a full-width band with dividers, and the page has no horizontal scroll
- **AND** the tab bar shows three items on one row with Home («Главная») current (web-client R36-S2)

#### Scenario: web-student-content/R1-S9 Only a student reaches the list, and a session end is handled
- **GIVEN** a logged-in admin, a logged-in teacher and a signed-out visitor, one at a time, and a student whose "Try again" gets 401
- **WHEN** each opens `/student`, and the student presses "Try again"
- **THEN** the admin and the teacher go where the guard sends their role, the visitor goes to the login page, and no courses request is sent
- **AND** the student's 401 shows the login page with the translated "your session has ended" message

### Requirement: R2 The lesson list of one course

`/student/courses/<courseId>` SHALL list the lessons from `GET /api/student/courses/<courseId>/lessons` in the backend's order. A closed lesson has the `lock` icon, muted text and "Closed", not a link, not focusable; an open lesson is a plain row with "Open" in regular weight at `--text-base`. The h1 is the course title (router state, else a lookup, else "Course"); the lessons response alone ends loading; a 404 shows a not-found state. It SHALL fit 360 and 320 CSS px in `en` and `ru`.

#### Scenario: web-student-content/R2-S1 Open and closed lessons are marked
- **GIVEN** the backend returns, in this order, an open lesson "Greetings", a closed lesson "Numbers" and an open lesson "Colours" for a course the student is assigned to
- **WHEN** the student opens the course from the course list
- **THEN** the h1 is the course title and the list shows the three lessons in that order
- **AND** "Greetings" and "Colours" each show the word "Open" and are plain rows, not links, with no `lock` icon, in regular weight at `--text-base` (not 600, not the accent colour)
- **AND** "Numbers" shows the `lock` icon, muted text and the word "Closed" (Russian «Открыт» and «Закрыт»), and the state words are at `--text-base`, not smaller
- **AND** colour is never the only carrier: every row has a word, and the closed row also has the icon

#### Scenario: web-student-content/R2-S2 A closed or open row is not a tab stop
- **GIVEN** the lesson list with open and closed lessons is shown
- **WHEN** the student presses Tab through the page
- **THEN** focus goes through the skip link, the rail or tab bar items and the rest of the frame, and never enters a lesson row
- **AND** clicking a row does nothing and its cursor is the default one, and a screen reader reads a closed row as its title followed by "Closed"

#### Scenario: web-student-content/R2-S3 The title comes from the router state
- **GIVEN** the student opened the course from its link on `/student`
- **WHEN** the lesson page is shown
- **THEN** the h1 is the course title from the link's state (a non-empty string) and no second `GET /api/student/courses` request is sent
- **AND** a state without a non-empty string title is ignored and the lookup of R2-S4 runs

#### Scenario: web-student-content/R2-S4 A direct open takes the title from a lookup
- **GIVEN** the student opens `/student/courses/<id>` directly or in a new tab, so there is no router state (a reload keeps the browser's history state and so the old title, which is accepted)
- **WHEN** the page loads
- **THEN** a `GET /api/student/courses` lookup runs in parallel with the lessons request and the h1 becomes the title of the course with that id
- **AND** only the pending lessons response keeps the loading text; the lessons list appears as soon as it arrives, with the title from the lookup when that has answered and "Course" until then, and a slow or hanging lookup never blocks the list

#### Scenario: web-student-content/R2-S5 The title falls back to "Course"
- **GIVEN** no router state and a courses lookup that fails or does not contain the id, while the lessons request succeeds
- **WHEN** the page loads
- **THEN** the h1 is "Course" (Russian «Курс»), the lessons are listed, and no extra error is shown for the failed lookup

#### Scenario: web-student-content/R2-S6 A course that is not the student's is not found
- **GIVEN** the lessons request answers 404 (a course not assigned to the student, an unknown id or a malformed id)
- **WHEN** the student opens `/student/courses/<id>`
- **THEN** the page shows the h1 "Course" (Russian «Курс»), also when the student came from the course link with a title in the router state, a danger status message "This course could not be found." (Russian «Курс не найден.») with `role="alert"` and a link "Go to Home" (Russian «На главную») to `/student`, and no list
- **AND** the same state is shown when a retry answers 404, with focus on the h1

#### Scenario: web-student-content/R2-S7 A course with no lessons
- **GIVEN** the lessons request returns `[]`
- **WHEN** the student opens the course
- **THEN** the page shows "This course has no lessons yet." (Russian «В этом курсе пока нет уроков.») under the h1, with no list, no box and no button

#### Scenario: web-student-content/R2-S8 The lessons are loading
- **GIVEN** the lessons response is held
- **WHEN** the student opens the course
- **THEN** the h1 or its fallback is shown with the plain localized loading text under it and no list, and neither the empty nor the not-found text is shown

#### Scenario: web-student-content/R2-S9 The lessons fail to load and Try again works
- **GIVEN** the lessons request fails with a server error
- **WHEN** the student opens the course
- **THEN** an alert "The lessons could not be loaded." (Russian «Не удалось загрузить уроки.») and a separate secondary "Try again" button are shown, with no list
- **AND** while the retry is pending the alert and the button stay, the button keeps its label, is `aria-disabled="true"`, a press sends no second request, and focus stays on it
- **AND** a successful retry shows the list or the empty text and moves focus to the h1; a failed retry keeps focus on "Try again"
- **AND** a 200 whose body is not a list is the same load error, never the empty text

#### Scenario: web-student-content/R2-S10 The page fits a phone screen and has a back button
- **GIVEN** a course with a 200-character title and lessons with 100-character titles, open and closed
- **WHEN** the lesson page is shown 360 and 320 CSS px wide in English and Russian
- **THEN** the title bar shows a back button to `/student`, the muted parent line "Home" (Russian «Главная») and the wrapping course title, with no ellipsis
- **AND** a lesson title wraps first and the state word stays complete and does not overlap it, the page has no horizontal scroll, and the tab bar has Home current

#### Scenario: web-student-content/R2-S11 The wide page has no back button and Home is current
- **GIVEN** the lesson page at 64rem and wider
- **WHEN** it is shown
- **THEN** the rail's Home item has `aria-current="page"`, no other rail item is current, and there is no back button
- **AND** the list is no wider than `--home-width` plus one `--space-group` on each side

#### Scenario: web-student-content/R2-S12 Only a student reaches the page, and a session end is handled
- **GIVEN** a logged-in admin, a logged-in teacher and a signed-out visitor, one at a time, and a student whose "Try again" gets 401
- **WHEN** each opens `/student/courses/<id>`, and the student presses "Try again"
- **THEN** the admin and the teacher go where the guard sends their role, the visitor goes to the login page, and no lessons request is sent
- **AND** the student's 401 shows the login page with the translated "your session has ended" message
