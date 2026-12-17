## ADDED Requirements

### Requirement: R1 The True or false type, its draft and its row

The client SHALL register the item type `true-false` ("True or false", short name "T / F") as the eighth registry entry, in the picker group "Questions" after Multiple choice. A new item opens as a draft (`initialPayload` is `null`, `draftPayload` is one statement answered True with "Allow “not stated”" off) and the first Save creates it. `project` gives the student's shape and `outlineText` the first line of the first statement.

#### Scenario: web-item-true-false/R1-S1 The true-false entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `true-false` is read and its functions are called with the content language `"en"` and again with `"ru"`
- **THEN** it is the eighth entry of the registry (index 7), after Theory, gap fill, the list choice, Matching, Multiple choice (web-item-test R1), Number answer (web-item-numeric R1) and Written answer (web-item-free-text R1, the seventh entry, which stays so), and the picker lists it second in the group "Questions", after Multiple choice and before Number answer, because the picker takes its order from the catalogue; its names are the keys `items.types.trueFalse.short`, `.full` and `.description` of the catalogue ("T / F", "True or false", "Statements the student marks true or false."; «Верно?», «Верно или неверно», «Утверждения, которые ученик отмечает верными или неверными.»), and its icon is `tTrueFalse`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, and `draftPayload("en")` and `draftPayload("ru")` return `{"allowNotStated": false, "statements": [{"text": "", "answer": "true"}]}`, a new object on each call, whatever the content language is
- **AND** the entry has no `AnswerResult` and no `answerBody`: the student's answer and its result are the issue #536

#### Scenario: web-item-true-false/R1-S2 `project` gives the student's shape in the stored order and never the answer
- **GIVEN** the `true-false` entry (a unit test) and the payload of the three statements of R2-S1 with their answers and `allowNotStated` true, and the payloads: a statement with a blank (whitespace-only) text between two good ones; a statement whose text is a no-break space alone; two statements with the same text; `allowNotStated` absent, `null`, `"yes"` and `false`; `null`; `{"statements": "x"}`; statements holding a `null`, a number, an array and a statement with a non-string text
- **WHEN** `project` is called with each, twice with the first
- **THEN** the first result is an object with the keys `allowNotStated` and `statements` only: `allowNotStated` the boolean `true`, and `statements` an array of `{"text"}` in the stored order, the same in both calls, never shuffled or rotated, with no `answer` anywhere in its JSON
- **AND** a statement with a blank or non-string text and every element that is not an object are left out, a no-break space alone is kept (it is not blank, as `items/isBlank.ts` reads it), and two statements with the same text are both kept as typed
- **AND** `allowNotStated` is `true` only when the payload holds the boolean `true`, so absent, `null`, `"yes"` and `false` give `false`; `null`, a non-array `statements` and a payload with nothing left give `{"allowNotStated": false, "statements": []}` without throwing

#### Scenario: web-item-true-false/R1-S3 `outlineText` gives the first line of the first statement and never throws
- **GIVEN** the `true-false` entry (a unit test), and the payloads: the statements "Water boils at 100 degrees Celsius at sea level." and "The Earth is flat."; a first statement with a blank text and a second with "Pick"; a first statement whose text is "line one", a newline and "line two"; a first statement whose text is a newline, a newline and "late line"; `{"statements": []}`; `null`; `{"statements": "x"}`; `{"statements": [null, {"text": "go", "answer": "true"}]}`; `{"statements": [{"text": 5}]}`
- **WHEN** `outlineText` is called with each
- **THEN** the results are "Water boils at 100 degrees Celsius at sea level.", "" (the first statement is blank, so nothing, with no look at the later ones), "line one", "late line" (the first non-blank line, `firstLine` of `items/text.ts`), "", "", "", "go" (a `null` statement is skipped) and "" (a non-string text counts as blank)
- **AND** the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-true-false/R1-S4 The row shows the icon, the short name and the statement, wrapped, and the picker the new entry
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a true-false item whose first statement is "Water boils at 100 degrees Celsius at sea level, which is why mountaineers need more time to cook rice high in the mountains.", at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the first statement «Вода кипит при ста градусах Цельсия на уровне моря, поэтому в горах рис варится дольше, чем в долине.»; a third true-false item whose first statement is blank; and a fourth whose payload is corrupt (`{"statements": 5}`)
- **WHEN** the teacher opens the lesson page, and chooses the true-false row, and in a further step opens the picker
- **THEN** the row has the muted icon `tTrueFalse` and the short name "T / F" (Russian «Верно?») in the type column, which fits `--type-label-width` without breaking the word (web-content-items R13-S1), and the whole first line of the first statement wrapped on as many lines as it needs, never clamped; the rows of the blank and of the corrupt item show the short name alone
- **AND** the accessible name of the row is "T / F, " followed by the whole text of the row, the selected row is marked as the other rows are, the editor heading of the item is "True or false" («Верно или неверно»), and the page has no horizontal scroll at 360 CSS px
- **AND** the picker shows the group "Questions" («Вопросы») with the entries "Multiple choice", "True or false" (600, with the muted line "Statements the student marks true or false.", Russian «Утверждения, которые ученик отмечает верными или неверными.»), "Number answer" and "Written answer", before the group "Order and match" (web-content-items R2-S2), and the entry has its icon `tTrueFalse`

#### Scenario: web-item-true-false/R1-S5 A pick of "True or false" opens the draft and the first Save creates the item, against the real backend
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 CSS px (`desktop-chromium`) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
- **WHEN** the teacher activates the entry "True or false", types "Water boils at 100 degrees Celsius at sea level." into the statement, and presses "Save" once
- **THEN** after the pick no request of any kind has been sent, the editor shows one statement with its text empty and the radio "True" checked, "Allow “not stated”" unchecked, the counter "Statements: 1 of 25", "Up", "Down" and "Remove statement" natively `disabled`, and the muted preview line "Appears here after you save the item." stands in place of the box (web-content-items R15-S1, R15-S2)
- **AND** at 1280 CSS px the part holds one row "T / F, Not saved yet" with `?item=new`; at 360 CSS px no draft row is shown, since the outline is not shown (R15-S3), and `?item=new` is in the address
- **AND** after "Save" exactly one `POST` is sent with the body `{"type": "true-false", "payload": {"allowNotStated": false, "statements": [{"text": "Water boils at 100 degrees Celsius at sea level.", "answer": "true"}]}}` and no `title` key (R16-S1)
- **AND** the answer 201 gives the new id in the address, the note "Saved", the preview box with the View, and focus on the editor heading (R16-S2); at 1280 CSS px the part holds exactly one row "T / F, Water boils at 100 degrees Celsius at sea level." with the new id, and at 360 CSS px the editor view stays (R16-S3), and after the title bar's back button the outline shows that one row

