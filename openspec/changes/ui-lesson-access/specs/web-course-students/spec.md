# Web course students Specification

## ADDED Requirements

### Requirement: R3 Open and close lessons for one student

Each student's name in the course page's Students section (R1) SHALL link to `/teacher/courses/{courseId}/students/{studentId}`, a page that lists the course's lessons for that student, each with a "Closed" badge or none, and one word button "Open" or "Close". Pressing it SHALL send `PUT` or `DELETE` on `.../lessons/{lessonId}/access`, one request at a time, and change the row after the 204. The scenarios give the data source, states, errors and focus.

#### Scenario: web-course-students/R3-S1 The lessons of one student are listed with their access
- **GIVEN** the course "English B1" (id `c1`) with the assigned students "Anna Smith" (id `s1`) and "Boris Ivanov", and the backend returns for `s1`, in this order, the lessons "Greetings" (position 1, closed), "At the market" (position 2, open since 2026-12-02T10:00:00Z) and "Past simple" (position 3, closed)
- **WHEN** the teacher opens `/teacher/courses/c1` at 64rem and wider and activates the link "Anna Smith" in the Students table
- **THEN** the address is `/teacher/courses/c1/students/s1`, the request is `GET /api/teacher/courses/c1/students/s1/lessons`, the one `h1` reads "Lessons for Anna Smith" and has focus, and the rail item "Courses" has `aria-current="page"`
- **AND** a table named "Lessons of the course" has the column headers Lesson, Access and Actions and the rows in the order returned; each row shows its position number in muted text before the title
- **AND** the rows "Greetings" and "Past simple" show the badge "Closed" with the `lock` icon and the button "Open" with the accessible name "Open lesson: " followed by the title; the row "At the market" shows no badge and no state word and the button "Close" with the accessible name "Close lesson: At the market"
- **AND** the page has no primary button, no switch or checkbox, no "Open all" or "Close all" button, no count of open lessons, and no `aria-pressed` on the row buttons, and on this width no link back to the course is shown in the page body

#### Scenario: web-course-students/R3-S2 The student's name in the Students table is a link and nothing else about the row changes
- **GIVEN** the course page at 64rem and wider with the students "Anna Smith" (assigned 2026-12-01T10:00:00Z, browser zone UTC) and "Boris Ivanov"
- **WHEN** the teacher looks at the Students table and tabs through it
- **THEN** each name is a link in accent text with the page's link underline offset, whose address is `/teacher/courses/c1/students/` followed by the student's id; the muted "Assigned December 1, 2026" line and the muted "Unassign" button with the accessible name "Unassign: Anna Smith" are unchanged
- **AND** the tab order in a row is the name link, then "Unassign"
- **AND** the link carries the router state `{title: "Anna Smith", courseTitle: "English B1"}`, so the target page shows the name and the course title without a lookup

#### Scenario: web-course-students/R3-S3 A page opened without the link finds the name itself
- **GIVEN** the teacher opens `/teacher/courses/c1/students/s1` directly (a pasted address or a reload, so there is no router state), the backend returns "Anna Smith" with id `s1` and "Boris Ivanov" from `GET /api/teacher/courses/c1/students`, and the lessons request answers 200
- **WHEN** the page loads
- **THEN** the page requests the course's students once, takes the name from the entry whose id is `s1`, and the `h1` reads "Lessons for Anna Smith" once it is found
- **AND** until the name is found the `h1` reads "Lessons", never another student's name
- **AND** in a second run where the students request fails with status 500 the `h1` stays "Lessons", no error is shown for the lookup, and the list works as in R3-S1
- **AND** in a third run where the students request answers 200 without `s1` and the lessons request answers 200 the page shows the not-assigned state of R3-S9
- **AND** when the router state holds a name the lookup is not made, and on the phone title bar the parent line and the back button's label are the course title from the state or, without a state, the word "Course"

#### Scenario: web-course-students/R3-S4 The lessons are loading, or cannot be loaded and can be retried
- **GIVEN** the lessons request is held in one run and fails with status 500 in a second run
- **WHEN** the teacher opens the student's lessons page
- **THEN** in the first run the `h1` and the text "Loading…" in the body are shown, with no table
- **AND** in the second run an alert "The lessons could not be loaded." is shown with a separate secondary "Try again" button and no table
- **AND** when the teacher presses "Try again" the button is busy and keeps focus while the request is pending; after a successful answer the table is shown and focus is on the `h1`, and after another failure the alert stays and focus stays on "Try again"

