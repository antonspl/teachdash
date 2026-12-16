# web-content-structure Specification

## Purpose
The teacher's Courses page in the web client: listing the teacher's courses, creating a course and renaming it, in English and Russian, on desktop and phones, and by keyboard.

## Requirements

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

### Requirement: R2 Create a course

"Add course" SHALL open a dialog with Title, a required Language of instruction and an optional Target language, each select offering only languages that `GET /api/languages` lists with `content` true. The form SHALL run no title or language rules of its own and show the backend's field errors under their fields, `COURSE_LIMIT_REACHED` as a banner. On success the new course SHALL be the first row; a failure SHALL keep the dialog open with its values.

#### Scenario: web-content-structure/R2-S1 The dialog offers only content languages
- **GIVEN** `GET /api/languages` returns `en` and `ru` with `content` true and `de` with `content` false
- **WHEN** the teacher presses "Add course"
- **THEN** the dialog shows the fields Title, Language of instruction and Target language, the hint "The languages of a course cannot be changed later." under Target language (the description of both selects), and the buttons Cancel and "Create course" (without an icon), and focus is on Title
- **AND** the Language of instruction select has no language chosen and offers "English" and "Russian" and not "German"
- **AND** the Target language select shows "None" and offers "None", "English" and "Russian"

#### Scenario: web-content-structure/R2-S2 A course is created without a target language
- **GIVEN** the list holds one course, "English B1", and the backend answers `POST /api/teacher/courses` with 201 and a course titled "Reading club"
- **WHEN** the teacher enters "Reading club", chooses the language of instruction "English", leaves the target "None" and presses "Create course"
- **THEN** the request body has the title "Reading club", `instructionLanguage` `en` and `targetLanguage` `null`
- **AND** the dialog closes, "Reading club" is the first row above "English B1", the list is not requested again, and the status "Course “Reading club” added." is shown above the table
- **AND** focus is on the "Add course" button

#### Scenario: web-content-structure/R2-S3 A course is created with a target language
- **GIVEN** the backend answers the create request with 201
- **WHEN** the teacher enters "Russian for beginners", chooses the language of instruction "English" and the target language "Russian" and presses "Create course"
- **THEN** the request body has `instructionLanguage` `en` and `targetLanguage` `ru`, and the new row shows "English" with the muted line "Target language: Russian"

#### Scenario: web-content-structure/R2-S4 Missing fields are reported by the backend under their fields
- **GIVEN** the backend answers the create request with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "title", code: "REQUIRED"}, {field: "instructionLanguage", code: "REQUIRED"}]`
- **WHEN** the teacher presses "Create course" with the empty dialog
- **THEN** the request is sent, the message "Choose the language of the course." is shown under Language of instruction and the translated required message under Title, and both fields are marked invalid with their message as the description
- **AND** no form-level message is shown, focus is on Title, the topmost field with an error, and the dialog stays open

#### Scenario: web-content-structure/R2-S5 A title the teacher already uses
- **GIVEN** the backend answers the create request with status 409, code `TITLE_TAKEN` and `errors` `[{field: "title", code: "TITLE_TAKEN"}]`
- **WHEN** the teacher presses "Create course" with a title and a language
- **THEN** "You already have a course with this title. Choose a different title." is shown under Title, the field is marked invalid, focus is on Title, and the entered title and language stay
- **AND** no form-level message is shown

#### Scenario: web-content-structure/R2-S6 A language the backend rejects is shown on the language field
- **GIVEN** two runs: the backend answers the create request with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "instructionLanguage", code: "UNSUPPORTED_COURSE_LANGUAGE"}]`, and then `[{field: "targetLanguage", code: "UNSUPPORTED_COURSE_LANGUAGE"}]`
- **WHEN** the teacher presses "Create course" with a title and languages chosen
- **THEN** in each run "This language cannot be used for a course. Choose another one." is shown under the select the error names, that select is marked invalid, focus is on it, and no form-level message is shown
- **AND** the dialog stays open with the entered values

#### Scenario: web-content-structure/R2-S7 The course limit is shown as a banner
- **GIVEN** the list holds 20 courses and the backend answers the create request with status 409, code `COURSE_LIMIT_REACHED` and no `errors`
- **WHEN** the teacher opens the dialog, enters the title "Course 21", chooses the language of instruction "English" and presses "Create course"
- **THEN** the "Create course" button is enabled and a request is sent whatever the count of rows
- **AND** a danger banner "You have reached the course limit." with no number is shown in the dialog, no field is marked invalid, the dialog stays open with the entered values, and the list is unchanged

#### Scenario: web-content-structure/R2-S8 Another failure shows the generic banner
- **GIVEN** the backend answers the create request with status 500
- **WHEN** the teacher presses "Create course" with a title and a language
- **THEN** the translated generic error banner is shown in the dialog, the dialog stays open with the entered values, and no field is marked invalid

#### Scenario: web-content-structure/R2-S9 The dialog is locked while the request runs
- **GIVEN** the create request is held
- **WHEN** the teacher presses "Create course"
- **THEN** the submit button is disabled, reads "Creating…", has `aria-busy="true"` and keeps its width, and Cancel and the dialog's close control are disabled
- **AND** pressing Escape does not close the dialog

#### Scenario: web-content-structure/R2-S10 The language list fails to load
- **GIVEN** `GET /api/languages` fails with a server error
- **WHEN** the teacher opens the dialog
- **THEN** both language selects share one load: the request is sent once, one translated message "The list of languages could not be loaded." with one "Try again" button is shown for both selects, and Title stays usable
- **AND** after the backend recovers, pressing "Try again" sends one request and fills both selects with the content languages

#### Scenario: web-content-structure/R2-S11 Cancel and Escape close the dialog without a request
- **GIVEN** the dialog is open with a title typed
- **WHEN** the teacher presses Cancel, and in a second run presses Escape
- **THEN** in both runs the dialog closes, no create request is sent, the list is unchanged, and focus is on the "Add course" button
- **AND** reopening the dialog shows empty fields

#### Scenario: web-content-structure/R2-S12 A title in another case is a duplicate, against the real backend
- **GIVEN** the local stack is running, a logged-in teacher and a course titled "English B1"
- **WHEN** the teacher creates a course titled "english b1" with the language "English"
- **THEN** the translated "title taken" message is shown under Title and focus is on Title
- **AND** after the teacher changes the title to "English B2" and presses "Create course", the course appears as the first row

#### Scenario: web-content-structure/R2-S13 A field error the form cannot place shows the form-level banner
- **GIVEN** the backend answers the create request with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "title", code: "SOMETHING_NEW"}]`, and in a second run `[{field: "color", code: "REQUIRED"}]`
- **WHEN** the teacher presses "Create course" with a title and a language of instruction
- **THEN** in both runs the translated form-level error banner is shown in the dialog, no field is marked invalid and shows a backend message, and the dialog stays open with the entered values

### Requirement: R3 Rename a course

A row's "Rename" action SHALL open a dialog with one Title field holding the current title and no language field, and send `PATCH /api/teacher/courses/{id}` with the title only, with no title rules of its own. On success the row SHALL change in place, list order unchanged. Errors SHALL follow R2, and the dialog SHALL be locked while the request runs.

#### Scenario: web-content-structure/R3-S1 The rename dialog starts with the current title
- **GIVEN** the list holds "English B1" and "Reading club"
- **WHEN** the teacher presses the "Rename" button of "English B1"
- **THEN** a dialog titled "Rename course" opens with one Title field holding "English B1", no language field, and the buttons Cancel and "Rename", and focus is on the Title field

#### Scenario: web-content-structure/R3-S2 A renamed course changes in place
- **GIVEN** the list holds "Reading club" first and "English B1" second, and the backend answers `PATCH /api/teacher/courses/{id}` for "English B1" with 200 and the title "English B2"
- **WHEN** the teacher renames "English B1" to "English B2"
- **THEN** the request body holds only `title` "English B2"
- **AND** the dialog closes, "English B2" is still the second row and the list is not requested again, and the status "Course renamed to “English B2”." is shown above the table
- **AND** focus is on the "Rename" button of that row

#### Scenario: web-content-structure/R3-S3 A title the teacher already uses
- **GIVEN** the backend answers the rename request with status 409, code `TITLE_TAKEN` and `errors` `[{field: "title", code: "TITLE_TAKEN"}]`
- **WHEN** the teacher presses "Rename" with another course's title
- **THEN** the translated "title taken" message is shown under Title, the field is marked invalid, focus is on it, and the entered title stays
- **AND** the row in the list keeps its old title and the dialog stays open

#### Scenario: web-content-structure/R3-S4 A rename in the same title with another case, against the real backend
- **GIVEN** the local stack is running, a logged-in teacher and a course titled "English B1"
- **WHEN** the teacher renames it to "english b1", and then renames it again to "English B1" unchanged
- **THEN** both renames succeed, the row shows the new title each time, and no error is shown

#### Scenario: web-content-structure/R3-S5 Rename failures and the busy state
- **GIVEN** the rename request is held, and in a second run it fails with status 500
- **WHEN** the teacher presses "Rename"
- **THEN** while held, the submit button is disabled, reads "Renaming…" and has `aria-busy="true"`, and Cancel, the close control and Escape do nothing
- **AND** in the second run the generic error banner is shown in the dialog, the dialog stays open with the entered title, and no field is marked invalid

#### Scenario: web-content-structure/R3-S6 The status is replaced by the next action
- **GIVEN** the status "Course “Reading club” added." is shown after a create
- **WHEN** the teacher renames a course successfully
- **THEN** the status above the table reads only "Course renamed to “…”." and the earlier one is gone
- **AND** when the teacher opens the create dialog or reloads the page, no status from an earlier action is shown

### Requirement: R4 Courses in Russian, on phones and by keyboard

With the UI language `ru` the Courses page and its dialogs SHALL show Russian text that follows `design-code.md` "Copy and languages". The page and the dialogs SHALL fit 360 CSS px in both languages and follow the design code on phones as on desktop. The dialogs SHALL be native `<dialog>` elements, reachable and closable by keyboard, returning focus to their opener.

#### Scenario: web-content-structure/R4-S1 The page and dialogs read in Russian
- **GIVEN** the UI language is `ru` and the backend returns a course
- **WHEN** the teacher opens `/teacher`, the create dialog, a create that fails with `TITLE_TAKEN` and the rename dialog, then a successful create and a successful rename
- **THEN** the rail item and the h1 read «Курсы», the header button «Добавить курс», the table named «Курсы» with columns «Название», «Язык» and «Действия», and the row action «Переименовать» with the accessible name «Переименовать: » and the title
- **AND** the dialogs read «Новый курс» and «Переименовать курс», with the fields «Название», «Язык обучения» and «Изучаемый язык» (default «Нет») and the hint «Языки курса нельзя изменить после создания.» under «Изучаемый язык»
- **AND** the status messages read «Курс «…» добавлен.» and «Курс переименован: «…».», and the buttons read «Отмена», «Создать курс» and «Переименовать»
- **AND** no text is English, and the limit banner reads «Достигнут предел числа курсов.»

#### Scenario: web-content-structure/R4-S2 Dialogs and list fit a phone in both languages
- **GIVEN** the UI language is `en` in one run and `ru` in another, at 360 CSS px, with the keyboard closed and with a long Cyrillic title
- **WHEN** the teacher opens the create dialog with a field error and the limit banner, then the rename dialog with the `TITLE_TAKEN` error
- **THEN** in every case the page has no horizontal scroll, the dialog fits the screen and scrolls inside itself when it is taller than the viewport, the buttons are stacked with Cancel above the primary, and no text is truncated

#### Scenario: web-content-structure/R4-S3 Keyboard order, Escape and focus return
- **GIVEN** a teacher on `/teacher` with two courses, at 64rem and wider, and in a second run below 64rem
- **WHEN** the teacher tabs from the top of the page, opens each dialog with Enter and closes it with Escape
- **THEN** the order is the skip link, the rail item and then "Add course" at 64rem and wider, or "Add course" and then the tab bar's items below 64rem, with each row's title link followed by its "Rename" button between "Add course" and the tab bar
- **AND** focus does not leave an open dialog by Tab, and after Escape it returns to "Add course" or to the row's "Rename" button that opened it

### Requirement: R5 Open a course and list its lessons

The page `/teacher/courses/{courseId}` SHALL list the course's lessons from `GET /api/teacher/courses/{courseId}/lessons` in a named table (Title, Actions) in position order under the `h1` with the course title. "Add lesson" SHALL show only once the list has loaded; a 404 on either request SHALL give the not-found state. It SHALL show loading, empty and load-failed states and fit a phone. The rail item "Courses" SHALL stay current; below 64rem a back button SHALL lead to `/teacher`.

#### Scenario: web-content-structure/R5-S1 A course title opens the course page
- **GIVEN** a logged-in teacher on `/teacher` with the course "English B1" (id `c1`), at 64rem and wider
- **WHEN** the teacher activates the title link "English B1"
- **THEN** the address is `/teacher/courses/c1`, the one `h1` reads "English B1" and has focus, and the primary "Add lesson" button is in the page header
- **AND** the rail item "Courses" has `aria-current="page"`, and no other page chrome is added

#### Scenario: web-content-structure/R5-S2 Each lesson is shown in order with its position and actions
- **GIVEN** the backend returns, by position, the lessons "Greetings" (position 1), "At the market" (2) and "Past simple" (3) for the course "English B1"
- **WHEN** the teacher opens `/teacher/courses/c1` at 64rem and wider
- **THEN** there is a table named "Lessons" with the column headers Title and Actions, and the rows are in the order returned
- **AND** each row shows its position number in muted text before the title, and the title is a link named by the lesson title to `/teacher/courses/c1/lessons/{lessonId}` that passes the lesson and course titles in the router state
- **AND** each row has, in this order, the word buttons "Rename", "Up", "Down" and "Delete", whose accessible names are "Rename: ", "Up: ", "Down: " and "Delete: " followed by the lesson title
- **AND** the position numbers are not part of the buttons' names and the page shows no lesson count beside the title

#### Scenario: web-content-structure/R5-S3 The title is shown at once on a deep link
- **GIVEN** the course request and the lesson request are held
- **WHEN** the teacher opens `/teacher/courses/c1` by typing the address, and in a second run opens it from the title link "English B1"
- **THEN** while held, the `h1` reads "Course" in the first run and "English B1" in the second, and "Loading…" is the only body text under the header, which holds no "Add lesson" button yet
- **AND** once `GET /api/teacher/courses/c1` answers, the `h1` reads the course title in both runs

#### Scenario: web-content-structure/R5-S4 A course without lessons
- **GIVEN** the backend returns an empty lesson list
- **WHEN** the teacher opens the course page
- **THEN** the header shows the `h1` and "Add lesson", and the body shows the text "No lessons yet. Use the button above to add the first one." (Russian «Уроков пока нет. Добавьте первый урок кнопкой выше.») with no table and no second "Add lesson" button

#### Scenario: web-content-structure/R5-S5 A failed load can be retried
- **GIVEN** the lesson request fails with a server error, and in a second run the course request fails with a server error and the lesson request succeeds
- **WHEN** the teacher opens the course page, by the title link "English B1" in one check of each run and by typing the address in another
- **THEN** in the first run the `h1` reads the course title
- **AND** in the second run the `h1` reads "English B1" when opened by the link and "Course" when typed
- **AND** in both runs an alert "The lessons could not be loaded." with a separate secondary "Try again" button is shown under the header, and there is no "Add lesson" button and no table
- **AND** after the backend recovers, pressing "Try again" loads the course and the lessons, shows the table and the "Add lesson" button

#### Scenario: web-content-structure/R5-S6 An unknown or foreign course is not found
- **GIVEN** the backend answers `GET /api/teacher/courses/{id}` and the lesson request with 404 `NOT_FOUND` for the id of another teacher's course, in a second run for the id `not-a-uuid`, in a third run only the course request with 404 and the lesson request with 200, and in a fourth run only the lesson request with 404 and the course request with 200
- **WHEN** the teacher opens `/teacher/courses/` followed by that id
- **THEN** in every run the `h1` reads "Course", the page shows the message "This course could not be found. Go back to your courses and pick another one." and a link "Go to courses" to `/teacher`, and shows no "Add lesson" button, no table and no data of the course, even when the other request succeeded
- **AND** the runs look the same and pressing the link opens `/teacher` and focuses its `h1`

#### Scenario: web-content-structure/R5-S7 The session ends during a request
- **GIVEN** a logged-in teacher
- **WHEN** the course request, the lesson list request, a create, rename, move or delete request is answered with 401, one per run
- **THEN** in every run the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-structure/R5-S8 The rail stays on Courses and the phone has a way back
- **GIVEN** a logged-in teacher on the course page, in a run at 64rem and wider and in a run at 360 CSS px
- **WHEN** the page is shown, and in the phone run the teacher activates the back button
- **THEN** at 64rem and wider the rail item "Courses" has `aria-current="page"` and there is no back button
- **AND** at 360 px the title bar shows a back button named "Back: Courses", the muted parent line "Courses" and the `h1` with the course title, and the fixed tab bar's "Courses" item has `aria-current="page"`
- **AND** the back button opens `/teacher`, whose `h1` "Courses" takes focus

#### Scenario: web-content-structure/R5-S9 The page fits a 360 px screen
- **GIVEN** a course with a 200-letter Cyrillic lesson title without spaces and a lesson with a short title, and the UI language is `en` in one run and `ru` in another
- **WHEN** the teacher opens the course page at 360 CSS px
- **THEN** the page has no horizontal scroll, the long title wraps and is never truncated, and each row's four word buttons are on their own line below the number and the title, wrapping to a second line when they do not fit
- **AND** "Add lesson" sits under the title bar and the last row is not hidden by the fixed tab bar
- **AND** the position number sits beside the first line of the title and a wrapped title continues under the title, not under the number

### Requirement: R6 Create and rename lessons

"Add lesson" SHALL open a dialog with one Title field and send `POST`; "Rename" SHALL do the same with `PATCH`. The forms SHALL run no title rules, show backend errors under Title and `LESSON_LIMIT_REACHED` as a banner, stay open on failure and lock while a request runs. A created lesson goes where its 201 `position` says. A 404 on rename SHALL show the gone message and reload; a create answered with 404 SHALL show the course not-found state.

#### Scenario: web-content-structure/R6-S1 The create dialog starts empty
- **GIVEN** a course page with lessons
- **WHEN** the teacher presses "Add lesson"
- **THEN** a dialog titled "Add a lesson" opens with one empty Title field and the buttons Cancel and "Create lesson" (without an icon), and focus is on Title

#### Scenario: web-content-structure/R6-S2 A lesson is created and appears last
- **GIVEN** the list holds "Greetings" and "At the market", and the backend answers `POST /api/teacher/courses/c1/lessons` with 201 and the lesson "Past simple" at position 3
- **WHEN** the teacher enters "Past simple" and presses "Create lesson"
- **THEN** the request body holds only `title` "Past simple"
- **AND** the dialog closes, "Past simple" is the last row, placed by the `position` 3 the response returned, with the position number 3, and the status "Lesson “Past simple” added." is shown above the table
- **AND** focus is on the "Add lesson" button

#### Scenario: web-content-structure/R6-S3 The first lesson replaces the empty state
- **GIVEN** the course has no lessons and the backend answers the create request with 201
- **WHEN** the teacher creates the lesson "Greetings"
- **THEN** the empty text is gone, the table shows "Greetings" with the position number 1, and the status "Lesson “Greetings” added." is shown

#### Scenario: web-content-structure/R6-S4 Title errors are shown by the backend's codes under Title
- **GIVEN** the backend answers the create request with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "title", code: "REQUIRED"}]`, and in other runs the code `TOO_LONG` and the code `INVALID_FORMAT`
- **WHEN** the teacher presses "Create lesson" with an empty field in the first run, and with a title in the others
- **THEN** the request is sent in every run, the translated message of the code is shown under Title, the field is marked invalid with the message as its description, and focus is on Title
- **AND** no form-level message is shown, the entered title stays and the dialog stays open

