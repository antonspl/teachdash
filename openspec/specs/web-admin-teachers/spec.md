# web-admin-teachers Specification

## Purpose
The admin's page in the web client for managing teacher accounts: the teacher list,
creating teachers, deactivating and reactivating them, and handing out set-password
links.

## Requirements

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

### Requirement: R2 Create a teacher

An "Add teacher" button at the top of the page SHALL open a modal dialog with name,
email, time zone and native language. The time zone SHALL be chosen from the browser's
time zones plus `UTC`, with the browser's own zone preselected. The native language SHALL
be a required select with no language preselected, whose options are the codes returned
by `GET /api/languages`, shown with names from the translation resources (a code with no name is shown as the code itself). Nothing SHALL
be sent until a language is chosen; if the list cannot be loaded, the dialog SHALL show a
translated error with a "Try again" button. On success the dialog SHALL close, the
link SHALL be shown (R3), and the page SHALL send one lookup of the new teacher with `q` set to their email, `page=0` and `size=100`, pin the item whose `id` equals the created id first in the view that was current (the `q` and page in the URL) when the lookup was sent, whatever that `q` and page are and without changing them, with a translated Just added badge, and load the list again with that `q` and page; the pinned row appears once and the view may then hold one row more than the page size. The lookup matches a substring of name or email, so other teachers may come back; only the item with the created id is pinned. The lookup has its own request sequence and never cancels, or is cancelled by, the list load. If the lookup is not sent (an email longer than 200 characters, counted as the backend counts them, in UTF-16 units), fails, answers without the created id, or answers after the view changed, there SHALL be no pin, no badge and no error, and the link is shown above the list (R3); a 401 is the exception and ends the session as for any request (R1). While the pin lasts, each reload of the view, Try again included, repeats the lookup, so the pinned row shows current data and actions; if a repeated lookup fails or no longer finds the created id while the pin lasts, the pin and the badge end, with no error, and focus that was on the pinned row, or would otherwise be lost, goes to "Add teacher". The pin SHALL end, and the badge with it, at the next search or page change. On failure of the create the dialog SHALL stay open with the entered values.

#### Scenario: web-admin-teachers/R2-S1 Admin creates a teacher
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the admin presses "Add teacher", enters a name, a new email, a time zone and a native language, and submits
- **THEN** the dialog closes and the new teacher is the first row of the list; the lookup request carried `q` equal to the new email, `page=0` and `size=100`
- **AND** the set-password link is shown in a separate adjacent table row immediately after the new teacher, in one cell spanning all table columns

#### Scenario: web-admin-teachers/R2-S2 The browser's time zone is preselected
- **GIVEN** the browser's time zone is "Europe/Moscow"
- **WHEN** the admin opens the "Add teacher" dialog
- **THEN** the time zone select shows "Europe/Moscow" and also offers "UTC"

#### Scenario: web-admin-teachers/R2-S3 Email already in use
- **GIVEN** the backend answers the create request with 409 `EMAIL_TAKEN`
- **WHEN** the admin submits the dialog
- **THEN** the dialog stays open with the translated `EMAIL_TAKEN` message
- **AND** the entered name, email, time zone and language stay in the form

#### Scenario: web-admin-teachers/R2-S4 Backend rejects the fields
- **GIVEN** the backend answers the create request with 400 `VALIDATION_FAILED`
- **WHEN** the admin submits the dialog
- **THEN** the dialog stays open with a translated message asking the admin to check the fields or try another time zone, and the entered values stay

#### Scenario: web-admin-teachers/R2-S5 The form is not sent twice
- **GIVEN** a create request is in progress
- **WHEN** the admin presses the same submit button again (found, while the request runs, by its busy label, `adminTeachers.create.submitting`, web-client R29)
- **THEN** no second request is sent
- **AND** that button and "Cancel" are disabled, and the submit button has `aria-busy="true"`

#### Scenario: web-admin-teachers/R2-S6 Network failure on create
- **GIVEN** the create request fails without reaching the backend
- **WHEN** the admin submits the dialog
- **THEN** the dialog stays open with the translated generic error, the entered values stay and the submit button works again

#### Scenario: web-admin-teachers/R2-S7 Cancelling the dialog
- **GIVEN** the admin opened the "Add teacher" dialog and typed a name
- **WHEN** the admin presses "Cancel", or presses Escape
- **THEN** the dialog closes, no request is sent and focus returns to the "Add teacher" button
- **AND** opening the dialog again shows an empty form

