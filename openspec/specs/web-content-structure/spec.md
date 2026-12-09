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
- **AND** each row shows its position number in muted text before the title, and the title as plain text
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
- **AND** no request is sent, and on a screen below 64rem the buttons are stacked with "Keep lesson" first

#### Scenario: web-content-structure/R7-S7 Keeping the lesson closes the dialog without a request
- **GIVEN** the delete dialog is open
- **WHEN** the teacher presses "Keep lesson", and in a second run presses Escape
- **THEN** in both runs the dialog closes, no request is sent, the list is unchanged, and focus is on the "Delete" button that opened it

#### Scenario: web-content-structure/R7-S8 A deleted lesson is removed and focus moves on
- **GIVEN** the list holds "Greetings" (1), "At the market" (2) and "Past simple" (3), and the backend answers the delete request with 204
- **WHEN** the teacher deletes "At the market"
- **THEN** the request is `DELETE /api/teacher/courses/c1/lessons/{id}`, the dialog closes, the row "At the market" is removed at once, "Greetings" (1) and "Past simple" (2) are shown with the status "Lesson “At the market” deleted.", and the list is then requested again and shows the same rows
- **AND** focus is on the "Rename" button of "Past simple", the lesson that took its place
- **AND** after deleting the last row, focus is on the "Rename" button of the lesson before it, and after deleting the only lesson, focus is on the "Add lesson" button and the empty text is shown

#### Scenario: web-content-structure/R7-S9 The delete dialog is locked while the request runs and failures stay in it
- **GIVEN** the delete request is held, and in a second run it fails with status 500
- **WHEN** the teacher presses "Delete lesson"
- **THEN** while held, "Delete lesson" is disabled, reads "Deleting…", has `aria-busy="true"` and keeps its width, "Keep lesson" and the close control are disabled and Escape does nothing
- **AND** in the second run the generic error banner is shown in the dialog, the dialog stays open, the list is unchanged and no status is shown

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
- **AND** each row's buttons come in the visual order "Rename", "Up", "Down", "Delete" between "Add lesson" and the tab bar, with a disabled button skipped
- **AND** focus does not leave an open dialog by Tab, and after Escape it returns to "Add lesson" or to the row button that opened it

#### Scenario: web-content-structure/R8-S4 The page works at 200% zoom
- **GIVEN** a course page with lessons, at 200% browser zoom
- **WHEN** the teacher uses the page and opens each dialog
- **THEN** the page has no horizontal scroll and no control or text is clipped
