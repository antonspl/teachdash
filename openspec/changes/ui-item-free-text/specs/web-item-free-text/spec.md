## ADDED Requirements

### Requirement: R1 The Written answer type, its creation and the editor fields

The client SHALL register the item type `free-text` ("Written answer", short name "Text") as the seventh registry entry, in the picker group "Questions" after Number answer. A pick creates the item at once with the starting prompt of the UI language, as Theory does. Its `Editor` has a Markdown prompt in a text area and two optional text inputs, "Minimum length" and "Maximum length", and emits `{prompt, minLength?, maxLength?}` on each change, never on mount.

#### Scenario: web-item-free-text/R1-S1 The free-text entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `free-text` is read and its functions are called
- **THEN** it is the seventh entry of the registry (index 6), after Theory, gap fill, the list choice, Matching, Multiple choice (the fifth entry, web-item-test R1) and Number answer (the sixth entry, web-item-numeric R1), and the picker lists it after Number answer in the group "Questions" because the picker takes its order from the catalogue; its names are the keys `items.types.freeText.short`, `.full` and `.description` of the catalogue ("Text", "Written answer", "The student writes an answer, the teacher reads it."; «Текст», «Письменный ответ», «Ученик пишет ответ, учитель читает его.») and its icon is `tFreeText`
- **AND** `initialPayload("en")` returns `{"prompt": "Write the task for students here."}` and `initialPayload("ru")` returns `{"prompt": "Напишите здесь задание для учеников."}` (the key `items.placeholder.free-text`, in the UI language whatever the content language is), a new object on each call, with no `minLength` and no `maxLength` key, so a pick of this type creates the item at once (web-content-items R2-S29) and the entry has no `draftPayload`
- **AND** the entry has no `AnswerResult` and no `answerBody`: the student's answer and its result are the issue #535 (ui-item-free-text-answer)

#### Scenario: web-item-free-text/R1-S2 The editor is a task text area and two optional limit inputs with named controls
- **GIVEN** a selected free-text item with the prompt "Describe your day in 3 to 5 sentences." and the limits 50 and 500, UI language `en`; in a second run a Russian course and UI language `ru` with the prompt «Опишите свой день в 3-5 предложениях.» and the same limits; in a third run an item whose payload is `{"prompt": "Describe your room."}` with no limit keys (a component test)
- **WHEN** the editor is shown
- **THEN** below the Title field stands a text area with the visible label "Task" («Задание») holding the stored prompt exactly, six rows, resizable vertically, carrying the content language as `lang`, with no `maxlength`, no required mark, no placeholder and no hint under it
- **AND** below it stand two single-line text inputs, each with its own visible label above it: "Minimum length (optional)" («Минимальная длина (необязательно)») holding "50" and "Maximum length (optional)" («Максимальная длина (необязательно)») holding "500", and both empty in the third run; none has a `maxlength`, a placeholder or `type="number"`
- **AND** under each limit input stands its muted `--text-small` hint, which is that input's `aria-describedby`: "1 to 10,000 characters. Leave empty for no minimum." and "1 to 10,000 characters. Leave empty for no maximum." (Russian «От 1 до 10 000 символов. Если поле пустое, минимума нет.» and «От 1 до 10 000 символов. Если поле пустое, максимума нет.»), the numbers formatted for the language
- **AND** the limit inputs have `type="text"` and `inputmode="numeric"` (the digit keypad of a phone; a limit is never negative), `autocomplete="off"`, `autocorrect="off"`, `autocapitalize="off"` and `spellcheck="false"`, and a paste into any of the three fields is not prevented; the Title field, the footer and the preview area are those of the Theory editor

