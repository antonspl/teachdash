## ADDED Requirements

### Requirement: R9 The lesson page and the lesson tree

The page `/teacher/courses/{courseId}/lessons/{lessonId}` SHALL list the lesson's parts in position order under the `h1` with the lesson title, beside the tree. A missing lesson or a 404 SHALL give the not-found state. It SHALL show loading, empty and load-failed states, and "Add part" once the parts have loaded. The tree SHALL sit in place from 80rem, be a drawer from 64rem and be absent below it, with a back button to the course. The rail item "Courses" SHALL stay current.

#### Scenario: web-content-structure/R9-S1 A lesson title opens the lesson page
- **GIVEN** a logged-in teacher on `/teacher/courses/c1` with the lesson "Greetings" (id `l1`), at 64rem and wider
- **WHEN** the teacher activates the title link "Greetings"
- **THEN** the address is `/teacher/courses/c1/lessons/l1`, the one `h1` reads "Greetings" and has focus
- **AND** the rail item "Courses" has `aria-current="page"` and there is no back button

#### Scenario: web-content-structure/R9-S2 Each part is shown in order with its actions
- **GIVEN** the backend returns, by position, the parts "Vocabulary" (1), "Dialogues" (2) and "Quiz" (3) for the lesson "Greetings"
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** a list named "Parts" shows the parts in the order returned, each as a heading of level 2 with the part title and the word button "Delete" at the right on the first line, and the word buttons "Rename", "Up" and "Down" on a second line
- **AND** the accessible names of the buttons are "Rename: ", "Up: ", "Down: " and "Delete: " followed by the part title, and every part shows all four buttons at once
- **AND** the head shows no item count and no badge, the list shows no items, and "Add part" is the last element after the last part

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
- **AND** the lesson rows show no count and the tree has no "Add lesson" button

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
- **THEN** the outline scrolls so that the head of "Quiz" is visible and focus is on that heading, and no bar or `aria-current` marks the part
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
- **THEN** the list is named «Части», the buttons read «Добавить часть», «Переименовать», «Вверх», «Вниз» and «Удалить» with the accessible names «Переименовать: », «Вверх: », «Вниз: » and «Удалить: » and the part title, the empty text reads «Частей пока нет. Добавьте первую часть кнопкой ниже.», the load error reads «Не удалось загрузить части.» and the not-found text reads «Урок не найден. Вернитесь к курсу и выберите другой урок.» with the link «К курсу»
- **AND** the tree reads «Курс», «Скрыть», «Показать уроки», «Закрыть список уроков», «Загрузка…» and «Частей пока нет.», each chevron is named «Показать части: » and the lesson title, the drawer is named «Уроки», and no text is English
- **AND** the tab order is the skip link, the rail item, the tree (its "Hide" button, then each lesson's chevron and link and the part links of an expanded lesson), then the outline, where each part's buttons come in the visual order "Delete", "Rename", "Up", "Down" (the name heading is not a tab stop) and then "Add part", with a disabled button skipped
- **AND** at 200% browser zoom the page has no horizontal scroll and no control or text is clipped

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
- **AND** no request is sent, and on a screen below 64rem the buttons are stacked with "Keep part" first

#### Scenario: web-content-structure/R12-S2 Keeping the part closes the dialog without a request
- **GIVEN** the delete dialog is open
- **WHEN** the teacher presses "Keep part", and in a second run presses Escape
- **THEN** in both runs the dialog closes, no request is sent, the list is unchanged, and focus is on the "Delete" button of that part

#### Scenario: web-content-structure/R12-S3 A deleted part is removed and focus moves to the next part's head
- **GIVEN** the list holds "Vocabulary" (1), "Dialogues" (2) and "Quiz" (3), and the backend answers the delete request with 204
- **WHEN** the teacher deletes "Dialogues"
- **THEN** the request is `DELETE /api/teacher/courses/c1/lessons/l1/parts/{id}`, the dialog closes, the part is removed at once from the list and the tree, "Vocabulary" (1) and "Quiz" (2) are shown with the status "Part “Dialogues” deleted.", and the list is then requested again and shows the same parts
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
- **AND** in the second run the generic error banner is shown in the dialog, the dialog stays open, the list is unchanged and no status is shown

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

## MODIFIED Requirements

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