#### Scenario: web-admin-teachers/R2-S8 The new teacher stays first until a reload
- **GIVEN** the backend returns the list sorted by name, with the new teacher "Zoe Young" last
- **WHEN** the admin creates "Zoe Young"
- **THEN** "Zoe Young" is the first row and is marked with a translated "Just added" badge beside the name
- **AND** a row action or another reload of the same view keeps "Zoe Young" first with the label, and after a reload of the page, or the next search or page change, the list is in the backend's order without the label

#### Scenario: web-admin-teachers/R2-S9 The language select starts empty
- **GIVEN** the backend lists the languages "de", "en" and "ru"
- **WHEN** the admin opens the "Add teacher" dialog
- **THEN** the language select has no language selected and offers exactly "German", "English" and "Russian"

#### Scenario: web-admin-teachers/R2-S10 No language, no request
- **GIVEN** the "Add teacher" dialog with a name, an email and a time zone filled in and no language chosen
- **WHEN** the admin submits the dialog
- **THEN** no request is sent, and a translated message at the language select asks for a language

#### Scenario: web-admin-teachers/R2-S11 The request carries the language
- **GIVEN** the "Add teacher" dialog filled in with the language "German"
- **WHEN** the admin submits the dialog
- **THEN** the create request carried the native language "de"

#### Scenario: web-admin-teachers/R2-S12 A language the backend rejects
- **GIVEN** the backend answers the create request with 400 `VALIDATION_FAILED` and `errors` `[{field: "nativeLanguage", code: "INVALID_FORMAT"}]`
- **WHEN** the admin submits the dialog
- **THEN** the dialog stays open with the translated `INVALID_FORMAT` message at the language select, and the entered values stay

#### Scenario: web-admin-teachers/R2-S13 The language list does not load
- **GIVEN** loading the languages fails with a server error, and then succeeds
- **WHEN** the admin opens the "Add teacher" dialog, fills in the other fields and submits, and then presses "Try again"
- **THEN** a translated error with a "Try again" button is shown and no request is sent on submit, and after "Try again" the error is gone, the other values stay and the select offers the languages

#### Scenario: web-admin-teachers/R2-S14 A language with no name shows its code
- **GIVEN** the backend lists the languages "de" and "sv", and the translation resources have no name for "sv"
- **WHEN** the admin opens the "Add teacher" dialog
- **THEN** the language select offers "German" and "sv"

#### Scenario: web-admin-teachers/R2-S15 Adding a teacher keeps the search and the page
- **GIVEN** `/admin?q=an&page=2` is shown and the backend has no "Zoe Young" among its results for that search, and the lookup for her email returns her
- **WHEN** the admin creates "Zoe Young" with the email "zoe@example.com"
- **THEN** the URL is still `?q=an&page=2`, the search field still holds "an", and the pager still reads "Page 2 of" the same total
- **AND** "Zoe Young" is the first row with the Just added badge, followed by the rows of the response for `q=an` page 2, and the heading's count is that response's `total`

#### Scenario: web-admin-teachers/R2-S16 The pin ends on the next search or page change
- **GIVEN** "Zoe Young" is pinned first with the Just added badge and her link is shown after her row
- **WHEN** the admin changes the search or presses the pager's Next
- **THEN** the list shows the response's rows only and no row carries the Just added badge

#### Scenario: web-admin-teachers/R2-S17 A row action on the pinned row shows its new data
- **GIVEN** "Zoe Young" is pinned first and her row is not in the response for the current view, and her Deactivate is available
- **WHEN** the admin deactivates her and the list reloads, with the lookup repeated
- **THEN** her pinned row shows "Deactivated" with the Reactivate action, still first and without having doubled, and focus is on her Reactivate button, not on `<body>`

#### Scenario: web-admin-teachers/R2-S18 A lookup that fails or finds nothing leaves no pin and no error
- **GIVEN** the create succeeds and the list reload succeeds
- **WHEN** the lookup fails with a server error, or answers 200 without an item whose `id` is the created id
- **THEN** no row carries the Just added badge, no error alert is shown, and the issued link is shown above the list with its note
- **AND** the list is the response of the view only, and "Try again" is not shown
- **AND** if the lookup answers 401 instead, the login page is shown with the "your session has ended" message, as for any request

