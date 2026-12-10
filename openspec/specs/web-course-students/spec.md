# web-course-students Specification

## Purpose
The "Students" section of the teacher's course page in the web client: assigning students to a
course and unassigning them, in English and Russian, on desktop and phones, and by keyboard.

## Requirements

### Requirement: R1 Assign and unassign students on the course page

The course page (web-content-structure R5) SHALL show, once the course and lessons have loaded, a "Students" section with the course's assigned students from `GET /api/teacher/courses/{courseId}/students`; a 404 there gives the page's not-found state. "Assign student" SHALL open a dialog with a native select of students not yet assigned and send `PUT`. "Unassign" SHALL open a confirmation dialog and send `DELETE` only on confirmation. The scenarios give errors, empty states and focus.

#### Scenario: web-course-students/R1-S1 The assigned students are listed under the lessons
- **GIVEN** the course "English B1" with three lessons, the browser time zone fixed to UTC (`timezoneId: 'UTC'`), and the backend returns, by name, the students "Anna Smith" with `assignedAt` 2026-12-01T10:00:00Z, "Boris Ivanov" with 2026-12-03T10:00:00Z and "Zed" with 2026-12-05T10:00:00Z
- **WHEN** the teacher opens `/teacher/courses/c1` at 64rem and wider
- **THEN** under the lessons table there is an `h2` "Students", then the button "Assign student" with a plus icon, placed before the table, then a table named "Assigned students" with the column headers Name and Actions and the rows in the order returned
- **AND** each row shows the name and under it the muted line, formatted by `Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long' })` in the browser zone: "Assigned December 1, 2026", "Assigned December 3, 2026" and "Assigned December 5, 2026" (Russian «Дата прикрепления: 1 декабря 2026 г.», «Дата прикрепления: 3 декабря 2026 г.» and «Дата прикрепления: 5 декабря 2026 г.»), and the word button "Unassign" with the accessible name "Unassign: " followed by the name
- **AND** the section shows no student count and the lessons table, the header and "Add lesson" are unchanged

#### Scenario: web-course-students/R1-S2 The section waits for the course and the lessons
- **GIVEN** the course request and the lesson request are held, and in a second run only the students request is held after both have answered (the students request is a separate request with its own state, started after the course and the lessons answer)
- **WHEN** the teacher opens the course page
- **THEN** in the first run "Loading…" is the only body text under the header (web-content-structure R5-S3) and the page shows no "Students" heading, no "Assign student" button and no table
- **AND** in the second run the lessons table and "Add lesson" are already shown, the "Students" heading and "Loading…" are shown without the "Assign student" button or a table, and the button appears when the students request has answered
- **AND** when either the course request or the lesson request fails, the section is not shown and web-content-structure R5-S5 holds

#### Scenario: web-course-students/R1-S3 No student is assigned
- **GIVEN** the backend returns `[]` for the course's students
- **WHEN** the teacher opens the course page
- **THEN** the section shows the `h2`, the button "Assign student" and the plain text "No students assigned yet. Use the button above to assign the first one." (Russian «Ученики пока не прикреплены. Прикрепите первого кнопкой выше.»), with no table and no second "Assign student" button
- **AND** the text has no `role` and is not announced

#### Scenario: web-course-students/R1-S4 A failed load of the students can be retried
- **GIVEN** the course and the lessons load, and the students request fails with status 500
- **WHEN** the teacher opens the course page, then the backend recovers and the teacher presses "Try again"
- **THEN** the section shows the alert "The assigned students could not be loaded." with a separate secondary "Try again" button, with no "Assign student" button and no table, and the lessons table and "Add lesson" are shown and work, because the section's own request does not hold them
- **AND** while the retry is pending the button is busy and keeps focus, and after the answer the table and the "Assign student" button are shown and focus is on "Assign student"

