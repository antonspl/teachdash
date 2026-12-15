## MODIFIED Requirements

### Requirement: R7 Item type registry, editor contract and the Theory editor

The client SHALL keep a registry of item types, one entry per type with `code`, names, icon, `initialPayload(lang)` (or `null` and then `draftPayload(lang)`, sent only by the first Save), `outlineText`, `Editor`, `project`, `View`, an optional `answerBody` and, for answerable types, `AnswerResult`. An `Editor` may register a check that stops Save with payload errors. A payload error shown by fewer controls than keys also shows the footer banner. Theory and gap fill are the entries.

#### Scenario: web-content-items/R7-S1 The picker lists the registered types
- **GIVEN** the picker rendered with a test registry of two entries, "Stub A" and "Stub B" in that order, each with an icon, a full name and a description (a component test), and in a second run the application's registry
- **WHEN** the teacher opens the picker, and in the first run picks "Stub B"
- **THEN** the first run shows two entries in the registry's order, each with its icon, its full name and its description, and the pick sends one `POST` whose `type` is the entry's `code` and whose `payload` is the entry's `initialPayload(lang)` called with the content language (R1-S22)
- **AND** in the second run the picker holds the two entries "Theory" and "Gap fill" of web-content-items/R2-S2

#### Scenario: web-content-items/R7-S2 A row takes its icon, short name and outline text from the entry
- **GIVEN** a part holding an item of the type `stub`, with a test registry entry `stub` whose icon is the Theory type icon, whose short name is "Stub" and whose `outlineText` returns "3 gaps" for the item's payload (a component test), and a theory item whose text is "\n\nFirst line\nSecond line"
- **WHEN** the rows are shown and the untitled `stub` item is chosen
- **THEN** the `stub` row shows the entry's icon, the short name "Stub" and the text "3 gaps", and its accessible name is "Stub, 3 gaps"
- **AND** the theory row shows the Theory icon, "Theory" and "First line" (R1-S3)
- **AND** the editor heading of the `stub` item is the entry's full name, as R1-S20 says for a type name

#### Scenario: web-content-items/R7-S3 A type with no entry keeps the "Other" fallback and is not editable
- **GIVEN** an item of the type `unregistered-type`, which has no registry entry, with the payload `{"text": "Fill in"}`, and in a second run a payload with no `text`
- **WHEN** its row is shown and chosen
- **THEN** the row has an empty icon slot and the short name "Other" («Другое»), with the text line "Fill in" in the first run and none in the second, as R1-S4 says
- **AND** the editor pane shows the head alone with the heading "Other item": no Title field, no editor, no footer, no "How students see it" section and no box, and nothing in the pane sends a `PATCH`
- **AND** choosing another item or leaving the page from it never asks "Discard changes?"

#### Scenario: web-content-items/R7-S4 The pane renders the entry's Editor with the contract props
- **GIVEN** a test registry entry `stub` whose `Editor` records its props and offers a button "Change" that calls `onChange({"value": 2})`, and a selected untitled `stub` item with the payload `{"value": 1}` and the version 4, in a course whose target language is `en` (a component test)
- **WHEN** the pane is shown, the teacher presses "Change", and then presses "Save"
- **THEN** the `Editor` first receives `payload` `{"value": 1}`, `errors` `{}`, `lang` `"en"`, an `onBusy` function and a `registerCheck` function, and after "Change" it receives `payload` `{"value": 2}`
- **AND** after "Change" the footer note reads "Unsaved changes" and the "How students see it" box shows the entry's `View` over `project({"value": 2})` once the preview delay has passed
- **AND** "Save" sends one `PATCH` with the body `{"version": 4, "title": null, "payload": {"value": 2}}`