#### Scenario: web-admin-teachers/R2-S19 A colliding email pins the created teacher only
- **GIVEN** the teachers "Joann Lee" with "joann+1@x.com" exists, and the admin creates "Ann Fox" with "ann+1@x.com"
- **WHEN** the lookup with `q=ann+1@x.com` (the `+` encoded as `%2B`) returns both teachers
- **THEN** "Ann Fox" is pinned first with the badge and the issued link after her row, and "Joann Lee" is not pinned and has no badge

#### Scenario: web-admin-teachers/R2-S20 A very long email is not looked up
- **GIVEN** the admin creates a teacher whose email is 250 characters long
- **WHEN** the create succeeds and the list reloads
- **THEN** no lookup request is sent, no error is shown, and the issued link is shown above the list

#### Scenario: web-admin-teachers/R2-S21 A search before the lookup answers drops the pin
- **GIVEN** the create succeeded and the lookup response is held
- **WHEN** the admin types a new search text so that the URL changes, and then the lookup answers with the created teacher
- **THEN** the teacher is not pinned and has no badge, the view shows the rows of the new search only, and the issued link is shown above the list

#### Scenario: web-admin-teachers/R2-S22 A repeated lookup that fails ends the pin
- **GIVEN** "Zoe Young" is pinned first and her row is not in the response for the current view, her Deactivate is available and has focus
- **WHEN** the admin deactivates her, the list reload succeeds and the repeated lookup fails with a server error
- **THEN** her pinned row and the Just added badge are gone, no error alert is shown, the list is the response of the view only, and focus is on "Add teacher", not on `<body>`
- **AND** her issued link, if shown, is above the list (R3-S9)

### Requirement: R3 Issued link

A link SHALL be shown once in a separate full-span table row immediately after its teacher, as plain text and not as a link,
with "Copy" and "Close" and a note: shown only now, works once within 7 days, replaces
any earlier unused link, not to be opened in this browser. Only one link SHALL be
shown: a new one closes the old one. Only "Close" or a new link SHALL remove it. If
the teacher's row is not in the shown view (no pin because the lookup failed, found nothing or was not sent (R2); a search or page change that ended the pin), the link SHALL be shown above the list. Close SHALL restore focus to the available issuing action or Add teacher.

#### Scenario: web-admin-teachers/R3-S1 Link is shown as text with a note
- **GIVEN** the backend returned a set-password link for "Anna Smith"
- **WHEN** the link is shown
- **THEN** the full link text is shown in a labelled, selectable read-only field for "Anna Smith", no element with role `link` holds it, and the note is shown
- **AND** Copy is the primary action of the issued-link group and Close is secondary

#### Scenario: web-admin-teachers/R3-S2 Copy puts the link on the clipboard
- **GIVEN** a link is shown
- **WHEN** the admin presses "Copy"
- **THEN** the clipboard holds the full link and a translated "Copied" confirmation is shown below the actions as a success status message

#### Scenario: web-admin-teachers/R3-S3 Copy fails
- **GIVEN** a link is shown and the browser refuses clipboard access
- **WHEN** the admin presses "Copy"
- **THEN** a translated neutral status message below the actions asks the admin to copy the link by hand, and the field has focus with the whole link text selected

#### Scenario: web-admin-teachers/R3-S4 Closing the link box
- **GIVEN** a link was issued from a row action and that action is still available
- **WHEN** the admin presses "Close"
- **THEN** the link is no longer on the page and keyboard focus returns to the issuing action

#### Scenario: web-admin-teachers/R3-S5 Link stays when the list fails to reload
- **GIVEN** the create request succeeds with a link and the lookup returns the teacher
- **WHEN** loading the list again fails
- **THEN** the teacher's pinned row is shown first with the rows that were on the page before, the link is in the full-span row after the pinned row, and the list's error and "Try again" are shown
- **AND** pressing "Try again" reloads the view and repeats the lookup, so the pinned row shows current data
- **AND** if the reload then succeeds and the repeated lookup fails, the pin and the badge end with no error, and focus is on the search field (the Try again rule wins over "Add teacher"), not on `<body>`

#### Scenario: web-admin-teachers/R3-S6 A new link moves to its teacher's row
- **GIVEN** a link for "Anna Smith" is shown immediately after her teacher row
- **WHEN** the admin presses the link button in the row of "Bob Brown" and gets a link
- **THEN** the link for "Bob Brown" is shown in its full-span row immediately after his teacher row
- **AND** no link box or follow row is left after "Anna Smith"
- **AND** dismissing Bob's link removes it and returns keyboard focus to Bob's issuing action