#### Scenario: web-course-students/R1-S5 A 404 on the students request is the not-found state
- **GIVEN** the course and the lesson requests answer 200 and `GET /api/teacher/courses/c1/students` answers 404 `NOT_FOUND` after the lessons were shown, and in a second run the students request is held until a lesson dialog (rename or delete) is open or a lesson move request is held, then answers 404 `NOT_FOUND`
- **WHEN** the teacher opens the course page
- **THEN** the `h1` reads "Course", even though the lessons table was shown a moment before, the page shows the message and the "Go to courses" link of web-content-structure R5-S6 and no "Add lesson" button, no lessons table and no section
- **AND** a 401 on that request runs the session-ended flow of web-auth R6
- **AND** in the second run the not-found state replaces the page at once, the open dialog is gone, the late answer of the lesson request changes nothing, and focus is on the `h1` "Course" (web-content-structure R5-S6, as R1-S7)

#### Scenario: web-course-students/R1-S6 The assign dialog offers only students who are not assigned
- **GIVEN** the teacher has the students "Anna Smith", "Boris Ivanov", "Zed" and "Zed" (two students with the same name and the emails "zed1@example.com" and "zed2@example.com"), and "Anna Smith" is assigned to the course
- **WHEN** the teacher presses "Assign student"
- **THEN** a dialog titled "Assign a student" opens with a labelled native select "Student" with the placeholder "Choose a student…", the buttons "Cancel" and then the primary "Assign", and the list of the teacher's students is requested when the dialog opens
- **AND** the select offers "Boris Ivanov", "Zed (zed1@example.com)" and "Zed (zed2@example.com)" in name order, not "Anna Smith", and a name that occurs once has no email in its label
- **AND** while the list is loading the dialog shows "Loading…", "Assign" is disabled and focus is on "Cancel"; once the select appears focus moves to it if focus is on "Cancel" or on the "Try again" button that the select replaced, else it stays where it is
- **AND** with a teacher of 120 students, loaded in two pages by `listStudents()`, the select offers every student not assigned

#### Scenario: web-course-students/R1-S7 A student is assigned
- **GIVEN** the assign dialog is open and the backend answers the `PUT` with 204 and then the students list with the new student included
- **WHEN** the teacher chooses "Boris Ivanov" and presses "Assign"
- **THEN** the request is `PUT /api/teacher/courses/c1/students/{id}` with no body; after the 204 the dialog stays open with "Assign" busy (as R1-S9) and the page's lock stays held until the re-`GET` of the assigned list answers, then the dialog closes and the row "Boris Ivanov" is in the table in name order
- **AND** the status "Boris Ivanov is assigned to this course." (Russian «Ученик прикреплён к курсу: Boris Ivanov.») is shown above the table with `role="status"`, and focus returns to "Assign student"
- **AND** in a second run the `PUT` answers 204 and the students re-`GET` fails with status 500: the dialog closes when the re-`GET` answers, the status "Boris Ivanov is assigned to this course." is not shown, the section shows its load error with "Try again" (the assignment is not lost, the retry shows it), and focus is on "Try again"
- **AND** in a third run where the re-`GET` answers 404 `NOT_FOUND` the dialog closes and the page shows the not-found state of R1-S5

#### Scenario: web-course-students/R1-S8 Assigning without a choice is refused
- **GIVEN** the assign dialog is open with the select ready and nothing chosen
- **WHEN** the teacher presses "Assign"
- **THEN** no request is sent, the text "Choose a student." is shown under the select with an alert icon, the select has `aria-invalid="true"` and `aria-describedby`, and focus is on the select

#### Scenario: web-course-students/R1-S9 The assign dialog is locked while the request runs and failures stay in it
- **GIVEN** the `PUT` request is held, and in a second run it fails with status 500
- **WHEN** the teacher chooses a student and presses "Assign"
- **THEN** while held, "Assign" is disabled, reads "Assigning…", has `aria-busy="true"` and keeps its width, "Cancel" and the close control are disabled and Escape does nothing
- **AND** in the second run the translated generic error is shown as an alert banner in the dialog, the dialog stays open, the choice stays, focus is on the "Assign" button that was pressed, and the table and the status are unchanged

