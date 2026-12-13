## ADDED Requirements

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

## MODIFIED Requirements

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