#### Scenario: web-admin-teachers/R3-S7 Closing the link when its issuing action is unavailable
- **GIVEN** a link is shown and its issuing action is absent or disabled, for example a Reactivate button replaced by the teacher's active row actions
- **WHEN** the admin presses "Close"
- **THEN** the link is removed and keyboard focus goes to Add teacher

#### Scenario: web-admin-teachers/R3-S8 A standalone link keeps its state when its teacher arrives
- **GIVEN** a just-created teacher's by-email lookup request is held (the list reload has already answered without them), so their issued link is shown above the list, with its Copy feedback visible and focus within the box
- **AND** in a separate run the admin deliberately moves focus to the available Add teacher button during the held lookup
- **WHEN** the held lookup succeeds and returns that teacher
- **THEN** the same active link appears once, in the full-span row immediately after the pinned teacher
- **AND** the Copy feedback persists, with focus restored to the equivalent control in the moved box if focus was still inside it
- **AND** in the separate run Add teacher retains focus

#### Scenario: web-admin-teachers/R3-S9 The link stays when the pin ends
- **GIVEN** a link was issued by creating "Zoe Young", whose row is pinned first with the link after it
- **WHEN** the admin changes the search or the page and the response does not hold "Zoe Young"
- **THEN** the Just added badge is gone and the same link box, with its Copy feedback, is shown above the list until "Close" or a new link
- **AND** if the response does hold "Zoe Young", the link box is in the full-span row after her row

#### Scenario: web-admin-teachers/R3-S10 Both the lookup and the reload fail
- **GIVEN** the create request succeeds with a link
- **WHEN** the lookup fails and loading the list again fails
- **THEN** the link is shown above the list with the teacher's name, together with the list's error and "Try again", and no row carries the badge
- **AND** pressing "Try again" reloads the view only, sends no lookup because no pin lasts, and the link stays above the list

### Requirement: R4 Deactivate and reactivate

Deactivating SHALL first open a modal dialog naming the teacher and warning that the teacher can no longer sign in, that the teacher's students are removed and their course assignments, lesson access, answers and answer files are deleted, that the teacher's share links are deleted, and that reactivating restores none of the deleted data. Only confirming SHALL send the request, once. Reactivating SHALL need no confirmation. After either action, successful or not, the list SHALL load again.

#### Scenario: web-admin-teachers/R4-S1 Deactivate asks first
- **GIVEN** an active teacher "Anna Smith" in the list
- **WHEN** the admin presses "Deactivate" on her row
- **THEN** a modal dialog names "Anna Smith" and its text reads "Anna Smith will no longer be able to sign in. All of their students are removed from the teacher, so the students' course assignments, lesson access and answers, with their answer files, are deleted. Share links to Anna Smith's courses and lessons are deleted too. Reactivating the account later does not bring back any of the deleted data."
- **AND** the safe dismissal is labeled "Keep active", the confirmation is labeled "Deactivate", and no request has been sent

#### Scenario: web-admin-teachers/R4-S2 Confirming deactivates the teacher once
- **GIVEN** the deactivate dialog for an active teacher is open
- **WHEN** the admin presses the dialog's "Deactivate" twice quickly
- **THEN** exactly one deactivate request is sent for that teacher
- **AND** while it runs, the same button shows its busy label (`adminTeachers.deactivate.confirming`, web-client R29), is disabled and has `aria-busy="true"`, and "Keep active" is disabled
- **AND** the dialog closes and the teacher's status reads "Deactivated"

#### Scenario: web-admin-teachers/R4-S3 Cancelling changes nothing
- **GIVEN** the deactivate dialog is open
- **WHEN** the admin presses "Keep active", or presses Escape
- **THEN** the dialog closes, no request is sent and the teacher stays active

#### Scenario: web-admin-teachers/R4-S4 Reactivating a teacher who has a password
- **GIVEN** a deactivated teacher who has set a password
- **WHEN** the admin presses "Reactivate" and the backend answers 204
- **THEN** the teacher's status reads "Active" and no link is shown

#### Scenario: web-admin-teachers/R4-S5 Reactivating a teacher who never set a password
- **GIVEN** a deactivated teacher who never set a password
- **WHEN** the admin presses "Reactivate" and the backend answers 200 with a link
- **THEN** the returned link is shown for that teacher (R3) and their status reads "Waiting for password"

