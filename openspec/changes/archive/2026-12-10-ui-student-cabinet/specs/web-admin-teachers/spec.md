# Web admin teachers Specification

## MODIFIED Requirements

### Requirement: R1 Teacher list

The admin page SHALL show one localized Teachers heading, the count from the last successful teacher list response, the search field (R6), the pager (R6) and a named table listing the teachers of the current page with name, email, time zone and status. The page SHALL load them from `GET /api/admin/teachers?page=&size=20&q=`, one page per request and never the whole list, with `page` 0-based and `q` and the page taken from the URL (R6), and the count SHALL be the response's `total` for the current search, not the number of rows; a failed request or a response that is not a page `{items, total}` SHALL show the load-error state, never an empty list. Every later load of the list (after a row action, after create, on Try again) SHALL use the `q` and page in the URL at the moment the request is sent, not those of the moment the action started (R1-S12). Each teacher's name SHALL be a link to that teacher's page (R7), with the name as its accessible name, before the row's badges and actions in the tab order, and the rest of the row unchanged. UI text SHALL come from translation resources. Status badges SHALL pair text with decorative icons. The page SHALL fit a phone screen without horizontal scrolling. A 401 on any of its requests SHALL go through the session-ended flow (web-auth R6). Loading SHALL show plain localized text.

#### Scenario: web-admin-teachers/R1-S1 Each teacher is shown with their status
- **GIVEN** the backend returns an active teacher with a password, an active teacher without a password and a deactivated teacher
- **WHEN** the admin opens `/admin`
- **THEN** there is one main heading, "Teachers", with count 3, and a table named "Teachers" with Name, Status, Time zone and Actions column headers
- **AND** each teacher has a table row with their name, email and time zone
- **AND** their statuses read "Active", "Waiting for password" and "Deactivated"
- **AND** Active has the success tone and right icon, Waiting for password has the neutral tone and clock icon, and Deactivated has the neutral tone and ban icon
- **AND** each teacher's name is a link to `/admin/teachers/<id>` in accent text, whose accessible name is the teacher's name

#### Scenario: web-admin-teachers/R1-S2 No teachers yet
- **GIVEN** the backend returns a page with no items and `total` 0
- **WHEN** the admin opens `/admin`
- **THEN** the localized heading shows count 0 and the primary "Add teacher" button, and the list area shows a translated "no teachers yet" message without an empty table, and the search field is shown and no pager

#### Scenario: web-admin-teachers/R1-S3 List fails to load
- **GIVEN** loading the list fails with a server error
- **WHEN** the admin opens `/admin`
- **THEN** the heading has no count yet, "Add teacher" remains available, and the list area shows a translated error alert with a separate secondary "Try again" button, and the search field is shown
- **AND** pressing it loads the list again and shows the teachers, and focus is on the search field, not on `<body>`

#### Scenario: web-admin-teachers/R1-S4 The page fits a phone screen
- **GIVEN** a teacher with a long email exists and a link has just been issued for them
- **WHEN** `/admin` is shown 360 pixels wide, and then the "Add teacher" dialog is opened
- **THEN** the page has no horizontal scroll and every row's buttons are visible, with each badge's icon and label together even when the badges wrap
- **AND** the dialog's fields and buttons fit the screen without horizontal scroll

#### Scenario: web-admin-teachers/R1-S5 Session ends during an action
- **GIVEN** a link is shown on `/admin`
- **WHEN** the admin presses "Deactivate" on a row, confirms, and the request gets 401
- **THEN** the login page is shown with the translated "your session has ended" message
- **AND** after logging in again `/admin` is shown without the old link

#### Scenario: web-admin-teachers/R1-S6 Loading the teacher list
- **GIVEN** the first teacher list response is held
- **WHEN** the admin opens `/admin`
- **THEN** the list area shows plain localized loading text, no count appears yet, and the Add teacher action remains available
- **AND** the search field is shown and no pager
- **AND** the empty message appears only if the response has no items

#### Scenario: web-admin-teachers/R1-S7 The new teacher's badge is neutral
- **GIVEN** the admin has just created a teacher and their row is pinned first (R2)
- **WHEN** the teacher's row is shown
- **THEN** the translated Just added badge uses the neutral tone and decorative check icon in the name cell with the teacher's name