#### Scenario: web-course-students/R3-S5 A course without lessons
- **GIVEN** the backend returns `[]` for the student's lessons
- **WHEN** the teacher opens the page
- **THEN** the page shows the plain text "This course has no lessons yet. Add a lesson on the course page." and the link "Go to the course" to `/teacher/courses/c1`, with no table and no button besides the link
- **AND** the text has no `role` and is not announced

#### Scenario: web-course-students/R3-S6 A closed lesson is opened after the backend answers
- **GIVEN** the lesson "Greetings" is closed for "Anna Smith" and the `PUT` request is held, then answers 204
- **WHEN** the teacher presses "Open" on the row "Greetings"
- **THEN** the request is `PUT /api/teacher/courses/c1/students/s1/lessons/{lessonId}/access` with no body and the CSRF header; while it is held the button reads "Opening…", is disabled, has `aria-busy="true"` and keeps its width, and the row still shows the badge "Closed"
- **AND** after the 204 the badge is gone, the button reads "Close" with the accessible name "Close lesson: Greetings", the status "Greetings is open." is shown above the table with `role="status"` and the other rows are unchanged
- **AND** focus is on the button of the same row, not on `<body>`, and the list is not requested again

#### Scenario: web-course-students/R3-S7 An open lesson is closed after the backend answers
- **GIVEN** the lesson "At the market" is open for "Anna Smith" and the `DELETE` request is held, then answers 204
- **WHEN** the teacher presses "Close" on the row "At the market"
- **THEN** the request is `DELETE /api/teacher/courses/c1/students/s1/lessons/{lessonId}/access`; while it is held the button reads "Closing…", is disabled, has `aria-busy="true"` and keeps its width, and the row shows no badge
- **AND** after the 204 the badge "Closed" with the `lock` icon is shown, the button reads "Open" with the accessible name "Open lesson: At the market", the status "At the market is closed." is shown above the table with `role="status"`, and focus is on the button of the same row

#### Scenario: web-course-students/R3-S8 Only one request runs at a time and the next press replaces the status
- **GIVEN** a `PUT` for the row "Greetings" is held, and in a second run the status "Greetings is open." is shown
- **WHEN** in the first run the teacher presses "Open" on "Past simple" or "Close" on "At the market" and the held request then answers 204; in the second run the teacher presses a button of another row
- **THEN** in the first run the second press sends no request and changes nothing, the other buttons are not disabled, and after the 204 only the row "Greetings" has changed
- **AND** in the second run the earlier status is cleared when the press starts, and the answer shows only its own status, so the page never shows two statuses or a status with a failure banner

#### Scenario: web-course-students/R3-S9 The student is no longer assigned
- **GIVEN** the lessons request answers 404 `NOT_FOUND` (the student was unassigned, the course or the student does not exist, or the id is malformed such as `not-a-uuid`)
- **WHEN** the teacher opens the page, and in a second run presses "Open" on a row, the `PUT` answers 404 and the reload of the list answers 404
- **THEN** in every run the page shows the alert "This student is no longer assigned to this course." and the link "Go to the course" to `/teacher/courses/c1`, with no table and no "Open" or "Close" button
- **AND** in the second run the table is replaced and focus is on the `h1`; in a first-load run the `h1` has focus as on any new view
- **AND** the `h1` shows the student's name when it is known and "Lessons" otherwise, never another name

#### Scenario: web-course-students/R3-S10 A lesson that no longer exists
- **GIVEN** the lesson "Greetings" was deleted in another tab, so the `PUT` answers 404 `NOT_FOUND`, and the reload of the list answers 200 without it
- **WHEN** the teacher presses "Open" on the row "Greetings"
- **THEN** the page requests the list again, the row "Greetings" is gone, the other rows show the reloaded access, and the alert "This lesson no longer exists. The list has been updated." is shown above the table with no success status
- **AND** focus is on the button of the next row that took its place, else of the row before it, else on the `h1` when no lesson is left (the page then shows the text of R3-S5)
- **AND** in a second run where the reload answers 500 instead, the rows stay as they were, the alert shows the translated generic error, and focus is on the button that was pressed

#### Scenario: web-course-students/R3-S11 A failed press changes nothing
- **GIVEN** the `PUT` request for the row "Greetings" fails with status 500, and in a second run the `DELETE` for "At the market" fails with status 403 `CSRF_INVALID`
- **WHEN** the teacher presses "Open" on "Greetings", and in the second run "Close" on "At the market"
- **THEN** in each run the page shows the translated error as an alert banner above the table, the row keeps its badge and its button word, no success status is shown, and focus is on the button that was pressed
- **AND** the button is enabled again and a new press sends a new request; the next press clears the banner when it starts

