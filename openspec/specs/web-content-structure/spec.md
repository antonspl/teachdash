# web-content-structure Specification

## Purpose
The teacher's Courses page in the web client: listing the teacher's courses, creating a course and renaming it, in English and Russian, on desktop and phones, and by keyboard.

## Requirements

### Requirement: R1 Course list

The teacher's page `/teacher` SHALL be the Courses page: the `h1` "Courses", the primary "Add course" in the page header and the teacher's own courses from `GET /api/teacher/courses` in a named table (Title, Language, Actions), newest first, with a "Rename" row action. It SHALL show loading, empty and error states, fit a phone without horizontal scroll, wrap long titles, and take its text from the translation resources in `en` and `ru`.

#### Scenario: web-content-structure/R1-S1 Each course is shown with its title and language
- **GIVEN** the backend returns, newest first, the course "English B1" (instruction language `en`, no target language) and the course "Russian for beginners" (instruction language `en`, target language `ru`)
- **WHEN** the teacher opens `/teacher` at 64rem and wider
- **THEN** there is one `h1` "Courses", the primary "Add course" button in the header, and a table named "Courses" with the column headers Title, Language and Actions
- **AND** the rows are in the order returned, "English B1" first, each title is plain text and not a link
- **AND** the first row's Language cell reads "English" and the second row's reads "English" with a second muted line "Target language: Russian"
- **AND** every row has a "Rename" button whose accessible name is "Rename: " followed by the course title
- **AND** the rail item "Courses" has `aria-current="page"`

#### Scenario: web-content-structure/R1-S2 The teacher lands on the Courses page
- **GIVEN** a teacher, an admin and a student, one at a time, with a logged-in session
- **WHEN** each opens `/` and then, as the teacher, `/teacher`
- **THEN** the teacher is shown the Courses page at `/teacher`, with no redirect away from it and with no extra path
- **AND** the admin and the student see no "Courses" item in the rail or the phone tab bar, and a student opening `/teacher` is sent to `/student` as web-auth R2-S4 says

#### Scenario: web-content-structure/R1-S3 No courses yet
- **GIVEN** the backend returns an empty list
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
- **THEN** the order is the skip link, the rail item and then "Add course" at 64rem and wider, or "Add course" and then the tab bar's items below 64rem, with each row's "Rename" button between "Add course" and the tab bar
- **AND** focus does not leave an open dialog by Tab, and after Escape it returns to "Add course" or to the row's "Rename" button that opened it