#### Scenario: web-admin-teachers/R1-S8 A failed refresh keeps the last list and count
- **GIVEN** the teacher list and its count are shown, and the admin successfully issues a new link for a teacher already in that list, triggering a refresh
- **WHEN** the refresh fails
- **THEN** the last successful list and its teacher count stay visible while an error alert and secondary Try again action appear in the list area
- **AND** the issued link is visible in a separate follow row after its teacher, and that additional row is excluded from the count

#### Scenario: web-admin-teachers/R1-S9 Long Russian badges fit the narrow table
- **GIVEN** the Russian admin page is 360 CSS px wide in desktop Chromium on Linux, with a long name, email and time zone on a newly created Waiting for password teacher and with ordinary Active and Deactivated rows
- **WHEN** the newly created teacher's pinned row is shown
- **THEN** its full «Только что добавлена» and «Ожидает пароля» badges are visible with their respective icons, and the overlong Just added label wraps onto multiple lines at word boundaries
- **AND** each badge fits inside its assigned track, and the full label and icon fit inside their badge without clipping or overlap
- **AND** the status badges start at the same horizontal position on every row, the time zones align with their emails, and row actions remain visible below
- **AND** neither the table nor the document scrolls horizontally

#### Scenario: web-admin-teachers/R1-S10 The list is one page and the count is the total
- **GIVEN** the backend has 25 teachers and answers `page=0&size=20` with 20 items and `total` 25
- **WHEN** the admin opens `/admin`
- **THEN** exactly one list request is sent, with `page=0`, `size=20` and no `q`
- **AND** the table has 20 rows and the heading's count is 25

#### Scenario: web-admin-teachers/R1-S11 A reload keeps the current search and page
- **GIVEN** `/admin?q=an&page=2` is shown, so the last list request had `q=an` and `page=1`
- **WHEN** the admin issues a new link for a teacher in the list, or presses Deactivate and confirms, or the request fails and the admin presses Try again
- **THEN** every list request that follows carries `q=an`, `page=1` and `size=20`, and the URL does not change

#### Scenario: web-admin-teachers/R1-S12 A reload after a view change carries the new view
- **GIVEN** `/admin?page=1` shows teachers and the admin presses "New link" (or "Reactivate") on a row, and the request is held
- **WHEN** the admin presses Next, so the URL is `?page=2`, and then the held request ends
- **THEN** the list request that follows the action carries `page=1` (the second page), `size=20` and no `q`, the URL stays `?page=2`, and page 2's rows are not replaced by page 1's
- **AND** the same holds for the reload after create, for Try again, and for a search typed while the action runs (the reload carries the new `q`)

## ADDED Requirements

### Requirement: R7 Teacher page with the teacher's students

`/admin/teachers/<id>`, opened from a teacher's name link (R1), SHALL show the teacher's name as the heading, the student count as a plural phrase (number and word joined by U+00A0), a read-only table "Students" from `GET /api/admin/teachers/<id>/students` and the logout-error banner (web-client R36-S11). The link's state carries only the title and the back target `from`, never the active flag; a lookup fills a missing title and, for an empty list, the flag. Only a 404 is not-found.

#### Scenario: web-admin-teachers/R7-S1 The teacher's name opens the teacher page
- **GIVEN** `/admin` lists the teacher "Anna Smith" whose id needs URL encoding in a test id, and the backend returns two students for them
- **WHEN** the admin presses the name link "Anna Smith", and in a separate run opens the same link in a new tab
- **THEN** `/admin/teachers/<encoded id>` is shown with one main heading "Anna Smith", the title available at once from the row's link, one `GET /api/admin/teachers/<encoded id>/students` request sent and no teachers lookup request sent (the state is present and the list is not empty)
- **AND** in the new tab, which has no state, the lookup request is sent and the title reads "Teacher" first and then "Anna Smith" (R7-S10)
- **AND** on `/admin` the Tab order of the row is the name link, then the row's actions, and the "Just added" badge, the status badge and the actions are unchanged
- **AND** the page's h1 is focused after the press, and not after a first load of the URL