#### Scenario: web-course-students/R1-S10 The student list of the dialog cannot be loaded or is empty
- **GIVEN** the teacher's students request fails with status 500 in one run, returns `[]` in a second run, and returns only students who are already assigned in a third run
- **WHEN** the teacher presses "Assign student"
- **THEN** in the first run the dialog shows an alert "Your students could not be loaded." with a secondary "Try again", which reloads the list, and "Cancel" is the only other button; while the retry is pending "Try again" is busy and keeps focus, and after a successful retry the select is shown and focus is on the select
- **AND** in the second run a neutral banner with `role="status"` reads "You have no students yet. Add a student on the Students page first.", followed by the link "Go to students" to `/teacher/students` and the single button "Close"
- **AND** in the third run a neutral banner with `role="status"` reads "All your students are already assigned to this course." with the single button "Close"
- **AND** in the second and third runs there is no select and no "Assign" button, and focus is on "Close" (not on the link, not on `<body>`); when the list answers with none or all-assigned after a retry or while focus was on "Cancel", focus is on "Close"

#### Scenario: web-course-students/R1-S11 A student that no longer exists
- **GIVEN** the assign dialog is open and the `PUT` is answered with 404 `NOT_FOUND`, the course check `GET /api/teacher/courses/c1` answers 200 and the students list no longer holds that student
- **WHEN** the teacher chooses a student and presses "Assign"
- **THEN** the dialog stays open, shows the alert "This student no longer exists. The list has been updated.", the list of the dialog is requested again and the select is cleared, and focus is on the select
- **AND** in a second run where the course check also answers 404, the dialog closes and the page shows the not-found state of web-content-structure R5-S6 with the `h1` focused
- **AND** in a third run where the course check answers 500, the dialog stays open with the translated generic error as an alert banner, the choice is cleared, the message "This student no longer exists." is not shown, and focus is on the "Assign" button

#### Scenario: web-course-students/R1-S12 Cancel and Escape close the assign dialog without a request
- **GIVEN** the assign dialog is open
- **WHEN** the teacher presses "Cancel", in a second run presses Escape, and in a third run presses Escape twice
- **THEN** in every run the dialog closes, no `PUT` is sent, the table is unchanged, and focus is on "Assign student"
- **AND** in the third run the page stays usable after the second Escape
- **AND** when the dialog is closed while its student list is still loading, a late answer (success or failure) changes nothing and shows no error, and a dialog reopened meanwhile shows only the answer of its own request, never a list or an assigned set of the earlier one

#### Scenario: web-course-students/R1-S13 The unassign dialog asks first and puts the safe choice first
- **GIVEN** the table holds "Anna Smith"
- **WHEN** the teacher presses the "Unassign" button of "Anna Smith"
- **THEN** a dialog titled "Unassign Anna Smith?" opens with the text "The student no longer sees the course, and the lessons opened for them are closed. Assigning the course again starts with all lessons closed." and the buttons "Keep student" (secondary) and then "Unassign student" (danger), and focus is on "Keep student"
- **AND** no request is sent, and on a screen below 64rem the buttons are stacked with "Keep student" first

#### Scenario: web-course-students/R1-S14 Keeping the student closes the dialog without a request
- **GIVEN** the unassign dialog is open
- **WHEN** the teacher presses "Keep student", and in a second run presses Escape
- **THEN** in both runs the dialog closes, no request is sent, the table is unchanged, and focus is on the "Unassign" button that opened it

#### Scenario: web-course-students/R1-S15 An unassigned student is removed and focus moves on
- **GIVEN** the table holds "Anna Smith", "Boris Ivanov" and "Zed", and the backend answers the `DELETE` with 204
- **WHEN** the teacher unassigns "Boris Ivanov"
- **THEN** the request is `DELETE /api/teacher/courses/c1/students/{id}`, the dialog closes, the row is removed at once without a reload, and the status "Boris Ivanov is unassigned from this course." is shown above the table with `role="status"`
- **AND** the status sits above the table; after unassigning the only student, with no table, it sits between "Assign student" and the empty text
- **AND** focus is on the "Unassign" button of "Zed", the row that took its place
- **AND** after unassigning the last row focus is on the "Unassign" button of the row before it, and after unassigning the only student focus is on "Assign student" and the empty text is shown