#### Scenario: web-content-structure/R6-S5 A lesson title may repeat, against the real backend
- **GIVEN** the local stack is running, a logged-in teacher and a course with a lesson titled "Greetings"
- **WHEN** the teacher creates another lesson titled "Greetings"
- **THEN** the dialog closes and the list shows two rows titled "Greetings", and no "title taken" message exists in the page's text

#### Scenario: web-content-structure/R6-S6 The lesson limit is shown as a banner
- **GIVEN** the backend answers the create request with status 409, code `LESSON_LIMIT_REACHED` and no `errors`
- **WHEN** the teacher enters "Lesson 101" and presses "Create lesson"
- **THEN** the "Create lesson" button was enabled and a request was sent whatever the count of rows
- **AND** a danger banner "You have reached the lesson limit." with no number is shown in the dialog, the Title field is not marked invalid, the entered title stays, the dialog stays open and the list is unchanged

#### Scenario: web-content-structure/R6-S7 Another failure shows the generic banner
- **GIVEN** the backend answers the create request with status 500, and in a second run with status 400 and `errors` `[{field: "title", code: "SOMETHING_NEW"}]`
- **WHEN** the teacher presses "Create lesson" with a title
- **THEN** in both runs the translated generic error banner is shown in the dialog, the dialog stays open with the entered title, and no field is marked invalid and shows a backend message

#### Scenario: web-content-structure/R6-S8 The dialog is locked while the request runs
- **GIVEN** the create request is held
- **WHEN** the teacher presses "Create lesson"
- **THEN** the submit button is disabled, reads "Creating…", has `aria-busy="true"` and keeps its width, and Cancel and the dialog's close control are disabled
- **AND** pressing Escape does not close the dialog

#### Scenario: web-content-structure/R6-S9 Cancel and Escape close the dialog without a request
- **GIVEN** the create dialog is open with a title typed
- **WHEN** the teacher presses Cancel, and in a second run presses Escape
- **THEN** in both runs the dialog closes, no request is sent, the list is unchanged, and focus is on the "Add lesson" button
- **AND** reopening the dialog shows an empty field

#### Scenario: web-content-structure/R6-S10 The rename dialog starts with the current title
- **GIVEN** the list holds "Greetings" and "At the market"
- **WHEN** the teacher presses the "Rename" button of "Greetings"
- **THEN** a dialog titled "Rename lesson" opens with one Title field holding "Greetings", the buttons Cancel and "Rename", and focus on the Title field

#### Scenario: web-content-structure/R6-S11 A renamed lesson changes in place
- **GIVEN** the list holds "Greetings" first and "At the market" second, and the backend answers `PATCH /api/teacher/courses/c1/lessons/{id}` for "At the market" with 200 and the title "At the shop"
- **WHEN** the teacher renames "At the market" to "At the shop"
- **THEN** the request body holds only `title` "At the shop"
- **AND** the dialog closes, "At the shop" is still the second row with the position number 2, and the status "Lesson renamed to “At the shop”." is shown above the table
- **AND** focus is on the "Rename" button of that row

#### Scenario: web-content-structure/R6-S12 Rename errors and the busy state follow the create dialog
- **GIVEN** the rename request answers with 400 `VALIDATION_FAILED` and `errors` `[{field: "title", code: "TOO_LONG"}]`, in a second run with status 500, and in a third run it is held
- **WHEN** the teacher presses "Rename"
- **THEN** in the first run the translated message is shown under Title, the field is marked invalid, focus is on it, the entered title stays and the row keeps its old title
- **AND** in the second run the generic error banner is shown in the dialog with the entered title kept
- **AND** in the third run, while held, the submit button is disabled, reads "Renaming…" and has `aria-busy="true"`, and Cancel, the close control and Escape do nothing

#### Scenario: web-content-structure/R6-S13 A lesson that no longer exists
- **GIVEN** the backend answers the rename request with status 404 and code `NOT_FOUND`
- **WHEN** the teacher presses "Rename"
- **THEN** the dialog closes, the list is requested again and no longer holds that lesson, and the message "This lesson no longer exists. The list has been updated." is shown above the table as an alert
- **AND** focus is on the "Rename" button of the next lesson, else the previous one, else on the "Add lesson" button
- **AND** when the create request is answered with 404 `NOT_FOUND` instead (the course was deleted elsewhere), the dialog closes and the page shows the course not-found state of R5-S6, not the lesson-gone message, and focus moves to the not-found state's h1

#### Scenario: web-content-structure/R6-S14 The status is replaced by the next action
- **GIVEN** the status "Lesson “Past simple” added." is shown after a create
- **WHEN** the teacher renames a lesson successfully
- **THEN** the status above the table reads only "Lesson renamed to “…”." and the earlier one is gone
- **AND** when the teacher opens a dialog or reloads the page, no status from an earlier action is shown

#### Scenario: web-content-structure/R6-S15 "Add lesson" is offered only once the list has loaded
- **GIVEN** the lesson request is held, and in a second run it fails with a server error
- **WHEN** the teacher opens the course page
- **THEN** in both runs the header holds the `h1` and no "Add lesson" button, so no lesson can be created into a list that was not loaded
- **AND** once the list is loaded, by the answer in the first run or by "Try again" in the second, "Add lesson" appears in the header

### Requirement: R7 Move and delete lessons

"Up" and "Down" SHALL move a lesson one position with `PATCH` on its `/position`, then reload the list while the rows stay on screen. Until the reload answers, other row actions and "Add lesson" SHALL be ignored. "Up" SHALL be disabled on the first row and "Down" on the last. "Delete" SHALL open a confirmation dialog with the safe choice first and send `DELETE` only on confirmation. Focus SHALL never fall to `<body>` after an action.

#### Scenario: web-content-structure/R7-S1 The first row cannot move up and the last cannot move down
- **GIVEN** a course with three lessons, in a second run with one lesson
- **WHEN** the teacher opens the course page
- **THEN** with three lessons the first row's "Up" and the last row's "Down" are disabled and the other move buttons are enabled
- **AND** with one lesson both "Up" and "Down" are disabled
- **AND** a disabled button is skipped by Tab and shown at reduced opacity

#### Scenario: web-content-structure/R7-S2 A lesson moves down by one position
- **GIVEN** the list holds "Greetings" (1), "At the market" (2) and "Past simple" (3), and the backend answers the position request with 200
- **WHEN** the teacher presses "Down" on "At the market"
- **THEN** the request body is `{"position": 3}`, the list is requested again and shows "Greetings", "Past simple", "At the market" with the position numbers 1, 2, 3
- **AND** the status "“At the market” moved to position 3 of 3." is shown above the table with `role="status"`
- **AND** focus is on the "Down" button of the moved lesson, or on its "Up" button when "Down" is now disabled

#### Scenario: web-content-structure/R7-S3 A lesson moves up and focus follows the enabled button
- **GIVEN** the list holds "Greetings" (1) and "At the market" (2)
- **WHEN** the teacher presses "Up" on "At the market"
- **THEN** the request body is `{"position": 1}` and the list shows "At the market" first, and its "Up" button is now disabled
- **AND** the status "“At the market” moved to position 1 of 2." is shown, and focus is on that row's "Down" button, not on `<body>`

#### Scenario: web-content-structure/R7-S4 Repeated presses while a move runs are ignored
- **GIVEN** the position request is held
- **WHEN** the teacher presses "Down" on a row and then presses it or any other move button again, and activates "Rename" or "Delete" of any row and "Add lesson"
- **THEN** only one position request is sent, and the buttons are not disabled while the request runs
- **AND** no dialog opens while the move runs and no other request is sent
- **AND** after the position answer the list is requested again, and presses on any row action or "Add lesson" are still ignored until that reload answers, whether it succeeds or fails
- **AND** after the reload answers the list and the status are updated once, focus is set as the move rules say, and row actions work again

#### Scenario: web-content-structure/R7-S5 A failed move shows an alert and reloads the list
- **GIVEN** the backend answers the position request with status 500, and in a second run with 404 `NOT_FOUND`
- **WHEN** the teacher presses "Down" on a row
- **THEN** in the first run the translated generic error is shown above the table as an alert, the list is requested again, and focus stays on the pressed button
- **AND** in the second run the message "This lesson no longer exists. The list has been updated." is shown as an alert, the reloaded list no longer holds that lesson, and focus is on the "Rename" button of the next lesson, else the previous one, else on "Add lesson"

#### Scenario: web-content-structure/R7-S6 The delete dialog asks first and puts the safe choice first
- **GIVEN** the list holds "Past simple"
- **WHEN** the teacher presses the "Delete" button of "Past simple"
- **THEN** a dialog titled "Delete “Past simple”?" opens with the text "The lesson and everything in it are deleted. This cannot be undone." and the buttons "Keep lesson" (secondary) and then "Delete lesson" (danger), and focus is on "Keep lesson"
- **AND** no `DELETE` is sent, and on a screen below 64rem the buttons are stacked with "Keep lesson" first

#### Scenario: web-content-structure/R7-S7 Keeping the lesson closes the dialog without a request
- **GIVEN** the delete dialog is open
- **WHEN** the teacher presses "Keep lesson", and in a second run presses Escape
- **THEN** in both runs the dialog closes, no `DELETE` is sent, the list is unchanged, and focus is on the "Delete" button that opened it

#### Scenario: web-content-structure/R7-S8 A deleted lesson is removed and focus moves on
- **GIVEN** the list holds "Greetings" (1), "At the market" (2) and "Past simple" (3), and the backend answers the delete request with 204
- **WHEN** the teacher deletes "At the market"
- **THEN** the delete request is `DELETE /api/teacher/courses/c1/lessons/{id}`, the dialog closes, the row "At the market" is removed at once, "Greetings" (1) and "Past simple" (2) are shown with the status "Lesson “At the market” deleted.", and the list is then requested again and shows the same rows
- **AND** focus is on the "Rename" button of "Past simple", the lesson that took its place
- **AND** after deleting the last row, focus is on the "Rename" button of the lesson before it, and after deleting the only lesson, focus is on the "Add lesson" button and the empty text is shown

#### Scenario: web-content-structure/R7-S9 The delete dialog is locked while the request runs and failures stay in it
- **GIVEN** the delete request is held, and in a second run it fails with status 500
- **WHEN** the teacher presses "Delete lesson"
- **THEN** while held, "Delete lesson" is disabled, reads "Deleting…", has `aria-busy="true"` and keeps its width, "Keep lesson" and the close control are disabled and Escape does nothing
- **AND** in the second run the generic error banner is shown in the dialog, the dialog stays open, the list is unchanged and no status is shown above the table

#### Scenario: web-content-structure/R7-S10 A lesson that is already gone
- **GIVEN** the backend answers the delete request with status 404 and code `NOT_FOUND`
- **WHEN** the teacher confirms the deletion
- **THEN** the dialog closes, the row is gone after the list is requested again, and the message "This lesson no longer exists. The list has been updated." is shown above the table as an alert
- **AND** focus is on the "Rename" button of the next lesson, else the previous one, else "Add lesson"