#### Scenario: web-admin-teachers/R4-S6 A failed deactivation is reported
- **GIVEN** the backend answers the deactivate request with 404 `NOT_FOUND`
- **WHEN** the admin confirms the dialog
- **THEN** the dialog closes, the translated `NOT_FOUND` message is shown and the list loads again

#### Scenario: web-admin-teachers/R4-S7 A failed reactivation is reported
- **GIVEN** the backend answers the reactivate request with 500 `INTERNAL_ERROR`
- **WHEN** the admin presses "Reactivate"
- **THEN** the translated `INTERNAL_ERROR` message is shown, the list loads again and the row's buttons work again

#### Scenario: web-admin-teachers/R4-S8 Focus moves into the dialog and back
- **GIVEN** an active teacher in the list
- **WHEN** the admin opens the deactivate dialog and then cancels it
- **THEN** focus is inside the dialog while it is open, and returns to that row's "Deactivate" button after it closes

#### Scenario: web-admin-teachers/R4-S9 The warning in Russian
- **GIVEN** the UI language is `ru` and an active teacher "Вера" in the list
- **WHEN** the admin presses «Деактивировать» on her row
- **THEN** the dialog's text reads «Вера больше не сможет войти в систему. Все ученики будут откреплены от учителя, поэтому их прикрепления к курсам, доступ к урокам и ответы вместе с файлами ответов будут удалены. Ссылки для общего доступа к курсам и урокам тоже будут удалены. Если позже активировать учётную запись снова, ничего из удалённого не вернётся.»
- **AND** the safe dismissal is labeled «Оставить активной», the confirmation is labeled «Деактивировать», and no request has been sent

### Requirement: R5 New link for an active teacher

Each active teacher's row SHALL offer a new link: "New invite link" when the teacher has
no password yet, "Password reset link" otherwise. Pressing it SHALL request a reset link
and show it (R3). A deactivated teacher's row SHALL NOT offer a link. While any request
for a row is in progress, none of that row's buttons SHALL send another.

#### Scenario: web-admin-teachers/R5-S1 New invite link for a teacher without a password
- **GIVEN** an active teacher "Anna Smith" who has no password yet
- **WHEN** the admin presses "New invite link" on her row
- **THEN** a reset link is requested for her and the returned link is shown for "Anna Smith"

#### Scenario: web-admin-teachers/R5-S2 Password reset link for a teacher with a password
- **GIVEN** an active teacher who has a password
- **WHEN** the admin looks at the row
- **THEN** the row offers "Password reset link" and not "New invite link"

#### Scenario: web-admin-teachers/R5-S3 No link for a deactivated teacher
- **GIVEN** a deactivated teacher
- **WHEN** the admin looks at the row
- **THEN** the row offers "Reactivate" and no link button

#### Scenario: web-admin-teachers/R5-S4 A row's buttons wait for its request
- **GIVEN** a link request for a teacher is in progress
- **WHEN** the admin presses that row's link button again (the same button, now showing its busy label, `adminTeachers.busy.inviteLink` or `adminTeachers.busy.resetLink`, web-client R29), or its "Deactivate"
- **THEN** no second request is sent and no dialog opens
- **AND** the pressed button is disabled and has `aria-busy="true"`, and the row's other buttons are disabled and keep their own labels

#### Scenario: web-admin-teachers/R5-S5 A failed link request is reported
- **GIVEN** the backend answers the reset link request with 403 `CSRF_INVALID`
- **WHEN** the admin presses the row's link button
- **THEN** the translated `CSRF_INVALID` message is shown, no link is shown and the row's buttons work again

### Requirement: R6 Search and pager

The page SHALL show a labelled search field with `q` in the URL (a search replaces the entry and drops `page`) and, above and below the table when there are over 20 teachers, a pager with `page` in the URL (a press pushes). Old rows stay with `aria-busy` while loading; a failed change removes them and shows "Try again". The field follows the URL; a pager press cancels a pending search. Focus stays on a named control; each change, Back and Forward included, is announced once (web-client R36).

#### Scenario: web-admin-teachers/R6-S1 The search field is labelled and has an icon
- **GIVEN** the admin opens `/admin`
- **WHEN** the page is loaded
- **THEN** there is a landmark with role `search` holding a text field whose accessible name is "Search by name or email", with no placeholder and `maxLength` 200
- **AND** the label is visible above the field, the search icon is inside the field and decorative, and the typed text does not run under the icon