#### Scenario: web-item-true-false/R1-S6 Discarding an edited true-false draft sends nothing, against the real backend
- **GIVEN** the draft of R1-S5 open and edited with text in the statement, at 1280 CSS px and in two runs at 360 CSS px
- **WHEN** the teacher presses "Discard", and then "Discard changes"
- **THEN** "Discard changes?" is asked first (web-content-items R17-S2), and after "Discard changes" focus is on the part's "Add item" and the part holds no item: at 1280 CSS px the draft row is gone, at 360 CSS px the outline is shown (R17-S7) with no draft row
- **AND** no `POST` and no other request of the item was sent during the run

### Requirement: R2 The statements editor: rows, add, remove, reorder

The `Editor` SHALL list 1 to 25 statements as stacked rows of a text area (up to 500 characters), a "Correct answer" group of native radios "True" and "False", and "Up", "Down" and "Remove statement". It emits `{allowNotStated, statements}` on each change, never on mount, with the texts as typed and a missing answer as `""`. "Add statement" appends a row answered True. "Remove statement" always asks first. Focus always goes to a named control.

#### Scenario: web-item-true-false/R2-S1 The editor is a labelled group of statement rows with named controls
- **GIVEN** a selected true-false item with `allowNotStated` true and the statements "London is the capital of France." (`false`), "Water boils at 100 degrees Celsius at sea level." (`true`) and "The guide speaks Italian." (`not-stated`), UI language `en`, and in a second run a Russian course and the UI language `ru` with «Москва — столица России.» (`true`), «Ёлка и елка — одно и то же слово.» (`false`) and «Гид говорит по-итальянски.» (`not-stated`) (a component test)
- **WHEN** the editor is shown
- **THEN** below the Title field there is a group named "Statements" («Утверждения») with a muted `--text-small` hint above the setting and the rows that reads "Add 1 to 25 statements and choose the correct answer for each. A statement is up to 500 characters." (Russian «Добавьте от 1 до 25 утверждений и выберите верный ответ для каждого. Длина утверждения до 500 символов.»), and the group is described by the hint
- **AND** under the hint stands the checkbox "Allow “not stated”" (R3-S1), then the statements as the items of one ordered list in the stored order, each `<li>` holding one inner element with `role="group"` (the `<li>` keeps its list-item role) named by its level-3 heading "Statement 1" («Утверждение 1»), "Statement 2" (the editor's item title is level 2), with no card and no indent
- **AND** each statement holds a text area named "Statement 1, text" («Утверждение 1, текст») with the stored text, two rows, resizable vertically, carrying the content language as `lang`, with no `maxlength`, whose label is visually hidden; the muted word buttons "Up", "Down" and "Remove statement" named "Up: Statement 1", "Down: Statement 1" and "Remove statement 1" (Russian «Вверх: Утверждение 1», «Вниз: Утверждение 1», «Удалить утверждение 1»); and a `<fieldset>` whose visible `<legend>` reads "Correct answer" («Верный ответ») in `--text-small`, weight 600 and muted colour
- **AND** the fieldset holds the native radios "True", "False" and, while the checkbox is checked, "Not stated" (Russian «Верно», «Неверно», «Не указано») in that order, each a label of `--row-action-size` holding the native input as one hit target (a click anywhere on it changes the answer), with the stored answer checked: "False", "True" and "Not stated" in the three statements
- **AND** under the last statement stand the quiet button "Add statement" («Добавить утверждение») with the `plus` icon and the counter "Statements: 3 of 25" («Утверждений: 3 из 25»); the Title field, the footer and the preview area are those of the Theory editor

#### Scenario: web-item-true-false/R2-S2 A row is stacked at every width and nothing touches or overflows
- **GIVEN** a true-false item with "Allow “not stated”" checked and two statements, one holding a word of 100 letters with no space, UI language `en`, and in further runs `ru`, at 360 CSS px (form column 336, the phone projects set the viewport), and on `desktop-chromium` at 1280 (tree shown, form column 551), 1440 (tree shown, 640), 1600 (tree shown, 419.5) and 1920 (tree shown, 579.5) CSS px (a browser test); the three radios "True", "False" and "Not stated" measured 289.9 CSS px wide in `en` and 343.3 in `ru` with their gap of `--space-group`
- **WHEN** the editor is shown
- **THEN** in every run a statement is one stacked block with no container query and no width media query for it: the head, then the text area as wide as the form column, `--space-group` under it the fieldset "Correct answer" as wide as the column, and in it the legend and the radios, so the left edge of the text area, the legend and the first radio's label are the same
- **AND** the radios stand in one wrapping row with `--space-group` between them on a line and `--space-adjacent` between lines: in `en` they are one line at every width (289.9 against 336 at 360), in `ru` they are one line at 1280, 1440, 1600 and 1920 (343.3 against 419.5 or more) and two lines at 360 (343.3 against 336), where the third radio stands under the first and touches neither a radio beside it nor the text area
- **AND** the head (heading and three word buttons) wraps under the heading when it does not fit, statements are separated by a `--color-divider` top edge with `--space-section` of padding, the 100-letter word wraps inside the text area (no horizontal scroll of the page at 360 CSS px), and the focus ring of each radio (2px with the offset of 2px) is complete and stays inside its own label or in the gap, never touching a neighbour
- **AND** the buttons "Up", "Down" and "Remove statement" are at least `--control-height` high for a touch pointer, are `--space-button-gap` apart (`--space-inline` between wrapped lines), never touch the text area, and the native radio boxes are inset like text

#### Scenario: web-item-true-false/R2-S3 The counter follows the list, and the limits are native disabled controls
- **GIVEN** the editor of R2-S1 over an item with one statement, UI language `en` and in a second run `ru` (a component test)
- **WHEN** the editor is shown (state A), then "Add statement" is pressed until 25 statements stand (state B), and then "Remove statement" is pressed once and confirmed in its dialog (state C)
- **THEN** in state A the counter reads "Statements: 1 of 25", "Remove statement" is natively `disabled`, and "Up" and "Down" are `disabled` (one statement)
- **AND** in state B "Add statement" is natively `disabled` with the disabled opacity, the counter reads "Statements: 25 of 25" (Russian «Утверждений: 25 из 25») in the same look as before, "Up" of the first statement and "Down" of the last are `disabled` at every moment, and no key adds a statement over 25 since the control is disabled
- **AND** in state C "Add statement" is enabled again and the counter reads "Statements: 24 of 25"; a disabled control shows no tooltip, and the counter is in tabular figures, is no live region and has no `role`, so nothing is announced when it changes

#### Scenario: web-item-true-false/R2-S4 Typing emits the statements as typed, mounting emits nothing
- **GIVEN** the editor of R2-S1 over a saved item with no unsaved changes, and in a second run over the stored payload `{"statements": [{"text": "a", "answer": "true"}]}` with no `allowNotStated` key and in a third with `"allowNotStated": null` (a component test)
- **WHEN** it mounts, then the teacher types "s" at the end of the text of statement 1 and deletes it again, then replaces that text with `go ` (a trailing space), types a line break and a second line into it, and picks "False" for statement 2
- **THEN** the mount calls no `onChange` and the note reads "Saved" with "Discard" disabled; each typed or deleted character calls `onChange` once with `{"allowNotStated": true, "statements": [{"text", "answer"}, ...]}` holding every statement in order, `allowNotStated` always a boolean, so after the first "s" the note reads "Unsaved changes", and after the deletion the payload equals the saved one, the note reads "Saved" and "Discard" is disabled again
- **AND** the texts are stored as typed: `go ` with its space and the line break kept, the same text in two statements allowed to be typed (R3-S9 marks it at Save), with nothing trimmed, case-folded or normalised, and no statement is dropped or reordered by typing
- **AND** in the second and third runs the first emission has `"allowNotStated": false` (a missing, `null` or non-boolean value counts as `false`)

#### Scenario: web-item-true-false/R2-S5 An answer is a native radio, one group per row, and the keys are the browser's
- **GIVEN** the editor of R2-S1 over the item of R2-S1 and, in a browser test on Linux Chromium at 1280 CSS px and in a second run at 360 CSS px, an item with three statements the first of which has no answer checked
- **WHEN** the teacher picks "True" for statement 1 (which had "False"), and in the browser test presses Tab from the text area of statement 1, then ArrowDown, then ArrowRight inside the group, then Tab, and in a further run Shift+Tab into a group with no radio checked
- **THEN** after the pick "True" is checked and "False" is not (a radio moves the answer), `onChange` is called once with `answer` `"true"` for statement 1 and the other statements unchanged, and the radios of one statement have one `name` that is not the name of the radios of any other statement of this Editor or of another Editor on the page
- **AND** in the browser each group is one Tab stop (the checked radio, or the first radio when none is checked), ArrowDown and ArrowRight move the checked answer to the next radio and change it once, ArrowLeft and ArrowUp move it back, Space checks a focused radio that is not checked, and Tab leaves the group to the next control, as native radios do, with no key handler of the page
- **AND** entering a group with none checked by Tab lands on its first radio ("True"), and by Shift+Tab from below also on its first radio

#### Scenario: web-item-true-false/R2-S6 A stored answer outside the set reads as no answer and is never invented
- **GIVEN** a true-false item whose stored payload (a stubbed `GET`, a state the editor's own controls never produce) has the statements with `answer` `"maybe"`, `"True"` (a capital), missing, `null`, a number and `"not-stated"` while `allowNotStated` is not true, UI language `en`, and a seventh statement `"not-stated"` in a run with `"allowNotStated": true` (a component test)
- **WHEN** the editor is shown, and then "Save" is pressed after an unsaved change in the Title field
- **THEN** in the statements with such an answer no radio is checked and no message is shown at mount (messages arrive only through the check or a 400), `onChange` is not called by the mount, and with `allowNotStated` true the seventh statement shows "Not stated" checked
- **AND** the first emission after a typed change holds `"answer": ""` for each of those statements (never `null` and never the stored value) and the stored `"not-stated"` stays only where "Not stated" is shown
- **AND** "Save" sends no request, and the check returns `payload.statements[i].answer` `["REQUIRED"]` for each of them (R3-S8)

#### Scenario: web-item-true-false/R2-S7 "Add statement" appends a row answered True and puts focus on its text area
- **GIVEN** the editor of R2-S1 over a saved item with two statements at 1280 CSS px, and in a second run at 360 CSS px with the page scrolled to the end (a component test and a browser test)
- **WHEN** the teacher presses "Add statement"
- **THEN** a third statement is appended last with the heading "Statement 3", an empty text area named "Statement 3, text", the radio "True" checked and "False" not, `onChange` is called once with the payload plus `{"text": "", "answer": "true"}`, the counter reads "Statements: 3 of 25", and focus is on the new statement's text area, not on `<body>`
- **AND** no message and no `aria-invalid` is shown on the new row, nothing is announced, and no request is sent
- **AND** in the second run the new row is scrolled into view and the focused text area is not hidden by the sticky footer or the tab bar

#### Scenario: web-item-true-false/R2-S8 "Remove statement" asks first, and each way out of the dialog puts focus on a named control
- **GIVEN** the editor of R2-S1 over a saved item with the statements A, B, C and D, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "Remove statement 2" (B)
- **THEN** the app's confirmation dialog opens, as the item Delete dialog does (`design-code.md#Buttons, icons and tooltips/Button roles`: "Both always open a confirmation dialog ... A delete that acts at once is never muted."): a modal dialog named "Remove statement 2?" («Удалить утверждение 2?»), the text "The statement is removed. This cannot be undone." («Утверждение будет удалено. Это действие нельзя отменить.»), its buttons in this order, "Keep statement" («Оставить утверждение») first, focused and secondary, then the danger "Remove statement" («Удалить утверждение»), and the dialog's own close button; nothing is removed, `onChange` is not called and no request is sent while it is open
- **AND** "Keep statement" closes the dialog with the statement and its texts and answer unchanged and puts focus back on the "Remove statement 2" button that opened it
- **AND** Escape closes the dialog in the same way, with the same focus on the "Remove statement 2" button
- **AND** the dialog's close button closes it in the same way, with the same focus on the "Remove statement 2" button
- **AND** "Remove statement" is a muted word button in the row at every width (the danger look is the dialog's confirm button only), and focus is never on `<body>`

#### Scenario: web-item-true-false/R2-S9 A confirmed removal puts focus on the text area that took its place, per case
- **GIVEN** the editor of R2-S1 over a saved item with the statements A, B, C and D, each case on a fresh copy, UI language `en` and in a second run `ru` (a component test)
- **WHEN** the teacher presses "Remove statement 1" and "Remove statement" in the dialog (the first statement), in another case "Remove statement 2" and the confirm (a middle statement), in another case "Remove statement 4" and the confirm (the last statement), and in a last case removes statements until one stands
- **THEN** after removing the first, `onChange` is called once with B, C and D and focus is on the text area "Statement 1, text" holding B's text (the statement that took its place)
- **AND** after removing a middle one (B) `onChange` is called once with A, C and D and focus is on "Statement 2, text" holding C's text
- **AND** after removing the last one (D) focus is on "Statement 3, text" holding C's text (the statement before it)
- **AND** the counter and the numbers in the names follow ("Statements: 3 of 25"), the removed statement's messages go with it and the other statements keep theirs (R3-S7); at one statement "Remove statement" is natively `disabled`, so a further press opens nothing, and the dialog never leaves the list empty

#### Scenario: web-item-true-false/R2-S10 "Up" and "Down" move a statement and focus follows it, per case
- **GIVEN** the editor of R2-S1 over a saved item with the statements A, B and C in that order, UI language `en` and in a second run `ru` (a component test)
- **WHEN** the teacher presses "Down: Statement 1", then "Down: Statement 2" (the same statement, now second), then "Up: Statement 3" (the same statement, now last), and in a further run on a fresh list presses "Up: Statement 3", then "Up: Statement 2"
- **THEN** after the first press the statements read B, A, C with `onChange` called once and focus on the moved statement's own "Down" (now named "Down: Statement 2"); "Up" of the first statement and "Down" of the last are natively `disabled` at every moment
- **AND** a move that brings the statement to the last position puts focus on its "Up" (after the second press, B, C, A: "Up: Statement 3")
- **AND** a move to the first position puts focus on its "Down" (in the further run after the second press, C, A, B: "Down: Statement 1"), never on the disabled button and never on `<body>`, as web-content-items R3-S8 and R3-S9 say for items; any other move leaves focus on the same button of the moved statement
- **AND** the texts, the answers and the messages of R3-S7 move with their statement, the headings and names renumber by position, the radios of a moved statement keep their group, and no request is sent

#### Scenario: web-item-true-false/R2-S11 The rows are rewritten from the payload only when it no longer matches
- **GIVEN** the editor of R2-S1 over a saved item in which the teacher has typed "s" at the end of a text with the caret in the middle, and a component test over a stubbed save
- **WHEN** the teacher types another character, then a Save succeeds with the answer's payload equal to what was sent, then in a second run presses "Discard" and confirms "Discard changes", and in a third run the draft is reset by "Load saved version" (web-content-items R8-S17)
- **THEN** while typing and after the Save the texts, the caret, the checked radios and the focus stay as typed in the same control (the statements keep their own identity), and a payload that lacks `allowNotStated` or holds `answer` values read as `""` counts as the rows it was read as when it is compared with them
- **AND** after "Discard changes" or "Load saved version" the rows show the saved payload, and the messages, the status line and the answers of an earlier unsaved edit are gone

### Requirement: R3 "Allow “not stated”", the check before Save and the messages of a 400

The checkbox "Allow “not stated”" SHALL add the answer "Not stated"; switching it off clears the answer of every statement set to it, marks each at once with "Choose an answer.", says the count once and moves no focus. Save SHALL be stopped before any request by a blank text, a repeated text or a missing answer, all reported at once; one mapper puts the check's errors and a backend 400 under the control of their path.

#### Scenario: web-item-true-false/R3-S1 The checkbox adds the answer "Not stated" to every row
- **GIVEN** the editor of R2-S1 over an item with `allowNotStated` false and two statements answered True and False, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the editor is shown, then the teacher checks "Allow “not stated”", then picks "Not stated" for statement 2
- **THEN** above the rows and under the group's hint stands the labelled checkbox "Allow “not stated”" (Russian «Разрешить ответ «не указано»»), a native `<input type="checkbox">` in a label of `--row-action-size` as one hit target (the same `Choice` as "Several answers are correct" of web-item-test), unchecked, with the muted hint "Adds the answer “Not stated” to every statement." («Добавляет ответ «Не указано» к каждому утверждению.») as its `aria-describedby`
- **AND** after it is checked every statement's group gains the radio "Not stated" as the last one, unchecked, `onChange` is called once with `"allowNotStated": true` and the answers as they were, and focus stays on the checkbox
- **AND** after the pick `onChange` is called once with `answer` `"not-stated"` for statement 2; a checkbox that is `true` in the stored payload is shown checked, and the checkbox sends no request and opens no dialog

#### Scenario: web-item-true-false/R3-S2 Switching it off with no statement set to "Not stated" changes nothing but the radios
- **GIVEN** the editor of R2-S1 over an item with `allowNotStated` true and three statements answered True, False and True, and a status line that has said nothing, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher unchecks "Allow “not stated”"
- **THEN** every group loses its "Not stated" radio, `onChange` is called once with `"allowNotStated": false` and the three answers unchanged, and focus stays on the checkbox
- **AND** no message is shown under any row, no control carries `aria-invalid`, the Editor's visually hidden status keeps its empty text (nothing is announced), no dialog opens and no request is sent

#### Scenario: web-item-true-false/R3-S3 Switching it off with one statement set to "Not stated" marks that row at once and says it once
- **GIVEN** the editor of R2-S1 over an item with `allowNotStated` true and the statements A (`true`), B (`not-stated`) and C (`false`), UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher unchecks "Allow “not stated”" (no Save before)
- **THEN** `onChange` is called once with `"allowNotStated": false`, `answer` `""` for B and A and C unchanged, no radio of B is checked, and under B's radios stands the message "Choose an answer." («Выберите ответ.») with the alert icon and no `role="alert"`, at once and with no Save pressed
- **AND** every radio of B carries `aria-invalid="true"` and `aria-describedby` naming that message, the fieldset carries neither, and no control of A or C is marked
- **AND** the Editor's visually hidden polite status (`role="status"`, always rendered) reads "1 statement needs an answer." (Russian «1 утверждению нужен ответ.»), once, with the number formatted by `Intl.NumberFormat`
- **AND** focus stays on the checkbox (it does not move to the row and is not on `<body>`), no dialog is opened, no confirmation is asked, no banner is shown and no request is sent; the note reads "Unsaved changes"

#### Scenario: web-item-true-false/R3-S4 Switching it off with several statements set to "Not stated" marks each and says the count
- **GIVEN** the editor of R2-S1 over an item with `allowNotStated` true and four statements answered `not-stated`, `true`, `not-stated` and `not-stated`, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher unchecks "Allow “not stated”"
- **THEN** `onChange` is called once with `answer` `""` for statements 1, 3 and 4 and `"true"` for statement 2, the three rows show "Choose an answer." under their radios (each marked as in R3-S3) and statement 2 shows nothing
- **AND** the status reads "3 statements need an answer." (Russian «3 утверждениям нужен ответ.»; the plural forms of the noun by the language's rules: «1 утверждению», «2 утверждениям», «5 утверждениям»), written once and not once per row, and focus stays on the checkbox

#### Scenario: web-item-true-false/R3-S5 The same count said twice in a row is announced again
- **GIVEN** the editor of R2-S1 over an item with `allowNotStated` true and two statements answered `not-stated`, whose status read "2 statements need an answer." after the first switch-off (the count differs from R3-S4's, the rule is the same), UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher checks "Allow “not stated”" again, picks "Not stated" for the same two statements (each pick clears that row's message, R3-S7), and unchecks the checkbox a second time, and then does the same a third time
- **THEN** the second time the status text is "2 statements need an answer." followed by one no-break space (U+00A0), so the region's text changes and a screen reader says it again; the third time it is the plain text again (the node text differs from the one before each time), as the free-text and test editors announce a repeat
- **AND** each time the count differs from the one before, the plain text of the new count is written, and the status is emptied on "Discard changes", on "Load saved version" and on another item
- **AND** focus is on the checkbox after each switch

#### Scenario: web-item-true-false/R3-S6 Switching it on again restores nothing and announces nothing
- **GIVEN** the state after R3-S4 (three statements with no answer and their messages, `allowNotStated` false), UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher checks "Allow “not stated”" again
- **THEN** every group gains the radio "Not stated" as its last radio, unchecked everywhere (the three statements keep `answer` `""` and are not restored to `"not-stated"`), `onChange` is called once with `"allowNotStated": true` and the answers as they were, and focus stays on the checkbox
- **AND** the three messages and marks stay under their rows (they go when the row is answered, R3-S7), the status node keeps its text and is not written, so nothing is announced beyond the checkbox's own state, and no dialog opens and no request is sent

#### Scenario: web-item-true-false/R3-S7 A row's answer message goes when the row is answered, the other messages stay until the next Save
- **GIVEN** a true-false item with unsaved changes and the statements A (text blank, answered True), B (a text, no answer) and C (a text, no answer), and the Save pressed once (the check returns `payload.statements[0].text` `["REQUIRED"]`, `payload.statements[1].answer` `["REQUIRED"]` and `payload.statements[2].answer` `["REQUIRED"]`), UI language `en` (a component test)
- **WHEN** the teacher picks "True" for B, then types "x" into A's text area, then presses "Down: Statement 1", then presses "Remove statement 3" and confirms, then presses "Add statement", and then presses "Save" again
- **THEN** after the pick B's message "Choose an answer." and the marks of its radios are gone at once, C keeps its message, and A's message "Enter the statement." stays under its text area
- **AND** typing keeps A's message and mark (the list is built once when the errors arrive, from the snapshot of the Save press, and is not a live check); after "Down: Statement 1" A's message moves with A and the numbers in the names follow; the removal of C takes its message with it; the added statement has none
- **AND** when the next Save starts the Editor receives `errors` `{}`, so every message and mark is gone before the check runs, and comes back only if the check or the backend finds an error again; an input with no message shown has no `aria-invalid`, and no message has `role="alert"` or is a live region

#### Scenario: web-item-true-false/R3-S8 Blank texts and missing answers stop the Save, with a message under each
- **GIVEN** the untouched draft of R1-S5 with its text blank (one statement answered True), UI language `en`, in a second run a saved item with unsaved changes whose statements are A (a text, no answer) and B (text `   `, spaces, answered False), in a third run the first draft with the UI language `ru`, in a fourth run an answered statement whose text is U+001F (the unit separator alone, a whitespace character of `Character.isWhitespace`), in a fifth run an answered statement whose text is a no-break space alone, and in a sixth run a stored statement answered `not-stated` while `allowNotStated` is not true (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent (no `PATCH`, no `POST`), and the check returns in the first run `payload.statements[0].text` `["REQUIRED"]` only; in the second run `payload.statements[0].answer` `["REQUIRED"]` and `payload.statements[1].text` `["REQUIRED"]`; in the fourth run `payload.statements[0].text` `["REQUIRED"]`; in the fifth run nothing (a no-break space is not blank, as `items/isBlank.ts` and the backend read it) and one request is sent; in the sixth run `payload.statements[0].answer` `["REQUIRED"]`
- **AND** each marked text area has `aria-invalid="true"` with the danger border and is described by its message under it with the alert icon and no `role="alert"`: "Enter the statement." (Russian «Введите утверждение.»); a row with no answer has "Choose an answer." (Russian «Выберите ответ.») under its radios, and only the controls with a message are marked
- **AND** no footer banner is shown since as many controls are marked as there are payload keys, the typed texts and the checked radios stay, "Save" is enabled with its idle label and the note keeps its text ("Unsaved changes", for a draft "Not saved yet")
- **AND** Enter pressed in a statement's text area is a line break and submits nothing; Enter in the Title field submits the editor form through the same check (web-content-items R7-S12)

#### Scenario: web-item-true-false/R3-S9 A repeated text is marked at every later statement, and a value with its own error is not compared
- **GIVEN** a true-false item with unsaved changes (every statement answered), UI language `en` and in further runs `ru`, and one run for each of the text lists (a statement written by its text): (a) `[a, b, a]`; (b) `[a, a, a]`; (c) `[a, "", a]`; (d) `["", "", b]`; (e) two statements of 501 letters "a" (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent in (a) to (d) and the check returns `payload.statements[2].text` `["INVALID_FORMAT"]` for (a), `statements[1].text` and `statements[2].text` for (b), `statements[1].text` `["REQUIRED"]` and `statements[2].text` `["INVALID_FORMAT"]` for (c), and `statements[0].text` and `statements[1].text` each `["REQUIRED"]` and no `INVALID_FORMAT` for (d)
- **AND** in (e) the check finds nothing (an over-long text counts as one with an own error for this rule only, so the client never reports a repeat where the backend says `TOO_LONG`) and one request is sent
- **AND** the message is "This statement repeats an earlier one. Each statement must differ." (Russian «Это утверждение уже есть выше. Утверждения не должны повторяться.»), under each later statement of the repeat only, never under the earliest

#### Scenario: web-item-true-false/R3-S10 Only an exact repeat is a repeat
- **GIVEN** a true-false item with unsaved changes (every statement answered), UI language `en`, and one run for each of the text lists: (a) `[Go, go, " go", "go "]`; (b) `[ёлка, елка, Ёлка]`; (c) the "e" followed by U+0301 and the composed "é" (U+00E9); (d) `[U+00A0, a]`; (e) `[U+2007, U+FEFF, U+202F]` (a figure space, a byte-order mark and a narrow no-break space, each alone as a statement) (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** in every run the check finds nothing, since the comparison is exact and made on the text as typed (no trim, no case fold, no normalisation, "ё" and "е" different, as the backend's exact match), and the blank test is that of `String.isBlank`, so U+00A0, U+2007, U+202F and U+FEFF alone are not blank
- **AND** one `PATCH` is sent with the texts exactly as typed, the answer 200 gives the note "Saved", and no message is shown

#### Scenario: web-item-true-false/R3-S11 Everything the check finds is shown at once, and focus goes once to the first marked control, per case
- **GIVEN** a true-false item with unsaved changes and the statements: 1 with a blank text and no answer; 2 with the text "x" and no answer; 3 with the text "x" (a repeat of 2) and the answer True; UI language `en`, in a second run `ru` (a component test), and in further runs the single faults alone: only statement 2 with no answer; only statement 3 repeating
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent, and the check returns in one pass `payload.statements[0].text` `["REQUIRED"]`, `payload.statements[0].answer` `["REQUIRED"]`, `payload.statements[1].answer` `["REQUIRED"]` and `payload.statements[2].text` `["INVALID_FORMAT"]`, where the backend would answer in stages
- **AND** every message stands under its own control at the same time, and focus goes once to the first marked control in document order: the text area of statement 1 (a row's text area comes before its radios)
- **AND** in the run with only statement 2 unanswered focus is on the first radio of statement 2's group ("True"), a radio carrying `aria-invalid="true"`, and the message is read as that radio's description
- **AND** in the run with only statement 3 repeating focus is on statement 3's text area
- **AND** the message under a radio group is `aria-describedby` of every radio of the row and of nothing else, no error summary takes focus, and no footer banner is shown (as many controls are marked as there are keys)

#### Scenario: web-item-true-false/R3-S12 A backend 400 is mapped to the control of its path and a message
- **GIVEN** a true-false item with three statements and unsaved changes, a component test with the `PATCH` answered by a stubbed 400 `VALIDATION_FAILED` with one error in turn (a state the client's own check never lets through, except where R3-S15 says it comes from the real backend), UI language `en`, and each again in `ru`
- **WHEN** the teacher presses "Save" and the `PATCH` is answered with one error of those named below, one run for each
- **THEN** `payload.statements[1].text` `REQUIRED` shows "Enter the statement." under the text area of statement 2, `.text` `TOO_LONG` shows "The statement is longer than 500 characters. Shorten it." (Russian «Утверждение длиннее 500 символов. Сократите его.»), and `.text` `INVALID_FORMAT` shows the repeat message of R3-S9
- **AND** `payload.statements[1].answer` `REQUIRED` shows "Choose an answer." and `INVALID_FORMAT` (a value outside the set, or "not stated" while it is not allowed) shows "Choose one of the available answers." (Russian «Выберите один из доступных ответов.») under the radios of statement 2, with `aria-invalid` on each radio of the row
- **AND** `payload.statements` `REQUIRED` and `TOO_SHORT` show "Add at least 1 statement." (Russian «Добавьте не меньше 1 утверждения.») and `TOO_LONG` shows "Use at most 25 statements." (Russian «Допускается не больше 25 утверждений.») under the "Add statement" row; a list-level message marks no control, so the footer banner "Some of the entered values are not valid." with `role="alert"` is added (web-content-items R7-S13)
- **AND** `payload.statements[1]` `REQUIRED` (a null statement) and `INVALID_TYPE`, and `payload.statements[1].text` `INVALID_TYPE`, show the generic message `fieldErrors.<code>` (the text of the bundle key, read through the key and not hard-coded) under the text area of statement 2, `payload.statements[1].answer` `INVALID_TYPE` shows it under that statement's radios and `payload.statements` `INVALID_TYPE` under the "Add statement" row; a code with no message of its own at a known path always falls back to `fieldErrors.<code>`
- **AND** in every run the typed texts and the checked radios stay, the statement of the key is found from the payload the Editor snapshotted when the check ran at the Save press, and the control of the message is marked and, when it is the first marked one, focused

#### Scenario: web-item-true-false/R3-S13 The check and a 400 read the same, and an error the Editor cannot place falls back to the banner
- **GIVEN** the Editor of R2-S1 over statements with the texts `[a, a]` and unsaved changes, UI language `en` (a component test), and in the placement runs two valid statements and the `PATCH` answered (a stubbed response) 400 `VALIDATION_FAILED`
- **WHEN** the teacher presses "Save" and the check returns `payload.statements[1].text` `["INVALID_FORMAT"]`, and in a second run the Editor is given the same `errors` object through its prop as a stubbed 400 would deliver it; in the placement runs the answer is `[{"field": "payload.statements[9].text", "code": "REQUIRED"}]` (an index the sent payload does not have), `[{"field": "payload", "code": "UNKNOWN_FIELD"}]`, `[{"field": "payload.allowNotStated", "code": "INVALID_TYPE"}]`, `[{"field": "payload", "code": "INVALID_FORMAT"}]`, and `[{"field": "payload.statements[0].text", "code": "REQUIRED"}, {"field": "payload.statements[0]", "code": "REQUIRED"}]` (two keys for one control)
- **THEN** the first two runs show the one message "This statement repeats an earlier one. Each statement must differ." under the text area of statement 2: the mapper reads only the `errors` prop and the snapshot, so the same keys and codes give the same messages
- **AND** in the first four placement runs the Editor shows no message for the key, no control is marked, and the footer banner "Some of the entered values are not valid." is shown with focus on "Save", as web-content-items R7-S13 says
- **AND** in the last run one control is marked for two keys and the banner is added beside its message (web-content-items R7-S14: fewer marked controls than keys), focus on that control

#### Scenario: web-item-true-false/R3-S14 A 400 that arrives after a statement was moved or removed during the Save is mapped by the ids of the Save press
- **GIVEN** a true-false item with the statements A, B and C (valid, answered) and unsaved changes, UI language `en`, a component test whose `PATCH` is held until released (a stubbed answer)
- **WHEN** the teacher presses "Save" (the check passes and the `PATCH` is sent, held), then while it is in flight presses "Remove statement 2" (B) and confirms "Remove statement" in its dialog, and then presses "Down: Statement 1" (the statements now read C, A), and then the `PATCH` is answered 400 `VALIDATION_FAILED` with `payload.statements[0].text` `REQUIRED` and `payload.statements[1].answer` `REQUIRED`
- **THEN** the message "Enter the statement." stands under the text area of A, which now is the second statement: the key `payload.statements[0].text` is read against the snapshot of the Save press (A, B, C by their ids) and finds A by its id, so the moved statement keeps its message; that control is marked and focused
- **AND** the key `payload.statements[1].answer` belongs to B, which the teacher removed in flight: its message goes with the statement and nothing is shown for it, so one control is marked for two keys and the footer banner is shown beside the message (the count rule of web-content-items R7-S14)
- **AND** the typed texts and the moved and removed statements stay as the teacher left them, "Add statement", "Remove statement", "Up" and "Down" stay enabled while the `PATCH` is in flight, and no second request is sent

#### Scenario: web-item-true-false/R3-S15 A limit the client does not check comes back from the real backend
- **GIVEN** the real backend, the draft of R1-S5 open with an answered statement, UI language `en`, one run for each of two fillings: a statement of 501 letters "a"; a statement of 501 letters "я" (Cyrillic); each run on `desktop-chromium` (1280 CSS px), `phone-chrome` and `phone-safari` (360 CSS px)
- **WHEN** the teacher presses "Save"
- **THEN** the check finds no error (the client shows no length message and the field has no `maxlength`, so all 501 letters are in the field) and one `POST` is sent, and the answer 400 `VALIDATION_FAILED` gives `payload.statements[0].text` `TOO_LONG`
- **AND** the message "The statement is longer than 500 characters. Shorten it." shows under the text area, which is marked and focused, the typed text stays, and no footer banner is shown
- **AND** at 360 CSS px the page has no horizontal scroll, the message wraps inside its block, and the focused field is not hidden by the sticky footer or the tab bar

#### Scenario: web-item-true-false/R3-S16 Twenty-five blank statements keep the footer reachable
- **GIVEN** a true-false draft brought to 25 statements by "Add statement" with every text blank, at 1280 CSS px and at 360 CSS px, against the real backend (the check stops the Save, so no request is made), UI language `en`
- **WHEN** the teacher presses "Save"
- **THEN** 25 messages "Enter the statement." stand under the 25 text areas, no banner is shown (25 keys, 25 marked controls), focus is on the text area of statement 1, and no request is sent
- **AND** the page has no horizontal scroll at 360 CSS px, and "Save" stays reachable: the sticky footer keeps its place and the focused field is not hidden under it or under the tab bar (WCAG 2.4.11)

#### Scenario: web-item-true-false/R3-S17 The `invalid` mark on a radio changes no existing control
- **GIVEN** the shared `ChoiceInput` and `Choice` with the new optional prop `invalid`, the existing unit tests of `ui/Choice`, the test editor (`items/test/Editor.test.tsx`) and the test View (`items/test/entry.test.tsx`, `Preview.test.tsx`, `StudentPage.test.tsx`), unchanged (a unit test and the existing tests)
- **WHEN** a radio is rendered with `invalid` true, with `invalid` false and with no `invalid` prop
- **THEN** with `invalid` true the input has `aria-invalid="true"`, and with `invalid` false or absent it has no `aria-invalid` attribute at all, so every existing caller renders the same DOM as before and the existing tests pass without an edit
- **AND** `aria-describedby` still comes from the existing `describedBy` prop, the box size, the accent and the label of `ui/Choice` are unchanged, and `invalid` has no visual style of its own (the row's message carries the look)

### Requirement: R4 The interactive view and the preview

The `View` SHALL show each statement as a fieldset with the statement as its legend and native radios "True" and "False" (and "Not stated" when allowed) under it, in a wrapping row of option boxes, in the stored order, over its own state. The preview, the lesson preview page and the student page show it with nothing sent and no "Send" button until #536.

#### Scenario: web-item-true-false/R4-S1 The view shows a fieldset per statement with the legend and the option boxes
- **GIVEN** a true-false content `{"allowNotStated": true, "statements": [{"text": "London is the capital of France."}, {"text": "Water boils at 100 degrees Celsius at sea level."}, {"text": "The guide speaks Italian."}]}` (a component test of the `View`), UI language `en`, content language `en`; in a second run `allowNotStated` false; in a third run the UI language `ru` with «Москва — столица России.» and «Гид говорит по-итальянски.»; and in a fourth run the texts `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)` as statements, and a statement of two lines
- **WHEN** the `View` is shown with no `answer`, `onAnswer`, `disabled` or `errors` prop
- **THEN** three fieldsets stand in the stored order, each with a `<legend>` that holds the statement text through the shared plain text component (in the content language as `lang`, line breaks kept, wrapping anywhere), and no statement number
- **AND** under each legend stand the labels "True", "False" and "Not stated" (Russian «Верно», «Неверно», «Не указано»), each a `<label>` holding a native `<input type="radio">` unchecked and the word, in a wrapping row; in the second run only "True" and "False"
- **AND** in the fourth run each text is shown literally: the text nodes hold the characters `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)`, and the markup has no `b`, `strong`, `a` or formula element made from them
- **AND** there is no hint line per statement, no live region, no `correct` or `answer` flag and no `data-*` attribute that tells a right answer in the DOM, and no key handler of the page

#### Scenario: web-item-true-false/R4-S2 One answer per statement, and the keys are the browser's
- **GIVEN** the `View` of R4-S1 with three statements and `allowNotStated` true, UI language `en`, in a component test and, for the keys, a browser test on Linux Chromium at 1280 CSS px and in a second run at 360 CSS px, in `en` and in `ru`
- **WHEN** the teacher presses the box "False" of statement 1 (the text of the label, not the input), then "True" of statement 1, then "Not stated" of statement 3, and in the browser test tabs from the editor to the View, then presses ArrowDown inside a group, and Space
- **THEN** after "False" its radio is checked and the box shows the checked look, after "True" only "True" is checked, and the other statements are unchanged; a press on a box's text changes its native input once (the box is one hit target); no request is sent, no result, mark or check button is shown
- **AND** after the editor's controls the Tab goes through the View's fieldsets in order, each group being one stop (the checked radio, or the first when none is checked), ArrowDown moves the checked radio to the next one and changes it once, Space checks a focused unchecked radio, Enter and Escape do nothing of the page's (no dialog, no request, no submit, since the preview is outside the editor form), with no key handler of the page

#### Scenario: web-item-true-false/R4-S3 Radio groups never merge, in one View or between Views on a page
- **GIVEN** two items of the type `true-false` on one page (the lesson preview page), each with two statements, and the radio `name`s read from the DOM (a component test)
- **WHEN** the teacher picks "True" in statement 1 of the first item, then "False" in statement 1 of the second, then "False" in statement 2 of the first
- **THEN** each of the four radio groups has its own `name` (one `useId()` of its View instance plus the statement index), every pick stays checked in its own group, and no pick unchecks another group's radio
- **AND** the names carry no hint of a right answer, and a re-render does not change them

#### Scenario: web-item-true-false/R4-S4 The look of an option box: idle, hover, checked and focused
- **GIVEN** the `View` of R4-S1 in the preview at 1280 CSS px, with one radio checked and the others idle (a browser test with computed styles)
- **WHEN** the boxes are measured, one is hovered with a pointer and one input is focused with the keyboard
- **THEN** an idle box has the `--color-surface` fill, a `--border-width` `--color-control-border` border, the radius `--radius`, `--text-reading`, the text colour `--color-text`, a minimum height of `--control-height`, `--space-group` padding, `touch-action: manipulation`, and a native input inset like text and `--space-inline` from the word, with `accent-color` `--color-accent`, the look of the option rows of web-item-test R3-S5 with the width of its content
- **AND** a box whose input is checked (`:has(input:checked)`) has the `--color-accent-subtle` fill and a `--border-width-strong` `--color-accent` border with the padding reduced by one border width (the text does not move), and no 3px bar; the native mark shows the state too, so colour is never the only cue
- **AND** under a pointer the border of an idle box is `--color-text-muted` (only under `@media (hover: hover)`), a hovered checked box keeps its accent edge, the keyboard focus ring on the input (2px with the offset of 2px) is complete, lies inside its box and never touches the box's edge or a neighbouring box, and the changes of fill and border colour are not animated under `prefers-reduced-motion`

#### Scenario: web-item-true-false/R4-S5 The boxes are content-sized, wrap at the measured widths and never touch
- **GIVEN** a true-false item with `allowNotStated` true and three statements, one of 500 characters with line breaks and one holding a word of 100 letters with no space, in the preview box at 360 CSS px (box 312), and on `desktop-chromium` at 1280 (tree shown, box 527), 1440 (tree shown, 616), 1440 (tree hidden, 427.5), 1600 (tree shown, 395.5) and 1920 (tree shown, 555.5) CSS px, and on the lesson preview page at 1280 CSS px (a browser test), in `en` and in `ru`; the three boxes measured 315.1 CSS px wide in `en` and 411.6 in `ru` with their gap of `--space-inline`
- **WHEN** the `View` is shown
- **THEN** in every run the boxes stand under the statement in a wrapping row, content-sized (not full width) and `--space-inline` apart in the row and between rows, and no container query and no side-by-side layout of the statement and the boxes exists
- **AND** in `ru` the three boxes are one row at 1280 (527), 1440 shown (616), 1440 hidden (427.5, with 15.9 spare) and 1920 (555.5), and two rows at 360 (411.6 against 312) and at 1600 shown (411.6 against 395.5, 16.1 over); in `en` they are one row at 1280, 1440 shown, 1440 hidden, 1600 shown (315.1 against 395.5) and 1920, and at 360 (315.1 against 312, 3.1 over) they do not fit one row in Chromium, which the test does not assert (a margin of 3 CSS px is within the difference of engines): there it asserts only what holds in every case
- **AND** in every case a wrapped box never touches the box beside it or above it, no box is wider than the row, the legend and the word of 100 letters wrap anywhere and are never clamped, the lists and the page have no horizontal scroll (at 360 CSS px too, web-client R7), the native box of a radio is centred on its word's line (within 1 CSS px), and a focused box is not hidden by the sticky footer or the tab bar

#### Scenario: web-item-true-false/R4-S6 Picks are local, kept by statement index, and the controlled props are ignored
- **GIVEN** the `View` of R4-S1 with "True" picked in statement 1 and "Not stated" in statement 2, then rendered again with the content where the text of statement 1 is changed, then with `allowNotStated` false, then with `allowNotStated` true again, then with statement 3 removed and added again as the last one, then with `answer`, `onAnswer`, `disabled` and `errors` props given (a component test)
- **WHEN** the content changes as said, and a box is pressed in the last run
- **THEN** after the retyped text the pick stays on the same statement index and is still checked; after `allowNotStated` is false the pick "Not stated" of statement 2, an answer that no longer exists, is dropped and the other pick stays, and after `allowNotStated` is true again statement 2 is shown unchecked, since the dropped pick does not come back
- **AND** a pick for a statement index that no longer exists is dropped, and a statement added again at that index is shown unchecked
- **AND** with the controlled props given the `View` still works on its own state: a press changes the picks, `onAnswer` is not called, `disabled` does not disable the boxes and `errors` marks nothing, until the answer issue (#536) adds the controlled mode

#### Scenario: web-item-true-false/R4-S7 The preview follows the typed statements and the setting and keeps the picks by index
- **GIVEN** a selected true-false item with the statements of R2-S1, in the editor at 80rem and wider (a component test, the preview delay passed), with "True" picked in statement 1 and "Not stated" in statement 3 in the preview
- **WHEN** the teacher types "s" at the end of the text of statement 1, and in further runs changes the text of statement 2, adds a statement and fills it, presses "Down: Statement 1", unchecks "Allow “not stated”" and checks it again, and clears the text of statement 2
- **THEN** after the preview delay the preview shows the current statements; in the first run the pick stays on the same statement index and the statement reads "…s"
- **AND** in the second and third runs the picks stay and the new statement appears unpicked; in the fourth run the picks follow their statement index (a pick follows its index, preview only); in the fifth run the preview shows "True" and "False" only while the setting is off, the pick "Not stated" is dropped and it does not come back when the setting is checked again; in the sixth run the statement with a blank text is left out of the preview and the others stay
- **AND** the statements are shown in the stored order in every run, never shuffled, and the preview never shows an answer of the item, whatever the editor holds

#### Scenario: web-item-true-false/R4-S8 The preview of an empty or incomplete item and the resets
- **GIVEN** a selected true-false item whose statements have every text cleared by the teacher, in a second run one complete statement and one statement with a blank text, and in a third run a draft with whatever is typed
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box and no fieldset, the second shows the one complete statement only, and the preview of a draft shows the muted line of web-content-items R15-S2 and no box, whatever is typed
- **AND** in further runs with a pick made, the picks are cleared by a confirmed "Discard changes", by "Load saved version" (web-content-items R8-S17) and by opening another item, including another true-false item: the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-true-false/R4-S9 The lesson preview page shows the statements and sends nothing
- **GIVEN** a lesson with a true-false item of two statements, a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher picks an answer in each statement and changes the pick
- **THEN** the item shows its title when it has one, each statement as a fieldset with its legend and the option boxes in the reading column, in the stored order, with the picks as checked radios, and the page mounts the `View` for this type where it showed "This item cannot be shown yet." before
- **AND** no request is sent for the picks, nothing is announced by the View itself, there is no form and no button of the item besides the native inputs, and the DOM holds no `data-*` attribute that tells a right answer

#### Scenario: web-item-true-false/R4-S10 Until #536 a student sees the live statements and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a true-false item (its `content` the student's shape `{"allowNotStated": true, "statements": [{"text": ...}, ...]}` as the backend gives it, and in another item `{"statements": [...]}` with `allowNotStated` absent), a theory item and an item of an unregistered type, in a component test over a stubbed lesson in `en` and in `ru`, and a browser test at 360 CSS px (the phone projects set the viewport to 360) and at 1280 CSS px (the item column measured in this change: 336 CSS px at 360 and 640 at 1280)
- **WHEN** the page is shown and the student picks an answer
- **THEN** each true-false item shows its statements in exactly the order received (the `View` never shuffles them), with "Not stated" only where `allowNotStated` is true, and no "Send" button, since its entry has no `AnswerResult` (web-student-content R3-S3); the pick is shown as a checked input, and no request is sent for it
- **AND** at 1280 CSS px the three boxes are one row in `en` and in `ru` (315.1 and 411.6 against 640); at 360 CSS px they are one row in `en` (315.1 against 336) and two rows in `ru` (411.6 against 336), with no horizontal scroll
- **AND** this is the state the issue accepts until #536 adds the answer frame, the controlled mode and `AnswerResult`: the line "This item cannot be shown yet." is no longer shown for this type, the unregistered item keeps its muted line and the theory item is shown as usual
