## MODIFIED Requirements

### Requirement: R1 Teacher list

The admin page SHALL show one localized Teachers heading, the count from the last successful teacher list, and a named table listing every teacher with name, email, time zone and status. The page SHALL load the teachers from `GET /api/admin/teachers?page=&size=100` (the page size at its maximum) page by page until it holds as many teachers as the response's `total`, and show them all as one list, with the count equal to the number of rows; a failed request or a response that is not a page `{items, total}` SHALL show the load-error state, never an empty list. UI text SHALL come from translation resources. Status badges SHALL pair text with decorative icons. The page SHALL fit a phone screen without horizontal scrolling. A 401 on any of its requests SHALL go through the session-ended flow (web-auth R6). Loading SHALL show plain localized text.

#### Scenario: web-admin-teachers/R1-S1 Each teacher is shown with their status
- **GIVEN** the backend returns an active teacher with a password, an active teacher without a password and a deactivated teacher
- **WHEN** the admin opens `/admin`
- **THEN** there is one main heading, "Teachers", with count 3, and a table named "Teachers" with Name, Status, Time zone and Actions column headers
- **AND** each teacher has a table row with their name, email and time zone
- **AND** their statuses read "Active", "Waiting for password" and "Deactivated"
- **AND** Active has the success tone and right icon, Waiting for password has the neutral tone and clock icon, and Deactivated has the neutral tone and ban icon

#### Scenario: web-admin-teachers/R1-S2 No teachers yet
- **GIVEN** the backend returns a page with no items and `total` 0
- **WHEN** the admin opens `/admin`
- **THEN** the localized heading shows count 0 and the primary "Add teacher" button, and the list area shows a translated "no teachers yet" message without an empty table

#### Scenario: web-admin-teachers/R1-S3 List fails to load
- **GIVEN** loading the list fails with a server error
- **WHEN** the admin opens `/admin`
- **THEN** the heading has no count yet, "Add teacher" remains available, and the list area shows a translated error alert with a separate secondary "Try again" button
- **AND** pressing it loads the list again and shows the teachers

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
- **AND** the empty message appears only if the response has no items

#### Scenario: web-admin-teachers/R1-S7 The new teacher's badge is neutral
- **GIVEN** the admin has just created a teacher and the refreshed list includes them
- **WHEN** the teacher's row is shown
- **THEN** the translated Just added badge uses the neutral tone and decorative check icon in the name cell with the teacher's name

#### Scenario: web-admin-teachers/R1-S8 A failed refresh keeps the last list and count
- **GIVEN** the teacher list and its count are shown, and the admin successfully issues a new link for a teacher already in that list, triggering a refresh
- **WHEN** the refresh fails
- **THEN** the last successful list and its teacher count stay visible while an error alert and secondary Try again action appear in the list area
- **AND** the issued link is visible in a separate follow row after its teacher, and that additional row is excluded from the count
- **AND** the same holds when the refresh's first page succeeds and a later page fails: the previous full list and count stay, and no partial list replaces them

#### Scenario: web-admin-teachers/R1-S9 Long Russian badges fit the narrow table
- **GIVEN** the Russian admin page is 360 CSS px wide in desktop Chromium on Linux, with a long name, email and time zone on a newly created Waiting for password teacher and with ordinary Active and Deactivated rows
- **WHEN** the refreshed list includes the newly created teacher
- **THEN** its full «Только что добавлена» and «Ожидает пароля» badges are visible with their respective icons, and the overlong Just added label wraps onto multiple lines at word boundaries
- **AND** each badge fits inside its assigned track, and the full label and icon fit inside their badge without clipping or overlap
- **AND** the status badges start at the same horizontal position on every row, the time zones align with their emails, and row actions remain visible below
- **AND** neither the table nor the document scrolls horizontally

#### Scenario: web-admin-teachers/R1-S10 Every page of teachers is loaded
- **GIVEN** the backend holds 130 teachers and answers `GET /api/admin/teachers` with pages of at most 100 items and `total` 130
- **WHEN** the admin opens `/admin`
- **THEN** the page requests `page=0&size=100` and `page=1&size=100`, shows 130 rows in the order the backend returned them, and the count reads 130
- **AND** no pager and no search field are shown

#### Scenario: web-admin-teachers/R1-S11 A body that is not a page shows the load error
- **GIVEN** the backend answers `GET /api/admin/teachers` once with a bare JSON array and once with an object that has no `items`
- **WHEN** the admin opens `/admin` in each case
- **THEN** each time the list area shows the translated error alert with the secondary "Try again" button, the heading has no count, and the "no teachers yet" message is not shown

#### Scenario: web-admin-teachers/R1-S12 A failed later page shows the load error
- **GIVEN** the backend holds 130 teachers, the first page request succeeds and the request for `page=1` fails with a server error
- **WHEN** the admin opens `/admin`
- **THEN** the list area shows the translated error alert with "Try again", and no partial list and no count are shown