#### Scenario: web-content-structure/R7-S11 A failed reload keeps the rows and focus
- **GIVEN** the list holds "Greetings" (1), "At the market" (2) and "Past simple" (3), the move or delete request is answered with success, and the following list request fails with status 500
- **WHEN** the teacher presses "Down" on "At the market", and in a second run deletes "At the market"
- **THEN** in the move run the rows that were on screen stay in place; in the delete run the deleted row is already removed and the remaining rows stay, with the status "Lesson “At the market” deleted." shown at once, replaced by the alert below when the reload fails; in both runs the table is not replaced by "Loading…", and an alert "The lessons could not be loaded." with a "Try again" button is shown above the table
- **AND** after the move focus is on the pressed row's "Down" button, or on its "Up" button when "Down" is disabled
- **AND** after the delete focus is on the "Rename" button of the lesson that was next, else the previous one, else "Add lesson", chosen on the local list, and never on `<body>`
- **AND** pressing "Try again" loads the list and replaces the rows

### Requirement: R8 The course page in Russian, on phones and by keyboard

With the UI language `ru` the course page, its dialogs and its messages SHALL show Russian text that follows `design-code.md` "Copy and languages". The page and the dialogs SHALL fit 360 CSS px in both languages. The dialogs SHALL be native `<dialog>` elements, reachable and closable by keyboard, returning focus to their opener, and every control SHALL be reachable by keyboard in a meaningful order.

#### Scenario: web-content-structure/R8-S1 The page and dialogs read in Russian
- **GIVEN** the UI language is `ru` and a course "Английский B1" with the lessons "Приветствия" and "На рынке"
- **WHEN** the teacher opens the course page, the create dialog, a create that fails with the title code `REQUIRED`, the rename dialog, a move, a delete and a create that fails with `LESSON_LIMIT_REACHED`
- **THEN** the h1 reads the course title, the header button «Добавить урок», the table is named «Уроки» with the columns «Название» and «Действия», and the row buttons read «Переименовать», «Вверх», «Вниз» and «Удалить» with the accessible names «Переименовать: », «Вверх: », «Вниз: » and «Удалить: » and the lesson title
- **AND** the dialogs read «Новый урок», «Переименовать урок» and «Удалить «…»?» with the text «Урок и всё его содержимое будут удалены. Это действие нельзя отменить.», the field «Название», and the buttons «Отмена», «Создать урок», «Переименовать», «Оставить урок» and «Удалить урок»
- **AND** the statuses read «Урок «…» добавлен.», «Урок переименован: «…».», «Урок «…» удалён.» and «Урок «…» перемещён на позицию 2 из 2.», the gone message «Этого урока больше нет. Список обновлён.» and the limit banner «Достигнут предел числа уроков.»
- **AND** the empty text reads «Уроков пока нет. Добавьте первый урок кнопкой выше.», the not-found text «Курс не найден. Вернитесь к списку курсов и выберите другой.» with the link «К списку курсов», and the back button's parent line reads «Курсы»
- **AND** no text is English

#### Scenario: web-content-structure/R8-S2 Dialogs and list fit a phone in both languages
- **GIVEN** the UI language is `en` in one run and `ru` in another, at 360 CSS px, with a long Cyrillic lesson title
- **WHEN** the teacher opens the course page, the create dialog with a field error and the limit banner, the rename dialog and the delete dialog
- **THEN** in every case the page has no horizontal scroll, the dialog fits the screen and scrolls inside itself when it is taller than the viewport, no text is truncated, and the dialog buttons are stacked with the safe choice or Cancel above the primary or danger button
- **AND** the four Russian row buttons wrap to a second line rather than overflow

#### Scenario: web-content-structure/R8-S3 Keyboard order, Escape and focus return
- **GIVEN** a teacher on the course page with two lessons, at 64rem and wider, and in a second run below 64rem
- **WHEN** the teacher tabs from the top of the page, opens each dialog with Enter and closes it with Escape
- **THEN** the order is the skip link, the rail item and then "Add lesson" at 64rem and wider, or the title bar's back button, "Add lesson" and the tab bar's items below 64rem
- **AND** each row's title link comes first, then its buttons in the visual order "Rename", "Up", "Down", "Delete", between "Add lesson" and the tab bar, with a disabled button skipped
- **AND** focus does not leave an open dialog by Tab, and after Escape it returns to "Add lesson" or to the row button that opened it

#### Scenario: web-content-structure/R8-S4 The page works at 200% zoom
- **GIVEN** a course page with lessons, at 200% browser zoom
- **WHEN** the teacher uses the page and opens each dialog
- **THEN** the page has no horizontal scroll and no control or text is clipped

### Requirement: R9 The lesson page and the lesson tree

The page `/teacher/courses/{courseId}/lessons/{lessonId}` SHALL list the lesson's parts in position order under the `h1` beside the tree. A missing lesson or a 404 SHALL give the not-found state. It SHALL show loading, empty and load-failed states and "Add part" once loaded. The tree SHALL be in place from 80rem, a drawer from 64rem and absent below it, with a back button to the course. The rail item "Courses" SHALL stay current. A part head SHALL show its count and actions by the reveal rule.

#### Scenario: web-content-structure/R9-S1 A lesson title opens the lesson page
- **GIVEN** a logged-in teacher on `/teacher/courses/c1` with the lesson "Greetings" (id `l1`), at 64rem and wider
- **WHEN** the teacher activates the title link "Greetings"
- **THEN** the address is `/teacher/courses/c1/lessons/l1`, the one `h1` reads "Greetings" and has focus
- **AND** the rail item "Courses" has `aria-current="page"` and there is no back button

#### Scenario: web-content-structure/R9-S2 Each part is shown in order with its actions
- **GIVEN** the backend returns, by position, the parts "Vocabulary" (1), "Dialogues" (2) and "Quiz" (3) for the lesson "Greetings", and the items request of each part answers an empty list
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** a list named "Parts" shows the parts in the order returned, each as a heading of level 2 with the part title and the word button "Delete" at the right on the first line, and the word buttons "Rename", "Up" and "Down" on a second line
- **AND** the accessible names of the buttons are "Rename: ", "Up: ", "Down: " and "Delete: " followed by the part title, and every part shows all four buttons at once because every part is empty (R9-S18)
- **AND** each head shows the count "0 items" beside the title and no badge, each part shows the text "No items yet. Use the button below to add the first one." and then its "Add item" button, and "Add part" is the last element after the last part

#### Scenario: web-content-structure/R9-S3 The title is shown at once and on a deep link
- **GIVEN** the course request, the lessons request and the parts request are held
- **WHEN** the teacher opens the lesson page from the title link "Greetings", and in a second run opens `/teacher/courses/c1/lessons/l1` by typing the address
- **THEN** while held, the `h1` reads "Greetings" in the first run and "Lesson" in the second, and "Loading…" is the only text in the outline, which shows no "Add part" button
- **AND** once the lesson list answers, the `h1` reads the lesson title in both runs