#### Scenario: web-item-free-text/R1-S3 The limit fields stand in two columns from 24rem of their container and stacked below, and focus rings never touch a neighbour
- **GIVEN** a free-text item with both limits filled, in the editor at 360 CSS px, and in the editor at 1280, 1440, 1600 and 1920 CSS px on `desktop-chromium` only with the tree shown, where the editor is the one-column one at 1280 and 1440 and the two-column one at 1600 and 1920, in UI language `en`; two more runs with the UI language `ru`, at 360 and at 1280 CSS px (a browser test); the container of the two limit fields is as wide as the form column, whose widths are measured in this change: 336 CSS px at 360, 551 at 1280, 640 at 1440, 419.5 at 1600 and 579.5 at 1920, so the threshold 24rem (384 CSS px at the default root size of 16 px) lies between 336 and 419.5, the 360 runs are stacked and the four desktop runs are in two columns; the test reads the container's own measured width in each run and asserts the layout against 24rem on whichever side it falls
- **WHEN** the editor is shown, and then the test focuses in turn the Task text area and each limit input
- **THEN** the two fields are the children of one grid element inside a container whose own inline size (a container query on that container, not a viewport query) decides the layout: in the desktop runs they stand in two columns of equal width, `repeat(2, minmax(0, 1fr))`, `--space-group` apart, each column measured as (the container's width - `--space-group`) / 2 within 1 CSS px; in the 360 runs they are stacked in the order minimum, maximum, `--space-block` apart, each as wide as the container and left-aligned
- **AND** in the two-column layout each field spans three shared rows of the grid (a subgrid), the label row, the input row and the row of the hint and the message, so the top edges of the two inputs are equal within 1 CSS px in the 1280 run in `en` and in `ru` (where a label may wrap to two lines), and the two input boxes are equally high
- **AND** in both layouts each field is its label with its input `--space-adjacent` under it, the hint `--space-adjacent` under the input and a message of R2 `--space-adjacent` under the hint (the existing Field gaps, the label and the hint being text and not controls), the Task text area and the limit fields are `--space-block` apart, and the focus ring of the text area and of each input (2px with an offset of 2px, 4 CSS px in all) is complete and never touches the neighbouring control, since every gap between controls (`--space-group` between the two columns, `--space-block` between the stacked fields and below the text area) is larger than 4 CSS px
- **AND** the page has no horizontal scroll at 360 CSS px, the Task text area's border box is as wide as the form column (336 at 360), and in the Russian runs a label wraps between words only, never inside a word and never beyond its column

#### Scenario: web-item-free-text/R1-S4 Typing emits the prompt as typed and the limits as numbers when they are digits, mounting emits nothing
- **GIVEN** the editor of R1-S2 over a saved item with the prompt "Describe your room." and the limits 50 and 500, with no unsaved changes (a component test)
- **WHEN** it mounts, then the teacher types "x" at the end of the prompt and deletes it again, types a line break and a second line into the prompt, clears the minimum, types `007` into the minimum, types ` 12 ` (a space on each side) into the maximum and moves focus away, then types `abc` into the minimum, then `1e3` into the maximum
- **THEN** the mount calls no `onChange` and the note reads "Saved" with "Discard" disabled; each typed or deleted character calls `onChange` once with an object holding `prompt` and, for each limit that is not blank, its `minLength` or `maxLength`; after the first "x" the note reads "Unsaved changes", and after the deletion the payload equals the saved one, the note reads "Saved" and "Discard" is disabled again
- **AND** the prompt is emitted exactly as typed, the line break kept and nothing trimmed; the cleared minimum leaves no `minLength` key in the payload (never `null`, never an empty string)
- **AND** `007` is emitted as the JSON number 7 and ` 12 ` as the JSON number 12 (outer whitespace trimmed, a leading zero accepted), the field showing `007` as typed and, after focus leaves the maximum, `12`
- **AND** `abc` and `1e3` are emitted as the raw strings `"abc"` and `"1e3"` (never a JSON number made from text that is not all ASCII digits, never dropped, nothing filtered or cut while typing), so that the check of R2 can refuse them at Save

#### Scenario: web-item-free-text/R1-S5 The fields are rewritten from the payload only when it no longer matches
- **GIVEN** the editor of R1-S2 with `007` typed into the minimum (emitted as 7) and the caret in the prompt
- **WHEN** the teacher types another character at the caret, then a Save succeeds with the payload equal to what was sent, then in a second run presses "Discard" and confirms "Discard changes", and in a third run the draft is reset by "Load saved version" (web-content-items R8-S17)
- **THEN** while typing and after the Save the texts, the caret and the focus stay as typed, and the minimum still shows `007` (the fields are compared with the payload by their emitted form, so a limit typed as `007` equal to the number 7 does not count as a change)
- **AND** after "Discard changes" or "Load saved version" the fields show the saved payload (the saved limits as numbers, a missing limit as an empty field), and the messages of an earlier Save are gone

#### Scenario: web-item-free-text/R1-S6 A pick of "Written answer" creates the item at once, and the first edit saves it, against the real backend
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 CSS px (`desktop-chromium`) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
- **WHEN** the teacher activates the entry "Written answer", then replaces the prompt with "Describe your room.", types `50` into the minimum and `500` into the maximum, and presses "Save" once
- **THEN** after the pick exactly one `POST` has been sent with the body `{"type":"free-text","payload":{"prompt":"Write the task for students here."}}` and no `title`, the panel closes, the part holds a new last row "Text, Write the task for students here." and the editor shows the head of that item (web-content-items R2-S14), the empty Title field, the placeholder prompt in the Task text area, both limit fields empty and the note "Saved", with focus on the Title field and `?item=` set (by replacing the history entry at 1280 and by adding one at 360, where the editor view replaces the outline)
- **AND** the preview box shows the View with the placeholder prompt and the counter "0 characters"
- **AND** after "Save" exactly one `PATCH` is sent with the body `{"version": 1, "title": null, "payload": {"prompt": "Describe your room.", "minLength": 50, "maxLength": 500}}` (the limits as JSON numbers), the answer 200 gives the note "Saved", and the row reads "Text, Describe your room."

### Requirement: R2 Errors: the check before Save and the backend 400 at the field of its path

The Editor's check (web-content-items R7-S15) SHALL stop Save before any request on a blank prompt, a limit that is not a whole number from 1 to 10,000 and a minimum above the maximum, all reported at once. One mapper turns the check's errors and a backend 400 at `payload.prompt`, `payload.minLength` and `payload.maxLength` into one message at the field of its path. The backend owns the prompt length.

#### Scenario: web-item-free-text/R2-S1 A blank prompt stops the Save with a message under the text area
- **GIVEN** a free-text item with unsaved changes whose prompt is cleared, UI language `en`; in a second run a prompt of spaces and line breaks only; in a third run the UI language `ru` with the prompt cleared; in a fourth run a prompt that is U+00A0 alone (a no-break space, which `String.isBlank` does not count as blank, as the backend reads it) (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** in the first three runs no request is sent (no `PATCH`), the check returns `payload.prompt` `["REQUIRED"]` and no other key, the text area is marked `aria-invalid="true"` with the danger border and described by its message under it, "Enter the task." (Russian «Введите задание.») with the alert icon and no `role="alert"`, and focus moves once to the text area; "Save" keeps its label and the note reads "Unsaved changes"
- **AND** in the fourth run the check finds nothing, no message is shown and one `PATCH` is sent with the prompt exactly as typed (the client is not stricter than the backend, which accepts it)

#### Scenario: web-item-free-text/R2-S2 A limit that is not a whole number from 1 to 10,000 stops the Save, with a message under its hint
- **GIVEN** a free-text item with a valid prompt and unsaved changes, UI language `en`, one run for each of the values `0`, `000`, `10001`, `99999999999`, `-3`, `5.0`, `1e3`, `+5`, `1,5`, `1 000`, `٣` (Arabic-Indic digit), `５` (a fullwidth digit) and `abc`, typed into the minimum and in a second set of runs into the maximum, and in a third set the UI language `ru` for `0` and `abc` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent; the check returns the path of that limit, `payload.minLength` or `payload.maxLength`, with one code only, `INVALID_FORMAT` for a value of ASCII digits that is outside 1 to 10,000 (`0`, `000`, `10001`, `99999999999`) and `INVALID_TYPE` for a value that is not all ASCII digits, and no other key
- **AND** the message "Enter a whole number from 1 to 10,000." (Russian «Введите целое число от 1 до 10 000.») stands under the hint of that input, which is marked `aria-invalid="true"` with the danger border and described by its hint and then its message, with the alert icon and no `role="alert"`, and only that input carries a message
- **AND** in further runs the values `1`, `10000`, `007`, ` 12 ` (spaces on both sides) and an empty field, each with the other limit empty, are accepted: the check finds nothing, no message is shown and one `PATCH` is sent with the numbers 1, 10000, 7 and 12 and, for the empty field, no key

#### Scenario: web-item-free-text/R2-S3 A minimum above the maximum is refused at the maximum, and equal limits are accepted
- **GIVEN** a free-text item with a valid prompt and unsaved changes, UI language `en` and in a second run `ru`, and the limit pairs minimum and maximum `500` and `50`, `50` and `50`, `50` and `abc`, `0` and `5`, `10` and an empty maximum, and an empty minimum and `5` (a component test)
- **WHEN** the teacher presses "Save" with each pair in turn
- **THEN** for `500` and `50` no request is sent, the check returns `payload.maxLength` `["INVALID_FORMAT"]` and no other key, and the message "Enter a maximum of 500 or more." (Russian «Введите максимум не меньше 500.») stands under the hint of the maximum input, which is the marked one, the minimum input carrying no message
- **AND** for `50` and `50` (equal limits), `10` and an empty maximum, and an empty minimum and `5` the check finds nothing and one `PATCH` is sent
- **AND** the order is checked only when both limits are valid: for `50` and `abc` only the maximum is refused, with the message of R2-S2, and for `0` and `5` only the minimum, with the message of R2-S2

#### Scenario: web-item-free-text/R2-S4 Everything the check finds is shown at once, focus goes once to the first marked field
- **GIVEN** a free-text item with unsaved changes whose prompt is cleared, whose minimum is `0` and whose maximum is `10001`, UI language `en` (a component test)
- **WHEN** the teacher presses "Save", and then types "Hello" into the prompt and presses "Save" again
- **THEN** after the first press no request is sent, the check returns `payload.prompt`, `payload.minLength` and `payload.maxLength` in one pass, the three messages of R2-S1 and R2-S2 stand at their fields at the same time, and focus moves once to the first marked field, the text area; there is no error summary and no field takes focus again while the teacher types
- **AND** after the second press the message of the prompt is gone and the two limit messages stand again, with focus on the first marked field, the minimum

#### Scenario: web-item-free-text/R2-S5 A backend 400 is mapped to the field of its path and a message
- **GIVEN** a free-text item with a valid prompt, the limits 10 and 20 and unsaved changes, a component test with the `PATCH` answered by a stubbed 400 `VALIDATION_FAILED` with one error in turn (a state the client's own check never lets through, except where scenario R2-S7 says it comes from the real backend), UI language `en`, and each again in `ru`
- **WHEN** the teacher presses "Save" and the `PATCH` is answered with one error of those named below, one run for each
- **THEN** `payload.prompt` `REQUIRED` shows "Enter the task." under the text area, and `TOO_LONG` shows "The task is longer than 20,000 characters. Shorten it." (Russian «Задание длиннее 20 000 символов. Сократите его.»); `payload.minLength` and `payload.maxLength` with `INVALID_FORMAT` and with `INVALID_TYPE` each show the message of R2-S2 under the hint of that input
- **AND** the codes that have no message of their own at their path show the generic message `fieldErrors.<code>` (the text of the bundle key, read through the key and not hard-coded): `INVALID_FORMAT` and `INVALID_TYPE` at `payload.prompt`, and `REQUIRED`, `TOO_SHORT` and `TOO_LONG` at either limit, under that field
- **AND** an error the Editor cannot place, `payload` `INVALID_FORMAT` (a NUL or a lone surrogate) and `payload.extra` `UNKNOWN_FIELD`, marks no control and gives no field message, so the footer banner of web-content-items R7-S13 shows it
- **AND** in every run the typed texts stay, the field of the message is marked and, when it is the first marked one, focused

#### Scenario: web-item-free-text/R2-S6 The check and a 400 read the same, and the order message comes from the Save-press snapshot
- **GIVEN** the Editor of R1-S2 over an item with the minimum `500` and the maximum `50`, UI language `en` (a component test), and in a second run an item with the minimum `10` and the maximum `0`
- **WHEN** the teacher presses "Save" and the check returns `payload.maxLength` `["INVALID_FORMAT"]`, then types `600` into the maximum, and in a further run the Editor is given the same `errors` object through its prop as a stubbed 400 would deliver it, with the snapshot of the same Save press
- **THEN** in the first run the message "Enter a maximum of 500 or more." stands under the maximum and stays after `600` is typed (the message is built once, from the values at the Save press, and is not a live check), and the further run shows the same message: the mapper reads only the `errors` prop and the snapshot, so the same keys and codes give the same messages
- **AND** in the second run the same code `INVALID_FORMAT` at `payload.maxLength` gives the message of R2-S2 and not the order message, because at the Save press the maximum was itself outside the range

#### Scenario: web-item-free-text/R2-S7 A prompt that is too long comes back from the real backend
- **GIVEN** the real backend, the item created in R1-S6 open, UI language `en`, one run with a prompt of 20,001 letters "a" pasted into the Task text area and one with 20,000 letters, each run on `desktop-chromium` (1280 CSS px), `phone-chrome` and `phone-safari` (360 CSS px)
- **WHEN** the teacher presses "Save"
- **THEN** the check finds no error (the client has no length message, and the text area has no `maxlength`, so all 20,001 letters are in the field) and one `PATCH` is sent; with 20,001 letters the answer 400 `VALIDATION_FAILED` gives `payload.prompt` `TOO_LONG`, and the message "The task is longer than 20,000 characters. Shorten it." shows under the text area, which is marked and focused, the typed text stays and no footer banner is shown; with 20,000 letters the answer is 200 and the note reads "Saved"
- **AND** at 360 CSS px the page has no horizontal scroll, the message wraps inside its block, and the focused text area is not hidden by the sticky footer or the tab bar

#### Scenario: web-item-free-text/R2-S8 A message stays while the teacher types and is gone at the next Save
- **GIVEN** a free-text item with a blank prompt and the minimum `abc`, and the Save pressed once (the check returns `payload.prompt` `["REQUIRED"]` and `payload.minLength` `["INVALID_TYPE"]`), UI language `en` (a component test)
- **WHEN** the teacher types "x" into the prompt and `5` into the minimum without pressing "Save", and then presses "Save" again
- **THEN** after the typing both messages and both marks stay (the list is built once when the errors arrive, from the snapshot of the Save press, and is not a live check)
- **AND** when the second Save starts the Editor receives `errors` `{}`, so every message and mark is gone before the check runs and comes back only if the check or the backend finds an error again; a field with no message shown has no `aria-invalid`, and no message has `role="alert"` or is a live region

### Requirement: R3 The interactive view: the prompt, a text area and a live character counter

The `View` of `free-text` SHALL show the student's shape `{prompt, minLength?, maxLength?}`: the prompt through `Content` and a text area with a character counter that counts UTF-16 units like the backend, reads "n characters, at least m" or "n of m" and takes the error look only over the maximum; the limits are soft. Without `onAnswer` it keeps the typed text in its own state and sends nothing. `project` returns that shape.

#### Scenario: web-item-free-text/R3-S1 The view shows the prompt, a named text area and the counter
- **GIVEN** a free-text content `{"prompt": "## Write\n\nDescribe **your day**:\n\n- when\n- where", "minLength": 50, "maxLength": 500}` (a component test of the `View`), UI language `en`, content language `en`; in a second run the UI language `ru` with the content `{"prompt": "Опишите свой день.", "minLength": 50, "maxLength": 500}`; in a third run the content `{"prompt": "Describe your room."}` with no limit; and in a fourth run the backend's own shape and the shape `project` returns, both given to the `View` in turn
- **WHEN** the `View` is shown with no `answer`, `onAnswer`, `disabled` or `errors` prop
- **THEN** the prompt is drawn by the shared Markdown renderer in the content language: "Write" is a heading of level 4, "your day" is strong text and the two lines are a list, and a text area stands below it, empty, six rows, with the accessible name "Your answer" (Russian «Ваш ответ»; the label is visually hidden, the prompt above being the visible cue), no placeholder, no `maxlength`, and the content language as `lang`
- **AND** under the text area stands the counter "0 of 500, at least 50" in the first run, «0 из 500, не меньше 50» in the second and "0 characters" in the third, and the text area's `aria-describedby` names the counter, which has no `role` and is no live region
- **AND** there is no "Send" button, no hint line and no visible label; in the fourth run both shapes give the same View

#### Scenario: web-item-free-text/R3-S2 The counter reads "n characters", "n characters, at least m", "n of m" or "n of m, at least k"
- **GIVEN** the `View` with four contents: no limit, `minLength` 50, `maxLength` 500 and both limits, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher types nothing, then one character, then twelve characters in total, and in a further run the content has `maxLength` 10000 and 1234 characters are typed
- **THEN** with no limit the counter reads "0 characters", "1 character" and "12 characters" (Russian «0 символов», «1 символ», «2 символа» for two characters, «5 символов», «11 символов», «21 символ» and «12 символов»); with the minimum only "12 characters, at least 50" (Russian «12 символов, не меньше 50»); with the maximum only "12 of 500" (Russian «12 из 500»); with both "12 of 500, at least 50" (Russian «12 из 500, не меньше 50»)
- **AND** the numbers go through the language's number formatting: "1,234 of 10,000" in `en` and «1 234 из 10 000» in `ru` (a no-break space as the group separator), and a number and its unit are never separated by a line break

#### Scenario: web-item-free-text/R3-S3 The counter counts UTF-16 units like the backend
- **GIVEN** the `View` with `maxLength` 500, in a browser test on `desktop-chromium`, and a component test of the same steps
- **WHEN** the teacher types in turn "😀" (U+1F600), the family emoji "👨‍👩‍👧‍👦" (four people joined by three zero-width joiners), the letter "é" as "e" and U+0301, the letter "é" as the one character U+00E9, a line break (Enter), two spaces, and then clears the field and pastes "a", a carriage return, a line feed and "b"
- **THEN** each of them moves the counter by exactly the number of UTF-16 units of the text, as `value.length` reads it: 2, 11, 2, 1, 1 and 2, and the pasted text with a line break counts 3 (the text area normalises the line break to one character, as the backend counts it)
- **AND** nothing is trimmed: leading, trailing and inner spaces and line breaks all count, and the counter is updated on each input

#### Scenario: web-item-free-text/R3-S4 Below the minimum and up to the maximum the counter is muted; over the maximum it takes the error look
- **GIVEN** the `View` with `minLength` 5 and `maxLength` 10, UI language `en`, and in a second run `ru`; a third run with no limit; a fourth with only `minLength` 5 (a component test, and a browser test of the look on `desktop-chromium`)
- **WHEN** the teacher types 3 characters, then 5, then 10, then 11, then pastes text so that 20 stand in the field, then deletes down to 10, and in the third run pastes 10000 characters and then one more, and in the fourth run the same
- **THEN** at 3, 5 and 10 characters the counter ("3 of 10, at least 5", "5 of 10, at least 5", "10 of 10, at least 5") is the same muted line, the text area has its normal border and no `aria-invalid`; at exactly the maximum nothing is wrong yet
- **AND** at 11 characters the counter line becomes the field error: the alert icon and the text "11 of 10, 1 too many" (Russian «11 из 10, лишних: 1») in `--color-danger-text` (the minimum is dropped from the line), the text area has the `--border-width-strong` danger border with its padding reduced so that the text does not move, and `aria-invalid="true"`; at 20 characters the line reads "20 of 10, 10 too many"; back at 10 the muted counter returns and the mark is gone
- **AND** the text area has no `maxlength`, so the 20 pasted characters are all in the field and nothing is cut, and no request is sent
- **AND** with no maximum the counter shows no cap up to 10,000 characters ("10,000 characters", muted) and past it, as the backend refuses an answer of more than 10,000, takes the error look "10,001 of 10,000, 1 too many" (the fourth run the same, the minimum dropped)

#### Scenario: web-item-free-text/R3-S5 A hidden status speaks only when the state changes, never at mount and never per keystroke
- **GIVEN** the `View` with `minLength` 5 and `maxLength` 10, UI language `en`, and in a second run `ru`, and a third run with no limit (a component test reading the hidden status)
- **WHEN** the `View` mounts, the teacher types one character at a time up to 11, pastes text so that 20 characters stand in the field, deletes down to 8 and then down to 4, then clears the field and pastes 7 characters at once, and in the third run pastes 10001 characters
- **THEN** the status region (visually hidden, `role="status"`) is in the DOM from the mount and holds no text at the mount, though the empty field is below the minimum; the characters 1 to 4 change nothing; the fifth makes it read "Length is within the limits." (Russian «Длина в пределах допустимого.»); the characters 6 to 10 change nothing; the eleventh makes it read "Over the maximum length." («Превышена максимальная длина.»); the paste up to 20 changes nothing; the deletion to 8 makes it read "Length is within the limits." again, and the deletion to 4 "Below the minimum length." («Меньше минимальной длины.»)
- **AND** the paste of 7 characters into the empty field crosses the minimum at once and gives one announcement, "Length is within the limits.", whatever the number of characters it adds; in the third run the status stays empty until the 10,001st character makes it read "Over the maximum length."
- **AND** the counter itself is no live region and has no `role`, so it is read as the text area's description when the text area gets focus and not at every keystroke

#### Scenario: web-item-free-text/R3-S6 The text area is full width and six rows high, the counter sits under it, and rings never touch the counter
- **GIVEN** the `View` of R3-S1 with 400 characters typed (within the limit), in the "How students see it" box at 360 CSS px, and on `desktop-chromium` with the tree shown at 1280, 1440, 1600 (the two-column editor) and 1920 CSS px, in `en`, and a run in `ru` at 360 CSS px (a browser test); the content width of the preview box is measured in this change: 312 CSS px at 360, 527 at 1280, 616 at 1440, 395.5 at 1600 and 555.5 at 1920
- **WHEN** the `View` is shown, the text area is hovered with a pointer, then it is focused with the keyboard, and then 200 more characters are typed (600 in all, over the maximum of 500)
- **THEN** in every run the text area's border box is as wide as the box's content (312, 527, 616, 395.5 and 555.5 CSS px within 1 CSS px), has `rows` 6, its text is `--text-base` (16 CSS px, so a phone does not zoom on focus), its border is `--border-width` `--color-control-border` with the radius `--radius` and the `--color-surface` fill, and under a pointer its border is `--color-text-muted` (only under `@media (hover: hover)`)
- **AND** the rendered prompt and the text area are `--space-group` apart, the counter's box is `--space-adjacent` under the text area's box with its start edge level with the text area's, in tabular figures, `--text-small` and muted, and the keyboard focus ring (2px with an offset of 2px) is complete, never touches the prompt or any other control, and ends at the counter's box without covering any of its text
- **AND** the counter wraps between words and is never truncated, the "over" line at 600 characters ("600 of 500, 100 too many", Russian «600 из 500, лишних: 100») fits one line at 360 CSS px, a prompt of 20,000 characters scrolls the page and not the box, the page has no horizontal scroll at 360 CSS px, and the focused text area is not hidden by the sticky footer or the tab bar

#### Scenario: web-item-free-text/R3-S7 A blank prompt shows the muted line, typed text is local, and the controlled props are ignored
- **GIVEN** the `View` with the content `{"prompt": ""}`, in a second run `{"prompt": "  \n "}`, and in a third run the content of R3-S1 with `Hello` typed into the text area, then rendered again with another prompt and other limits, then with the props `answer`, `onAnswer`, `disabled` and `errors` given (a component test)
- **WHEN** the `View` is shown, the content changes as said, and a character is typed in the last run
- **THEN** the first two runs show the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the UI language and no text area, since a field with no task would read as an orphan
- **AND** in the third run the typed `Hello` stays in the text area when the prompt or the limits change (the counter follows the new limits), and is kept exactly as typed, with no request and no result or mark shown
- **AND** with the controlled props given the `View` still works on its own state: a typed character changes the text area, `onAnswer` is not called, `disabled` does not disable it and `errors` marks nothing, until the answering issue (#535) adds the controlled mode

#### Scenario: web-item-free-text/R3-S8 The text area is a native one: Enter, Tab and paste behave as the browser's
- **GIVEN** the `View` of R3-S1 in the editor at 1280 CSS px and in a second run at 360 CSS px, in `en` and in `ru`, and a live check on real phones (design.md L2, L3 and L12) (a browser test)
- **WHEN** the teacher tabs from the editor's controls to the View, types `42`, presses Enter, types `x`, pastes text, presses Escape and then Tab
- **THEN** the Tab goes through the View's single stop, the text area, and on to the next control; Enter inserts a line break, Escape does nothing of the page's (no dialog, no request, no submit, since the preview is outside the editor form), and the paste lands as pasted
- **AND** the text area has no `autocapitalize`, `autocorrect` or `spellcheck` attribute, so the browser's own sentence capitalisation and spell check apply to a written answer, and no `inputmode` or `enterkeyhint`

#### Scenario: web-item-free-text/R3-S9 `project` gives the student's shape and leaves out a limit students cannot use
- **GIVEN** the `free-text` entry (a unit test) and the payloads `{"prompt": "Describe your day.", "minLength": 50, "maxLength": 500}`, `{"prompt": "Describe your day."}`, `{"prompt": "Describe your day.", "minLength": 7}`, a payload with `"minLength": "abc"` and `"maxLength": 0`, a payload with `"minLength": 5.5` and `"maxLength": 10001` and a payload with `"minLength": 500` and `"maxLength": 50` (each of these three with the prompt "P"), `null`, `{"prompt": 5}`, an array, and the backend's own student shape `{"prompt": "A", "maxLength": 300}`
- **WHEN** `project` is called with each, twice with the first
- **THEN** the first result is an object with the keys `prompt`, `minLength` and `maxLength` only, equal to the stored values and the same in both calls; the second has the key `prompt` only (a missing limit stays missing, as the backend's projection has it) and the third `prompt` and `minLength`
- **AND** a limit that is not a JSON integer from 1 to 10,000 (`"abc"`, 0, 5.5, 10001) is left out, and a minimum above the maximum keeps both numbers as typed; `null`, a non-string prompt and an array give `{"prompt": ""}` without throwing, and the backend's own shape comes back with the same keys

### Requirement: R4 The preview, the lesson preview, the student page and the outline row

The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, and typed text is lost on Discard, on "Load saved version" and on another item. Until the answer issue (#535) a student sees the same `View`, live and with no "Send" button (web-student-content R3-S3). `outlineText` SHALL return the first line of the prompt as written, which the row shows wrapped and never clamped.

#### Scenario: web-item-free-text/R4-S1 The preview follows the typed prompt and limits and keeps the typed answer
- **GIVEN** a selected free-text item with the prompt "Describe your room." and the limits 50 and 500, in the editor at 80rem and wider (a component test, the preview delay passed), with `Hello` typed into the preview's text area
- **WHEN** the teacher types " Be brief." at the end of the prompt, then changes the minimum to `5`, then types `abc` into the maximum, then clears the maximum
- **THEN** after the preview delay the preview shows the current prompt as Markdown and the counter follows the limits ("5 of 500, at least 50" after the first edit of the prompt, then "5 of 500, at least 5"), and the typed `Hello` stays in the text area
- **AND** with `abc` in the maximum the preview counter ignores that limit and reads "5 characters, at least 5", and with the maximum cleared it reads the same; the preview never shows a limit as text, an error or a result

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
- **AND** the picker shows the group "Questions" («Вопросы») with the entries "Multiple choice", "Number answer" and then "Written answer" (600, with the muted line "The student writes an answer, the teacher reads it.", Russian «Ученик пишет ответ, учитель читает его.»), before the group "Order and match" (web-content-items R2-S2)

#### Scenario: web-item-free-text/R4-S5 The lesson preview page shows the prompt and the text area and sends nothing
- **GIVEN** a lesson with a free-text item with the prompt "## Write\n\nDescribe your room." and the limits 20 and 100, a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher types a text into the text area and changes it
- **THEN** the item shows its title when it has one, the prompt as Markdown (the heading "Write" below the item title's level), the text area as wide as the reading column, and the counter, with the typed text in the field and the counter following it
- **AND** no request is sent for the typed text, nothing is announced by the View except the status of R3-S5, there is no form and no button of the item besides the native text area, and the DOM holds no `data-*` attribute that tells an answer

#### Scenario: web-item-free-text/R4-S6 Until #535 a student sees the live prompt and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a free-text item (its `content` the student's shape as the backend gives it: `{"prompt": ..., "minLength": 50, "maxLength": 500}` in one item and `{"prompt": ...}` with no limit keys in another), a theory item and an item of an unregistered type, in a component test over a stubbed lesson in `en` and in `ru`, and a browser test at 360 CSS px and at 1280 CSS px (the item column measured in this change: 336 CSS px at 360 and 640 at 1280)
- **WHEN** the page is shown and the student types a text
- **THEN** each free-text item shows its prompt as Markdown, a text area as wide as the item column (336 and 640 CSS px within 1 CSS px) and the counter, in exactly the order received, and no "Send" button, since its entry has no `AnswerResult` (web-student-content R3-S3); the typed text is shown and no request is sent for it
- **AND** this is the state the decision of the change accepts until #535 adds the answer frame, the controlled mode and `AnswerResult`: the line "This item cannot be shown yet." is no longer shown for this type, the unregistered item keeps its muted line and the theory item is shown as usual