#### Scenario: web-course-students/R1-S16 The unassign dialog is locked while the request runs and failures stay in it
- **GIVEN** the `DELETE` request is held, and in a second run it fails with status 500
- **WHEN** the teacher presses "Unassign student"
- **THEN** while held, "Unassign student" is disabled, reads "Unassigning…", has `aria-busy="true"` and keeps its width, "Keep student" and the close control are disabled and Escape does nothing
- **AND** in the second run the generic error banner is shown in the dialog, the dialog stays open, the row stays, no status is shown, and focus is on the "Unassign student" button that was pressed

#### Scenario: web-course-students/R1-S17 A student who is already unassigned
- **GIVEN** the backend answers the `DELETE` with 404 `NOT_FOUND`
- **WHEN** the teacher confirms the unassignment
- **THEN** the dialog closes, the row is removed without a reload, and the message "This student is no longer assigned. The list has been updated." is shown above the table as an alert (with no table left, between "Assign student" and the empty text)
- **AND** focus is on the "Unassign" button of the next row, else the previous row, else "Assign student"

#### Scenario: web-course-students/R1-S18 Row actions are ignored while a request runs
- **GIVEN** a lesson position request (a move or a delete of a lesson) is held, and in a second run the `PUT` of an assignment answered 204 and the re-`GET` of the assigned list is held
- **WHEN** in the first run the teacher presses "Assign student" or a row's "Unassign"; in the second run the teacher looks at the page
- **THEN** in the first run no dialog opens and no second request is sent, and the buttons are not disabled
- **AND** in the second run the assign dialog is still open with "Assign" busy, "Cancel" and the close control disabled and Escape doing nothing (R1-S9), and the page behind it is inert, so no lesson button, "Assign student" or "Unassign" can be pressed until the re-`GET` settles (rows, load error or not-found as R1-S7)
- **AND** the lessons and the students share the same lock (the one `actionLock` ref of the page), so a dialog of the students section can never overlap a lesson action, and the lock stays held from the `PUT` until the re-`GET` settles

#### Scenario: web-course-students/R1-S19 The status of the section is replaced by the next action
- **GIVEN** the status "Boris Ivanov is assigned to this course." is shown in the section
- **WHEN** the teacher presses "Assign student" (the press opens the dialog) or an "Unassign" button, and in a second run presses a lesson action such as "Down", and in a third run moves a lesson and the lessons reload
- **THEN** in the first run the status of the section is cleared when the press opens the dialog, as for the lessons (web-content-structure R6-S14), and a later status or alert (including the alert of R1-S17) replaces the earlier one, so the page never shows two messages of the section and the lessons status at once
- **AND** in the second run the section's status is cleared and the lessons status shows
- **AND** in the third run the lesson reload does not request the students again: the rows, the status and the section's state are unchanged
- **AND** with a table the status sits above the table, with no table it sits between the button and the empty text

#### Scenario: web-course-students/R1-S20 The session ends during a request
- **GIVEN** a logged-in teacher with the assign dialog open, and in a second run the unassign dialog open
- **WHEN** the `PUT`, the `DELETE`, the students list request or the dialog's student list request is answered with 401, one per run
- **THEN** in every run the session-ended flow of web-auth R6 runs and the login page is shown, with no dialog left open over it

### Requirement: R2 The course students in Russian, on phones and by keyboard

With the UI language `ru` the section, both dialogs and their messages SHALL show Russian text that follows `design-code.md` "Copy and languages", in neutral tone. The section and the dialogs SHALL fit 360 CSS px in both languages and work at 200% zoom. The dialogs SHALL be native `<dialog>` elements, reachable and closable by keyboard, returning focus to their opener, and every control SHALL be reachable by keyboard in a meaningful order. Plural and number forms follow web-client R15 and R16.