#### Scenario: web-content-items/R7-S5 `onBusy` holds Save until the editor is ready
- **GIVEN** the `stub` entry of R7-S4 whose `Editor` also offers the buttons "Start upload", which calls `onBusy(true)`, and "End upload", which calls `onBusy(false)`, and the item with unsaved changes (a component test)
- **WHEN** the teacher presses "Start upload", then "Save", then "End upload", then "Save"
- **THEN** after "Start upload" "Save" is natively disabled with the disabled opacity, the note reads "Wait for the upload to finish" («Дождитесь окончания загрузки»), and the press of "Save" sends nothing
- **AND** after "End upload" "Save" is enabled, the note reads "Unsaved changes", and the second press sends one `PATCH`
- **AND** while the editor is busy its fields stay editable and "Discard" stays enabled, since there are unsaved changes
- **AND** in a second run, after "Start upload" the teacher chooses another item and confirms "Discard changes" (R8-S22), and the stub then calls the `onBusy(true)` and the `onChange({"value": 3})` it kept from before: the busy state ends when the item changes or the `Editor` unmounts, so the other item's "Save" is enabled, its note reads "Saved", and the late calls change nothing; choosing the `stub` item again shows its saved payload `{"value": 1}` with "Save" enabled

#### Scenario: web-content-items/R7-S6 The Editor receives the errors at its payload paths and shows them
- **GIVEN** the `stub` entry, whose `Editor` marks a control invalid for each key it receives, and the `PATCH` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.items.0.text", "code": "REQUIRED"}, {"field": "payload.items.1.text", "code": "TOO_LONG"}]` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** the `Editor` receives `errors` `{"payload.items.0.text": ["REQUIRED"], "payload.items.1.text": ["TOO_LONG"]}`, the key being the backend field path as sent (in this stub `payload.items.0.text`; a real path reads `payload.segments[1].answers[0]`), and focus is on the first control in document order that the `Editor` marks invalid (`aria-invalid="true"`)
- **AND** no banner is shown in the footer and the Title field is not marked invalid
- **AND** when the next Save starts the `Editor` receives `errors` `{}` again

#### Scenario: web-content-items/R7-S7 The preview gives the View the projected content and no answer props
- **GIVEN** the `stub` entry whose `project` returns `{"shown": 1}` for the payload `{"value": 1}`, and whose `View` records its props, shows the projected value and offers a button "Pick" that changes the `View`'s own state (a component test)
- **WHEN** the "How students see it" box is shown and the teacher presses "Pick"
- **THEN** the `View` receives `content` `{"shown": 1}` and the content language as `lang`, and no `onAnswer`, `answer`, `disabled` or `errors` prop
- **AND** the press changes only the `View`'s own state: no request is sent, no result or mark is shown, and the draft and the footer note do not change