#### Scenario: web-admin-teachers/R6-S2 Typing searches after a pause
- **GIVEN** the list is shown and a request for the typed text is not yet sent
- **WHEN** the admin types "ann" one character at a time faster than 300 ms apart, then pauses
- **THEN** exactly one list request is sent, with `q=ann` and `page=0`, once the pause passes 300 ms
- **AND** the URL is `?q=ann` and the browser history has no extra entry for it

#### Scenario: web-admin-teachers/R6-S3 Enter searches at once
- **GIVEN** the admin has typed "ann" in the field and the timer has not fired
- **WHEN** the admin presses Enter
- **THEN** a list request with `q=ann` is sent at once, no second request follows when the timer would have fired, and the page did not reload
- **AND** focus is still in the field

#### Scenario: web-admin-teachers/R6-S4 The search is kept in the URL
- **GIVEN** the admin searched "ann", and then opened `/admin?q=ann` again by reloading, and by going Back to it
- **WHEN** the page loads
- **THEN** the field holds "ann", the list request carries `q=ann`, and the rows are those of that search

#### Scenario: web-admin-teachers/R6-S5 The search text is cleaned
- **GIVEN** the admin opens `/admin?q=%20%20`, then `/admin?q=` followed by 250 letters, and then `/admin?q=` followed by 199 letters and an emoji
- **WHEN** the page loads
- **THEN** for the blank value no `q` is sent, the field is empty and the URL has no `q`
- **AND** for the long value the request carries the first 200 characters (UTF-16 units, as the backend counts them), the field holds them and the URL is rewritten with replace, with no error text
- **AND** for the emoji value the cut would fall inside the emoji's surrogate pair, so the request carries the 199 letters only, never half of the emoji and never more than 200 units

#### Scenario: web-admin-teachers/R6-S6 The field stays when there are no teachers or the load fails
- **GIVEN** the backend answers with no items and `total` 0, and in a separate run with a server error
- **WHEN** the admin opens `/admin`
- **THEN** the search field is shown in the "No teachers yet" state and in the error state
- **AND** with no teachers no "No teachers match" text is shown

#### Scenario: web-admin-teachers/R6-S7 A search with no result
- **GIVEN** the list is shown and the backend answers `q=zzz` with no items and `total` 0
- **WHEN** the admin types "zzz"
- **THEN** the list area shows "No teachers match “zzz”." and a secondary "Clear search" button, with no table and no pager, and the heading's count is 0
- **AND** "No teachers yet" is not shown

#### Scenario: web-admin-teachers/R6-S8 Clear search
- **GIVEN** the no-match state for `/admin?q=zzz&page=2`
- **WHEN** the admin presses "Clear search"
- **THEN** the field is empty and has focus, the URL has no `q` and no `page`, and the list of page 1 without a search is loaded
- **AND** the "Clear search" button is gone, and the status region reads "N teachers found" for the whole list when the response arrives

#### Scenario: web-admin-teachers/R6-S9 A search is announced once
- **GIVEN** the page is loaded and the status region is empty
- **WHEN** the admin searches and the response has 3 teachers, and then searches again with no result
- **THEN** the status region reads "3 teachers found", and then "No teachers match the search"
- **AND** it stayed empty after the first load, after a row action and after Try again, and it is not an ancestor of the visible count or the no-match text
- **AND** in Russian the region reads «Найдено 3 учителя» for 3, «Найден 1 учитель» for 1 and «Найдено 5 учителей» for 5
- **AND** two searches in a row with the same result text announce it twice (the region is cleared between them), and a search that fails leaves the region empty

#### Scenario: web-admin-teachers/R6-S10 Old content stays while a new search loads
- **GIVEN** the list is shown and the response to a new search is held
- **WHEN** the admin types a new search text
- **THEN** the previous rows and count stay, the list area has `aria-busy="true"`, and no spinner, loading text or dimming appears
- **AND** when the response arrives the rows and count are replaced and `aria-busy` is removed
- **AND** when the previous state was the no-match text, it stays with its old query and "Clear search" while the response is held, with `aria-busy` on the same area