#### Scenario: web-course-students/R2-S1 The section and dialogs read in Russian
- **GIVEN** the UI language is `ru`, the browser time zone fixed to UTC, the course "Английский B1" with the assigned students «Анна Иванова» (`assignedAt` 2026-12-01T10:00:00Z) and «Борис Петров» (2026-12-03T10:00:00Z), and the teacher's student «Вера Сидорова» not assigned
- **WHEN** the teacher opens the course page, the assign dialog, an assign without a choice, an assign, an unassign dialog, an unassign, an unassign answered with 404, an assign answered with 404, and the empty and all-assigned states of the assign dialog
- **THEN** the section reads «Ученики», the button «Прикрепить ученика», the table is named «Прикреплённые ученики» with the columns «Имя» and «Действия», each row shows the line «Дата прикрепления: 1 декабря 2026 г.» (and «Дата прикрепления: 3 декабря 2026 г.») and the button «Открепить» with the accessible name «Открепить: » and the student's name
- **AND** the assign dialog reads «Прикрепление ученика», the field «Ученик» with the placeholder «Выберите ученика…», the error «Выберите ученика.», and the buttons «Отмена» and «Прикрепить», busy «Прикрепление…»
- **AND** the unassign dialog reads «Открепить ученика: Анна Иванова?» with the text «Ученик больше не видит курс, а открытые для него уроки закрываются. После повторного прикрепления все уроки закрыты.», the buttons «Оставить ученика» and «Открепить ученика», busy «Открепление…»
- **AND** the statuses read «Ученик прикреплён к курсу: …» and «Ученик откреплён от курса: …», the gone messages «Этого ученика больше нет. Список обновлён.» and «Этот ученик уже не прикреплён. Список обновлён.»
- **AND** the empty section text reads «Ученики пока не прикреплены. Прикрепите первого кнопкой выше.», the load errors «Не удалось загрузить прикреплённых учеников.» and «Не удалось загрузить список учеников.», the dialog banners «Учеников пока нет. Сначала добавьте ученика на странице «Ученики».» with the link «К списку учеников», «Все ваши ученики уже прикреплены к этому курсу.» with «Закрыть», and no text is English

#### Scenario: web-course-students/R2-S2 The section and dialogs fit a phone in both languages
- **GIVEN** the UI language is `en` in one run and `ru` in another, at 360 CSS px, with a student whose 60-letter Cyrillic name has no spaces and a student with a short name
- **WHEN** the teacher opens the course page, the assign dialog with the select open and with a field error, the unassign dialog and the empty and error states of the section and the dialog, after an assign and after an unassign of the long-named student
- **THEN** in every case the page has no horizontal scroll, the long name wraps and is never truncated, in the table, in the dialog title "Открепить ученика: <name>?" and in the status banner "Ученик откреплён от курса: <name>.", the dialog fits the screen and scrolls inside itself when it is taller than the viewport, and the dialog buttons are stacked with "Cancel" or the safe choice above the primary or danger button
- **AND** the section is one column with the `h2`, the button under it, and each row shows the name, the date line and then the "Unassign" button on its own line
- **AND** in `ru` with the main container 72rem or less and the window 64rem or wider, the single «Открепить» button sits under the name (the `primary-fit` shape rule applies as it is, decided), and with a wider main container it sits beside the name
- **AND** the last row is not hidden by the fixed tab bar, and the arrow of the native select is inset like text

#### Scenario: web-course-students/R2-S3 Keyboard order, Escape and focus return
- **GIVEN** a teacher on the course page with two lessons and two assigned students, at 64rem and wider, and in a second run below 64rem
- **WHEN** the teacher tabs from the top of the page, opens each dialog with Enter and closes it with Escape
- **THEN** the order is the page controls of web-content-structure R8-S3, the lesson rows' buttons, then "Assign student", then each student row's "Unassign", then the tab bar below 64rem
- **AND** in the assign dialog the order is the close control, the select, "Cancel" and "Assign", and focus does not leave an open dialog by Tab
- **AND** after Escape or "Cancel" focus returns to "Assign student", and after Escape or "Keep student" on the unassign dialog it returns to the "Unassign" button that opened it

#### Scenario: web-course-students/R2-S4 The section works at 200% zoom
- **GIVEN** a course page with assigned students, at 200% browser zoom
- **WHEN** the teacher uses the section and opens each dialog
- **THEN** the page has no horizontal scroll and no control or text is clipped
