## MODIFIED Requirements

### Requirement: R4 The preview, the lesson preview, the student page and the outline row

The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, and typed text is lost on Discard, on "Load saved version" and on another item. Until the answer issue (#535) a student sees the same `View`, live and with no "Send" button (web-student-content R3-S3). `outlineText` SHALL return the first line of the prompt as written, which the row shows wrapped and never clamped.

#### Scenario: web-item-free-text/R4-S1 The preview follows the typed prompt and limits and keeps the typed answer
- **GIVEN** a selected free-text item with the prompt "Describe your room." and the limits 50 and 500, in the editor at 80rem and wider (a component test, the preview delay passed), with `Hello` typed into the preview's text area
- **WHEN** the teacher types " Be brief." at the end of the prompt, then changes the minimum to `5`, then types `abc` into the maximum, then clears the maximum; and in a further run, from the saved limits 50 and 500, types `600` into the minimum
- **THEN** after the preview delay the preview shows the current prompt as Markdown and the counter follows the limits ("5 of 500, at least 50" after the first edit of the prompt, then "5 of 500, at least 5"), and the typed `Hello` stays in the text area
- **AND** with `abc` in the maximum the preview counter ignores that limit and reads "5 characters, at least 5", and with the maximum cleared it reads the same; the preview never shows a limit as text, an error or a result
- **AND** in the further run the minimum 600 is above the maximum 500, so the preview counter reads "5 of 500" with no "at least" (the View ignores such a minimum, R3-S4), the typed `Hello` stays, and nothing is announced by the status (a change of limits is not announced, R3-S5)

#### Scenario: web-item-free-text/R4-S2 The preview of an empty prompt and the resets
- **GIVEN** a selected free-text item whose prompt the teacher has cleared, and in a second run an item with `Hello` typed into the preview's text area
- **WHEN** the preview is shown, and in the second run the teacher confirms "Discard changes", in a third run presses "Load saved version" (web-content-items R8-S17), and in a fourth run opens another item, including another free-text item
- **THEN** the first run shows the muted line "The text appears here as students will see it." in the box and no text area
- **AND** in the other runs the typed `Hello` is cleared by the reset: the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-free-text/R4-S3 `outlineText` gives the first line of the prompt as written and never throws
- **GIVEN** the `free-text` entry (a unit test), and the payloads: the prompt "Describe your day in 3 to 5 sentences."; the prompt "## Write\n\nDescribe your day."; a prompt whose first line is blank, "\n\nlate line"; a prompt of spaces; `{"prompt": ""}`; `{}`; `null`; `{"prompt": 5}`; and a prompt of 500 characters
- **WHEN** `outlineText` is called with each
- **THEN** the results are "Describe your day in 3 to 5 sentences.", "## Write" (the Markdown is shown as written, nothing is stripped), "late line" (the first non-blank line), "", "", "", "", "" (a non-string prompt counts as blank) and the 500 characters in full
- **AND** the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-free-text/R4-S4 The row shows the icon, the short name and the prompt, wrapped, and the picker the new entry
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a free-text item whose prompt starts with "Describe your room in as many sentences as you can, and tell the class what you like most about it", at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the prompt «Опишите свою комнату как можно подробнее и расскажите классу, что вам в ней нравится больше всего»; and a third free-text item whose payload is corrupt (`{"prompt": 5}`)
- **WHEN** the teacher opens the lesson page, and chooses the free-text row, and in a further step opens the picker
- **THEN** the row has the muted icon `tFreeText` and the short name "Text" (Russian «Текст») in the type column, which fits `--type-label-width` without breaking the word (web-content-items R13-S1), and the whole first line of the prompt wrapped on as many lines as it needs, never clamped; the corrupt item's row shows the short name alone
- **AND** the accessible name of the row is "Text, " followed by the whole text of the row, the selected row is marked as the other rows are, the editor heading of the item is "Written answer" («Письменный ответ»), and the page has no horizontal scroll at 360 CSS px
- **AND** the picker shows the group "Questions" («Вопросы») with the entries "Multiple choice", "True or false", "Number answer" and then "Written answer" (600, with the muted line "The student writes an answer, the teacher reads it.", Russian «Ученик пишет ответ, учитель читает его.»), before the group "Order and match" (web-content-items R2-S2)

#### Scenario: web-item-free-text/R4-S5 The lesson preview page shows the prompt and the text area and sends nothing
- **GIVEN** a lesson with a free-text item with the prompt "## Write\n\nDescribe your room." and the limits 20 and 100, a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher types a text into the text area and changes it
- **THEN** the item shows its title when it has one, the prompt as Markdown (the heading "Write" below the item title's level), the text area as wide as the reading column, and the counter, with the typed text in the field and the counter following it
- **AND** no request is sent for the typed text, nothing is announced by the View except the status of R3-S5, there is no form and no button of the item besides the native text area, and the DOM holds no `data-*` attribute that tells an answer

#### Scenario: web-item-free-text/R4-S6 Until #535 a student sees the live prompt and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a free-text item (its `content` the student's shape as the backend gives it: `{"prompt": ..., "minLength": 50, "maxLength": 500}` in one item and `{"prompt": ...}` with no limit keys in another), a theory item and an item of an unregistered type, in a component test over a stubbed lesson in `en` and in `ru`, and a browser test at 360 CSS px (the phone projects set the viewport to 360) and at 1280 CSS px (the item column measured in this change: 336 CSS px at 360 and 640 at 1280)
- **WHEN** the page is shown and the student types a text
- **THEN** each free-text item shows its prompt as Markdown, a text area as wide as the item column (336 and 640 CSS px within 1 CSS px) and the counter, in exactly the order received, and no "Send" button, since its entry has no `AnswerResult` (web-student-content R3-S3); the typed text is shown and no request is sent for it
- **AND** this is the state the decision of the change accepts until #535 adds the answer frame, the controlled mode and `AnswerResult`: the line "This item cannot be shown yet." is no longer shown for this type, the unregistered item keeps its muted line and the theory item is shown as usual