#### Scenario: web-content-items/R7-S8 The entry type accepts every part of the contract
- **GIVEN** the registry entry type, checked by a type test (`expectTypeOf` and `@ts-expect-error` in Vitest)
- **WHEN** test entries are type-checked
- **THEN** an entry whose `initialPayload` returns a payload, an entry whose `initialPayload` may return `null` and that has a `draftPayload`, an entry with an `answerBody` and an `AnswerResult`, and the Theory entry are accepted
- **AND** an entry whose `initialPayload` may return `null` and that has no `draftPayload` is rejected
- **AND** the `View` props take `content` and `lang` and the optional `answer`, `onAnswer`, `disabled` and `errors` (the error codes of each unit, by the unit's index: `Readonly<Record<number, readonly string[]>>`); the `Editor` props are `payload`, `onChange`, `errors`, `lang`, `onBusy` and `registerCheck`; the `AnswerResult` props are `content`, `answer`, `marks`, `acceptedAnswers` and `lang`

#### Scenario: web-content-items/R7-S9 The Theory entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the Theory entry is read and its functions are called
- **THEN** its `code` is `theory`, its names are the keys `items.types.theory.short`, `items.types.theory.full` and `items.types.theory.description` ("Theory", "Theory", "Text for students to read."; «Теория», «Теория», «Текст для чтения учениками.»), and its icon is the Theory type icon
- **AND** `initialPayload("ru")` and `initialPayload("en")` both return `{"text": "Theory text goes here."}` in the first run and `{"text": "Здесь будет текст теории."}` in the second: the starting text is in the UI language whatever `lang` is (R2-S13)
- **AND** `outlineText({"text": "\n\nFirst line\nSecond line"})` returns "First line", and `project({"text": "a"})` returns `{"text": "a"}`, the student content of a theory item being its payload unchanged
- **AND** it has no `draftPayload`, no `answerBody` and no `AnswerResult`

#### Scenario: web-content-items/R7-S10 The Theory editor is a plain textarea of the Markdown text
- **GIVEN** a selected theory item with the text "Hello" at 80rem and wider, and in a second run at 360 CSS px, UI language `en`, and in a third run `ru`
- **WHEN** the editor is shown and the teacher types " world" at the end of the text, presses Enter, and pastes a text of 300 characters
- **THEN** the editor is a native `textarea` labelled "Text" («Текст») that held "Hello", with 12 visible rows, resizable vertically only, in the body font and size, with no `maxlength`
- **AND** the typed and pasted characters and the line break are in the textarea and in the draft, nothing is cut, and the note reads "Unsaved changes"
- **AND** the page adds no key handler to the textarea: Tab moves focus on to the next control

#### Scenario: web-content-items/R7-S11 Errors at the theory text are shown at the textarea per code
- **GIVEN** the `PATCH` of a theory item answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.text", "code": "REQUIRED"}]` after the teacher emptied the textarea; in a second run `TOO_LONG` after a text of 20001 characters; in a third run `INVALID_TYPE`; in a fourth and a fifth run the first two again with the UI language `ru`
- **WHEN** the teacher presses "Save"
- **THEN** the textarea is marked invalid as web-client R30 says (`aria-invalid="true"`, the danger border that moves no text, described by the message under it with the alert icon and no `role="alert"`), the message reading "Enter the text." in the first run, "The text is too long: at most 20,000 characters." in the second, "This value is not valid. Please check it." in the third, «Введите текст.» in the fourth and «Текст слишком длинный: не больше 20 000 символов.» in the fifth (both spaces of the Russian number and unit are U+00A0)
- **AND** focus is on the textarea, the typed text stays, no banner is shown and the note reads "Unsaved changes"
- **AND** the client sent the empty text and the 20001-character text as typed: it checks neither blankness nor length itself, so a text of only U+00A0 characters, which the backend accepts, is saved

#### Scenario: web-content-items/R7-S12 The Title field
- **GIVEN** a selected theory item titled "Greetings", in a second run an untitled one, UI language `en`, and in a third run `ru`
- **WHEN** the editor is shown and the teacher types "!" at the end of the title
- **THEN** above the type's editor a single-line text field labelled "Title (optional)" («Название (необязательно)») held "Greetings" in the first run and was empty in the second, with no `maxlength` and no placeholder standing in for the label
- **AND** after the typing the note reads "Unsaved changes", and the head's heading keeps the saved title (or the type's full name) until a Save succeeds (R8-S5)
- **AND** Enter in the Title field submits the editor form: it saves as a press of "Save" does (one `PATCH`, R8-S3), and while "Save" is disabled (a Save in flight, R8-S3, or an `Editor` busy, R7-S5) it sends nothing

#### Scenario: web-content-items/R7-S13 A payload error the Editor does not show falls back to the footer banner
- **GIVEN** the `stub` entry of R7-S6, whose `Editor` renders a control only for `payload.items.0.text`, with unsaved changes and the focus on "Save", and the `PATCH` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.items.5.text", "code": "REQUIRED"}]` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** the `Editor` receives `errors` `{"payload.items.5.text": ["REQUIRED"]}`, and since after that render no control inside the `Editor`'s own region (the Title field and the footer are outside it) is marked invalid (`aria-invalid="true"`), the footer banner of R8-S14 reads "Some of the entered values are not valid." with `role="alert"`
- **AND** focus is on "Save", not on `<body>`, the typed payload stays and the note reads "Unsaved changes"