#### Scenario: web-admin-teachers/R6-S11 A failed search removes the stale rows
- **GIVEN** the list is shown and the next search request fails with a server error
- **WHEN** the admin searches
- **THEN** the old rows and the count are gone, a translated error alert with a secondary "Try again" button is shown, and the field keeps the typed text
- **AND** pressing "Try again" loads the list for that search, and when it succeeds focus is on the search field, not on `<body>`

#### Scenario: web-admin-teachers/R6-S12 Searching does not move focus to the heading
- **GIVEN** the admin has focus in the search field with a list shown
- **WHEN** the admin types a search text and presses Enter
- **THEN** focus stays in the field and the page heading does not take focus

#### Scenario: web-admin-teachers/R6-S13 The search fits a phone screen in both languages
- **GIVEN** `/admin` is shown 360 pixels wide in English and in Russian
- **WHEN** the page is loaded
- **THEN** the label (which may wrap in Russian) sits above a full-width field, and the page has no horizontal scroll
- **AND** with a 200-character search with no result the "No teachers match" text wraps and the page still does not scroll horizontally

#### Scenario: web-admin-teachers/R6-S14 The pager shows the page and is hidden for one page
- **GIVEN** the backend has 45 teachers
- **WHEN** the admin opens `/admin`, and then searches for text with 3 results
- **THEN** with 45 teachers two pagers (above and below the table) read "Page 1 of 3", Previous is disabled and Next is enabled
- **AND** with 3 results no pager is shown and no space is kept for it

#### Scenario: web-admin-teachers/R6-S15 Next shows the next page and the URL follows
- **GIVEN** the backend has 45 teachers and the admin is on page 1
- **WHEN** the admin presses Next in the top pager
- **THEN** a list request with `page=1` and `size=20` is sent, the URL is `?page=2`, the pager text reads "Page 2 of 3" at once, and the old rows stay with `aria-busy="true"` until the response replaces them
- **AND** pressing the browser's Back button shows page 1 again, with the URL without `page`

#### Scenario: web-admin-teachers/R6-S16 The buttons are disabled at the ends and keep focus
- **GIVEN** the admin is on page 2 of 3 and presses Next with the keyboard
- **WHEN** the new page is requested
- **THEN** at once Next is disabled with the pager text "Page 3 of 3", and focus is on Previous of the same pager, not on the page body
- **AND** pressing Previous with the keyboard from page 3 to page 2 leaves focus on Previous, which is still enabled; from page 2 to page 1 Previous is disabled and focus is on Next
- **AND** when the pressed button had no focus (a mouse click in a browser that does not focus a clicked button) nothing moves focus

#### Scenario: web-admin-teachers/R6-S17 A bottom pager press scrolls to the list top
- **GIVEN** the list of 20 rows is scrolled so that the bottom pager is in view and the top is not
- **WHEN** the admin presses Next in the bottom pager
- **THEN** the top of the list is scrolled into view with no animation
- **AND** when the press was made with the keyboard, focus stays on the pressed button

#### Scenario: web-admin-teachers/R6-S18 A page change does not move focus to the heading
- **GIVEN** the admin is on page 1 with focus on Next
- **WHEN** the admin presses Next, and then goes Back
- **THEN** the page heading does not take focus in either step (web-client R36)
- **AND** a navigation to another page path, such as `/profile`, still focuses that page's heading (web-client R36)

#### Scenario: web-admin-teachers/R6-S19 A page change is announced
- **GIVEN** the admin is on page 1 of 5 and the status region is empty
- **WHEN** the admin presses Next and the response arrives
- **THEN** the status region reads "Page 2 of 5", and in Russian «Страница 2 из 5»
- **AND** a row action afterwards leaves the region unchanged

#### Scenario: web-admin-teachers/R6-S20 A new search goes back to page 1
- **GIVEN** the admin is on `/admin?page=3`
- **WHEN** the admin types a search text
- **THEN** the URL is `?q=<text>` with no `page` and the request carries `page=0`

#### Scenario: web-admin-teachers/R6-S21 An invalid page reads as page 1
- **GIVEN** the admin opens `/admin?page=abc`, then `?page=0`, `?page=-1`, `?page=1.5`, `?page=%2B2`, `?page=02`, `?page=%202`, `?page=1e2` and `?page=1234567`
- **WHEN** each page loads
- **THEN** each request carries `page=0`, the URL is rewritten without `page` (replace, so Back does not return to the bad value) and no error text is shown
- **AND** `?page=2` and `?page=999999` are valid and are sent as `page=1` and `page=999998`