#### Scenario: web-course-students/R3-S12 The phone back button leads to the course
- **GIVEN** the student's lessons page is open below 64rem, reached from the course page's link
- **WHEN** the teacher presses the back button of the title bar
- **THEN** the title bar shows the back button with the course title as its parent line, the address becomes `/teacher/courses/c1` and focus is on that page's `h1`
- **AND** at 64rem and wider the page has no back button and no link to the course besides the not-assigned, no-lessons states, and the rail item "Courses" is current

#### Scenario: web-course-students/R3-S13 The session ends during a request
- **GIVEN** a logged-in teacher on the student's lessons page, in one run with the lessons request answered with 401 and in a second run with the `PUT` of a row answered with 401
- **WHEN** the page loads or the teacher presses "Open"
- **THEN** in both runs the session-ended flow of web-auth R6 runs and the login page is shown

### Requirement: R4 The student's lessons page in Russian, on phones and by keyboard

With the UI language `ru` the page and its messages SHALL show Russian text that follows `design-code.md` "Copy and languages", in neutral tone. The page and the Students table's name links SHALL fit 360 CSS px in both languages and work at 200% zoom. Every control SHALL be a native element, reachable by keyboard in a meaningful order, with focus visible.

#### Scenario: web-course-students/R4-S1 The page reads in Russian
- **GIVEN** the UI language is `ru`, the course "Английский B1" and the student «Анна Иванова» with the lessons «Приветствия» (closed), «На рынке» (open) and «Прошедшее время» (closed), reached from the link on the course page
- **WHEN** the teacher opens the page, opens «Приветствия», closes «На рынке», and in other runs sees the load error, the empty course, the not-assigned state, the lesson-gone alert and a failed press
- **THEN** the `h1` reads «Уроки ученика: Анна Иванова» (without the name, «Уроки»), the table is named «Уроки курса» with the columns «Урок», «Доступ» and «Действия», the badge reads «Закрыт», the buttons read «Открыть» and «Закрыть» with the accessible names «Открыть урок: » and «Закрыть урок: » and the lesson title, and the busy labels read «Открытие…» and «Закрытие…»
- **AND** the statuses read «Урок открыт: Приветствия.» and «Урок закрыт: На рынке.», the load error «Не удалось загрузить уроки.» with «Повторить попытку», the empty text «В курсе пока нет уроков. Добавьте урок на странице курса.» with the link «К курсу», the not-assigned alert «Ученик больше не прикреплён к этому курсу.», and the gone alert «Этого урока больше нет. Список обновлён.»
- **AND** no text on the page is English

#### Scenario: web-course-students/R4-S2 The page fits a phone in both languages
- **GIVEN** the UI language is `en` in one run and `ru` in another, at 360 CSS px, with a student whose name is 60 Cyrillic letters without spaces and a lesson whose title is 60 Cyrillic letters without spaces, and the course page's Students table holding that student
- **WHEN** the teacher opens the course page, follows the student's name link, opens a lesson and closes it, and sees the load error, the empty state and the not-assigned state
- **THEN** in every case the page has no horizontal scroll, the long name wraps and is never truncated in the Students table, in the `h1`, in the title bar and in the status line, and the long lesson title wraps in its row and in the status and in the button's accessible name
- **AND** each row is a block: the title with its position number, the badge on its own line when shown, and the word button on its own line, and the button's busy label wraps instead of widening the page
- **AND** the last row is not hidden by the fixed tab bar

#### Scenario: web-course-students/R4-S3 Keyboard order and focus
- **GIVEN** the student's lessons page with three lessons, at 64rem and wider, and in a second run below 64rem
- **WHEN** the teacher tabs from the top of the page and presses Enter or Space on a row button
- **THEN** the order is the page controls of the app frame, then the row buttons from the first row to the last, then the tab bar below 64rem; each button shows the `:focus-visible` outline and is reached by Tab only once
- **AND** pressing Enter or Space on "Open" or "Close" starts one request, and after the answer focus is on the same row's button, so the teacher can press again with the keyboard
- **AND** after the link on the course page is activated by Enter, focus is on the `h1` of the new page

#### Scenario: web-course-students/R4-S4 The page works at 200% zoom
- **GIVEN** the student's lessons page with lessons, a status line and an error banner, at 200% browser zoom
- **WHEN** the teacher uses the page and the Students table's links
- **THEN** the page has no horizontal scroll and no control or text is clipped