#### Scenario: web-admin-teachers/R7-S2 The students are shown read-only
- **GIVEN** the backend returns the students "Anna Smith" (email, language "en", zone "Europe/Berlin") and "Boris Ivanov" (language "ru", zone "Europe/Moscow") and a third student whose `nativeLanguage` is absent (in a second run null) and a fourth with the code "sv", which the translation resources do not name
- **WHEN** the admin opens the teacher page
- **THEN** a table named "Students" has Name, Native language and Time zone column headers and no Actions or Status column
- **AND** each student has a row with the name, the email under it, the language name ("English", "Russian"), the time zone, in the backend's order; the third's language cell is empty and the fourth's shows "sv"
- **AND** the page has no search field, no pager, no follow row, and no row action or button in the page body (below 64rem the title bar's back button, R7-S11, is the only button)

#### Scenario: web-admin-teachers/R7-S3 The count is a phrase with the right plural
- **GIVEN** the backend returns 1, 2, 5, 21 and 0 students, in separate runs, in English and in Russian
- **WHEN** the admin opens the teacher page
- **THEN** next to the heading on wide screens, and under the title on phones, the count reads "1 student", "2 students", "5 students", "21 students", "0 students" in English
- **AND** in Russian it reads «1 ученик», «2 ученика», «5 учеников», «21 ученик», «0 учеников»
- **AND** the number and the word are joined by U+00A0 (the test compares the exact text, «21 ученик» included)
- **AND** the count is the number of students returned, appears only after a successful load and, for an empty list, after the lookup settles (R7-S6), and is absent while loading and on a load error

#### Scenario: web-admin-teachers/R7-S4 A response that is not a list is a load error
- **GIVEN** the students request answers 200 with a body that is not a list
- **WHEN** the admin opens the teacher page
- **THEN** the page shows the load-error state of R7-S8, with no count, empty text or table
- **AND** the students table has no status column or badge for any student, whatever `active` the backend sends

#### Scenario: web-admin-teachers/R7-S5 The students are loading
- **GIVEN** the students response is held
- **WHEN** the admin opens the teacher page from a row
- **THEN** the page shows the teacher's name as the heading, plain localized loading text in the list area, no count, and neither the empty text nor the table
- **AND** the empty text appears only if the response is an empty list

#### Scenario: web-admin-teachers/R7-S6 An active teacher has no students
- **GIVEN** the backend returns an empty list for a teacher whom the lookup reports active, or the lookup finds no such teacher or fails (the flag is unknown)
- **WHEN** the admin opens the teacher page, with the lookup response held and then released
- **THEN** while the lookup is pending the page shows the loading text, no count and no sentence, and the status region announces nothing
- **AND** when the lookup settles the count reads "0 students" and the list area shows "This teacher has no students yet." (Russian «У учителя пока нет учеников.») without an empty table, and the status region announces that text once

#### Scenario: web-admin-teachers/R7-S7 A deactivated teacher has no students
- **GIVEN** the lookup reports the teacher deactivated and the backend returns an empty list
- **WHEN** the admin opens the teacher page, from the row's link or by a reload, with the lookup response held and then released
- **THEN** while the lookup is pending the page shows the loading text and announces nothing, never the "no students yet" text
- **AND** when the lookup settles the list area shows "This teacher is deactivated and has no students." (Russian «Учитель деактивирован, учеников у него нет.») instead of the "no students yet" text, with the count "0 students", and the status region announces that text once
- **AND** the name link on `/admin` still opens the page
- **AND** after the admin presses the browser's Back from the page, presses "Deactivate" on `/admin` for that teacher and goes Forward, the page shows the deactivated sentence, because the restored state carries no active flag and the lookup runs again

#### Scenario: web-admin-teachers/R7-S8 The students fail to load and Try again works
- **GIVEN** the students request fails with a server error and the heading shows the teacher's name
- **WHEN** the admin opens the teacher page
- **THEN** the heading has no count and the list area shows the alert "The students could not be loaded." with a separate secondary "Try again" button
- **AND** while the retry is pending the alert and "Try again" stay, the button keeps its label, is marked `aria-disabled="true"` (not natively disabled), a press sends no second request, and focus stays on that same button
- **AND** a successful retry shows the table and the count, or the empty text when the list is empty, and moves focus to the h1, not to `<body>`
- **AND** a failed retry keeps the alert and "Try again", and focus is on "Try again", not on `<body>`
- **AND** a retry that answers 404 shows the not-found state of R7-S9 and moves focus to the h1
- **AND** after a failed lookup together with a failed students request, a retry sends the students request and the lookup again, so the title and the flag can be filled

#### Scenario: web-admin-teachers/R7-S9 The teacher is not found
- **GIVEN** the students request answers 404 `NOT_FOUND` for an unknown id, a malformed id and the id of a student, in separate runs
- **WHEN** the admin opens `/admin/teachers/<id>` by a direct open
- **THEN** the title reads "Teacher", a danger message with `role="alert"` says "This teacher could not be found." (Russian «Учитель не найден.») and no count or table is shown
- **AND** a link "Back to Teachers" (Russian «К списку учителей») to `/admin` is shown and opens the Teachers page
- **AND** after a retry that answered 404 the h1 has focus
- **AND** the page is not the application's not-found page and keeps its title bar and rail

#### Scenario: web-admin-teachers/R7-S10 A reload or a direct open finds the title by lookup
- **GIVEN** the admin opens `/admin/teachers/<id>` by reload or by typing the URL, so no row state exists, and the teachers list contains that teacher as "Anna Smith", inactive in one run and active in another
- **WHEN** the page loads, with the lookup response held after the students response, and then released
- **THEN** the students request and the lookup request are both sent at once and, when the students list is not empty, the students are shown without waiting for the lookup, under the title "Teacher" (Russian «Учитель»)
- **AND** when the students list is empty, the page shows the loading text and announces nothing until the lookup settles, then shows the empty text or, for an inactive teacher, the deactivated text (R7-S7), and announces it once
- **AND** when the lookup arrives the title becomes "Anna Smith"
- **AND** when the lookup finds no such teacher, or fails, the students from a 200 response are still shown, the title stays "Teacher", an empty list says "no students yet", and there is no error banner for the lookup
- **AND** a 404 from the students request shows the not-found state (R7-S9) even if the lookup found a teacher with that id

#### Scenario: web-admin-teachers/R7-S11 Back on a phone keeps the search and page of the list
- **GIVEN** the admin is on `/admin?q=an&page=2` below 64rem and opens a teacher's name link
- **WHEN** the teacher page is shown and the admin presses the back button in the title bar
- **THEN** the title bar shows the muted parent line "Teachers", the back button and the teacher's name, and the back button opens `/admin?q=an&page=2` with the search "an" in the field and page 2 shown, and the h1 of the Teachers page is focused
- **AND** after a direct open of the teacher page, or when `from` in the state does not start with `?`, the back button opens `/admin`
- **AND** at 64rem and wider the page has no back button, and the browser's Back returns to the list with the same search and page

#### Scenario: web-admin-teachers/R7-S12 The result is announced once per load
- **GIVEN** the teacher page with a polite status region present from the first render
- **WHEN** the students load, in separate runs with three students, with none and with a failed first load followed by a successful Try again
- **THEN** the region announces "3 students" (the count text), or the empty text of R7-S6 or R7-S7, once per successful load or retry, and announces nothing while loading (a pending lookup with an empty list included) or on a load error
- **AND** the announcement is the same text as the one shown, not a second visible element

#### Scenario: web-admin-teachers/R7-S13 The page fits a phone screen
- **GIVEN** a student with a 40-character email, the time zone "America/Argentina/ComodRivadavia" and a name that wraps, a teacher with a 200-character name, in English and Russian
- **WHEN** the teacher page is shown 360 CSS px wide
- **THEN** each row is a block with the name and the language on the first line and the email and the time zone on the second, with no actions line
- **AND** the title wraps over as many lines as needed without an ellipsis, the count is under it, and the page has no horizontal scroll
- **AND** in Russian at 1024 and 1232 CSS px the table follows web-client R38-S6

#### Scenario: web-admin-teachers/R7-S14 Only an admin reaches the page
- **GIVEN** a logged-in teacher, a logged-in student and a signed-out visitor, one at a time
- **WHEN** each opens `/admin/teachers/<id>`
- **THEN** each goes where the guard sends their role or the login page, as for `/admin`, and no students request is sent

#### Scenario: web-admin-teachers/R7-S15 Session ends on the teacher page
- **GIVEN** the teacher page is shown
- **WHEN** the admin presses "Try again" after an error, or reloads, and a request gets 401
- **THEN** the login page is shown with the translated "your session has ended" message, and after logging in again the admin's page is shown
