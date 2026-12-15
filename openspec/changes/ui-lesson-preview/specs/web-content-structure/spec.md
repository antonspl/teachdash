## MODIFIED Requirements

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