#### Scenario: web-content-structure/R9-S4 A lesson without parts
- **GIVEN** the backend returns an empty part list
- **WHEN** the teacher opens the lesson page
- **THEN** the outline shows the text "No parts yet. Use the button below to add the first one." (Russian «Частей пока нет. Добавьте первую часть кнопкой ниже.") and then the quiet button "Add part", with no list and no second "Add part" button
- **AND** the tree shows one muted row "No parts yet." under the current lesson

#### Scenario: web-content-structure/R9-S5 A failed load can be retried
- **GIVEN** the parts request fails with a server error, in a second run the lessons request fails with a server error, and in a third run only the course request fails with a server error
- **WHEN** the teacher opens the lesson page, by the title link in one check of each run and by typing the address in another
- **THEN** in the first run the `h1` reads the lesson title and an alert "The parts could not be loaded." with a separate secondary "Try again" button is shown in the outline, with no "Add part" button and no list, and the tree keeps the course name and its controls
- **AND** in the second run the `h1` reads the link state title when opened by the link and "Lesson" when typed, and the same alert with "Try again" is shown in the outline, with no list and no "Add part" button, and the tree shows only the course name and "Hide"
- **AND** in the third run the page is not an error page: the `h1` reads the lesson title, the parts and "Add part" are shown, the tree lists the lessons, and the tree's course name and, at 360 px, the parent line read "Course" in place of the course name
- **AND** after the backend recovers, pressing "Try again" loads the lessons and the parts, shows the list and "Add part", and focus stays on the `h1`, or on "Add part" when focus was on "Try again"

#### Scenario: web-content-structure/R9-S6 An unknown or foreign lesson is not found
- **GIVEN** the backend answers the parts request with 404 `NOT_FOUND` for the lesson of another teacher, in a second run the id `not-a-uuid`, in a third run an id missing from a lesson list that loaded, and in a fourth run the course request and the lessons request with 404
- **WHEN** the teacher opens `/teacher/courses/c1/lessons/` followed by that id
- **THEN** in every run the `h1` reads "Lesson", the page shows the message "This lesson could not be found. Go back to the course and pick another lesson." and a link "Go to the course" to `/teacher/courses/c1`, and shows no tree, no "Add part" button and no part list
- **AND** the runs look the same and pressing the link opens the course page and focuses its `h1`

#### Scenario: web-content-structure/R9-S7 The session ends during a request
- **GIVEN** a logged-in teacher
- **WHEN** the lessons request, the parts request, the list request after a move or delete, or a create, rename, move or delete request of a part is answered with 401, one per run
- **THEN** in every run the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-structure/R9-S8 The tree at 80rem and wider lists the lessons and expands them
- **GIVEN** the course "English B1" has the lessons "Greetings" (current), "At the market" and "Past simple", and the parts of "Greetings" are loaded
- **WHEN** the teacher opens the lesson page at 80rem and wider, and then presses the chevron of "At the market"
- **THEN** the tree shows the muted label "Course" over the course name, the button "Hide" with the sidebar icon on its own line above them, and the lessons in position order, each with a chevron button that has `aria-expanded` and `aria-controls`, and the accessible name "Show parts: " followed by the lesson title
- **AND** "Greetings" is expanded, shown as the current lesson with `aria-current="page"`, with its parts listed under it
- **AND** pressing the chevron of "At the market" requests its parts, shows "Loading…" with `aria-busy="true"` under it until they answer, then lists them, and sets `aria-expanded="true"`; pressing it again collapses it
- **AND** the lesson rows show no count (the tree's "Add lesson" button below the lessons is R20)

#### Scenario: web-content-structure/R9-S9 The tree shows loading and error states per lesson
- **GIVEN** the parts request of "At the market" is held, in a second run fails with a server error, and in a third run the lesson has no parts
- **WHEN** the teacher expands "At the market" in the tree
- **THEN** in the first run the muted text "Loading…" with `aria-busy="true"` replaces its list, and the rest of the tree stays usable
- **AND** in the second run a compact alert "The parts could not be loaded." with a "Try again" button is shown under that lesson only, and pressing it loads the parts
- **AND** in the third run one muted row "No parts yet." is shown under it, and in every run the tree is never disabled as a whole

#### Scenario: web-content-structure/R9-S10 "Hide" collapses the tree and "Show lessons" brings it back
- **GIVEN** the lesson page at 80rem and wider
- **WHEN** the teacher presses "Hide", and then presses "Show lessons"
- **THEN** after "Hide" the tree is gone, the button "Show lessons" with the sidebar icon is shown above the lesson title, and focus is on "Show lessons"
- **AND** after "Show lessons" the tree is shown again with the current lesson expanded and focus is on the current lesson's link
- **AND** the Hide state belongs to the page: after "Hide", leaving to the course page and opening a lesson again shows the tree

#### Scenario: web-content-structure/R9-S11 Between 64rem and 80rem the tree is a drawer
- **GIVEN** the lesson page at 1024 CSS px
- **WHEN** the teacher presses "Show lessons", and then closes the drawer in each of four runs: with Escape, with a click on the backdrop, with its close icon button named "Close the lessons", and by picking a part of the current lesson
- **THEN** the drawer is a modal `<dialog>` named "Lessons" of the tree's width over a backdrop, the page behind it is inert, and opening it puts focus on the current lesson's link
- **AND** in every run the drawer closes and focus returns to "Show lessons"
- **AND** picking a part of the current lesson closes the drawer, the outline scrolls so that the part's head is visible, and focus is on "Show lessons" (D5: the focus target of a drawer pick)
- **AND** picking another lesson in the drawer opens that lesson's page, the drawer is closed, and the new page's `h1` has focus
- **AND** picking a part of another lesson in the drawer follows R9-S12, with the drawer closed

#### Scenario: web-content-structure/R9-S12 Picking a part scrolls the outline to it and focuses its head
- **GIVEN** the lesson "Greetings" with twelve parts, at 80rem and wider, and the tree shows all of them
- **WHEN** the teacher activates the tree row "Quiz", the eleventh part
- **THEN** the outline scrolls so that the head of "Quiz" is visible and focus is on that heading, and the pick marks no part by itself: no bar or `aria-current` marks "Quiz", and the current-part marker follows only the selected item (R19)
- **AND** activating a part row of another lesson opens that lesson's page, and once its parts have loaded the outline scrolls to that part and focuses its heading
- **AND** when the part is not in the loaded list (deleted meanwhile) focus is on the `h1` and no message is shown, and the router state is cleared after use so Back or a reload does not scroll again

#### Scenario: web-content-structure/R9-S13 On phones there is no tree and the back button leads to the course
- **GIVEN** a logged-in teacher on the lesson page at 360 CSS px
- **WHEN** the page is shown, and the teacher activates the back button
- **THEN** the title bar shows a back button named "Back: English B1", the muted parent line "English B1" (or "Course" while the course name is not loaded) and the `h1` with the lesson title, which wraps; there is no tree, no "Hide" and no "Show lessons", and the fixed tab bar's "Courses" item has `aria-current="page"`
- **AND** the back button opens `/teacher/courses/c1`, whose `h1` takes focus

#### Scenario: web-content-structure/R9-S14 The page fits a 360 px screen in both languages
- **GIVEN** a part with a 200-letter Cyrillic title without spaces and a part with a short title, and the UI language is `en` in one run and `ru` in another
- **WHEN** the teacher opens the lesson page at 360 CSS px
- **THEN** the page has no horizontal scroll, the long title wraps and is never truncated, "Delete" stays at the right of the first line, and "Rename", "Up" and "Down" are on the next line, wrapping to a second line when they do not fit
- **AND** "Add part" fills the row height under the last part and the last element is not hidden by the fixed tab bar

#### Scenario: web-content-structure/R9-S15 The page reads in Russian and works by keyboard
- **GIVEN** the UI language is `ru`, the course "Английский B1" with the lessons "Приветствия" and "На рынке" and the parts "Лексика" and "Диалоги"
- **WHEN** the teacher opens the lesson page at 80rem and wider, and tabs from the top of the page
- **THEN** the list is named «Части», the buttons read «Добавить часть», «Переименовать», «Вверх», «Вниз» and «Удалить» with the accessible names «Переименовать: », «Вверх: », «Вниз: » and «Удалить: » and the part title, the empty text reads «Частей пока нет. Добавьте первую часть кнопкой ниже.», each part reads «0 элементов», «Элементов пока нет. Добавьте первый элемент кнопкой ниже.» and «Добавить элемент», the load error reads «Не удалось загрузить части.» and the not-found text reads «Урок не найден. Вернитесь к курсу и выберите другой урок.» with the link «К курсу»
- **AND** the tree reads «Курс», «Скрыть», «Показать уроки», «Закрыть список уроков», «Загрузка…» and «Частей пока нет.», each chevron is named «Показать части: » and the lesson title, the drawer is named «Уроки», and no text is English
- **AND** the tab order is the skip link, the rail item, the tree (its "Hide" button, then each lesson's chevron and link and the part links of an expanded lesson, then "Add lesson" (R20)), then the outline head's "Rename" (R20), then its "Preview" (web-content-items/R21), then the outline, where each part's buttons come in the visual order "Delete", "Rename", "Up", "Down" (the name heading is not a tab stop), then that part's "Add item" and then the next part, and after the last part "Add part", with a disabled button skipped
- **AND** at 200% browser zoom the page has no horizontal scroll and no control or text is clipped

#### Scenario: web-content-structure/R9-S16 A revealed part head shows both action lines
- **GIVEN** the lesson "Greetings" with the parts "Vocabulary" (three items, the second selected) and "Dialogues" (two items, none selected), at 80rem and wider
- **WHEN** the lesson page is shown
- **THEN** the head of "Vocabulary" has a name line with the `h2` "Vocabulary", the muted count "3 items" beside it and the word button "Delete" at the right on that line's baseline, `--space-inline` apart, and a second line with "Rename", "Up" and "Down", `--space-adjacent` apart and `--space-adjacent` below the name line
- **AND** the tab order inside the head is "Delete", "Rename", "Up", "Down" and their names are "Delete: ", "Rename: ", "Up: " and "Down: " followed by the part title

#### Scenario: web-content-structure/R9-S17 A part head that is not revealed shows only its name and count
- **GIVEN** the same lesson, and the head of "Dialogues" with items, no selected item in it, no keyboard focus in it and not the part of the last action
- **WHEN** the lesson page is shown at 80rem and wider
- **THEN** the head of "Dialogues" shows the name line with the `h2` and the count "2 items", without "Delete", and no second line
- **AND** the four buttons are not rendered (not just transparent): they are not in the accessibility tree and not in the tab order, and the gap they left is not kept

#### Scenario: web-content-structure/R9-S18 An empty part always shows its actions
- **GIVEN** a part whose items have loaded and are none, with no item selected, no keyboard focus in it and not the part of the last action, at 80rem and wider
- **WHEN** the lesson page is shown
- **THEN** its head shows both lines as in R9-S16, with the count "0 items", and it stays so while another part is selected, focused or acted on
- **AND** it does not count towards the three parts of R9-S29

#### Scenario: web-content-structure/R9-S19 A part whose items are loading shows its actions
- **GIVEN** the items request of a part is held, with no selected item, focus or action in it, at 80rem and wider
- **WHEN** the lesson page is shown
- **THEN** its head shows both lines as in R9-S16 without the count, and the body shows "Loading…"
- **AND** once the items answer with items, the head follows the reveal rule (R9-S17) and with none it stays as R9-S18

#### Scenario: web-content-structure/R9-S20 A part whose items failed to load shows its actions
- **GIVEN** the items request of a part fails with a server error, with no selected item, focus or action in it, at 80rem and wider
- **WHEN** the lesson page is shown
- **THEN** its head shows both lines as in R9-S16 without the count, and the body shows the alert with "Try again"
- **AND** after "Try again" succeeds with items, the head follows the reveal rule

#### Scenario: web-content-structure/R9-S21 On phones every part head shows its actions
- **GIVEN** three parts with items, none selected, at 360 CSS px, and in a second run the UI language `ru` with a 200-letter Cyrillic part title
- **WHEN** the outline is shown
- **THEN** every head shows the name line with "Delete" at the right of the first line and the second line with "Rename", "Up" and "Down", wrapping to a second line when they do not fit, and the count beside the name
- **AND** the heads never change with selection, focus or action (the editor is another view), and the page has no horizontal scroll

#### Scenario: web-content-structure/R9-S22 The part holding the selected item shows its actions
- **GIVEN** three parts with items and no item selected, at 80rem and wider, with the heads of all three hidden (R9-S17)
- **WHEN** the teacher selects an item of the second part, and then an item of the third part
- **THEN** after the first selection the head of the second part shows both lines and the other two stay hidden
- **AND** after the second selection the head of the third part shows both lines and the head of the second part is hidden again, unless another source holds it
- **AND** when the selected item is deleted (selection cleared), its part stays revealed as the part of the last action (R9-S25)

#### Scenario: web-content-structure/R9-S23 The part holding keyboard focus shows its actions
- **GIVEN** three parts with items, the heads hidden, no item selected, at 80rem and wider, and focus on the "Add item" of the first part
- **WHEN** the teacher presses Tab, so that focus enters the first row of the second part, and then presses Shift+Tab
- **THEN** when focus enters the row by keyboard the head of the second part shows both lines, and Shift+Tab reaches its "Down", then "Up", "Rename" and "Delete" in turn; the heading is not a tab stop
- **AND** when focus leaves the second part its head is hidden again, unless another source holds it

#### Scenario: web-content-structure/R9-S24 The part of an added item shows its actions
- **GIVEN** three parts with items, the heads hidden, no item selected
- **WHEN** the teacher adds an item to the first part with the picker (web-content-items/R2-S14)
- **THEN** the head of the first part shows both lines (the new item is selected and it is the part of the last action), and the other heads stay hidden

#### Scenario: web-content-structure/R9-S25 The part of a moved or deleted item shows its actions
- **GIVEN** three parts with items, the heads hidden, the first part's item selected
- **WHEN** the teacher moves that item with "Up" or "Down", and in a second run deletes it and nothing is selected afterwards
- **THEN** in both runs the first part's head stays shown as the part of the last action until another action is done in another part; the delete makes the part the part of the last action even though the selection is cleared

#### Scenario: web-content-structure/R9-S26 The part of a renamed or moved part shows its actions
- **GIVEN** three parts with items, no item selected, the heads hidden except the one of the part holding the focus
- **WHEN** the teacher renames a part through the dialog, and in a second run moves it with "Up" or "Down"
- **THEN** in both runs that part's head stays shown with focus on the pressed button or its "Rename", and when focus later moves away the head stays shown as the part of the last action

#### Scenario: web-content-structure/R9-S27 The next action in another part replaces the part of the last action
- **GIVEN** the first part shown as the part of the last action and nothing selected or focused in it
- **WHEN** the teacher adds an item to the second part
- **THEN** the head of the second part is shown (last action and selected), and the head of the first part is hidden again
- **AND** the row or entry the teacher acted from stays within 1 CSS px of where it was (the scroll compensation of R9-S30 applies to this change of lines above it too)

#### Scenario: web-content-structure/R9-S28 A mouse down never adds an action line
- **GIVEN** three parts with items, the heads hidden, no item selected, at 80rem and wider
- **WHEN** the teacher presses the mouse button down on a row of the second part and holds it, and on release
- **THEN** while the button is down the head of the second part stays hidden and no line moves
- **AND** on release the click selects the item and the head is shown by the selection (R9-S22), not by the mouse down
- **AND** a mouse down on a part's name heading or on blank space adds no action line either

#### Scenario: web-content-structure/R9-S29 At most three parts show their actions
- **GIVEN** five parts with items at 80rem and wider: an item selected in the first, keyboard focus in the second, the last action done in the third, and a sixth part that is empty
- **WHEN** the lesson page is shown
- **THEN** the heads of the first, second and third parts show both lines, the heads of the fourth and fifth are hidden, and the empty sixth part shows its actions too (R9-S18)
- **AND** when the three sources name only two parts, only those two show

#### Scenario: web-content-structure/R9-S30 Choosing a row keeps it under the pointer when action lines go
- **GIVEN** the outline scrolled so that a row of the third part is under the pointer, the head of the first part shown by an earlier selection (two action lines above it), with enough content below and above the row for the scroll to move by the removed height (the limits are R9-S38)
- **WHEN** the teacher clicks that row, which selects it and hides the first part's lines, and in a second run focuses the row by Tab and presses Enter, and in a third run Space
- **THEN** in every run the row's top edge is within 1 CSS px of where it was before the activation, because the window's scroll is adjusted after the layout change and before the next paint

#### Scenario: web-content-structure/R9-S31 Choosing a row keeps it under the pointer when its own part's lines appear
- **GIVEN** the head of the third part hidden and a row of that part under the pointer
- **WHEN** the teacher clicks that row, which reveals the part's two action lines above it
- **THEN** the row's top edge is within 1 CSS px of where it was before the click
- **AND** Enter and Space are not run here: a keyboard focus on the row has already revealed the head (R9-S32), so they are covered by R9-S30

#### Scenario: web-content-structure/R9-S32 Tabbing into a hidden part keeps the focused row in view
- **GIVEN** the head of a part hidden and focus on the last control of the part above it
- **WHEN** the teacher presses Tab into the part's first row, which reveals its head above the row
- **THEN** the row's top edge is within 1 CSS px of where it was, so the focused row does not jump down

#### Scenario: web-content-structure/R9-S33 Tab order across parts skips hidden actions
- **GIVEN** three parts with items, the second selected, the others hidden, and the first part's last row focused
- **WHEN** the teacher presses Tab repeatedly
- **THEN** focus goes from the first part's "Add item" to the second part's "Delete", "Rename", "Up", "Down", its rows (the second skip link "Go to the item editor" right after the selected row of the second part, web-content-items/R14), its "Add item", then the third part's first row (its head is hidden until focus enters it, R9-S23), its remaining rows, its "Add item", "Add part" and then the editor pane's controls

#### Scenario: web-content-structure/R9-S34 A rename dialog opened from a head revealed only by keyboard focus keeps the head
- **GIVEN** three parts with items, the heads hidden, no item selected, at 80rem and wider, and a part's head revealed only by keyboard focus (Tab into its first row, then Shift+Tab to "Rename")
- **WHEN** the teacher presses Enter on "Rename", so the modal dialog opens and focus moves into it, and then presses "Cancel", and in a second run Escape
- **THEN** the head stays rendered while the dialog is open, because the part is the part of the last action from the moment the dialog opens
- **AND** in both runs the dialog closes and focus returns to that part's "Rename", which still exists

#### Scenario: web-content-structure/R9-S35 A delete dialog opened from a head revealed only by keyboard focus keeps the head
- **GIVEN** the state of R9-S34 with the focus on the part's "Delete"
- **WHEN** the teacher presses Enter, so the dialog opens, and then activates "Keep part", and in a second run presses Escape
- **THEN** the head stays rendered while the dialog is open and in both runs focus returns to that part's "Delete", which still exists (web-content-structure/R12-S2)

#### Scenario: web-content-structure/R9-S36 A part moved by keyboard from a head revealed only by keyboard focus keeps the head
- **GIVEN** the state of R9-S34 with focus on the part's "Down"
- **WHEN** the teacher presses Enter
- **THEN** the part is the part of the last action from the press, before the request, so the head stays rendered while the request runs and after it, and focus stays on the pressed button (web-content-structure/R11-S8)
- **AND** once focus moves to another part the head stays shown until an action is done in another part (R9-S27)

#### Scenario: web-content-structure/R9-S37 Tab out of a revealed part keeps the focused row where it was
- **GIVEN** three parts with items, the heads hidden, the second part's head revealed only by keyboard focus on its "Add item", enough content below and above for the scroll to move by the removed height
- **WHEN** the teacher presses Tab, so focus enters the third part's first row, which hides the lines of the second part above it, and in a second run presses Shift+Tab back
- **THEN** in both runs the focused row's top edge is within 1 CSS px of where it was before the key

#### Scenario: web-content-structure/R9-S38 At the end of the document the compensation is limited by the scroll range
- **GIVEN** a click on a row of the last part, with fewer CSS px of content below the row than the height of the lines that go, or the window scrolled to 0 with lines that appear above the row
- **WHEN** the lines are removed or added
- **THEN** the window scroll is adjusted as far as the document allows (the browser clamps it to the scroll range), and the row moves by the remaining shortfall at most
- **AND** the row stays in view and keeps its focus, and no error is shown

#### Scenario: web-content-structure/R9-S39 The tree and the rail item follow the width
- **GIVEN** the lesson page at 80rem and wider, in a second run between 64rem and 80rem and in a third run below 64rem
- **WHEN** the page is shown
- **THEN** the tree is in place from 80rem, is a drawer from 64rem (R9-S11) and is absent below it, where the title bar's back button leads to the course (R9-S13)
- **AND** the rail item "Courses" stays current (`aria-current="page"`) in every run

#### Scenario: web-content-structure/R9-S40 A pointer press on a head revealed only by keyboard focus keeps the head
- **GIVEN** three parts with items, the heads hidden, no item selected, at 80rem and wider, and the head of the second part revealed only by keyboard focus (Tab into its first row), in every browser, also where a clicked button takes no focus (Safari)
- **WHEN** the teacher moves the pointer to that head's "Rename" and clicks it, and in further runs clicks its "Delete" and its "Down"
- **THEN** in every run the head stays rendered while the mouse button is down and the click activates the pressed button: "Rename" opens the rename dialog, "Delete" opens the delete dialog and "Down" moves the part
- **AND** from then on the head is held as the part of the last action, as in R9-S34 to R9-S36

#### Scenario: web-content-structure/R9-S41 A pointer press on a keyboard-revealed head lands while another part's head goes at the top of the page
- **GIVEN** three short parts with items at 64rem and wider (1280 CSS px) that fit the viewport, so the page is at the top and cannot scroll, no item selected, the first part renamed through its dialog so that its head is shown as the part of the last action (R9-S26), and the head of the second part revealed only by keyboard focus (Tab into its first row)
- **WHEN** the teacher moves the pointer to the second part's "Rename" and clicks it, and in further runs clicks its "Delete" and its "Down"
- **THEN** in every run the pressed button stays under the pointer while the mouse button is down, so it does not move away before the click lands, and the click activates it: "Rename" opens the rename dialog, "Delete" opens the delete dialog and "Down" moves the part
- **AND** once the click has landed the second part is the part of the last action and the head of the first part is hidden again, as in R9-S27

### Requirement: R10 Create a part

"Add part" SHALL open a dialog with one Title field. The dialog SHALL send what was typed to `POST /api/teacher/courses/{courseId}/lessons/{lessonId}/parts` and show the backend's field codes under Title, a 409 `PART_LIMIT_REACHED` as a banner in the dialog, and any other failure as the generic banner. A created part SHALL appear last, and the dialog SHALL be locked while the request runs.

#### Scenario: web-content-structure/R10-S1 The create dialog starts empty
- **GIVEN** the lesson page with three parts
- **WHEN** the teacher presses "Add part"
- **THEN** a dialog titled "Add a part" opens with the empty field "Title" focused and the buttons "Cancel" (secondary) and "Create part" (primary), and no request is sent

#### Scenario: web-content-structure/R10-S2 A part is created and appears last
- **GIVEN** the create dialog is open and the backend answers the create request with 201 and the part at position 4
- **WHEN** the teacher types "Homework" and presses "Create part"
- **THEN** the request body is `{"title": "Homework"}`, the dialog closes, the part "Homework" is last with the actions "Rename", "Up", "Down" and "Delete", and the status "Part “Homework” added." is shown above the list with `role="status"`
- **AND** focus is on "Add part"

#### Scenario: web-content-structure/R10-S3 The first part replaces the empty state
- **GIVEN** the lesson has no parts, and the create request is answered with 201
- **WHEN** the teacher creates the part "Vocabulary"
- **THEN** the empty text is gone, the list shows the one part, "Add part" stays after it with focus, and the tree shows the part under the current lesson in place of "No parts yet."

#### Scenario: web-content-structure/R10-S4 Title errors are shown by the backend's codes under Title
- **GIVEN** the backend answers 400 with the field code `REQUIRED` for an empty title, in a second run `TOO_LONG`, in a third run `INVALID_FORMAT`
- **WHEN** the teacher presses "Create part" with an empty title, with a title the backend calls too long and with "!!!"
- **THEN** in every run the dialog stays open, the translated message is shown under Title, Title has `aria-invalid="true"` and `aria-describedby` pointing at the message, and focus is on Title
- **AND** no part is added and no client-side rule rejected the title before the request

#### Scenario: web-content-structure/R10-S5 The part limit is shown as a banner
- **GIVEN** the lesson holds 20 parts and the backend answers the create request with 409 `PART_LIMIT_REACHED` and no field errors
- **WHEN** the teacher presses "Create part" with a valid title
- **THEN** the dialog stays open and shows the danger banner "You have reached the part limit." with `role="alert"`, no message is shown under Title, and the button stays enabled

#### Scenario: web-content-structure/R10-S6 Another failure shows the generic banner
- **GIVEN** the backend answers the create request with status 500
- **WHEN** the teacher presses "Create part"
- **THEN** the dialog stays open with the translated generic error banner, the typed title is kept and the list is unchanged

#### Scenario: web-content-structure/R10-S7 The dialog is locked while the request runs
- **GIVEN** the create request is held
- **WHEN** the teacher presses "Create part"
- **THEN** the button is disabled, reads "Creating…", has `aria-busy="true"` and keeps its width, "Cancel" and the close control are disabled, Title is read-only and Escape does nothing

#### Scenario: web-content-structure/R10-S8 Cancel and Escape close the dialog without a request
- **GIVEN** the create dialog is open with a typed title
- **WHEN** the teacher presses "Cancel", and in a second run presses Escape
- **THEN** in both runs the dialog closes, no request is sent, the list is unchanged, and focus is on "Add part"

#### Scenario: web-content-structure/R10-S9 A lesson that is gone when a part is created
- **GIVEN** the backend answers the create request with 404 `NOT_FOUND`
- **WHEN** the teacher presses "Create part"
- **THEN** the dialog closes, the page shows the lesson not-found state of R9-S6, and focus is on its `h1`

#### Scenario: web-content-structure/R10-S10 "Add part" is offered only once the parts have loaded
- **GIVEN** the parts request is held, in a second run it fails
- **WHEN** the teacher opens the lesson page
- **THEN** in both runs there is no "Add part" button, and after a successful retry it appears

#### Scenario: web-content-structure/R10-S11 The create dialog in Russian and on a phone
- **GIVEN** the UI language is `ru` in one run and `en` in another, at 360 CSS px, with a field error and a limit banner shown
- **WHEN** the teacher opens the create dialog
- **THEN** in Russian it reads «Новая часть», «Название», «Отмена», «Создать часть», «Создание…», the status «Часть «…» добавлена.» and the limit banner «Достигнут предел числа частей.»
- **AND** in both languages the dialog fits the screen and scrolls inside itself when taller than the viewport, the buttons are stacked with "Cancel" above the primary, and no text is truncated
- **AND** Tab does not leave the open dialog, the order is Title, "Cancel", "Create part", and the close control is not the first focus

### Requirement: R11 Rename and move a part

"Rename" SHALL open a dialog with the Title field holding the current title and send `PATCH` on the part. "Up" and "Down" SHALL move a part by one position from its index in the shown list, with `PATCH` on its `/position`, then request the list again while the rows stay on screen. After a move every other part action and "Add part" SHALL be ignored until the reload answers; after a delete, "Up" and "Down" SHALL be ignored until the reload answers. "Up" SHALL be disabled on the first part and "Down" on the last. Focus SHALL never fall to `<body>`.

#### Scenario: web-content-structure/R11-S1 The rename dialog starts with the current title
- **GIVEN** the list holds the part "Dialogues"
- **WHEN** the teacher presses "Rename" of "Dialogues"
- **THEN** a dialog titled "Rename part" opens with the field "Title" holding "Dialogues", focused, and the buttons "Cancel" and "Rename", and no request is sent

#### Scenario: web-content-structure/R11-S2 A renamed part changes in place
- **GIVEN** the rename dialog of "Dialogues" is open and the backend answers with 200
- **WHEN** the teacher changes the title to "Dialogues and roleplay" and presses "Rename"
- **THEN** the request is `PATCH` with the body `{"title": "Dialogues and roleplay"}`, the dialog closes, the row shows the new title at the same position, the tree shows it too, and the status "Part renamed to “Dialogues and roleplay”." is shown
- **AND** focus is on the "Rename" button of that part

#### Scenario: web-content-structure/R11-S3 Cancel and Escape close the rename dialog without a request
- **GIVEN** the rename dialog is open with a changed title
- **WHEN** the teacher presses "Cancel", and in a second run presses Escape
- **THEN** in both runs the dialog closes, no request is sent, the title is unchanged, and focus is on the "Rename" button of that part

#### Scenario: web-content-structure/R11-S4 Rename errors and the busy state follow the create dialog
- **GIVEN** the backend answers the rename request with the field code `REQUIRED`, in a second run with status 500, and in a third run the request is held
- **WHEN** the teacher presses "Rename"
- **THEN** in the first run the message is shown under Title with focus on Title; in the second run the generic banner is shown; in both runs the dialog stays open
- **AND** in the third run the button reads "Renaming…", the dialog is locked as in R10-S7

#### Scenario: web-content-structure/R11-S5 A part that no longer exists
- **GIVEN** the backend answers the rename request with 404 `NOT_FOUND`
- **WHEN** the teacher presses "Rename"
- **THEN** the dialog closes, the message "This part no longer exists. The list has been updated." is shown above the list as an alert, and the list is requested again and no longer holds the part
- **AND** focus is on the head of the next part, else the previous part's head, else "Add part"

#### Scenario: web-content-structure/R11-S6 The first part cannot move up and the last cannot move down
- **GIVEN** a lesson with three parts, in a second run with one part
- **WHEN** the teacher opens the lesson page
- **THEN** with three parts the first part's "Up" and the last part's "Down" are disabled and the other move buttons are enabled
- **AND** with one part both "Up" and "Down" are disabled
- **AND** a disabled button is skipped by Tab and shown at reduced opacity

#### Scenario: web-content-structure/R11-S7 A part moves down by one position
- **GIVEN** the list holds "Vocabulary" (1), "Dialogues" (2) and "Quiz" (3), and the backend answers the position request with 200
- **WHEN** the teacher presses "Down" on "Dialogues"
- **THEN** the request body is `{"position": 3}`, the list is requested again and shows "Vocabulary", "Quiz", "Dialogues", and the tree shows the same order
- **AND** the status "“Dialogues” moved to position 3 of 3." is shown above the list with `role="status"`
- **AND** focus is on the "Up" button of the moved part, because its "Down" is now disabled

#### Scenario: web-content-structure/R11-S8 A part moves up and focus stays on the enabled button
- **GIVEN** the list holds "Vocabulary" (1), "Dialogues" (2), "Quiz" (3) and "Review" (4)
- **WHEN** the teacher presses "Up" on "Quiz"
- **THEN** the request body is `{"position": 2}`, the list shows "Vocabulary", "Quiz", "Dialogues", "Review" and the status "“Quiz” moved to position 2 of 4." is shown
- **AND** focus is on the "Up" button of "Quiz", the pressed button, which is still enabled

#### Scenario: web-content-structure/R11-S9 A part moved to the first position moves focus to "Down"
- **GIVEN** the list holds "Vocabulary" (1) and "Dialogues" (2)
- **WHEN** the teacher presses "Up" on "Dialogues"
- **THEN** the request body is `{"position": 1}`, "Dialogues" is first and its "Up" button is now disabled
- **AND** the status "“Dialogues” moved to position 1 of 2." is shown, and focus is on that part's "Down" button, not on `<body>`

#### Scenario: web-content-structure/R11-S10 Repeated presses while a move runs are ignored
- **GIVEN** the position request is held
- **WHEN** the teacher presses "Down" on a part and then presses it or any other move button again, and activates "Rename" or "Delete" of any part and "Add part"
- **THEN** only one position request is sent, and the buttons are not disabled while the request runs
- **AND** no dialog opens and no other request is sent, until the list reload that follows the position answer answers, whether it succeeds or fails
- **AND** after the reload answers the list and the status are updated once, focus is set as R11-S7 to R11-S9 say, and the actions work again

#### Scenario: web-content-structure/R11-S11 A failed move shows an alert and reloads the list
- **GIVEN** the backend answers the position request with status 500, and in a second run with 404 `NOT_FOUND`
- **WHEN** the teacher presses "Down" on a part
- **THEN** in the first run the translated generic error is shown above the list as an alert, the list is requested again, and focus stays on the pressed button
- **AND** in the second run the message "This part no longer exists. The list has been updated." is shown as an alert, the reloaded list no longer holds the part, and focus is on the head of the next part, else the previous part's head, else "Add part"
- **AND** when the reloaded list request answers 404 (the lesson was deleted meanwhile) the page shows the lesson not-found state of R9-S6 with focus on its `h1`

#### Scenario: web-content-structure/R11-S12 A failed reload after a move keeps the rows and focus
- **GIVEN** the move request is answered with success and the following list request fails with status 500
- **WHEN** the teacher presses "Down" on "Dialogues"
- **THEN** the rows that were on screen stay in place, the list is not replaced by "Loading…", and an alert "The parts could not be loaded." with a "Try again" button is shown above the list
- **AND** focus is on the pressed part's "Down" button, or on its "Up" button when "Down" is disabled, and pressing "Try again" loads the list and replaces the rows

#### Scenario: web-content-structure/R11-S13 The rename and move controls in Russian, on phones and by keyboard
- **GIVEN** the UI language is `ru`, in a second run `en`, at 360 CSS px and at 80rem and wider, with a long Cyrillic title
- **WHEN** the teacher opens the rename dialog, moves a part, and tabs through a part head
- **THEN** in Russian the dialog reads «Переименовать часть», «Название», «Отмена», «Переименовать», «Переименование…», the statuses read «Часть переименована: «…».» and «Часть «…» перемещена на позицию 2 из 3.», and the gone message reads «Этой части больше нет. Список обновлён.»
- **AND** at 360 px the dialog fits the screen with stacked buttons, the four Russian words wrap to a second line rather than overflow and no text is truncated
- **AND** Tab reaches "Delete", "Rename", "Up" and "Down" in that order inside each head (the visual order), the name heading is not a tab stop, and after Escape in the rename dialog focus returns to that part's "Rename" button

#### Scenario: web-content-structure/R11-S14 The move target comes from the shown list, not from the stored position
- **GIVEN** the list holds "Vocabulary" (1), "Dialogues" (2) and "Quiz" (3), the delete of "Dialogues" is answered with 204, and the list reload after it is held
- **WHEN** the teacher deletes "Dialogues" and, while the reload is held, presses "Up" on "Quiz", which took its place
- **THEN** the press is ignored, no position request is sent and no status is shown for it
- **AND** in a second run where the reload fails with status 500 and the rows stay, pressing "Up" on "Quiz" sends the body `{"position": 1}`, computed from its index in the shown list (2) minus one, and not from its stored position (3)
- **AND** the alert offers "Try again", which reloads the list

### Requirement: R12 Delete a part

"Delete" SHALL open a confirmation dialog with the safe choice first and send `DELETE` on the part only on confirmation. After the delete the part SHALL leave the list and the tree at once and focus SHALL move on to a named control, never `<body>`.

#### Scenario: web-content-structure/R12-S1 The delete dialog asks first and puts the safe choice first
- **GIVEN** the list holds "Quiz"
- **WHEN** the teacher presses the "Delete" button of "Quiz"
- **THEN** a dialog titled "Delete “Quiz”?" opens with the text "The part and everything in it are deleted. This cannot be undone." and the buttons "Keep part" (secondary) and then "Delete part" (danger), and focus is on "Keep part"
- **AND** no `DELETE` is sent, and on a screen below 64rem the buttons are stacked with "Keep part" first

#### Scenario: web-content-structure/R12-S2 Keeping the part closes the dialog without a request
- **GIVEN** the delete dialog is open
- **WHEN** the teacher presses "Keep part", and in a second run presses Escape
- **THEN** in both runs the dialog closes, no `DELETE` is sent, the list is unchanged, and focus is on the "Delete" button of that part

#### Scenario: web-content-structure/R12-S3 A deleted part is removed and focus moves to the next part's head
- **GIVEN** the list holds "Vocabulary" (1), "Dialogues" (2) and "Quiz" (3), and the backend answers the delete request with 204
- **WHEN** the teacher deletes "Dialogues"
- **THEN** the delete request is `DELETE /api/teacher/courses/c1/lessons/l1/parts/{id}`, the dialog closes, the part is removed at once from the list and the tree, "Vocabulary" (1) and "Quiz" (2) are shown with the status "Part “Dialogues” deleted.", and the list is then requested again and shows the same parts
- **AND** focus is on the name heading of "Quiz", the part that took its place

#### Scenario: web-content-structure/R12-S4 Deleting the last part moves focus to the previous part's head
- **GIVEN** the list holds "Vocabulary" (1) and "Quiz" (2)
- **WHEN** the teacher deletes "Quiz"
- **THEN** "Quiz" is removed and focus is on the name heading of "Vocabulary"

#### Scenario: web-content-structure/R12-S5 Deleting the only part moves focus to "Add part"
- **GIVEN** the list holds only "Vocabulary"
- **WHEN** the teacher deletes it
- **THEN** the empty text of R9-S4 is shown, the tree shows "No parts yet." and focus is on "Add part"

#### Scenario: web-content-structure/R12-S6 The delete dialog is locked while the request runs and failures stay in it
- **GIVEN** the delete request is held, and in a second run it fails with status 500
- **WHEN** the teacher presses "Delete part"
- **THEN** while held, "Delete part" is disabled, reads "Deleting…", has `aria-busy="true"` and keeps its width, "Keep part" and the close control are disabled and Escape does nothing
- **AND** in the second run the generic error banner is shown in the dialog, the dialog stays open, the list is unchanged and no status is shown above the list

#### Scenario: web-content-structure/R12-S7 A part that is already gone
- **GIVEN** the backend answers the delete request with status 404 and code `NOT_FOUND`
- **WHEN** the teacher confirms the deletion
- **THEN** the dialog closes, the part is gone from the list after it is requested again, and the message "This part no longer exists. The list has been updated." is shown above the list as an alert
- **AND** focus is on the name heading of the next part, else the previous part's, else "Add part"
- **AND** when the reloaded list request answers 404 the page shows the lesson not-found state of R9-S6 with focus on its `h1`

#### Scenario: web-content-structure/R12-S8 A failed reload after a delete keeps the rows and focus
- **GIVEN** the list holds "Vocabulary" (1), "Dialogues" (2) and "Quiz" (3), the delete request is answered with 204, and the following list request fails with status 500
- **WHEN** the teacher deletes "Dialogues"
- **THEN** the part is already removed and the remaining rows stay, the status "Part “Dialogues” deleted." is shown at once and is replaced by the alert "The parts could not be loaded." with a "Try again" button when the reload fails, and the list is not replaced by "Loading…"
- **AND** focus is on the name heading of "Quiz", chosen on the local list, and never on `<body>`, and pressing "Try again" loads the list and replaces the rows

#### Scenario: web-content-structure/R12-S9 The delete dialog in Russian, on phones and by keyboard
- **GIVEN** the UI language is `ru`, in a second run `en`, at 360 CSS px, with a long Cyrillic part title
- **WHEN** the teacher opens the delete dialog
- **THEN** in Russian it reads «Удалить «…»?», «Часть и всё её содержимое будут удалены. Это действие нельзя отменить.», «Оставить часть», «Удалить часть», «Удаление…» and the status «Часть «…» удалена.»
- **AND** in both languages the dialog fits the screen, scrolls inside itself when taller than the viewport, the title is not truncated, and the buttons are stacked with "Keep part" above "Delete part"
- **AND** Tab does not leave the open dialog, the order is "Keep part" then "Delete part", and Escape closes it as R12-S2 says

### Requirement: R13 The delete dialogs show the affected students

The lesson, part and item delete dialogs (R7, R12, web-content-items R3) SHALL read the affected-student count (content-delete-impact R1, R2) when they open and show it in one muted line after the body text: "Counting students…" while it loads, for n ≥ 1 a sentence saying that those students lose access and the answers in the content are deleted, nothing for n = 0, and a failure line when the read fails; the count never disables Delete. The line SHALL be a polite status region.

#### Scenario: web-content-structure/R13-S1 While the count loads the dialog says so and Delete stays enabled
- **GIVEN** every count request held; the course c1 lists the lesson "Past simple", in a second run the lesson l1 holds the part "Quiz", and in a third run the item "Theory" of the part "Greetings" (item 1 of 2) is selected
- **WHEN** the teacher presses "Delete" of "Past simple", in the second run "Delete" of "Quiz", and in the third run the editor head's "Delete"
- **THEN** exactly one count request is sent as the dialog opens, `GET /api/teacher/courses/c1/lessons/{lessonId}/delete-impact`, `GET /api/teacher/courses/c1/lessons/l1/parts/{partId}/delete-impact` and `GET /api/teacher/courses/c1/lessons/l1/parts/{partId}/items/{itemId}/delete-impact` respectively, and no `DELETE` is sent
- **AND** the line "Counting students…" is shown as its own paragraph after the body text (in the item dialog after the position line and the body text), before the buttons, with the muted look of the body text, no icon and no banner
- **AND** "Delete lesson", "Delete part" and "Delete item" are enabled and not busy, focus is on "Keep lesson", "Keep part" and "Keep item", and the danger button is the only element of the dialog in a danger colour

#### Scenario: web-content-structure/R13-S2 The count is shown in the line
- **GIVEN** the count request answered 200 `{"affectedStudents": 3}`, UI language `en`
- **WHEN** the teacher opens the lesson, the part and the item delete dialog, one per run
- **THEN** the line reads "3 students lose access to this lesson, and the answers in it are deleted.", "3 students lose access to this part, and the answers in it are deleted." and "3 students lose access to this item, and the answers to it are deleted." respectively, in the place of "Counting students…", with the number and the noun joined by U+00A0
- **AND** the title, the body text, the position line and the buttons are those of R7-S6, R12-S1 and web-content-items/R3-S14, the delete button is enabled, and focus stays on the safe button when the answer arrives

#### Scenario: web-content-structure/R13-S3 One student and several students in English
- **GIVEN** UI language `en` and the count answered 200 with 1, in a second run with 2
- **WHEN** the teacher opens the lesson, the part and the item delete dialog
- **THEN** with 1 the lines read "1 student loses access to this lesson, and the answers in it are deleted.", "1 student loses access to this part, and the answers in it are deleted." and "1 student loses access to this item, and the answers to it are deleted."
- **AND** with 2 they read "2 students lose access to this lesson, and the answers in it are deleted.", "2 students lose access to this part, and the answers in it are deleted." and "2 students lose access to this item, and the answers to it are deleted."

#### Scenario: web-content-structure/R13-S4 The Russian plural forms
- **GIVEN** UI language `ru` and the count answered 200 with 1, 2, 3, 4, 5, 11, 12, 14, 21 and 22, one per run
- **WHEN** the teacher opens the lesson, the part and the item delete dialog
- **THEN** for 1 and 21 the lesson line reads «1 ученик потеряет доступ к уроку, а ответы в нём будут удалены.» (with 21 for 21); for 2, 3, 4 and 22 «2 ученика потеряют доступ к уроку, а ответы в нём будут удалены.» (with the count's number); for 5, 11, 12 and 14 «5 учеников потеряют доступ к уроку, а ответы в нём будут удалены.» (with the count's number)
- **AND** the part line takes the same forms ending «… доступ к части, а ответы в ней будут удалены.» and the item line «… доступ к элементу, а ответы на него будут удалены.», for example «22 ученика потеряют доступ к элементу, а ответы на него будут удалены.»
- **AND** the number and the noun are joined by U+00A0, the loading line reads «Подсчёт учеников…», the failure line reads «Не удалось подсчитать учеников, которые это видят.», and no text in the dialog is English

#### Scenario: web-content-structure/R13-S5 No affected student, no line
- **GIVEN** the count request answered 200 `{"affectedStudents": 0}`
- **WHEN** the teacher opens the lesson, the part and the item delete dialog, one per run
- **THEN** once the answer arrives no count line is shown: the dialog's paragraphs are exactly those of R7-S6, R12-S1 and web-content-items/R3-S14, with no empty paragraph and no extra space above the buttons
- **AND** the delete button is enabled and focus stays on the safe button

#### Scenario: web-content-structure/R13-S6 A failed count says so and does not block the delete
- **GIVEN** the count request answered 500, in a second run 403, in a third run a network failure, and in a fourth run 200 with a body whose `affectedStudents` is not a non-negative integer (`{}`, `{"affectedStudents": -1}`, `{"affectedStudents": "3"}`, `{"affectedStudents": 1.5}`)
- **WHEN** the teacher opens the lesson, the part and the item delete dialog
- **THEN** the line reads "Could not count the students who see this." in the place of "Counting students…", with the same muted look, no icon, no banner, no danger colour and no `role="alert"`, and no second count request is sent while the dialog stays open
- **AND** the delete button is enabled, focus stays on the safe button, and confirming sends one `DELETE` and runs the delete as R7-S8, R12-S3 and web-content-items/R3-S17 say

#### Scenario: web-content-structure/R13-S7 The line is announced once in a polite status region
- **GIVEN** the count request held
- **WHEN** the teacher opens the lesson, the part and the item delete dialog, and the count then answers 200 with 3, in a second run 500, and in a third run 0
- **THEN** from the first frame the dialog holds exactly one element with `role="status"`, it holds the text "Counting students…", it is the same element until the dialog closes, it has no `aria-live="assertive"`, and the dialog has no element with `role="alert"` before a delete fails
- **AND** after the answer the region's text is set once, to the count sentence in the first run and to the failure line in the second, and is not cleared or set again while the dialog stays open; in the third run the region stays with no text and no paragraph
- **AND** the dialog has no `aria-describedby`, its accessible name is its title, and focus does not move when the answer arrives

#### Scenario: web-content-structure/R13-S8 The line fits a phone in both languages
- **GIVEN** UI language `ru`, in a second run `en`, at 360 CSS px, a long Cyrillic lesson, part and item title, and the count answered 200 with 3, in a further run 500
- **WHEN** the teacher opens the lesson delete dialog on the course page, the part delete dialog on the lesson page and the item delete dialog from the phone editor view
- **THEN** the count line and the failure line wrap and are never truncated, the page has no horizontal scroll, the dialog fits the screen and scrolls inside itself when it is taller than the viewport, and the buttons are stacked with the safe choice above the danger button, as R8-S2, R12-S9 and web-content-items/R3-S14 say

#### Scenario: web-content-structure/R13-S9 Keyboard and focus do not change
- **GIVEN** the count request held, in a second run answered 200 with 3
- **WHEN** the teacher opens each delete dialog with Enter on its "Delete" button, presses Tab through the dialog, and presses Escape
- **THEN** focus is on the safe button when the dialog opens and stays there when the answer arrives, the line takes no focus, the Tab order inside the dialog is the one of R8-S3, R12-S9 and web-content-items/R3-S14, and Tab does not leave the dialog
- **AND** Escape closes the idle dialog while the count still loads, no `DELETE` is sent, and focus returns to the "Delete" button that opened it, as R7-S7, R12-S2 and web-content-items/R3-S16 say

### Requirement: R14 Timing of the count read

The count SHALL be read on every open of a delete dialog and never cached, and the read SHALL be aborted when the dialog closes; an answer SHALL show only in the open that asked for it. Once Delete is pressed, the count's answer SHALL be held while the delete runs: dropped when the dialog closes, released whenever the confirm's run ends with the dialog still open (a failed delete is one case), so the line never stays on "Counting students…". Two gone flows SHALL never run for one dialog.

#### Scenario: web-content-structure/R14-S1 Delete pressed while the count loads, and the delete succeeds
- **GIVEN** the count request held and the delete answered 204
- **WHEN** in each of the three delete dialogs the teacher presses the delete button while "Counting students…" is shown, and the count then answers 200 with 3 after the delete; in a second run the count answers 404 `NOT_FOUND` after the delete; in a third run the count answers 404 while the delete is still held, and the delete then answers 204
- **THEN** one `DELETE` is sent, the line keeps "Counting students…" while the delete runs, and the delete's success runs as R7-S8, R12-S3 and web-content-items/R3-S17 say (the dialog closes, the row or part is removed, the status "Lesson “…” deleted.", "Part “…” deleted." or "Item deleted." is given)
- **AND** in every run the count's answer is shown nowhere and runs no gone path: the messages "This lesson no longer exists. The list has been updated.", "This part no longer exists. The list has been updated." and "This item no longer exists. The list has been updated." are not shown, and focus is where R7-S8, R12-S3 and web-content-items/R3-S17 put it

#### Scenario: web-content-structure/R14-S2 Delete pressed while the count loads, and the delete fails
- **GIVEN** the count request held and the delete answered 500
- **WHEN** in each of the three delete dialogs the teacher presses the delete button while "Counting students…" is shown, the count answers 200 with 3 while the delete runs, and then the delete answers 500; in a second run the count answers 500 while the delete runs; in a third run the count answers 200 with 3 only after the delete has failed
- **THEN** while the delete runs the line still reads "Counting students…"
- **AND** after the delete's 500 the dialog stays open with the generic error banner of R7-S9, R12-S6 and web-content-items/R3-S20, and the line reads the count sentence of R13-S2 in the first and third runs and "Could not count the students who see this." in the second, in the order body text, line, banner, buttons
- **AND** the delete button is enabled again, focus is on "Keep lesson" and "Keep part" as today and on "Delete item" (web-content-items/R3-S20) and does not move when the answer is applied, and confirming again sends a second `DELETE` and no second count request

#### Scenario: web-content-structure/R14-S3 A count 404 held during a failed delete runs the gone path once
- **GIVEN** the count request held and the delete answered 500
- **WHEN** in each of the three delete dialogs the teacher presses the delete button, the count answers 404 `NOT_FOUND` while the delete runs, and then the delete answers 500
- **THEN** after the delete's 500 the held 404 runs that dialog's gone path of R15 once: the dialog closes, its gone message is shown once, and focus moves as R15 says
- **AND** no error banner is left on the page and only one `DELETE` was sent

#### Scenario: web-content-structure/R14-S4 A delete answered 404 runs one gone flow
- **GIVEN** the count request held and the delete answered 404 `NOT_FOUND`
- **WHEN** in each of the three delete dialogs the teacher presses the delete button, the delete answers 404 and the count then answers 404; in a second run the count answers 404 while the delete is held and the delete then answers 404
- **THEN** in both runs the delete's own gone path runs once, as R7-S10, R12-S7 and web-content-items/R3-S21 say: the gone message is shown once and the lesson list, the part list or the part's items are requested again once
- **AND** the count's 404 runs nothing

#### Scenario: web-content-structure/R14-S5 A count that answers after the dialog closed is dropped
- **GIVEN** the count request held
- **WHEN** the teacher opens each of the three delete dialogs and closes it with the safe button, in a second run with Escape and in a third run with the close button, and the count then answers 200 with 3; in a fourth run it answers 404 `NOT_FOUND`
- **THEN** the count request is aborted when the dialog closes, and the dialog closes as R7-S7, R12-S2, web-content-items/R3-S15 and R3-S16 say, with no `DELETE`
- **AND** the late answer changes nothing: no dialog, line, alert or gone message appears, the list is not requested again, and focus stays on the "Delete" button that opened the dialog

#### Scenario: web-content-structure/R14-S6 A stale answer never shows in another dialog
- **GIVEN** every count request held, the course lists "Greetings" and "Past simple", in a second run the lesson holds the parts "Vocabulary" and "Quiz", and in a third run the part "Vocabulary" holds the items "Theory" and "Words"
- **WHEN** the teacher opens the delete dialog of the first one ("Greetings", "Vocabulary", "Theory"), closes it with the safe button, opens the delete dialog of the second one ("Past simple", "Quiz", "Words", after selecting it), and then the first count answers 200 with 3 (in a further run 404 `NOT_FOUND`) and the second count answers 200 with 1
- **THEN** two count requests were sent, one per open, each to its own content's endpoint, and the second dialog reads "Counting students…" until its own answer and then "1 student loses access to this lesson, and the answers in it are deleted." (the part and item sentences of R13-S3 in the other runs)
- **AND** the first answer is never shown, and its 404 closes nothing, removes nothing and shows no gone message
- **AND** across dialog kinds on the lesson page, with the parts "Vocabulary" (the items "Theory" and "Words") and "Quiz": in a fourth run the teacher opens the delete dialog of "Quiz", closes it with the safe button, selects "Theory" and opens its delete dialog, and the part's count then answers 404 `NOT_FOUND` (in a further run 200 with 3) and the item's count 200 with 1; in a fifth run the reverse, the item dialog of "Theory" first and then the part dialog of "Quiz", with the item's count answering 404 (in a further run 200 with 3) and the part's 200 with 1
- **AND** in the fourth and fifth runs the first answer is never shown and its 404 runs no gone path: the open dialog stays open, no part and no row leaves, and no alert or gone message is shown; the open dialog reads "Counting students…" until its own answer and then the item or part sentence of R13-S3 for 1

#### Scenario: web-content-structure/R14-S7 Reopening the same dialog reads the count again
- **GIVEN** the count of "Past simple" answered 200 with 3 on the first read, and the second read held and then answered 200 with 0; the same for the part "Quiz" and the item "Theory"
- **WHEN** the teacher opens its delete dialog, closes it with the safe button and opens it again
- **THEN** a second count request is sent on the second open, the reopened dialog reads "Counting students…" and not the earlier count until its own answer arrives, and then shows no count line
- **AND** in a second run the first read is still held when the dialog is closed and reopened, the first read's answer (3) arrives while the second open waits, and it is not shown; only the second read's answer is shown

### Requirement: R15 A count answered 404 or 401

A count answered 404 SHALL be handled as that dialog's delete answered 404, with no `DELETE` sent: the lesson as R7-S10, the part as R12-S7, the item as web-content-items R3-S21, R3-S23 and R3-S28. A count answered 401 SHALL leave the line as it is and run the session-ended flow of web-auth R6.

#### Scenario: web-content-structure/R15-S1 A lesson whose count answers 404 is already gone
- **GIVEN** the list holds "Greetings" (1), "At the market" (2) and "Past simple" (3), and "At the market" was deleted in another tab, so its count answers 404 `NOT_FOUND`
- **WHEN** the teacher presses "Delete" of "At the market"
- **THEN** no `DELETE` is sent, the dialog closes, the list is requested again and no longer holds "At the market", and the message "This lesson no longer exists. The list has been updated." is shown above the table as an alert
- **AND** focus is on the "Rename" button of "Past simple", the next lesson, else the previous one, else "Add lesson", as R7-S10 says
- **AND** in a second run the whole course was deleted, so the course and lesson requests of the reload answer 404 too, and the page shows the course not-found state of R5-S6 with focus on its `h1`, as after a delete answered 404 whose reload answers 404

#### Scenario: web-content-structure/R15-S2 A part whose count answers 404 is already gone
- **GIVEN** the list holds "Vocabulary" (1), "Dialogues" (2) and "Quiz" (3), and "Dialogues" was deleted in another tab, so its count answers 404 `NOT_FOUND`
- **WHEN** the teacher presses "Delete" of "Dialogues"
- **THEN** no `DELETE` is sent, the dialog closes, the part is gone from the list after it is requested again, and the message "This part no longer exists. The list has been updated." is shown above the list as an alert
- **AND** focus is on the name heading of "Quiz", the next part, else the previous part's, else "Add part", as R12-S7 says
- **AND** in a second run the whole lesson was deleted, so the reloaded list request answers 404, and the page shows the lesson not-found state of R9-S6 with focus on its `h1`

#### Scenario: web-content-structure/R15-S3 An item whose count answers 404 is already gone
- **GIVEN** at 80rem and wider the part "Vocabulary" with the items A, B and C, B selected, and B deleted in another tab, so its count answers 404 `NOT_FOUND`; in a second run the same at 360 CSS px in the editor view of B
- **WHEN** the teacher presses the editor head's "Delete"
- **THEN** no `DELETE` is sent, the dialog closes, the alert "This item no longer exists. The list has been updated." of web-content-items/R3-S13 is shown above the rows of "Vocabulary", the row of B is removed, the selection and `?item` are cleared, the editor pane shows its prompt, no status "Item deleted." is given, and the items of "Vocabulary" are requested again, as web-content-items/R3-S21 says
- **AND** focus is on the row of C, the next row, else the previous row, else that part's "Add item"
- **AND** in the second run the outline is shown with `?item` removed, the editor's history entry is replaced by the outline address, and focus is on the row of C, as web-content-items/R3-S23 says

#### Scenario: web-content-structure/R15-S4 An item whose count answers 404 because its part or lesson is gone
- **GIVEN** at 80rem and wider the parts "Vocabulary", "Words" and "Dialogues" with an item of "Words" selected, and "Words" deleted in another tab, so the item's count answers 404 `NOT_FOUND` and the items request of "Words" after it answers 404 too; in a second run the whole lesson deleted, so the parts request answers 404 as well
- **WHEN** the teacher presses the editor head's "Delete"
- **THEN** no `DELETE` is sent, the dialog closes, the row is removed and the items of "Words" are requested again; on their 404 the parts list is requested again and no longer holds "Words", "Words" leaves the outline with its rows and alerts, the message "This part no longer exists. The list has been updated." is shown above the list as an alert, and focus is on the head of "Dialogues", else the previous part's head, else "Add part", as web-content-items/R3-S28 says
- **AND** no alert "The items could not be loaded." is left
- **AND** in the second run the page shows the lesson not-found state of R9-S6 with focus on its `h1`

#### Scenario: web-content-structure/R15-S5 The session ends during the count read
- **GIVEN** a logged-in teacher and the count request answered 401 `UNAUTHENTICATED`
- **WHEN** the teacher opens the lesson, the part and the item delete dialog, one per run
- **THEN** in every run the session-ended flow of web-auth R6 runs and the login page is shown, and no `DELETE` is sent
- **AND** the line is never replaced by "Could not count the students who see this.": it keeps "Counting students…" until the login page replaces the page

### Requirement: R19 The current-part marker in the lesson tree

In the lesson tree, in place and in the drawer, the link of the part that holds the selected item SHALL carry `aria-current="true"` and the current-part look (text colour, weight 600, the accent bar over the guide line), once `?item` resolves to an item. No part SHALL be marked while no item is resolved. The marker SHALL follow the selection and stay on its part through a rename or a move. Picking a part in the tree SHALL mark nothing by itself. Phones have no tree and no marker.

#### Scenario: web-content-structure/R19-S1 Selecting an item marks its part in the tree
- **GIVEN** the lesson "Greetings" with the parts "Vocabulary", "Dialogues" and "Quiz", each with items, at 80rem and wider, no item selected, and the tree showing the three part links under "Greetings"
- **WHEN** the teacher selects an item of "Dialogues" in the outline
- **THEN** the tree's part link "Dialogues" has `aria-current="true"` and is shown in the text colour, weight 600, with the 3px accent bar over the guide line beside it
- **AND** the part links "Vocabulary" and "Quiz" have no `aria-current` and stay muted and regular
- **AND** the lesson link "Greetings" keeps `aria-current="page"`, and exactly one element in the tree has `aria-current="true"`
- **AND** the part rows keep their height and nothing in the tree moves when the marker comes or goes, also for titles that wrap (R19-S19)

#### Scenario: web-content-structure/R19-S2 The marker is not colour alone
- **GIVEN** the marker on "Dialogues" (R19-S1)
- **WHEN** the tree is shown
- **THEN** the marked link differs from the other part links by its weight (600 against regular) and by the bar, a shape, not only by its colour
- **AND** the bar is the same accent bar the design reserves for the current place, with no fill behind the link

#### Scenario: web-content-structure/R19-S3 With no selected item no part is marked
- **GIVEN** the lesson page opened without `?item`, at 80rem and wider, with the current lesson's parts listed in the tree
- **WHEN** the page is shown
- **THEN** no part link has `aria-current` or the bar, every part link is muted and regular, and the lesson link "Greetings" has `aria-current="page"`

#### Scenario: web-content-structure/R19-S4 Selecting an item of another part moves the marker
- **GIVEN** an item of "Vocabulary" selected and the marker on "Vocabulary"
- **WHEN** the teacher selects an item of "Quiz"
- **THEN** "Quiz" has `aria-current="true"` and the bar, "Vocabulary" has neither, and exactly one element in the tree has `aria-current="true"`
- **AND** selecting another item of "Quiz" keeps the marker on "Quiz"

#### Scenario: web-content-structure/R19-S5 The marker goes when the address loses the selection
- **GIVEN** an item of "Dialogues" selected and the marker on "Dialogues"
- **WHEN** the address changes to the same lesson without `?item` while the page stays open (the browser's Back or Forward to such an entry of the app)
- **THEN** no part link has `aria-current` or the bar, and the editor pane shows its prompt (web-content-items R1-S18)

#### Scenario: web-content-structure/R19-S6 Deleting the selected item removes the marker
- **GIVEN** an item of "Dialogues" selected and the marker on "Dialogues"
- **WHEN** the teacher deletes that item and the delete succeeds (the selection is cleared, web-content-items R3)
- **THEN** no part link has `aria-current` or the bar
- **AND** the head of "Dialogues" stays revealed as the part of the last action (R9-S25); that reveal does not mark the part in the tree

#### Scenario: web-content-structure/R19-S7 Deleting the part of the selected item removes the marker
- **GIVEN** an item of "Dialogues" selected and the marker on "Dialogues"
- **WHEN** the teacher deletes the part "Dialogues", and in a second run its delete is answered 404 (the part was already gone)
- **THEN** in both runs the part link "Dialogues" is gone from the tree, `?item` is removed (web-content-items R1-S34), and no part link has `aria-current` or the bar

#### Scenario: web-content-structure/R19-S8 A renamed part keeps the marker
- **GIVEN** an item of "Dialogues" selected and the marker on "Dialogues"
- **WHEN** the teacher renames the part "Dialogues" to "Conversations"
- **THEN** the tree's part link reads "Conversations" and still has `aria-current="true"` and the bar, and the selection is kept (web-content-items R1-S33)

#### Scenario: web-content-structure/R19-S9 A moved part keeps the marker at its new place
- **GIVEN** the parts "Vocabulary", "Dialogues" and "Quiz", an item of "Dialogues" selected and the marker on "Dialogues"
- **WHEN** the teacher moves "Dialogues" up, and in a second run down
- **THEN** once the list has reloaded, the tree lists "Dialogues" at its new place and that link still has `aria-current="true"` and the bar, and no other part link is marked

#### Scenario: web-content-structure/R19-S10 After a reload the marker waits for the item
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=d2`, where `d2` is an item of "Dialogues", and the items request of "Dialogues" is held
- **WHEN** the teacher opens or reloads that address at 80rem and wider
- **THEN** while the request is held no part link has `aria-current` or the bar
- **AND** once the items of "Dialogues" answer and hold `d2`, "Dialogues" has `aria-current="true"` and the bar, also while another part's items are still loading (web-content-items R1-S29)

#### Scenario: web-content-structure/R19-S11 An items load that failed marks nothing
- **GIVEN** the address `?item=d2` and the items request of "Dialogues" failing with a server error, so the id cannot be resolved (web-content-items R1-S30)
- **WHEN** the lesson page is shown
- **THEN** no part link has `aria-current` or the bar
- **AND** after "Try again" of "Dialogues" loads items that hold `d2`, "Dialogues" has `aria-current="true"` and the bar

#### Scenario: web-content-structure/R19-S12 An unknown item id marks nothing
- **GIVEN** the address `?item=zz`, an id that no part holds once every part's items have answered
- **WHEN** the lesson page is shown
- **THEN** the id is dropped (web-content-items R1-S17) and no part link has `aria-current` or the bar at any time

#### Scenario: web-content-structure/R19-S13 Parts of another lesson are never marked
- **GIVEN** an item of "Dialogues" of the current lesson "Greetings" selected, and the lesson "At the market", which also has a part titled "Dialogues"
- **WHEN** the teacher expands "At the market" in the tree
- **THEN** only the part link "Dialogues" under "Greetings" has `aria-current="true"`, none of the part links under "At the market" has `aria-current` or the bar, and exactly one element in the tree has `aria-current="true"`

#### Scenario: web-content-structure/R19-S14 Picking a part in the tree marks nothing by itself
- **GIVEN** an item of "Vocabulary" selected and the marker on "Vocabulary", at 80rem and wider
- **WHEN** the teacher activates the tree's part link "Quiz"
- **THEN** the outline scrolls to the head of "Quiz" and focuses it (R9-S12), `?item` is unchanged, and the marker stays on "Vocabulary"; "Quiz" gets no `aria-current` and no bar

#### Scenario: web-content-structure/R19-S15 A selection change neither expands nor scrolls the tree
- **GIVEN** an item of "Vocabulary" selected, and the teacher has collapsed the current lesson "Greetings" with its chevron
- **WHEN** the teacher selects an item of "Quiz"
- **THEN** "Greetings" stays collapsed, the tree's scroll position does not change, and no part link is shown or marked
- **AND** when the teacher expands "Greetings" again, its part link "Quiz" has `aria-current="true"` and the bar

#### Scenario: web-content-structure/R19-S16 The drawer shows the marker and keeps its focus rule
- **GIVEN** the lesson page at 1024 CSS px with an item of "Dialogues" selected
- **WHEN** the teacher presses "Show lessons"
- **THEN** the drawer's part link "Dialogues" has `aria-current="true"` and the bar, the lesson link keeps `aria-current="page"`, and focus is on the current lesson's link, not on the marked part (R9-S11 unchanged)
- **AND** at 80rem and wider after "Hide" and "Show lessons" the in-place tree shows the marker again on "Dialogues"

#### Scenario: web-content-structure/R19-S17 Phones have no tree and no marker
- **GIVEN** the lesson page at 360 CSS px with `?item` naming an item of "Dialogues", in the editor view, and in a second run in the outline view after the back button
- **WHEN** the page is shown
- **THEN** in both runs there is no lesson tree, no part link, and no element with `aria-current="true"` for a part

#### Scenario: web-content-structure/R19-S18 The marker in Russian with a long part title
- **GIVEN** the UI language `ru`, the parts «Лексика» and a part with a 200-letter Cyrillic title without spaces, at 80rem and wider, and an item of the long-titled part selected
- **WHEN** the tree is shown
- **THEN** the long part link has `aria-current="true"` and the bar, wraps and is never truncated, and the tree has no horizontal scroll
- **AND** «Лексика» has no `aria-current`, and no text in the tree is English
- **AND** the long part link's row is as tall marked as unmarked, and the rows below it do not move when the marker comes or goes

#### Scenario: web-content-structure/R19-S19 Titles near the wrap point keep the rows still
- **GIVEN** the lesson "Greetings" with 17 parts, each with one item, whose titles are words with spaces stepped one character at a time from 18 to 34 characters, so that some of them need one more line in the tree in weight 600 than in regular; at 80rem and wider (the tree in place), and in a second run at 1024 CSS px (the drawer)
- **WHEN** the teacher opens the page with no item selected, and then selects the item of each part in turn, at 1024 CSS px opening the drawer after each selection
- **THEN** at every step every part link has the height and top edge it had with no item selected (within 1 CSS px), so no row below the marked part moves
- **AND** the first line of the marked title stays where it was when the title turns 600, a title whose 600 form needs one more line keeps that line empty while it is not marked, and a single-line title stays vertically centred in its row
- **AND** the marked link's accessible name and text are its title only: the bold copy that keeps the width is hidden from assistive technology

### Requirement: R20 Add a lesson from the tree and rename it from the head

Once the lessons have loaded, the tree SHALL show a quiet "Add lesson" button below the lessons that opens the create-lesson dialog of R6 and keeps the page on the open lesson. Once the page has loaded, the outline head SHALL show a quiet "Rename" button for the open lesson, under the `h1` (on phones under the title bar, in the outline view only), that opens the rename dialog of R6. A 404 on either request SHALL show the lesson not-found state. Phones have no "Add lesson".

#### Scenario: web-content-structure/R20-S1 "Add lesson" sits below the lessons in the tree
- **GIVEN** the course "English B1" with the lessons "Greetings" (current, expanded with its parts), "At the market" and "Past simple", at 80rem and wider
- **WHEN** the lesson page has loaded
- **THEN** the tree shows, after the last lesson row and after any parts listed under it, one quiet button with the plus icon and the word "Add lesson", named "Add lesson", left-aligned
- **AND** it does not touch the last lesson row: the tree's `--space-group` gap separates them
- **AND** it is inside the tree's navigation landmark "Lessons", and the page has no other "Add lesson" button

#### Scenario: web-content-structure/R20-S2 "Add lesson" waits for the lessons
- **GIVEN** the lessons request is held, and in a second run it fails with a server error
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** in both runs the tree shows no "Add lesson" button
- **AND** once the lessons are loaded, by the answer in the first run or by "Try again" in the second, "Add lesson" appears below the lessons

#### Scenario: web-content-structure/R20-S3 "Add lesson" opens the create dialog
- **GIVEN** the lesson page with its lessons loaded, at 80rem and wider
- **WHEN** the teacher presses "Add lesson" in the tree, and in a second run presses it twice quickly
- **THEN** one dialog titled "Add a lesson" opens with one empty Title field and the buttons Cancel and "Create lesson", and focus is on Title (as R6-S1)

#### Scenario: web-content-structure/R20-S4 A lesson created from the tree appears last and the page stays
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=v2`, an item of "Vocabulary" selected and marked in the tree (R19), the tree listing "Greetings" and "At the market", and the backend answering `POST /api/teacher/courses/c1/lessons` with 201 and the lesson "Past simple" at position 3
- **WHEN** the teacher presses "Add lesson", enters "Past simple" and presses "Create lesson"
- **THEN** the request body holds only `title` "Past simple", the dialog closes, and the tree shows "Past simple" as the last lesson row, placed by the `position` the response returned, collapsed (its chevron has `aria-expanded="false"`), with its link
- **AND** the page stays on the open lesson: the address, the `h1`, the outline, the selected item, the editor pane and the marker on "Vocabulary" are unchanged
- **AND** while the dialog is open the page's hidden status region (`role="status"`) is in the page and empty, also on the first create of the visit with no earlier item action; after the create it reads "Lesson “Past simple” added.", and focus is on the "Add lesson" button
- **AND** in a further run a second create titled "Past simple" again (titles may repeat, R6-S5) empties the region when its dialog opens, and after that create the region reads "Lesson “Past simple” added." again
- **AND** with the UI language `ru` the status reads «Урок «Прошедшее время» добавлен.» for the title «Прошедшее время»

#### Scenario: web-content-structure/R20-S5 Cancel and Escape close the create dialog without a request
- **GIVEN** the create dialog opened from the tree with a title typed
- **WHEN** the teacher presses Cancel, and in a second run presses Escape
- **THEN** in both runs the dialog closes, no request is sent, the tree is unchanged, and focus is on the tree's "Add lesson"

#### Scenario: web-content-structure/R20-S6 Create errors stay in the dialog as on the course page
- **GIVEN** the create request answered with 400 `VALIDATION_FAILED` and the title codes `REQUIRED`, `TOO_LONG` and `INVALID_FORMAT` one per run, in another run 409 `LESSON_LIMIT_REACHED`, and in another run 500
- **WHEN** the teacher presses "Create lesson" in the dialog opened from the tree
- **THEN** the field-code runs show the translated message under Title with the field marked invalid and focus on it (as R6-S4), the limit run shows the banner "You have reached the lesson limit." (as R6-S6), and the 500 run shows the generic error banner (as R6-S7)
- **AND** in every run the dialog stays open with the entered title, and the tree and the page are unchanged

#### Scenario: web-content-structure/R20-S7 The create dialog is locked while the request runs
- **GIVEN** the create request is held
- **WHEN** the teacher presses "Create lesson", and presses it again
- **THEN** only one request is sent, the submit button is disabled, reads "Creating…", has `aria-busy="true"` and keeps its width, Cancel and the close control are disabled, and Escape does not close the dialog (as R6-S8)

#### Scenario: web-content-structure/R20-S8 A create answered 404 shows the lesson not-found state
- **GIVEN** the backend answers the create request with 404 `NOT_FOUND` (the course was deleted elsewhere)
- **WHEN** the teacher presses "Create lesson" in the dialog opened from the tree
- **THEN** the dialog closes, the page shows the lesson not-found state of R9-S6 with the link "Go to the course", there is no tree, and focus is on its `h1`

#### Scenario: web-content-structure/R20-S9 "Add lesson" in the drawer stacks the dialog over the drawer
- **GIVEN** the lesson page at 1024 CSS px and the drawer opened with "Show lessons"
- **WHEN** the teacher presses the drawer's "Add lesson", and then creates the lesson "Past simple", and in further runs closes the dialog with Cancel and with Escape
- **THEN** the create dialog opens over the open drawer with focus on Title
- **AND** after the create the dialog closes, the drawer stays open and lists "Past simple" last, and focus is on the drawer's "Add lesson"
- **AND** the status "Lesson “Past simple” added." is shown by a status region inside the drawer (`role="status"`, visually hidden), which is in the drawer and empty from the moment the drawer opens, because the page behind the drawer is inert (R9-S11); a second create with the same title from the same open drawer empties it when its dialog opens and then shows the status again
- **AND** after Cancel or one Escape the dialog closes, the drawer stays open, and focus is on the drawer's "Add lesson"; a further Escape closes the drawer and focus returns to "Show lessons" (R9-S11)

#### Scenario: web-content-structure/R20-S10 Focus never falls to the body when the drawer's "Add lesson" is gone
- **GIVEN** the create dialog opened from the drawer at 1024 CSS px
- **WHEN** the window widens to 1280 CSS px while the dialog is open, so the drawer is gone and the tree is in place, and the teacher then creates the lesson "Past simple", and in a second run presses Cancel
- **THEN** in both runs focus is on the in-place tree's "Add lesson", never on `<body>`
- **AND** when the tree is hidden at that width (an earlier "Hide"), focus is on "Show lessons"
- **AND** in a further run, where the window widens to 1280 CSS px and narrows back to 1024 CSS px while the dialog is open, so the drawer is closed and not reopened, focus is on "Show lessons" after the create and after Cancel
- **AND** after every create in this scenario the page's hidden status region (`role="status"`) reads "Lesson “Past simple” added.", and no drawer status region is in the page
- **AND** below 64rem focus goes to the `h1` (R20-S26); for the in-place "Add lesson" and the head's "Rename" gone under their dialogs see R20-S28 and R20-S27

#### Scenario: web-content-structure/R20-S11 Phones have no "Add lesson"
- **GIVEN** the lesson page at 360 CSS px with its lessons loaded, in the outline view and in a second run in the editor view
- **WHEN** the page is shown
- **THEN** in both runs the page has no tree and no button named "Add lesson"

#### Scenario: web-content-structure/R20-S12 "Rename" sits under the lesson title from 64rem
- **GIVEN** the lesson "Greetings" loaded, at 80rem and wider, and in a second run at 1024 CSS px
- **WHEN** the page is shown
- **THEN** in both runs the outline head shows, on its own row under the `h1`, the quiet button with the pencil icon and the word "Rename", left-aligned, named "Rename: Greetings"
- **AND** it does not touch the `h1`; the row is left-aligned and wraps, with `--space-button-gap` between buttons, and the head link "Preview" (web-content-items/R21) stands on its right
- **AND** at 1024 CSS px "Show lessons" and the course line stay above the `h1`, as today

#### Scenario: web-content-structure/R20-S13 On phones "Rename" sits under the title bar in the outline view only
- **GIVEN** the lesson "Greetings" loaded, at 360 CSS px
- **WHEN** the outline view is shown, and in a second run the editor view (`?item` naming an item)
- **THEN** in the outline view the first row under the title bar, before any banner and the parts, holds the quiet button with the pencil icon and the word "Rename", named "Rename: Greetings", with its label shown (never icon-only)
- **AND** in the editor view there is no "Rename" button for the lesson

#### Scenario: web-content-structure/R20-S14 "Rename" waits for the page, keeps its row on a load error and is absent on not-found
- **GIVEN** the course, lessons and parts requests held, in a second run the parts request failing with a server error, in a third run the lessons request failing with a server error, and in a fourth run the lesson not found (R9-S6)
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** while held there is no "Rename" button and the space of its row under the `h1` is kept, so the outline content does not move down when it appears (R9-S3 holds)
- **AND** in the second and third runs there is no "Rename" button while the load error is shown, the space of its row stays kept, so the alert starts where "Loading…" did, and "Rename" fills the kept row once "Try again" has loaded the page, with nothing under the `h1` moving
- **AND** in the fourth run there is no "Rename" button and no kept row

#### Scenario: web-content-structure/R20-S15 "Rename" opens the rename dialog with the current title
- **GIVEN** the lesson "Greetings" loaded
- **WHEN** the teacher presses the head's "Rename"
- **THEN** a dialog titled "Rename lesson" opens with one Title field holding "Greetings", the buttons Cancel and "Rename", and focus on Title (as R6-S10)

#### Scenario: web-content-structure/R20-S16 A renamed lesson changes in the head, the tree and the status
- **GIVEN** the lesson "Greetings" open at 80rem and wider, a part status "Part “Homework” added." shown above the parts, and the backend answering `PATCH /api/teacher/courses/c1/lessons/l1` with 200 and the title "Hello and goodbye"
- **WHEN** the teacher renames the lesson to "Hello and goodbye"
- **THEN** the request body holds only `title` "Hello and goodbye", the dialog closes, the `h1` and the tree's lesson link read "Hello and goodbye", and the address is unchanged
- **AND** the status "Lesson renamed to “Hello and goodbye”." is shown above the parts with `role="status"` in place of the earlier part status
- **AND** focus is on "Rename", now named "Rename: Hello and goodbye"
- **AND** the page replaces its history entry with the same path and search, whose router state `title` is now "Hello and goodbye" (the entry's other state kept), with no view change and no focus move, so a reload, or Back and then Forward to this entry, with the lessons request held shows "Hello and goodbye" in the `h1`, not "Greetings"
- **AND** at 360 CSS px the title bar's `h1` reads the new title, and with the UI language `ru` and the new title «Привет и пока» the status reads «Урок переименован: «Привет и пока».»

#### Scenario: web-content-structure/R20-S17 Cancel and Escape close the rename dialog without a change
- **GIVEN** the rename dialog opened from the head with the title edited
- **WHEN** the teacher presses Cancel, and in a second run presses Escape
- **THEN** in both runs the dialog closes, no request is sent, the `h1` and the tree keep the old title, and focus is on "Rename"

#### Scenario: web-content-structure/R20-S18 A rename to the unchanged title is sent as any rename
- **GIVEN** the rename dialog holding "Greetings" unchanged, and the backend answering the `PATCH` with 200 and the title "Greetings"
- **WHEN** the teacher presses "Rename"
- **THEN** the request is sent with `title` "Greetings" (the dialog runs no title rules), the dialog closes, the title stays "Greetings", the status "Lesson renamed to “Greetings”." is shown, and focus is on "Rename"

#### Scenario: web-content-structure/R20-S19 Rename errors stay in the dialog
- **GIVEN** the rename request answered with 400 `VALIDATION_FAILED` and the title codes `REQUIRED`, `TOO_LONG` and `INVALID_FORMAT` one per run, and in another run with status 500
- **WHEN** the teacher presses "Rename" in the dialog
- **THEN** the field-code runs show the translated message under Title with the field marked invalid and focus on it, and the 500 run shows the generic error banner (as R6-S12)
- **AND** in every run the dialog stays open with the entered title, and the `h1` and the tree keep the old title

#### Scenario: web-content-structure/R20-S20 The rename dialog is locked while the request runs
- **GIVEN** the rename request is held
- **WHEN** the teacher presses "Rename" in the dialog, and presses it again
- **THEN** only one request is sent, the submit button is disabled, reads "Renaming…" and has `aria-busy="true"`, and Cancel, the close control and Escape do nothing (as R6-S12)

#### Scenario: web-content-structure/R20-S21 A rename answered 404 shows the lesson not-found state
- **GIVEN** the backend answers the rename request with 404 `NOT_FOUND`
- **WHEN** the teacher presses "Rename" in the dialog
- **THEN** the dialog closes, the page shows the lesson not-found state of R9-S6, there is no "Rename" button and no tree, and focus is on its `h1`

#### Scenario: web-content-structure/R20-S22 The session ends during a create or rename
- **GIVEN** a logged-in teacher on the lesson page
- **WHEN** the create request from the tree, and in a second run the rename request from the head, is answered with 401
- **THEN** in both runs the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-structure/R20-S23 A rename keeps the selected item and the marker
- **GIVEN** the address `?item=d2`, the item `d2` of "Dialogues" selected, the editor pane showing it, and the marker on "Dialogues"
- **WHEN** the teacher renames the lesson successfully
- **THEN** `?item=d2` stays, the editor pane still shows the item, and the marker stays on "Dialogues"

#### Scenario: web-content-structure/R20-S24 Keyboard order with the new buttons
- **GIVEN** the lessons "Greetings" (current, expanded) and "At the market", the parts "Vocabulary" and "Dialogues" of "Greetings", both empty, and no item selected
- **WHEN** the teacher tabs from the top of the page at 80rem and wider, in a second run at 1024 CSS px with the drawer open and in a third run at 360 CSS px
- **THEN** at 80rem and wider the order is the skip link, the rail item, the tree's "Hide", the chevron and the link of "Greetings", the part links "Vocabulary" and "Dialogues", the chevron and the link of "At the market", "Add lesson", then "Rename: Greetings", then "Preview: Greetings", then "Delete: Vocabulary", "Rename: Vocabulary", "Down: Vocabulary", "Add item", "Delete: Dialogues", "Rename: Dialogues", "Up: Dialogues", "Add item" and "Add part" (a disabled button skipped), as R9-S15 says
- **AND** at 1024 CSS px with the drawer closed the order is the skip link, the rail item, "Show lessons", "Rename: Greetings", "Preview: Greetings" and then the outline; inside the open drawer it is "Close the lessons", the lessons' chevrons and links and the part links of the expanded lesson, and "Add lesson" as the last stop
- **AND** at 360 CSS px the order is the title bar's back button, "Rename: Greetings", "Preview: Greetings", the outline's controls and then the tab bar's items, with no "Add lesson"

#### Scenario: web-content-structure/R20-S25 The buttons read in Russian and fit with a long title
- **GIVEN** the UI language `ru`, a lesson with a 200-letter Cyrillic title without spaces, at 1280 CSS px and in a second run at 360 CSS px
- **WHEN** the lesson page is shown, and the teacher opens the create dialog from the tree (1280 only) and the rename dialog from the head
- **THEN** the tree's button reads «Добавить урок», the head's button reads «Переименовать» with the accessible name «Переименовать: » and the lesson title, and the dialogs read «Новый урок» and «Переименовать урок» with the field «Название» and the buttons «Отмена», «Создать урок» and «Переименовать»
- **AND** in both runs the title wraps and is never truncated, «Переименовать» is on its own row under the title and touches neither the title nor another button, the page has no horizontal scroll, and no text is English

#### Scenario: web-content-structure/R20-S26 Focus goes to the h1 when the width drops below 64rem under the create dialog
- **GIVEN** the lesson "Greetings" with no item selected, and the create dialog opened from the drawer at 1024 CSS px
- **WHEN** the window narrows to 900 CSS px while the dialog is open, so neither the drawer's "Add lesson", nor a tree, nor "Show lessons" is in the page, and the teacher then creates the lesson "Past simple", and in a second run presses Cancel
- **THEN** in both runs the dialog stays open until the create or Cancel, then closes, and focus is on the lesson's `h1` "Greetings", never on `<body>`
- **AND** after the create the page stays on "Greetings", the page's hidden status region (`role="status"`) reads "Lesson “Past simple” added.", and no drawer status region is in the page

#### Scenario: web-content-structure/R20-S27 Focus goes to the h1 when "Rename" leaves the page under its dialog
- **GIVEN** the lesson "Greetings" at 1024 CSS px with `?item=d2` naming an item of "Dialogues", and the rename dialog opened from the head's "Rename"
- **WHEN** the window narrows to 900 CSS px while the dialog is open, so the page shows the phone editor view, which has no "Rename", and the teacher then presses Cancel, and in a second run renames the lesson to "Hello and goodbye"
- **THEN** in both runs the dialog stays open until Cancel or the save, then closes, and focus is on the lesson's `h1` in the title bar, never on `<body>`
- **AND** after the save the `h1` reads "Hello and goodbye" and `?item=d2` stays

#### Scenario: web-content-structure/R20-S28 Focus never falls to the body when the in-place "Add lesson" is gone
- **GIVEN** the lesson "Greetings" with no item selected at 1280 CSS px, and the create dialog opened from the in-place tree's "Add lesson"
- **WHEN** the window narrows to 1024 CSS px while the dialog is open, so the tree becomes a closed drawer, and the teacher then creates the lesson "Past simple", and in a second run presses Cancel; in two further runs the window narrows to 900 CSS px instead
- **THEN** in the two runs at 1024 CSS px focus is on "Show lessons", and in the two runs at 900 CSS px focus is on the lesson's `h1` "Greetings", never on `<body>`
- **AND** in every run the dialog stays open until the create or Cancel, and after a create the page stays on "Greetings", the page's hidden status region (`role="status"`) reads "Lesson “Past simple” added.", and no drawer status region is in the page

#### Scenario: web-content-structure/R20-S29 A lesson created during a held retry stays in the tree
- **GIVEN** the parts request failed and the lessons loaded (R9-S5, first run), the tree listing "Greetings" and "At the market" with "Add lesson", and the teacher has pressed "Try again", whose lessons request is held and will answer "Greetings" and "At the market" only
- **WHEN** the teacher creates the lesson "Past simple" from the tree, answered 201 at position 3, and then the held lessons request answers
- **THEN** after that older answer the tree still lists "Past simple" as the last lesson row, placed by its `position`
- **AND** once the retry has loaded the parts, the outline shows them and "Rename" fills its kept row (R20-S14)