#### Scenario: web-content-items/R7-S14 A payload error shown by some controls and not by others adds the footer banner
- **GIVEN** the `stub` entry of R7-S6, whose `Editor` renders controls for `payload.items.0.text` and `payload.items.1.text` only, a selected `stub` item with unsaved changes and focus on "Save", and the `PATCH` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.items.0.text", "code": "REQUIRED"}, {"field": "payload.items.5.text", "code": "REQUIRED"}]`; in a second run the same errors for the first Save of a draft; in a third run the errors `[{"field": "payload.items.0.text", "code": "REQUIRED"}, {"field": "payload.items.1.text", "code": "TOO_LONG"}]`; in a fourth run a draft's first Save answered 400 with `[{"field": "title", "code": "TOO_LONG"}, {"field": "payload.items.5.text", "code": "REQUIRED"}]` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** in the first and second runs the `Editor` receives both keys, one control inside the `Editor`'s own region is marked invalid (`aria-invalid="true"`) with its message, and the footer banner of R8-S14 "Some of the entered values are not valid." with `role="alert"` is added to that mark, since fewer controls of that region are marked than payload keys were given (the Title field is not counted and its error is not a payload key)
- **AND** focus is on the first marked control, not on the banner, the typed values stay and the note is unchanged
- **AND** in the third run both controls are marked and no banner is shown, as R7-S6 says: the banner is added only in the mixed case, and the marks of the normal case are the ones web-client/R17 describes for the forms it names, which this scenario does not change
- **AND** in the fourth run the Title field is marked and shows its message, the `Editor` marks no control for `payload.items.5.text`, so the count over the `Editor`'s region (0 marked against 1 key) gives the banner: a marked Title field does not hide the unshown payload error
- **AND** the rule is that of the page: it holds for a saved item's `PATCH`, for the first Save of a draft (R16) and for any `Editor`, and the count compares the controls of the `Editor`'s region with the payload keys; one control that shows two keys also gives the banner, true but redundant, while an `Editor` that marks two elements for one key (a control and its container) reaches or passes the key count and hides a missing one, a known limit that decision D14 of the change `ui-item-draft-create` (#578) accepts

#### Scenario: web-content-items/R7-S15 A check the Editor registers stops the Save before any request
- **GIVEN** a test registry entry `stub` whose `Editor` calls `registerCheck` once with a function that returns `{"payload.value": ["BAD"]}` while the value is "x" and `{}` otherwise, and marks a control invalid for each key it receives; a saved `stub` item with the value "x" typed, and in a second run the first Save of a `stub` draft with the value "x", in a third run Enter pressed in the Title field of the saved item, and in a fourth run a saved `stub` item after a 409 conflict (R8-S15) whose value is then changed to "x" and "Save again" pressed (a component test)
- **WHEN** the teacher presses "Save" (in the fourth run "Save again", R8-S16)
- **THEN** the check runs before `onSave`, no `PATCH` and no `POST` is sent, and the `Editor` receives `errors` `{"payload.value": ["BAD"]}` through the same prop as a backend 400: focus is on the first control the `Editor` marks invalid, no banner is shown when the marked controls are as many as the keys (R7-S14 otherwise), the typed values stay, and the note is unchanged ("Unsaved changes", for a draft "Not saved yet")
- **AND** "Save" is enabled with its idle label and never shows "Saving…", and the in-flight guard is not taken, so another request of the page is not ignored
- **AND** when the next Save starts the `Editor` receives `errors` `{}` first and the check runs again; once it returns `{}` or `null` the request is sent once, as R8-S3 and R16-S1 say
- **AND** the guard of R8-S7 is tested first: while another item request is held a press of "Save" or "Save again" is ignored and the check does not run, so no message appears
- **AND** in the fourth run the conflict banner of R8-S15 stays with "Save again" and "Load saved version", because no Save started (R8-S14)

#### Scenario: web-content-items/R7-S16 A registered check belongs to its Editor
- **GIVEN** the `stub` entry of R7-S15 with an item whose check returns an error, and a second selected item of the type `theory` (a component test)
- **WHEN** the teacher chooses the theory item (and confirms "Discard changes" if asked), and presses "Save" of the theory item
- **THEN** the check of the `stub` Editor is not called, since it was removed when that `Editor` unmounted, and the theory item's `PATCH` is sent once
- **AND** an `Editor` that registers no check, as Theory's, saves as before, and `registerCheck(null)` removes a check

### Requirement: R9 Gap markup, the gap-fill type and its editor

The client SHALL register the item type `gap-fill`, whose `Editor` is one text area of gap markup. The module `parseGapMarkup(text, form)` and `toMarkup(segments, form)` turns markup into segments and back for the forms gap fill, dropdown and word box. The Editor emits the parsed segments on each change, never on mount, and checks no limit itself.

#### Scenario: web-content-items/R9-S1 The parser module reads and writes the three forms
- **GIVEN** the module `parseGapMarkup(text, form)` and `toMarkup(segments, form)` exported from one file, with the forms `gap-fill`, `dropdown` and `word-box`, and a table of inputs (a Vitest table test, one case per row below)
- **WHEN** each input is parsed with its form, and each result without an error is written back with `toMarkup` of the same form
- **THEN** in the gap-fill form `I have a [kitty/cat].` gives the segments text "I have a ", gap with answers "kitty" and "cat", text "."; `[kitty / cat]` gives the same two answers (the edges of each answer are trimmed); `[a\/b/c]` gives the answers "a/b" and "c"; `\[x\]` outside a gap gives the one text "[x]"; `\\` gives one backslash; `C:\temp` stays `C:\temp` (a backslash before a character that is not `\ [ ] / *` is a literal backslash); `[котёнок/кот]` gives two answers and `[ёж/еж]` two distinct answers (ё and е are never merged); a newline in the text is kept as typed; a newline inside a gap stays part of its alternative (`[a\nb]` gives one gap with the one answer "a\nb", the edges of each answer trimmed, and no error: the backend decides what it accepts); `\/` and `\*` outside a gap give a literal `/` and `*` (`a\/b` gives the text "a/b", `a\*` gives "a*"); a gap that is first, last or alone gives no empty text segment (`[a] x` gives the gap and the text " x", `x [a]` the text "x " and the gap, `[a]` the one gap)
- **AND** the parser never emits an empty text segment: `[a][b]` gives two gaps and nothing between them, `[a] [b]` gives a text of one space between them, and the empty string gives no segment; `[]` gives one gap with the answers `[""]`, `[a//b]` gives `["a","","b"]` and `[a/a]` gives `["a","a"]` (the client does not reject them, R10-S8); `toMarkup` of each result writes `\\` for a backslash, `\[` and `\]` for brackets in the text, and also `\/` and `\*` inside an answer, and `parse(toMarkup(x))` equals `x`
- **AND** in the dropdown form `The cat [is*/was/are] here` gives a gap `{"type": "gap", "options": ["is", "was", "are"], "correct": 0}`, `\*` is a literal star, `[a/b]` gives the error `NO_CORRECT` and `[a/b*/c*]` the error `TWO_CORRECT`, each with the gap number 1; in the word-box form `[answer]` gives a gap `{"type": "gap", "answer": "answer"}`, `[a/b*]` gives the answer "a/b*" (a slash and a star are plain characters there) and its `toMarkup` escapes only `\`, `[` and `]`
- **AND** a syntax error is `{code, gap, index}` with `index` the character offset and the segments the best effort: `a [b` gives `UNCLOSED`, gap 1, index 2, and the text "a [b" (the `[` and the rest stay text); `[a] [b` gives `UNCLOSED` with gap 2; `a ] b` gives `STRAY`, gap `null`, index 2; `[a [b]` gives `NESTED`, gap 1, index 3 (the second `[` stays text of the answer); the gap number is the 1-based order among the gaps in the output

#### Scenario: web-content-items/R9-S2 Parsing what `toMarkup` wrote gives the same segments, in English, Russian and with emoji
- **GIVEN** a seeded generator (a Vitest loop with a fixed seed, no new library) of payloads `{segments}` made of text segments and gaps with 1 to 5 answers, whose characters come from English and Cyrillic letters (with ё and е), digits, spaces inside the text, newlines, emoji and the characters `[ ] / \ *`, with no empty text, no two adjacent texts and no answer that is empty or has an edge space or edge newline (a newline between two non-space characters of an answer is allowed), and with gaps first, last and alone
- **WHEN** each payload goes through `toMarkup(segments, "gap-fill")` and then `parseGapMarkup(markup, "gap-fill")`
- **THEN** the parsed segments equal the generated ones for every payload of the run, and a failing seed is shown in the test's message
- **AND** `toMarkup` of a payload that is not `{segments: array}` returns the empty string and does not throw, and `toMarkup` of `{segments: array}` holding a `null` or a segment of an unknown type does not throw either; `parseGapMarkup` never throws for any text

#### Scenario: web-content-items/R9-S3 The gap-fill entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `gap-fill` is read and its functions are called
- **THEN** its names are the keys `items.types.gapFill.short`, `items.types.gapFill.full` and `items.types.gapFill.description` ("Gaps", "Gap fill", "The student types the missing words."; «Пропуски», «Пропуски», «Ученик вписывает пропущенные слова.»), and its icon is `tType`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, and `draftPayload("en")` and `draftPayload("ru")` return `{"segments": []}`
- **AND** `project` of `{"segments": [{"type": "text", "text": "I "}, {"type": "gap", "answers": ["go", "walk"]}]}` returns `{"segments": [{"type": "text", "text": "I "}, {"type": "gap"}]}`, whose JSON holds neither the string "go" or "walk" nor the key `answers` (the mirror of item-gap-fill/R1-S8 and R1-S9), and `project` of a payload that is not `{segments: array}`, or whose segments hold a `null` or a segment of an unknown type, does not throw
- **AND** the entry has no `answerBody` (the default `{answer: value}` fits) and has an `AnswerResult` (web-student-content R5)

#### Scenario: web-content-items/R9-S4 The editor is a labelled text area of markup with a hint
- **GIVEN** a selected gap-fill item whose payload is the segments text "I have a ", gap "kitty" and "cat", text ".", at 80rem and wider, in a second run at 360 CSS px, and in a third run a Russian course with the UI language `ru` and the payload text «У меня есть », gap «котёнок» and «кот», text «.»
- **WHEN** the editor is shown
- **THEN** below the Title field there is a native `textarea` labelled "Text with gaps" («Текст с пропусками»), 12 visible rows, vertically resizable, in the body font and size, with no `maxlength`, holding `I have a [kitty/cat].` (in the third run «У меня есть [котёнок/кот].») and carrying the content language as `lang`
- **AND** directly under it the muted `--text-small` hint reads "Write each gap in square brackets and separate its accepted answers with a slash, for example: I have a [kitty/cat]. To use [ ] / or \ as plain text, put a backslash before it." (Russian «Пропуск пишите в квадратных скобках, допустимые ответы разделяйте косой чертой, например: У меня есть [котёнок/кот]. Чтобы использовать [ ] / или \ как обычный текст, поставьте перед ним обратную косую черту.»), the textarea is described by it (`aria-describedby`), and the hint wraps without clipping or a horizontal scroll at 360 CSS px
- **AND** the page adds no key handler to the textarea: Tab moves focus on to the next control, and the layout, the footer and the preview area are those of the Theory editor (R7-S10, R8-S1)

#### Scenario: web-content-items/R9-S5 Typing emits the parsed segments, mounting emits nothing
- **GIVEN** the editor of R9-S4 shown over a saved item with no unsaved changes (a component test)
- **WHEN** it mounts, then the teacher types " Go" at the end of the text and deletes it again
- **THEN** the mount calls no `onChange` and the note reads "Saved" with "Discard" disabled
- **AND** each typed character calls `onChange` once with `{"segments": ...}` equal to `parseGapMarkup` of the whole text, so after " Go" the note reads "Unsaved changes", and after the deletion the payload equals the saved one, the note reads "Saved" and "Discard" is disabled again (a comparison of payloads, as R8-S2 says)
- **AND** a change that alters only the space around a slash, as `[kitty/cat]` to `[kitty / cat]`, changes no payload and so keeps the note "Saved"

#### Scenario: web-content-items/R9-S6 The text area keeps what the teacher typed and is rewritten only when the payload no longer matches
- **GIVEN** the editor of R9-S4 with the typed text `I have a [kitty / cat].` (so the payload holds "kitty" and "cat"), and the caret in the middle of the text
- **WHEN** the teacher types a character, then a Save succeeds with the answer's payload equal to what was sent, then in a second run presses "Discard" and confirms "Discard changes", and in a third run the draft is reset by "Load saved version" (R8-S17)
- **THEN** while typing and after the Save the text and the caret stay as typed, spaces around the slash included
- **AND** after "Discard changes" or "Load saved version" the payload no longer equals what the typed text parses to, so the text area shows `toMarkup` of the saved payload, `I have a [kitty/cat].`

#### Scenario: web-content-items/R9-S7 A pick of "Gap fill" opens the draft and the first Save creates the item, against the real backend
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 CSS px (`desktop-chromium`) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
- **WHEN** the teacher activates the entry "Gap fill", types `I have a [kitty/cat].` into the text area, and presses "Save" once
- **THEN** after the pick no request of any kind has been sent, the editor shows the empty text area, and the muted preview line "Appears here after you save the item." stands in place of the box (R15-S1, R15-S2)
- **AND** at 1280 CSS px the part holds one row "Gaps, Not saved yet" with `?item=new`; at 360 CSS px no draft row is shown, since the outline is not shown (R15-S3), and `?item=new` is in the address
- **AND** after "Save" exactly one `POST` is sent with the body `{"type": "gap-fill", "payload": {"segments": [{"type": "text", "text": "I have a "}, {"type": "gap", "answers": ["kitty", "cat"]}, {"type": "text", "text": "."}]}}` and no `title` key (R16-S1)
- **AND** the answer 201 gives the new id in the address, the note "Saved", the preview box with the text and one input "Gap 1", and focus on the editor heading (R16-S2)
- **AND** at 1280 CSS px the part holds exactly one row "Gaps, I have a ___." with the new id; at 360 CSS px the editor view stays (R16-S3), and after the title bar's back button the outline shows the part with exactly that one row "Gaps, I have a ___." with the new id

#### Scenario: web-content-items/R9-S8 Discarding an edited gap-fill draft sends nothing, against the real backend
- **GIVEN** the draft of R9-S7 open and edited with the text `I have a [kitty`, at 1280 CSS px and in two runs at 360 CSS px
- **WHEN** the teacher presses "Discard", and then "Discard changes"
- **THEN** "Discard changes?" is asked first (R17-S1), and after "Discard changes" focus is on the part's "Add item" and the part holds no item: at 1280 CSS px the draft row is gone, at 360 CSS px the outline is shown (R17-S7) with no draft row
- **AND** no `POST` and no other request of the item was sent during the run

#### Scenario: web-content-items/R9-S9 An answer stored with edge spaces opens untouched and is trimmed by the first edit
- **GIVEN** a saved gap-fill item whose payload is the segments text "I ", gap with the answers " go " and "GO" (a stored answer keeps its spaces, item-gap-fill/R1-S3), a component test over a stubbed save, and in a second run the segments `[null, {"type": "gap", "answers": ["a"]}, {"type": "other"}]`
- **WHEN** the editor is shown, then in the first run "Save" is pressed with no edit, and in another run the teacher types "x" and deletes it, and then presses "Discard" and "Discard changes"
- **THEN** the text area holds `toMarkup` of the payload, `I [ go /GO]`, the mount calls no `onChange`, the note reads "Saved" and "Discard" is disabled; "Save" with no edit sends the payload exactly as stored, `" go "` included
- **AND** after the typing and the deletion `onChange` was called with the parsed segments, whose answers "go" and "GO" differ from the stored ones, so the note reads "Unsaved changes" and stays so until Save or Discard (the comparison is of payloads, R8-S2); after "Discard changes" the payload is the stored one again and the text area shows `I [ go /GO]`
- **AND** in the second run the editor shows the text area for the payload without throwing (`toMarkup` skips a segment that is `null` or of an unknown type), and `project` and `outlineText` of it do not throw (R9-S3, R11-S6)

### Requirement: R11 The student preview of a gap-fill item and its outline row

The `View` of `gap-fill` SHALL show the projected text with one answer input per gap, labelled "Gap n", without `onAnswer` (the preview) over its own state only: no request, no check and no result; with `onAnswer` it is controlled by the answer frame (web-student-content R4). `outlineText` SHALL return the first non-blank line of the text with each gap written as `___`, which the item's row shows wrapped and never clamped.

#### Scenario: web-content-items/R11-S1 The preview shows the text with one input per gap
- **GIVEN** a selected gap-fill item whose payload is the segments text "I have a ", gap "kitty" and "cat", text " and a ", gap "dog", text ".", at 80rem and wider, and in a second run a Russian course and the UI language `ru` with the payload text «У меня есть », gap «котёнок», text «.» (a component test, and the preview delay passed)
- **WHEN** the "How students see it" box is shown and the teacher types "puppy" into the first input and "x" into the second
- **THEN** the box shows the text in the reading size as plain text with its spaces and line breaks kept (`white-space: pre-wrap`, wrapping anywhere), and two native text inputs, "Gap 1" and "Gap 2" (Russian «Пропуск 1»), each `--answer-width` wide, `--control-height` high, with autocomplete, autocapitalize and autocorrect off and `spellcheck` false, and no accepted answer appears anywhere in the box
- **AND** the typed values stay in the inputs until the item is left, discarded or reloaded (R11-S3), no request is sent, no result or mark is shown, there is no check button, the note and the draft do not change, and Enter in an input does nothing
- **AND** the `View` receives `content` `{"segments": [...]}` without answers and the content language as `lang`, and no `answer`, `onAnswer`, `disabled` or `errors` prop (R7-S7)

#### Scenario: web-content-items/R11-S2 The preview of an empty or gap-less text
- **GIVEN** a selected gap-fill item whose payload is `{"segments": []}` (saved earlier, or after the teacher cleared the text), and in a second run the text "Only text" with no gap
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.», the line of an empty Theory text, R8-S30) in the box, and the second run shows the text with no input
- **AND** the preview of a draft shows the muted line of R15-S2 and no box, whatever is typed

#### Scenario: web-content-items/R11-S3 The preview follows the typed text and keeps the typed answers by gap
- **GIVEN** the item of R11-S1 with "puppy" typed into the first preview input
- **WHEN** the teacher adds a gap at the end of the markup and, in a second run, adds a gap before the first one
- **THEN** after the preview delay the preview shows three inputs "Gap 1", "Gap 2" and "Gap 3"; in the first run "puppy" stays in "Gap 1"
- **AND** in the second run the typed value stays with its input's index, so it shows in the new "Gap 1" (the preview keeps no identity of a gap: the state is by gap index)
- **AND** in further runs the typed values are cleared by a confirmed "Discard changes", by "Load saved version" (R8-S17) and by opening another item, including another gap-fill item, whose inputs are empty: the preview is keyed by the item id and its resets, as the preview of a Theory item is

#### Scenario: web-content-items/R11-S4 The preview fits a phone with 25 gaps and a long word
- **GIVEN** a gap-fill item of 25 gaps and a text segment of 500 letters with no space, at 360 CSS px, and in a second run at 1100 CSS px
- **WHEN** the preview is shown and the teacher focuses the last input
- **THEN** the inputs wrap with the text, the long word wraps (`overflow-wrap: anywhere`), the page has no horizontal scroll, and a line with an input is as high as `--control-height`
- **AND** the focused input is not hidden by the sticky footer or the tab bar (WCAG 2.4.11)

#### Scenario: web-content-items/R11-S5 Keyboard order in the preview
- **GIVEN** the item of R11-S1 in the editor at 80rem and wider, and in a second run at 360 CSS px
- **WHEN** the teacher tabs from the Title field
- **THEN** the order is the Title field, the text area, "Save", "Discard" when enabled, then the inputs "Gap 1" and "Gap 2" of the preview in the order of the text
- **AND** Escape and Enter in a preview input do nothing: no dialog, no request, no submit of the editor form, since the preview is outside it

#### Scenario: web-content-items/R11-S6 `outlineText` writes each gap as ___ and gives the first non-blank line
- **GIVEN** the `gap-fill` entry (a unit test), and the payloads: text "\n\nI have a ", gap "kitty", text " to school.\nSecond line"; gap "a", gap "b"; text "Hello"; `{"segments": []}`; `null`; `{"segments": "x"}`; a payload `{"segments": [null, {"type": "text", "text": "Hi"}]}`; and a Russian payload text «Я иду в », gap «школу», text «.»
- **WHEN** `outlineText` is called with each
- **THEN** the results are "I have a ___ to school.", "______", "Hello", "", "", "", "Hi" (a null segment is skipped), and «Я иду в ___.»
- **AND** the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-content-items/R11-S7 The row shows the icon, the short name and the text, wrapped
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a gap-fill item "I have a ___ to school every single day of the week, even on holidays.", at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the gap-fill item «Я иду в ___ каждый день недели, даже в праздники.»
- **WHEN** the teacher opens the lesson page, and chooses the gap-fill row
- **THEN** the row has the muted icon `tType` and the short name "Gaps" (Russian «Пропуски») in the type column, which fits `--type-label-width` (3rem; 5.5rem in Russian) without breaking the word, and the text wrapped on as many lines as it needs, never clamped, as R1-S3 says
- **AND** the accessible name of the row is "Gaps, I have a ___ to school every single day of the week, even on holidays." and the selected row is marked as the other rows are (the accent bar and fill from 64rem)
- **AND** the page has no horizontal scroll at 360 CSS px, and the editor heading of the item is "Gap fill" («Пропуски»)
