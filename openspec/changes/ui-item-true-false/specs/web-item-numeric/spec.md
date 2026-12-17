## MODIFIED Requirements

### Requirement: R4 The preview, the lesson preview, the student page and the outline row

The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, and typed values are lost on Discard, on "Load saved version" and on another item. Until the answer issue (#534) a student sees the same `View`, live and with no "Send" button (web-student-content R3-S3). `outlineText` SHALL return the first line of the first question's text, which the row shows wrapped and never clamped.

#### Scenario: web-item-numeric/R4-S1 The preview follows the typed questions and keeps the typed values by index
- **GIVEN** a selected numeric item with the questions of R1-S2, in the editor at 80rem and wider (a component test, the preview delay passed), with `42` typed into the question 1 input of the preview and `-1,5` into the question 2 input
- **WHEN** the teacher types "s" at the end of the text of question 1, and in further runs changes the unit of question 1, adds a question and fills it, presses "Down: Question 1", and clears the text of question 2
- **THEN** after the preview delay the preview shows the current questions, texts and units; in the first run the typed `42` stays in question 1's input
- **AND** in the second and third runs the typed values stay and the new question appears empty; in the fourth run the typed values follow their question index, so the value of index 0 is now in the question that moved there (a typed value follows its index, preview only); in the fifth run the question with a blank text is left out of the preview and the others stay
- **AND** the preview never shows the answer or the tolerance of any question, in every run

#### Scenario: web-item-numeric/R4-S2 The preview of an empty or incomplete item and the resets
- **GIVEN** a selected numeric item whose questions have every text cleared by the teacher, in a second run one complete question and one question with a blank text, and in a third run a draft with whatever is typed
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box, the second shows the one complete question only, and the preview of a draft shows the muted line of web-content-items R15-S2 and no box, whatever is typed
- **AND** in further runs with a value typed in the preview, the typed values are cleared by a confirmed "Discard changes", by "Load saved version" (web-content-items R8-S17) and by opening another item, including another numeric item: the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-numeric/R4-S3 `outlineText` gives the first line of the first question and never throws
- **GIVEN** the `numeric` entry (a unit test), and the payloads: the questions "A train covers 120 km in 2 hours. How fast is it?" and "Freezing point of the solution?"; a first question with a blank text and a second with "Pick"; a first question whose text is "line one", a newline and "line two"; a first question whose text is a newline, a newline and "late line"; `{"questions": []}`; `null`; `{"questions": "x"}`; `{"questions": [null, {"text": "go", "answer": "1", "tolerance": "0"}]}`; `{"questions": [{"text": 5}]}`
- **WHEN** `outlineText` is called with each
- **THEN** the results are "A train covers 120 km in 2 hours. How fast is it?", "" (the first question is blank, so nothing, with no look at the later ones), "line one", "late line" (the first non-blank line), "", "", "", "go" (a `null` question is skipped) and "" (a non-string text counts as blank)
- **AND** the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-numeric/R4-S4 The row shows the icon, the short name and the question, wrapped, and the picker the new entry
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a numeric item whose first question is "A train covers 120 km in 2 hours. How fast is it, in kilometres per hour, if it never stops on the way?", at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the first question «Поезд проходит 120 км за 2 часа. Какая у него скорость в километрах в час, если он нигде не останавливается?»
- **WHEN** the teacher opens the lesson page, and chooses the numeric row, and in a further step opens the picker
- **THEN** the row has the muted icon `tNumeric` and the short name "Value" (Russian «Число») in the type column, which fits `--type-label-width` without breaking the word (web-content-items R13-S1), and the whole question text wrapped on as many lines as it needs, never clamped
- **AND** the accessible name of the row is "Value, " followed by the whole text of the row, the selected row is marked as the other rows are, the editor heading of the item is "Number answer" («Числовой ответ»), and the page has no horizontal scroll at 360 CSS px
- **AND** the picker shows the group "Questions" («Вопросы») with the entries "Multiple choice", "True or false", "Number answer" (600, with the muted line "A question with a number as the answer.", Russian «Вопрос, ответ на который число.») and then "Written answer", before the group "Order and match" (web-content-items R2-S2)

#### Scenario: web-item-numeric/R4-S5 The lesson preview page shows the questions and sends nothing
- **GIVEN** a lesson with a numeric item of two questions (one with a unit), a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher types a value into each input and changes it
- **THEN** the item shows its title when it has one, each question as a label with a text input in the reading column, in the stored order, with the unit after the input where there is one, and the typed values in the inputs
- **AND** no request is sent for the typed values, nothing is announced by the View itself, there is no form and no button of the item besides the native inputs, and the DOM holds no answer, tolerance or `data-*` attribute that tells a number

#### Scenario: web-item-numeric/R4-S6 Until #534 a student sees the live questions and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a numeric item (its `content` the student's shape `{"questions": [...]}` as the backend gives it, with `unit` absent in one question), a theory item and an item of an unregistered type, in a component test over a stubbed lesson, in `en` and in `ru`
- **WHEN** the page is shown and the student types a value
- **THEN** the numeric item shows its questions in exactly the order received and no "Send" button, since its entry has no `AnswerResult` (web-student-content R3-S3), the typed value is shown in the input, and no request is sent for it
- **AND** this is the state the issue accepts until #534 adds the answer frame, the controlled mode and `AnswerResult`; the unregistered item keeps its muted line and the theory item is shown as usual