#### Scenario: web-admin-teachers/R6-S22 A page past the end goes to the last page
- **GIVEN** the backend has 45 teachers and answers `page=8` with empty items and `total` 45
- **WHEN** the admin opens `/admin?page=9`
- **THEN** "Loading…" is shown and "No teachers" and "No teachers match" are never shown
- **AND** the URL is replaced with `?page=3`, the request for `page=2` is sent and the last page is shown with no message

#### Scenario: web-admin-teachers/R6-S23 A failed page load removes the stale rows
- **GIVEN** the admin is on page 1 and the request for page 2 fails with a server error
- **WHEN** the admin presses Next with the keyboard
- **THEN** the rows and the count are gone, the translated error alert with a secondary "Try again" button is shown, the search field is unchanged, and focus is on "Try again"
- **AND** pressing "Try again" loads page 2, and when it succeeds focus is on the search field, not on `<body>`

#### Scenario: web-admin-teachers/R6-S24 The pager fits a phone screen
- **GIVEN** the backend has 45 teachers and `/admin` is shown 360 pixels wide, in English and in Russian
- **WHEN** the page is loaded
- **THEN** each pager is a full-width row with Previous at the start, the text "Page 1 of 3" centred and Next at the end, each button at least as tall as the control height, and no horizontal scroll

#### Scenario: web-admin-teachers/R6-S25 Back and Forward keep focus in the pager
- **GIVEN** the admin pressed Next to page 2 of 3 and then Next to page 3 with the keyboard, so focus is on Previous of that pager
- **WHEN** the admin goes Back to page 2 with the browser's Back, and then Back to page 1
- **THEN** after the second Back Previous is disabled and focus is on Next of the same pager, not on `<body>`
- **AND** after the first Back focus is still on Previous, which is enabled
- **AND** each Back is announced once after its response: the status region reads "Page 2 of 3" after the first and "Page 1 of 3" after the second (a Back or Forward between searches reads "N teachers found", like a search)

#### Scenario: web-admin-teachers/R6-S26 A pager press or Back during the typing pause wins
- **GIVEN** the backend has 45 teachers, the admin is on page 1, types "ann" in the field and the 300 ms pause has not passed
- **WHEN** the admin presses Next, and in a separate run goes Back (or follows the rail link) instead
- **THEN** after Next the pending search is cancelled, the URL is `?page=2`, the field returns to the URL's `q` (empty) and no request with `q=ann` is sent
- **AND** after Back or the rail link the pending search is cancelled too and the URL is the one navigated to

#### Scenario: web-admin-teachers/R6-S27 The field follows the URL and its own commit leaves it alone
- **GIVEN** the admin searched "ann" and then opened the rail link "Teachers" to `/admin`, and in a separate run typed "ann " and, after the commit, went on typing "smith"
- **WHEN** the location changes
- **THEN** after the rail link or Back to a URL without `q` the field is empty, and after Forward it holds "ann" again
- **AND** the commit of "ann " as `q=ann` does not trim or replace the text in the field, so "ann smith" is kept as typed

#### Scenario: web-admin-teachers/R6-S28 A search equal to the URL does nothing
- **GIVEN** `/admin?q=ann&page=3` is shown
- **WHEN** the admin presses Enter with "ann" in the field, or types a character and deletes it again within the pause
- **THEN** no list request is sent and the URL and the page stay as they are

#### Scenario: web-admin-teachers/R6-S29 A page past the end with no total shows the empty state
- **GIVEN** the backend answers `/admin?page=3&q=zzz` and `/admin?page=3` with empty items and `total` 0
- **WHEN** each page loads
- **THEN** the URL is replaced without `page`, page 1 is requested, and the page shows "No teachers match “zzz”." with "Clear search" for the first and "No teachers yet" for the second

#### Scenario: web-admin-teachers/R6-S30 The pager disappears with a named focus
- **GIVEN** the admin presses Next on page 1 of 2 with the keyboard and the answer for page 2 has empty `items` and a `total` of 20, which fits one page
- **WHEN** the response arrives
- **THEN** "Loading…" replaces the list and both pagers go, and focus is moved to the search field at that moment, not on `<body>`
- **AND** after the replace to page 1 and its response, focus does not move again
- **AND** when the same Next was a mouse or touch press that left focus on `<body>`, focus is not moved to the search field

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
