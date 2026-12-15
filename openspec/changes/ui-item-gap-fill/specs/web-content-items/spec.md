## ADDED Requirements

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
- **AND** the entry has no `answerBody` and no `AnswerResult` (the student side is #135)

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

### Requirement: R10 Markup errors, syntax checked before Save and backend errors shown at the text area

A markup syntax error (an unclosed `[`, a stray `]`, a `[` inside a gap) SHALL stop the Save through the `Editor`'s check (R7-S15) before any request; every other error SHALL come from the backend 400. Each error is a message under the text area that names the gap by number and quotes its markup. The text area is marked invalid and takes focus by the first-invalid rule, with no `role="alert"`, and the messages are cleared when the next Save starts.

#### Scenario: web-content-items/R10-S1 A syntax error stops the Save and shows its message at the text area
- **GIVEN** a gap-fill item with unsaved changes whose text is `I have a [kitty/cat. Go now.`, UI language `en`, and in a second run the first Save of a draft with the text `A] b`, in a third run the text `[a [b]`, and in a fourth and a fifth run the first two with the UI language `ru` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent (no `PATCH` for the item, no `POST` for the draft), and the text area is marked `aria-invalid="true"` and takes focus
- **AND** under the hint a list of one message per error is shown, each with the alert icon: in the first run "Gap 1 “[kitty/cat. Go now.” is not closed. Add ] after it." (Russian «Пропуск 1 «[kitty/cat. Go now.» не закрыт. Добавьте ] после него.» in the fourth run), in the second "A ] after “A” has no [ before it. Write \] to use it as text." (Russian «После «A» стоит ] без парной [. Напишите \], чтобы использовать её как текст.»), and in the third "Gap 1 “[a [b]” has a second [. Write \[ to use it as text." (Russian «В пропуске 1 «[a [b]» есть вторая [. Напишите \[, чтобы использовать её как текст.»)
- **AND** no banner is shown, the typed text stays, "Save" is enabled with its idle label, the note keeps its text ("Unsaved changes", for a draft "Not saved yet") and a draft stays open

#### Scenario: web-content-items/R10-S2 Several syntax errors are listed in text order
- **GIVEN** the text `[a] x] y [b` of an item with unsaved changes (a component test); the list is built from the text the Editor holds when "Save" is pressed
- **WHEN** the teacher presses "Save"
- **THEN** the list holds two messages in the order of the errors' offsets: "A ] after “[a] x” has no [ before it. Write \] to use it as text." and then "Gap 2 “[b” is not closed. Add ] after it." (the unclosed `[` is named by the number the gap would have, after the one gap `[a]` that was read)
- **AND** the list is one `ul` of rows, each row wraps and is never truncated, and the textarea is described by the hint and the list together
- **AND** the quoted snippet of an error is, for an unclosed or a nested `[`, the markup from the `[` that opens the gap to the end of its line, and for a stray `]` the text before it on its line, trimmed of edge spaces; it is shown inside the quotes of the UI language as a plain string and not marked up

#### Scenario: web-content-items/R10-S3 The first Save of an untouched draft shows the "add a gap" message, against the real backend
- **GIVEN** the real backend, the draft of R9-S7 open and untouched in a part with no item, the UI language `en`, at 1280 CSS px and in a run at 360 CSS px, and in a third run a Russian course and the UI language `ru`
- **WHEN** the teacher presses "Save"
- **THEN** one `POST` is sent with the body `{"type": "gap-fill", "payload": {"segments": []}}`, the answer is 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.segments", "code": "REQUIRED"}]`, and the text area shows "Add at least one gap, for example [kitty/cat]." (Russian «Добавьте хотя бы один пропуск, например [котёнок/кот].») with the danger border, the alert icon and no `role="alert"`
- **AND** focus is on the text area, no footer banner is shown, the note still reads "Not saved yet", "Save" is enabled with its idle label, and no row with an id has been added (at 1280 CSS px the part holds no row with an id; at 360 CSS px the editor view stays with `?item=new` in the address)
- **AND** this is the look of a field error on a real draft type (the open point of the stub-based tests of R16-S5)

#### Scenario: web-content-items/R10-S4 A backend 400 is mapped to a gap number and a message
- **GIVEN** the text `I [go/] to [school/school] with [a/b/c/d/e/f], then [` + 101 letters "a" + `] and [x].` of an item with unsaved changes, so the gaps are numbered 1 to 5 in text order, the payload holds them as the segments 1, 3, 5, 7 and 9 and the texts as the segments at the even indexes up to 10 (a component test with the `PATCH` answered by each of the errors in turn, UI language `en`, and each again in `ru`)
- **WHEN** the teacher presses "Save" and the `PATCH` is answered 400 `VALIDATION_FAILED` with one error of those named below, one run for each
- **THEN** `payload.segments[1].answers[1]` `REQUIRED` shows "Gap 1 “[go/]” has an empty answer. Write the answer or remove the extra slash."; `payload.segments[3].answers[1]` `INVALID_FORMAT` shows "Gap 2 “[school/school]” lists an answer twice. List each answer once."; `payload.segments[5].answers` `TOO_LONG` shows "Gap 3 “[a/b/c/d/e/f]” has more than 5 answers."; `payload.segments[7].answers[0]` `TOO_LONG` shows "An answer in gap 4 “M” is longer than 100 characters.", where M is the gap's whole markup (`[`, the 101 letters and `]`)
- **AND** `payload.segments` `REQUIRED` shows "Add at least one gap, for example [kitty/cat]."; `payload.segments` `TOO_LONG` shows "Use at most 25 gaps."; `payload.segments[0].text` `TOO_LONG` shows "The text before gap 1 is longer than 500 characters. Add a gap or shorten it."; `payload.segments[10].text` `TOO_LONG` (the last text of the payload) shows "The text after the last gap is longer than 500 characters. Add a gap or shorten it."
- **AND** when the snapshot holds no gap and the `PATCH` is answered 400 with `payload.segments[0].text` `TOO_LONG` (a text of 501 letters and no `[ ]`), the message is "The text is longer than 500 characters. Add a gap or shorten it." and names no gap (the one segment is not "the text after the last gap")
- **AND** in `ru` the messages are those of the key list `items.gapFill.errors.*` of design.md "Copy", with the number and the unit of a limit separated by U+00A0 and the quotes «»
- **AND** the limit numbers in the messages (25, 500, 100, 5) come from one constants module of the client that mirrors item-gap-fill/R2 and is used only for the text of a message, formatted by `Intl.NumberFormat` (R10-S8)
- **AND** in every run the gap number is the 1-based count of gaps up to the segment of the path in the payload the Editor snapshotted when the check ran at the Save press (the payload the request carries), and the markup quoted is the gap's normalized markup, `toMarkup` of that snapshot's segment (so a gap typed as `[kitty / cat]` is quoted as `[kitty/cat]`), even if the teacher typed during the held request; the list is built once and not again (R10-S10), the text area is marked and focused, and the typed text stays

#### Scenario: web-content-items/R10-S5 An error the Editor cannot place falls back to a generic message or the banner
- **GIVEN** an item with unsaved changes and the text `I [go].`, and the `PATCH` answered 400 `VALIDATION_FAILED` with `[{"field": "payload.segments[1].answers[0]", "code": "INVALID_TYPE"}]` in the first run, with `[{"field": "payload.segments[0].type", "code": "INVALID_FORMAT"}]` in the second run, and with `[{"field": "payload.segments[0].text", "code": "UNKNOWN_FIELD"}]` in the third run, and with `[{"field": "payload.segments[9].answers[0]", "code": "REQUIRED"}]` in the fourth run, a segment index the sent payload does not have (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** in the first run the message for the code falls back to `fieldErrors.<code>` as the Theory editor does ("This value is not valid. Please check it."), under the text area, which is marked and focused
- **AND** in the second, third and fourth runs the Editor shows no message for the key, the text area is not marked, and the footer banner "Some of the entered values are not valid." is shown with focus on "Save", as R7-S13 says

#### Scenario: web-content-items/R10-S6 Two or more payload keys add the footer banner, one does not
- **GIVEN** an item whose text is `[a/a] [b//c] [d/e/f/g/h/i]` with unsaved changes, and in a second run the text `[a/a]`
- **WHEN** the teacher presses "Save" and the `PATCH` is answered 400 with the errors `payload.segments[0].answers[1]` `INVALID_FORMAT`, `payload.segments[2].answers[1]` `REQUIRED` and `payload.segments[4].answers` `TOO_LONG` in the first run, and with `payload.segments[0].answers[1]` `INVALID_FORMAT` alone in the second
- **THEN** in the first run the text area is marked with three messages (one per error, in text order) and the footer banner "Some of the entered values are not valid." is added, since one control is marked for three payload keys (R7-S14), and focus is on the text area, not on the banner
- **AND** in the second run the text area is marked with its one message and no banner is shown

#### Scenario: web-content-items/R10-S7 The text area is marked only while a message is shown, and the messages live until the next Save
- **GIVEN** the item of R10-S1 after a failed Save, with the list shown
- **WHEN** the teacher types in the text area, and then presses "Save" again
- **THEN** while the teacher types the messages and the marks stay as they were (the list is built once when the errors arrive, R10-S10, and is not a live check), and the text area has `aria-describedby` naming the hint and the list, and the list has no `role="alert"` and is not a live region
- **AND** when the next Save starts the Editor receives `errors` `{}`, so the list and the mark are gone before the check runs, and they come back only if the check or the backend finds an error again
- **AND** a text area with no message shown (no error, or an error the Editor does not show) has no `aria-invalid`

#### Scenario: web-content-items/R10-S8 The client checks nothing but the syntax
- **GIVEN** an item with unsaved changes and the text `[] [a//b] [a/a] [1/2/3/4/5/6] [` + 101 letters "a" + `] ` followed by 501 letters and 22 more gaps `[x]`, so the payload has 27 gaps (a component test with the `PATCH` held)
- **WHEN** the teacher presses "Save"
- **THEN** the request is sent with the payload exactly as parsed (an empty answer, a repeated answer, six answers, an answer of 101 characters, a text of 501 characters and 27 gaps all included; `[x]` repeated gives separate gaps), and no client message is shown for any of them
- **AND** the client checks no limit: the constants of the messages (R10-S4) serve only the text of a message and no comparison with them exists in the client, so every such error is shown only after the backend's 400 (R10-S4)

#### Scenario: web-content-items/R10-S9 Twenty-five messages keep the footer reachable
- **GIVEN** a text of 25 empty gaps `[] [] ...` of an item with unsaved changes, and the `PATCH` answered 400 with the 25 errors `payload.segments[0].answers[0]` to `payload.segments[48].answers[0]` `REQUIRED`, at 1280 CSS px and at 360 CSS px
- **WHEN** the teacher presses "Save"
- **THEN** the list shows 25 messages "Gap 1 “[]” has an empty answer. ..." to "Gap 25 “[]” has an empty answer. ...", the footer banner is added (25 keys), and focus is on the text area
- **AND** the page has no horizontal scroll at 360 CSS px, and "Save" and the banner stay reachable: the sticky footer keeps its place and the focused text area is not hidden under it or under the tab bar

#### Scenario: web-content-items/R10-S10 The message list is built once when the errors arrive and is not recomputed
- **GIVEN** the text `I [go/] to [a/a].` of an item with unsaved changes, the `PATCH` answered 400 with `payload.segments[1].answers[1]` `REQUIRED` and `payload.segments[3].answers[1]` `INVALID_FORMAT`, UI language `en` (a component test); and a second run where the `PATCH` for that text is held, the teacher deletes the gap `[go/]` and types more text while it is held, and it is then answered 400 with `payload.segments[3].answers[1]` `INVALID_FORMAT` (a path of the payload sent, which in the edited text names no gap or another one)
- **WHEN** the errors arrive, then the teacher inserts the gap `[x] ` at the start of the text, and then deletes the gap `[go/]`
- **THEN** in the first run on arrival the list holds "Gap 1 “[go/]” has an empty answer. Write the answer or remove the extra slash." and "Gap 2 “[a/a]” lists an answer twice. List each answer once."
- **AND** in the first run after each edit the list still holds exactly those two messages, with the numbers and the quoted markup of the moment the errors arrived (no number shifts, no message is dropped when the markup it quotes no longer exists or its fault is fixed), and the text area keeps its mark
- **AND** in the second run the message is "Gap 2 “[a/a]” lists an answer twice. List each answer once.", the gap as it was at the Save press with its markup quoted from the snapshot (not a number or a snippet of the edited text), the text area is marked and focused, and no banner is shown; a path whose segment index the sent payload does not have gives no message, as an unknown key (R10-S5), and then the banner is shown

### Requirement: R11 The student preview of a gap-fill item and its outline row

The `View` of `gap-fill` SHALL show the projected text with one answer input per gap, labelled "Gap n", over its own state only: no request, no check and no result. `outlineText` SHALL return the first non-blank line of the text with each gap written as `___`, which the item's row shows wrapped and never clamped.

#### Scenario: web-content-items/R11-S1 The preview shows the text with one input per gap
- **GIVEN** a selected gap-fill item whose payload is the segments text "I have a ", gap "kitty" and "cat", text " and a ", gap "dog", text ".", at 80rem and wider, and in a second run a Russian course and the UI language `ru` with the payload text «У меня есть », gap «котёнок», text «.» (a component test, and the preview delay passed)
- **WHEN** the "How students see it" box is shown and the teacher types "puppy" into the first input and "x" into the second
- **THEN** the box shows the text in the reading size as plain text with its spaces and line breaks kept (`white-space: pre-wrap`, wrapping anywhere), and two native text inputs, "Gap 1" and "Gap 2" (Russian «Пропуск 1»), each `--answer-width` wide, `--control-height` high, with autocomplete, autocapitalize and autocorrect off and `spellcheck` false, and no accepted answer appears anywhere in the box
- **AND** the typed values stay in the inputs until the item is left, discarded or reloaded (R11-S3), no request is sent, no result or mark is shown, there is no check button, the note and the draft do not change, and Enter in an input does nothing
- **AND** the `View` receives `content` `{"segments": [...]}` without answers and the content language as `lang`, and no `answer`, `onAnswer` or `disabled` prop (R7-S7)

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

## MODIFIED Requirements

### Requirement: R1 Items in a part, selection and the editor pane

The lesson page SHALL show each part's items as rows under its head with the part's item count beside its name, keep the selected item in the address as `?item=<id>` (`new` for an open draft, R15), and from 64rem show an editor pane with the item's head and, for a registered type, its editor (R7, R8). A row is one button with no button inside, showing the type's short name and outline text (R7), wrapping and never truncated; an open draft is one more row, last in its part.

#### Scenario: web-content-items/R1-S1 Each part lists its items as rows
- **GIVEN** the lesson "Greetings" with the parts "Vocabulary" (items "Hello, my name is Anna." and "Goodbye!", both theory) and "Dialogues" (no items), and the course language `en`
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** under the head of "Vocabulary" a list named "Items in “Vocabulary”" holds two rows in the order returned, each a `button` with the type icon, the short type name "Theory" and the item text, and the accessible name "Theory, " followed by the text
- **AND** no row contains a button, and each row is one tab stop
- **AND** one items request per part is sent

#### Scenario: web-content-items/R1-S2 The part head shows the item count beside the name
- **GIVEN** the parts "Vocabulary" with 12 items, "Dialogues" with 1 item and "Quiz" with none, and in a second run the UI language `ru`
- **WHEN** the teacher opens the lesson page
- **THEN** each head shows its count as muted plain text beside the name, in a sibling of the `h2`, so the heading's text is still the part title: "12 items", "1 item" and "0 items" (the space between the number and the word is U+00A0 in both languages, as in the existing count strings)
- **AND** in Russian the counts read «12 элементов», «1 элемент» and «0 элементов», and 2 reads «2 элемента»
- **AND** the count is not a live region and the head shows no badge

#### Scenario: web-content-items/R1-S3 A row shows the first non-blank line and wraps it
- **GIVEN** a part with an item whose text is "\n\nЙогурт и ёмкость: Съешьте ещё этих мягких французских булок\nSecond line" and an item whose text is one 200-letter Cyrillic word, at 360 CSS px and at 80rem and wider
- **WHEN** the teacher opens the lesson page
- **THEN** the first row shows only "Йогурт и ёмкость: Съешьте ещё этих мягких французских булок", shown as written (no Markdown) and wrapped over as many lines as it needs, never clamped or ended with an ellipsis, and the icon and the type name sit on its first line
- **AND** the second row shows the whole 200-letter word wrapped, and the page has no horizontal scroll at 360 CSS px

#### Scenario: web-content-items/R1-S4 An item of another type is shown as "Other"
- **GIVEN** a part whose items include one of the type `unregistered-type` (a code with no registry entry), and in a second run the UI language `ru`
- **WHEN** the teacher opens the lesson page
- **THEN** the row has an empty icon slot and the short type name "Other" («Другое»), and no text line when its payload holds no `text`
- **AND** choosing it opens the editor with the heading "Other item" («Другой элемент») and no body: no sunken box is drawn, since an empty box could pass for an input, and the pane shows the head alone

#### Scenario: web-content-items/R1-S5 A part whose items are loading shows "Loading…"
- **GIVEN** the items request of "Vocabulary" is held and the one of "Dialogues" answers
- **WHEN** the teacher opens the lesson page
- **THEN** the body of "Vocabulary" shows the muted text "Loading…" with `aria-busy="true"` and no rows, no count and no "Add item" button, and its head shows its actions
- **AND** "Dialogues" shows its rows and its count at once, and the page is not disabled as a whole

#### Scenario: web-content-items/R1-S6 A part whose items could not be loaded can retry
- **GIVEN** the items request of "Vocabulary" fails with a server error and the one of "Dialogues" answers
- **WHEN** the teacher opens the lesson page, and then presses "Try again" after the backend recovers
- **THEN** the body of "Vocabulary" shows an alert "The items could not be loaded." (Russian «Не удалось загрузить элементы.») with a secondary "Try again" button, no rows, no count and no "Add item", and its head shows its actions
- **AND** "Dialogues" is unaffected
- **AND** after "Try again" the rows, the count and "Add item" of "Vocabulary" are shown, and when focus was on "Try again" it moves to that part's "Add item"

#### Scenario: web-content-items/R1-S7 An empty part shows its text and "Add item"
- **GIVEN** the items request of "Dialogues" answers an empty list
- **WHEN** the teacher opens the lesson page
- **THEN** the part shows the text "No items yet. Use the button below to add the first one." (Russian «Элементов пока нет. Добавьте первый элемент кнопкой ниже.») and then the quiet button "Add item", with no list
- **AND** its count reads "0 items" and its head shows its actions

#### Scenario: web-content-items/R1-S8 A row in its default state
- **GIVEN** a part with three items and no item selected
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** each row has the surface fill, a divider edge and no `aria-current`, the rows are the same distance apart, and the type names line up in one column

#### Scenario: web-content-items/R1-S9 A row under the pointer turns sunken
- **GIVEN** a device that can hover and a row that is not selected
- **WHEN** the pointer is over the row
- **THEN** its fill is the sunken surface, and the selected row's fill does not change on hover (R1-S11)

#### Scenario: web-content-items/R1-S10 A row being pressed shows the pressed fill
- **GIVEN** a row that is not selected
- **WHEN** the mouse button is held down on it
- **THEN** its fill is the neutral background colour, and after the button is released off the row (a release on the row chooses it, R1-S15) the row shows the hover fill again when hovered

#### Scenario: web-content-items/R1-S11 The selected row at 64rem and wider
- **GIVEN** the lesson page at 64rem and wider with a row selected
- **WHEN** the page is shown
- **THEN** that row alone has `aria-current="true"`, the accent-subtle fill, a 3px accent bar over its left edge and an accent type icon
- **AND** no other row has any of these

#### Scenario: web-content-items/R1-S12 A focused row shows the focus ring
- **GIVEN** a row that is not selected
- **WHEN** it receives keyboard focus
- **THEN** it shows the outer focus ring (`:focus-visible`), clear of the row's edge
- **AND** the ring reaches out 4px and the rows are `--space-inline` (8px) apart, so the ring clears the neighbouring row by 4px and touches nothing

#### Scenario: web-content-items/R1-S13 A focused selected row keeps its ring clear of the bar
- **GIVEN** the selected row at 64rem and wider
- **WHEN** it receives keyboard focus
- **THEN** the outer ring is shown beside the 3px bar without covering it, and the fill is unchanged

#### Scenario: web-content-items/R1-S14 Phones have no selected row
- **GIVEN** the lesson page at 360 CSS px, an item chosen and then the back button pressed (R1-S25)
- **WHEN** the outline is shown again
- **THEN** no row has `aria-current`, the accent-subtle fill, the bar or an accent icon, and no row has a hover fill

#### Scenario: web-content-items/R1-S15 Choosing a row at 64rem and wider selects it and keeps focus
- **GIVEN** the lesson page at 80rem and wider with no item selected, and the address `/teacher/courses/c1/lessons/l1`
- **WHEN** the teacher activates a row with a click, and in a second run with Enter, and in a third run with Space
- **THEN** in every run the address gets `?item=` and the item's id by replacing the history entry (the history length does not grow), the row is selected (R1-S11) and the editor pane shows the item (R1-S19)
- **AND** focus is on the row: the page focuses it after the activation (programmatic, so a click shows no ring and is not a keyboard focus source for web-content-structure/R9-S23), because Safari and Firefox on macOS do not focus a clicked button

#### Scenario: web-content-items/R1-S16 A deep link selects the item after the items load
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2`, where `i2` is an item of "Dialogues", and the items request of "Dialogues" is held
- **WHEN** the teacher opens the page at 80rem and wider, and then the request answers
- **THEN** while held (the id is found in no loaded part and a part is loading), the editor pane shows the muted text "Loading…" and no head
- **AND** once answered, the row is selected and the editor pane shows its head and body

#### Scenario: web-content-items/R1-S17 An unknown item id is dropped
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=nope`, in a second run an id that belongs to another lesson, and every items request has answered
- **WHEN** the page is shown at 80rem and wider
- **THEN** the search string is removed by replacing the history entry, no row is selected and the editor pane shows the prompt of R1-S18, with no message
- **AND** while the items of any part are still loading or have failed, the id is kept in the address, since it may belong to that part

#### Scenario: web-content-items/R1-S18 With no selection the editor pane shows a prompt
- **GIVEN** the lesson page at 64rem and wider with no item selected
- **WHEN** the page is shown
- **THEN** the editor pane shows the muted text "Select an item to open it here." (Russian «Выберите элемент в списке, чтобы открыть его здесь.») at the top of the pane, not centred, and no head
- **AND** the pane has the surface fill and a divider on its left edge

#### Scenario: web-content-items/R1-S19 A selected item shows its head and its text read-only
- **GIVEN** the second of three theory items of "Vocabulary", untitled, with the text "Hello, my name is Anna.", selected at 80rem and wider, in a course whose language is `en`
- **WHEN** the editor pane is shown
- **THEN** the head shows the muted type icon, the heading (`h2`, `tabindex="-1"`) "Theory", and the muted line "Item 2 of 3 in “Vocabulary”" (Russian «Элемент 2 из 3 в части «Лексика»»)
- **AND** below the head, in this order, the pane shows the empty field "Title (optional)", the Theory editor (web-content-items/R7) whose textarea "Text" holds "Hello, my name is Anna.", the footer of web-content-items/R8 with "Save", "Discard" and the note "Saved", and the heading "How students see it" (`h3`) over a read-only sunken box that shows the text through the shared content renderer with `lang="en"` and headings placed from level 4
- **AND** the head, the form and the box are laid out as R3-S27 and R3-S31 say for the editor's width
- **AND** the pane is named "Item" and its Up, Down and Delete buttons are specified in web-content-items/R3

#### Scenario: web-content-items/R1-S20 An item with no title is headed by its type name
- **GIVEN** an item whose `title` is null, of the type `theory`, and in a second run of an unknown type, UI language `en`, and in a third run `ru`
- **WHEN** it is selected
- **THEN** the heading reads "Theory" in the first run, "Other item" in the second and «Теория» in the third, and the same string is the name used in the button names and the delete dialog

#### Scenario: web-content-items/R1-S21 A long title wraps and is never truncated
- **GIVEN** an item with a 200-letter Cyrillic title and in a second run a 40-letter word with no spaces, at 80rem and wider
- **WHEN** the item is selected
- **THEN** the heading wraps over as many lines as it needs, the position line follows below it, and neither is truncated or ended with an ellipsis
- **AND** the editor head has no horizontal scroll, and the placement of the buttons is R3-S1 or R3-S2 by the width

#### Scenario: web-content-items/R1-S22 The item text is shown in the course language and as safe content
- **GIVEN** the UI language `en` and a theory item whose text holds `**bold**` and a formula, in a course with the instruction language `ru` and the target language `en`; in a second run a course with the instruction language `ru` and no target language; in a third run the UI language `ru` and the course request failed
- **WHEN** the item is selected
- **THEN** in the first run the Title field, the textarea and the root of the "How students see it" box carry `lang="en"` (the target language), and the type's `Editor` and `View` receive `en` as `lang`
- **AND** in the second run they carry `lang="ru"` and receive `ru` (the instruction language), and in the third run they carry the UI language `ru`
- **AND** the box renders the text as in web-content-items/R4 and R5 and holds nothing that can be typed into, and the labels, the footer and the other UI text carry the UI language

#### Scenario: web-content-items/R1-S23 The lesson page has three panes from 64rem
- **GIVEN** the lesson page at 1280 CSS px, then at 1024 CSS px
- **WHEN** the page is shown with an item selected
- **THEN** at 1280 the tree, the outline and the editor pane sit side by side, the editor pane has the rest of the width and stays in view while the outline scrolls (sticky, the height of the viewport, scrolling its own content)
- **AND** at 1024 the tree is the drawer of web-content-structure/R9-S11, and the outline and the editor pane sit side by side, with no horizontal scroll

#### Scenario: web-content-items/R1-S24 On phones a row opens the editor view
- **GIVEN** the lesson page at 360 CSS px with the outline shown
- **WHEN** the teacher taps a row
- **THEN** the address gets `?item=` and the item's id by adding a history entry, the outline is replaced by the editor view, the title bar keeps the lesson `h1` and the course parent line, and its back button is named "Back: " followed by the lesson title
- **AND** the editor view shows the head and the text (R3-S3 gives the head's placement) and focus is on the item's heading
- **AND** the editor pane and the outline are never shown together below 64rem

#### Scenario: web-content-items/R1-S25 On phones back returns to the outline and the open row
- **GIVEN** the editor view of an item opened from the outline by a tap at 360 CSS px, the tap having pushed an entry that carries the page's marker in its state
- **WHEN** the teacher presses the title bar's back button, and in a second run the browser's Back
- **THEN** in both runs the outline is shown, the `?item` search string is gone, and focus is on the row of the item that was open
- **AND** the back button goes back one history entry because the current entry carries the marker (the history length does not grow), so the browser's Forward would reopen the item

#### Scenario: web-content-items/R1-S26 A deep link on phones opens the editor view and back reaches the outline
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2` opened directly at 360 CSS px, in a second run with an item that has been deleted in another tab
- **WHEN** the items have loaded, and the teacher presses the title bar's back button
- **THEN** the editor view of the item is shown, and the back button shows the outline with `?item` removed by replacing the history entry (the entry carries no marker: a deep link has no previous entry of the page to go back to), and focus is on the row of the item that was open
- **AND** in the second run, once every part has answered, the id is unknown, so the outline is shown (R1-S17) with no message; before that the editor view shows "Loading…" (R1-S31)

#### Scenario: web-content-items/R1-S27 Items load in Russian, fit a phone and are reachable by keyboard
- **GIVEN** the UI language `ru`, a part with eight items including a 200-letter Cyrillic text and a 40-letter word, at 360 CSS px, and in a second run at 80rem and wider
- **WHEN** the teacher opens the lesson page and tabs from the top of the outline
- **THEN** the list is named «Элементы части «Лексика»», each row reads «Теория, » and its text, the short name «Теория» fits its column without clipping, and the page has no horizontal scroll at 360 CSS px
- **AND** the tab order at 80rem and wider, with the item `i2` selected as in this run, has as the first stop of the part list (after the outline head's "Rename") the skip link "Go to the item editor", then each part's revealed actions, then its rows in order with a second such link right after the selected row (R14), then its "Add item", then the next part, and after "Add part" the editor pane's controls; with no item selected the order is the same without the two links

#### Scenario: web-content-items/R1-S28 The session ends during an items request
- **GIVEN** a logged-in teacher
- **WHEN** an items request of a part is answered with 401, and in a second run the list request after an action is
- **THEN** in every run the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-items/R1-S29 A found item is shown while another part is still loading
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2`, where `i2` is an item of "Vocabulary", the items request of "Vocabulary" answered and the one of "Dialogues" held, at 80rem and wider
- **WHEN** the page is shown
- **THEN** the row of `i2` is selected and the editor pane shows its head and body, not "Loading…"
- **AND** "Dialogues" shows its own "Loading…" and the id stays in the address

#### Scenario: web-content-items/R1-S30 An id that cannot be resolved while a part failed is kept
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i9`, where `i9` is in no loaded part, every items request answered and the one of "Dialogues" failed, at 80rem and wider, and in a second run at 360 CSS px
- **WHEN** the page is shown
- **THEN** at 80rem and wider the editor pane shows the prompt of R1-S18 and the id stays in the address, with no row selected
- **AND** at 360 CSS px the editor view is shown with the title bar's back button named "Back: " followed by the lesson title and the same prompt text as its body, and the back button leads to the outline (replacing the entry, as in R1-S26)
- **AND** after "Try again" of "Dialogues" brings its items, an `i9` found there is selected, and one not found is dropped (R1-S17)

#### Scenario: web-content-items/R1-S31 The phone editor view shows "Loading…" while the id is unresolved and a part loads
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2` opened at 360 CSS px with the items request of the part holding `i2` held
- **WHEN** the page is shown
- **THEN** the editor view shows the title bar with the back button named "Back: " followed by the lesson title and the muted text "Loading…" as its body, no head
- **AND** once the request answers, the head and the body of the item are shown, and the back button works while loading

#### Scenario: web-content-items/R1-S32 A part created after the page loaded shows no items and "Add item"
- **GIVEN** the lesson page with a loaded part and the teacher adds a part "Quiz" (web-content-structure/R10), the exact-URL mock answering 500 for any items request of the new part
- **WHEN** the new part appears
- **THEN** it shows the empty text of R1-S7, the count "0 items", its actions (web-content-structure/R9-S18) and "Add item", and no items request is sent for it

#### Scenario: web-content-items/R1-S33 A renamed or moved part keeps its items and its selected item
- **GIVEN** the item B of "Vocabulary" selected at 80rem and wider
- **WHEN** the teacher renames "Vocabulary" to "Words" (web-content-structure/R11), and in a second run moves it down
- **THEN** its rows, count and the selection are unchanged, the position line reads "Item 2 of 3 in “Words”" after the rename, and no items request is sent for the part
- **AND** `?item` is unchanged

#### Scenario: web-content-items/R1-S34 Deleting the part that holds the selected item clears the selection
- **GIVEN** the item B of "Vocabulary" selected at 80rem and wider, and the part delete dialog of "Vocabulary" (web-content-structure/R12) confirmed with 204
- **WHEN** the part leaves the list
- **THEN** `?item` is removed by replacing the history entry, no row is selected and the editor pane shows the prompt of R1-S18
- **AND** the delete dialog's text "The part and everything in it are deleted. This cannot be undone." stays true, the items of the part being deleted with it

#### Scenario: web-content-items/R1-S35 A selected row pressed keeps its fill, a hovered focused row shows the ring
- **GIVEN** the selected row at 80rem and wider on a device that can hover, and a second row that is not selected
- **WHEN** the mouse button is held down on the selected row, and in a second run the second row is focused by keyboard with the pointer over it
- **THEN** in the first run the selected row keeps the accent-subtle fill and the bar (as under hover, R1-S11)
- **AND** in the second run the row shows the outer focus ring on the sunken hover fill

#### Scenario: web-content-items/R1-S36 Back after the window was narrowed decides by the entry's marker
- **GIVEN** the lesson page at 1024 CSS px with an item chosen by a row (the entry replaced, no marker, R1-S15), and in a second run an item chosen by a tap at 360 (the entry pushed, with the marker), then the window widened to 1100 and narrowed again
- **WHEN** the window is narrowed below 64rem (1024 to 768 in the first run) so that the editor view is shown, and the teacher presses the title bar's back button
- **THEN** in the first run the entry has no marker, so the back button replaces it with the outline address (the history length does not grow), the outline is shown, `?item` is gone, focus is on the row that was open, and the page does not leave the lesson page for the course page
- **AND** in the second run the entry still carries the marker, so the back button goes back one entry to the outline, as in R1-S25
- **AND** an entry replaced by a later choice of a row at 64rem and wider carries no marker

#### Scenario: web-content-items/R1-S37 On phones a tapped row focuses the item heading after a picker or a move alert
- **GIVEN** the lesson page at 360 CSS px with the outline shown and a part with items whose "Add item" was pressed, so its inline panel is open (R2-S7); in a second run a failed move (R3-S11) whose alert was shown in the editor view, and the back button then pressed to the outline
- **WHEN** the teacher taps a row of that part
- **THEN** in both runs the editor view of the tapped item is shown as in R1-S24 and focus is on the item's heading, not on `<body>`

#### Scenario: web-content-items/R1-S38 An items request answered 404 reloads the parts list
- **GIVEN** the parts "Vocabulary", "Words" and "Dialogues" at 80rem and wider, and "Words" deleted in another tab after the parts list answered, so the first items request of "Words" answers 404 `NOT_FOUND`; in a second run the items of "Words" failed with 500, so its alert "The items could not be loaded." with "Try again" is shown (R1-S6), and "Words" then deleted in another tab; in a third run the same with the alert of R3-S12 left by a failed list request after a move; in a fourth run the second run with the whole lesson deleted in another tab, so the parts request answers 404 as well
- **WHEN** the teacher opens the lesson page, and in the second to fourth runs presses "Try again" of "Words", which answers 404 `NOT_FOUND`
- **THEN** in the first three runs the parts list is requested again and no longer holds "Words", so "Words" leaves the outline with its alert, and the message "This part no longer exists. The list has been updated." is shown above the list as an alert, as in R3-S28
- **AND** in the second and third runs focus, which was on "Try again", is on the head of "Dialogues", the next part (else the previous part's head, else "Add part")
- **AND** in the fourth run the page shows the lesson not-found state of web-content-structure/R9-S6 with focus on its `h1`
- **AND** in no run is a "Try again" left that can never succeed

#### Scenario: web-content-items/R1-S39 A part found gone by a create or an items request drops the selection of its item
- **GIVEN** at 80rem and wider the items of "Dialogues" failed (so an id found in no part would be kept, R1-S30), "Words" deleted in another tab, and the item X of "Words" selected with `?item` naming X; in a second run the items A and X of "Words" with A selected, the move of A held, and X then chosen by a row press (R3-S29)
- **WHEN** the teacher picks "Theory" in the picker of "Words", so the create answers 404 and the parts list no longer holds "Words" (R2-S27), and in the second run the move of A answers 404 and the items request of "Words" after it answers 404 too (R3-S28)
- **THEN** in both runs `?item` is removed by replacing the history entry, no row is selected and the editor pane shows the prompt of R1-S18, as when a part action finds the part gone (R1-S34)
- **AND** the id is dropped although "Dialogues" failed, since X belonged to the part that left
- **AND** when X has unsaved changes (web-content-items/R8; typed after the row press, or during the create), "Words" leaves the outline as above, but the editor pane shows the state of web-content-items/R8-S19 with the typed title and text kept, `?item` still naming X and focus on "Close item", and "Close item" then drops the selection and the id as above and moves focus to the head of the part after "Words", as in web-content-items/R3-S28 (else the previous part's head, else "Add part"), never to `<body>`

#### Scenario: web-content-items/R1-S40 An open draft is one more row, last in its part, and is not counted
- **GIVEN** the part "Vocabulary" with two theory items and a draft open in it (R15-S1) at 80rem and wider, and the course language `en`
- **WHEN** the lesson page is shown
- **THEN** the list "Items in “Vocabulary”" holds three rows, the two saved rows in the order returned and the draft's row last, and no other draft row exists on the page
- **AND** the draft's row is a `button` with no button inside, showing the type icon, the entry's short name "Stub" as any row does, and the muted text "Not saved yet" in place of an outline text, wrapped and never truncated, with the accessible name "Stub, Not saved yet"
- **AND** the draft's row alone has `aria-current="true"` and the selected look of R1-S11 (the accent-subtle fill, the 3px bar, the accent icon), and no saved row is selected
- **AND** the part's count reads "2 items": it counts saved items only, and the head's count is not a live region

#### Scenario: web-content-items/R1-S41 `?item=new` with no draft is an unknown id
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=new` opened directly at 80rem and wider, in a second run after a reload with a draft open, in a third run reached by the browser's Forward, and in a fourth run opened at 360 CSS px; every items request has answered
- **WHEN** the page is shown
- **THEN** the id is dropped as R1-S17 says: the search string is removed by replacing the history entry, no row is selected and the pane shows the prompt of R1-S18 (at 360 CSS px the outline is shown), with no message and no question
- **AND** the word `new` is no item id, since item ids are UUIDs, so it never selects an item

### Requirement: R2 Add an item with the type picker

Each part SHALL offer the quiet button "Add item", opening the type picker: a popover right of it from 64rem, an inline panel under it below. A pick of a type with a starting payload (today only "Theory") creates it at once, appends it last, selects it and focuses its Title field (unless unsaved, R2-S26); a type with none opens a draft (R15). A failed create shows a banner in the picker; a 404 reloads the parts list; while a create runs the panel is locked and other requests ignored.

#### Scenario: web-content-items/R2-S1 "Add item" is shown once a part's items have loaded
- **GIVEN** the parts "Vocabulary" (loaded), "Dialogues" (items held) and "Quiz" (items failed)
- **WHEN** the teacher opens the lesson page
- **THEN** "Vocabulary" shows the quiet button "Add item" with the `plus` icon after its last row, with `aria-expanded="false"` and `aria-controls` naming the picker panel, and the panel is not rendered
- **AND** "Dialogues" and "Quiz" show no "Add item" until their items have loaded

#### Scenario: web-content-items/R2-S2 The popover opens right of the button
- **GIVEN** the lesson page at 80rem and wider, "Add item" of a part high enough in the viewport that the panel fits below its top edge
- **WHEN** the teacher presses "Add item"
- **THEN** the button has `aria-expanded="true"`, and a panel named "Item type" opens with its left edge one `--space-adjacent` right of the button and its top edge level with the button's top edge, over the editor pane, with the overlay shadow
- **AND** it holds two entries in this order, "Theory" (600) with the muted line "Text for students to read." and "Gap fill" (600) with the muted line "The student types the missing words." (Russian «Теория», «Текст для чтения учениками.» and «Пропуски», «Ученик вписывает пропущенные слова.»), each a native button with its type icon
- **AND** focus is on that first entry, shown with the inset focus ring

#### Scenario: web-content-items/R2-S3 The popover flips up when there is no room below
- **GIVEN** the lesson page at 80rem and wider scrolled so that "Add item" is within one panel height of the bottom edge of the viewport
- **WHEN** the teacher presses "Add item"
- **THEN** the panel's bottom edge is level with the button's bottom edge, its left edge is as in R2-S2, and the panel is inside the viewport with the viewport inset `--space-inline` kept

#### Scenario: web-content-items/R2-S4 A panel taller than the viewport scrolls inside
- **GIVEN** the placement function for the popover, given a panel height greater than the viewport height minus twice the viewport inset (the two-entry panel is about 130 CSS px, so a browser reaches this only with a viewport under about 145px)
- **WHEN** it places the panel
- **THEN** the panel's height is limited to the viewport height minus twice the viewport inset with an inner scroll (`overflow-y: auto`, `overscroll-behavior: contain`), and its top edge is held inside the viewport (proven by a unit test of `placePicker`, as R2-S5: the state is unreachable with two entries)

#### Scenario: web-content-items/R2-S5 A panel that would pass the right edge is clamped
- **GIVEN** the placement function for the popover, given an anchor rectangle, the panel size and a viewport width in which the panel placed right of the anchor would end past the viewport's right edge minus the inset
- **WHEN** it places the panel
- **THEN** the panel's right edge is the viewport's right edge minus the viewport inset `--space-inline`, and its top edge follows R2-S2 or R2-S3 (proven by a unit test of the function: the state is not reachable by resizing a browser from 64rem)

#### Scenario: web-content-items/R2-S6 The popover closes when "Add item" scrolls out of the scroll area
- **GIVEN** the popover open at 80rem and wider and no create running
- **WHEN** the outline is scrolled until "Add item" is outside the visible area
- **THEN** the panel closes, `aria-expanded` is `false`, and focus stays on "Add item" without scrolling it back into view
- **AND** while a create runs the panel does not close (R2-S23)

#### Scenario: web-content-items/R2-S7 On phones the picker is an inline panel
- **GIVEN** the lesson page at 360 CSS px
- **WHEN** the teacher presses "Add item"
- **THEN** the panel is in the page flow directly after the button, one `--space-inline` below it, left-aligned, at most the picker width and the full width of the part on a narrower screen, with no shadow and no flip
- **AND** the content below moves down; focus is on the first entry, and the part, the last element of the outline and the panel clear the fixed tab bar when scrolled to

#### Scenario: web-content-items/R2-S8 Escape closes the picker and returns focus to "Add item"
- **GIVEN** the picker open with focus on its first entry, at 80rem and wider and in a second run at 360 CSS px
- **WHEN** the teacher presses Escape
- **THEN** the panel closes, `aria-expanded` is `false`, and focus is on "Add item", in both runs

#### Scenario: web-content-items/R2-S9 Tab out of the picker closes it
- **GIVEN** the picker open with focus on its last entry, "Gap fill", in the first run, and on its first entry, "Theory", in the second
- **WHEN** the teacher presses Tab in the first run, and Shift+Tab in the second
- **THEN** the panel closes and focus continues from where the key leads (the next control after the panel, and "Add item" for Shift+Tab), never to `<body>`

#### Scenario: web-content-items/R2-S10 A click outside the picker closes it
- **GIVEN** the picker open
- **WHEN** the teacher presses the pointer on a row outside the panel, and in a second run on blank page space
- **THEN** the panel closes, no request is sent for the entry, and the press is not consumed: the same click selects the row (web-content-items/R1-S15) in the first run
- **AND** focus is where the press put it (on the row, which the page focuses; the page for blank space), and Safari and Firefox on macOS focus no clicked button themselves

#### Scenario: web-content-items/R2-S11 Pressing "Add item" again closes the picker
- **GIVEN** the picker open
- **WHEN** the teacher presses "Add item"
- **THEN** the panel closes, `aria-expanded` is `false` and focus stays on "Add item"

#### Scenario: web-content-items/R2-S12 Only one picker is open at a time
- **GIVEN** the picker of "Vocabulary" open and idle and a second part "Dialogues" with its "Add item"
- **WHEN** the teacher presses "Add item" of "Dialogues"
- **THEN** the first panel closes, only the second is open, and focus is on the second panel's first entry
- **AND** while a create runs the press on another part's "Add item" is ignored (R2-S26)

#### Scenario: web-content-items/R2-S13 Picking Theory sends the placeholder and shows the busy state
- **GIVEN** the picker open in an English UI, the create request held, and in a second run the UI language `ru`
- **WHEN** the teacher activates the entry "Theory"
- **THEN** one `POST` is sent with the body `{"type":"theory","payload":{"text":"Theory text goes here."}}` and no `title` (Russian «Здесь будет текст теории.»)
- **AND** while held the pressed entry reads "Adding…" (Russian «Добавление…») with `aria-busy="true"` and its width kept, every entry is natively disabled, and the panel stays open

#### Scenario: web-content-items/R2-S14 A created item is appended, selected and focused
- **GIVEN** the part "Vocabulary" with two items and the create answering 201 with the new item, at 80rem and wider
- **WHEN** the teacher picks "Theory"
- **THEN** the panel closes, a third row is appended last, the part's count reads "3 items", and the new row is selected with `?item=` set by replacing the history entry
- **AND** the editor pane shows the head "Item 3 of 3 in “Vocabulary”", the empty field "Title (optional)", the placeholder text in the textarea and the footer note "Saved", and focus is on the Title field
- **AND** a hidden status "Item added." (Russian «Элемент добавлен.») is announced, with no visible success banner, and the part is the part of the last action (web-content-structure/R9-S24)

#### Scenario: web-content-items/R2-S15 On phones a created item opens the editor view
- **GIVEN** the picker open at 360 CSS px and the create answering 201
- **WHEN** the teacher picks "Theory"
- **THEN** `?item=` is set by adding a history entry, the editor view replaces the outline, and focus is on the item's Title field in the editor view
- **AND** the browser's Back returns to the outline with focus on the new item's row

#### Scenario: web-content-items/R2-S16 A failed create keeps the picker open with a banner
- **GIVEN** the picker open and the create answering 500, and in a second run a network error (a create answered 404 is R2-S27)
- **WHEN** the teacher activates "Theory"
- **THEN** in every run the panel stays open, a danger banner with `role="alert"` and the text "Something went wrong. Please try again." is shown under the entries, the entries are enabled again, and focus is on the pressed entry
- **AND** no row is added and the count is unchanged

#### Scenario: web-content-items/R2-S17 The item limit is shown as a banner, against the real backend
- **GIVEN** a part that already holds 50 items, created through the backend
- **WHEN** the teacher picks "Theory"
- **THEN** the backend answers 409 `ITEM_LIMIT_REACHED` and the banner in the picker reads "You have reached the item limit for this part." (Russian «Достигнут предел числа элементов в этой части.»), the panel stays open and focus is on the pressed entry
- **AND** in the same state a second press of the entry sends a request again, and the part still shows 50 items

#### Scenario: web-content-items/R2-S18 The session ends during a create
- **GIVEN** a logged-in teacher and the picker open
- **WHEN** the create request is answered with 401
- **THEN** the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-items/R2-S19 The picker in Russian and on a phone fits
- **GIVEN** the UI language `ru` at 360 CSS px, and in a second run at 80rem and wider
- **WHEN** the teacher opens the picker
- **THEN** "Add item" reads «Добавить элемент», the panel is named «Тип элемента», and the entries show «Теория» with «Текст для чтения учениками.» and «Пропуски» with «Ученик вписывает пропущенные слова.» without clipping or horizontal scroll
- **AND** the banner of R2-S16 and R2-S17 wraps inside the panel

#### Scenario: web-content-items/R2-S20 Keyboard order around the picker
- **GIVEN** the lesson page at 80rem and wider with focus on the last row of a part
- **WHEN** the teacher presses Tab, then Enter, then Tab, and so on
- **THEN** focus goes to "Add item", Enter opens the picker with focus on its first entry, "Theory" (the panel follows the button in the DOM), the next Tab moves to "Gap fill" with the panel still open, and the Tab after it, from the last entry, closes the panel and moves on to the next control after the panel: the next part's first row when its head is hidden (web-content-structure/R9-S33), its "Delete" when the head is revealed, and "Add part" after the last part
- **AND** no key handler other than Escape exists on the entries: Enter and Space activate the native button

#### Scenario: web-content-items/R2-S21 A panel that fits neither below nor above is clamped to the top inset
- **GIVEN** the placement function for the popover, given an anchor in the middle of a 200 CSS px high viewport and a panel 150 CSS px high
- **WHEN** it places the panel
- **THEN** the panel is flipped up and its top edge is then held at the viewport inset `--space-inline`, so it is inside the viewport (proven by a unit test of `placePicker`: a browser cannot reach it, the panel being about 130 CSS px)

#### Scenario: web-content-items/R2-S22 The popover follows its button while the page scrolls
- **GIVEN** the popover open at 80rem and wider with "Add item" still in view
- **WHEN** the page scrolls by 40 CSS px, and in a second run the window is resized
- **THEN** the panel stays beside the button as in R2-S2 or R2-S3 (placed again), and it closes only when the button leaves the visible area (R2-S6)

#### Scenario: web-content-items/R2-S23 While a create runs the panel is locked
- **GIVEN** the picker open and the create request held (R2-S13)
- **WHEN** the teacher presses Escape, then presses the pointer on blank page space, then presses "Add item", then presses Tab, and in further runs scrolls the outline until "Add item" is outside the visible area, and resizes the window across 64rem
- **THEN** in every run the panel stays open with `aria-expanded="true"` and no second request is sent; after the crossing it is shown in the placement of the new width (popover or inline panel) and still busy
- **AND** the panel closes only when the create succeeds (R2-S14); a press outside on a row or a button acts only as R2-S26 allows
- **AND** when it fails the panel is still there with the banner of R2-S16 and focus on the pressed entry, not on `<body>` (the focus brings a panel whose button had scrolled out back into view)

#### Scenario: web-content-items/R2-S24 A reopened panel after a failure is clean
- **GIVEN** a failed create (R2-S16) and the panel then closed with Escape
- **WHEN** the teacher presses "Add item" again
- **THEN** the panel opens with no banner and with every entry idle and enabled, and focus on the first entry

#### Scenario: web-content-items/R2-S25 Crossing 64rem with the panel open closes it
- **GIVEN** the popover open and idle at 1100 CSS px, and in a second run the inline panel open and idle at 1000
- **WHEN** the window is resized across 64rem
- **THEN** the panel closes in both runs, `aria-expanded` is `false` and focus is on "Add item"
- **AND** while a create runs it does not close (R2-S23)

#### Scenario: web-content-items/R2-S26 While a create runs, every other request is ignored
- **GIVEN** the parts "Vocabulary" (items A and B, B selected) and "Dialogues", the picker of "Vocabulary" busy with the create held, at 80rem and wider
- **WHEN** the teacher presses "Down", "Up" and "Delete" in the editor head, "Add item" of "Dialogues", "Rename", "Up", "Down" and "Delete" of a part head and "Add part", and then presses a row of "Dialogues"
- **THEN** no request besides the held create is sent and no dialog or second picker opens; the buttons are not disabled, so focus is not lost
- **AND** the row press only selects its item (a selection is not a request)
- **AND** when the create answers 201 the new item is placed last and selected, so the new item wins over the row chosen meanwhile, and no item appears twice; but when the item open in the editor has unsaved changes at the 201 (web-content-items/R8), the new item is placed last and announced as added and is not selected, and the item with unsaved changes stays open with its draft and focus where it was; when it fails the chosen row stays selected and the banner of R2-S16 shows
- **AND** on phones (below 64rem) a row press is ignored while a create runs, so the view stays on the outline and a failure shows its banner and focus there
- **AND** the guard is the one of R3-S10 and R3-S26: it covers every item request of any part and excludes part actions

#### Scenario: web-content-items/R2-S27 A create answered 404 reloads the parts list
- **GIVEN** the parts "Vocabulary", "Words" and "Dialogues" at 80rem and wider, the picker of "Words" open and idle, and "Words" deleted in another tab, so the create answers 404 `NOT_FOUND`; in a second run the whole lesson deleted in another tab, so the parts request after the create answers 404 too
- **WHEN** the teacher picks "Theory"
- **THEN** the parts list is requested again and no longer holds "Words", so "Words" leaves the outline with its rows and its picker, the message "This part no longer exists. The list has been updated." is shown above the list as an alert, and focus is on the head of "Dialogues", the next part (else the previous part's head, else "Add part"), as in web-content-structure/R11-S11
- **AND** in the second run the page shows the lesson not-found state of web-content-structure/R9-S6 with focus on its `h1`
- **AND** in neither run is a banner or a "Try again" left that can never succeed

#### Scenario: web-content-items/R2-S28 A create under the stale-list alert keeps the alert
- **GIVEN** the part "Vocabulary" with the items A, B, C at 80rem and wider, and B moved down with the move answered 200 and the list request after it failing, so the rows still read A, B, C under the alert "The items could not be loaded." with "Try again" (R3-S12) while the backend holds A, C, B
- **WHEN** the teacher picks "Theory" in the picker of "Vocabulary" and the create answers 201 with the item D
- **THEN** the alert and its "Try again" stay above the rows, and the row of D is added last under them, so the rows read A, B, C, D, the count reads "4 items", and D is selected and focused as in R2-S14
- **AND** pressing "Try again" requests the list again and shows the backend's order A, C, B, D, as in R3-S12

#### Scenario: web-content-items/R2-S29 The pick branches on the entry's `initialPayload`
- **GIVEN** the test registry of web-content-items/R15-S1, with "Stub ready" returning a payload and "Stub draft" returning `null`, the picker open at 80rem and wider, and the create held
- **WHEN** the teacher activates "Stub ready", and in a second run "Stub draft"
- **THEN** in the first run one `POST` is sent with the entry's `code` and `initialPayload(lang)` and no `title`, and the busy state of R2-S13 is shown
- **AND** in the second run no request is sent, the entry shows no busy state, and the draft opens as R15-S1 says
- **AND** the page never sends a `null` payload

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
- **THEN** the `View` receives `content` `{"shown": 1}` and the content language as `lang`, and no `onAnswer`, `answer` or `disabled` prop
- **AND** the press changes only the `View`'s own state: no request is sent, no result or mark is shown, and the draft and the footer note do not change

#### Scenario: web-content-items/R7-S8 The entry type accepts every part of the contract
- **GIVEN** the registry entry type, checked by a type test (`expectTypeOf` and `@ts-expect-error` in Vitest)
- **WHEN** test entries are type-checked
- **THEN** an entry whose `initialPayload` returns a payload, an entry whose `initialPayload` may return `null` and that has a `draftPayload`, an entry with an `answerBody` and an `AnswerResult`, and the Theory entry are accepted
- **AND** an entry whose `initialPayload` may return `null` and that has no `draftPayload` is rejected
- **AND** the `View` props take `content` and `lang` and the optional `answer`, `onAnswer` and `disabled`; the `Editor` props are `payload`, `onChange`, `errors`, `lang`, `onBusy` and `registerCheck`; the `AnswerResult` props are `content`, `answer`, `marks`, `acceptedAnswers` and `lang`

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

### Requirement: R8 Saving an item, leaving with unsaved changes and the student preview

A registered type's editor SHALL keep changes only on Save: a footer with Save, Discard and a status note; Save of a saved item sends one `PATCH`; a draft's footer is R15 and R16. A failure keeps the typed title and text unless the session ended or the lesson is gone. Leaving unsaved changes in ways the page controls SHALL ask "Discard changes?" first unless the action confirms itself or the item is gone. A "How students see it" box SHALL show the type's `View` over `project(draft)`.

#### Scenario: web-content-items/R8-S1 The footer of an editor with no unsaved changes
- **GIVEN** a selected theory item with no unsaved changes at 80rem and wider, UI language `en`, and in a second run `ru`
- **WHEN** the editor is shown
- **THEN** after the type's editor a footer holds the primary button "Save" («Сохранить»), the secondary button "Discard" («Сбросить»), natively disabled, and the muted note "Saved" («Сохранено») with the `check` icon
- **AND** the note is not a live region and has no `role`
- **AND** the tab order in the pane after the head's buttons is the Title field, the textarea, "Save" (the disabled "Discard" is skipped), then the links and scroll regions inside the "How students see it" box
- **AND** this is the footer of a saved item: the footer of a draft keeps "Discard" enabled and the note "Not saved yet" (web-content-items/R15-S2, R17-S1)

#### Scenario: web-content-items/R8-S2 Typing makes the changes unsaved and the head keeps the saved state
- **GIVEN** a theory item saved with the title "Greetings" and the text "Hello", with no unsaved changes
- **WHEN** the teacher types "!" at the end of the text, in a second run changes the title to "Hi", and in a third run types "!" and deletes it again
- **THEN** in the first two runs the note reads "Unsaved changes" («Есть несохранённые изменения») with no icon, and "Discard" is enabled
- **AND** in the third run the note reads "Saved" again and "Discard" is disabled, since the title and the text equal the saved ones (an empty Title field equals a saved title that is null)
- **AND** in every run the head's heading reads "Greetings" and the item's row shows "Hello": the head and the row show the saved state, not the typed one

#### Scenario: web-content-items/R8-S3 Save sends one PATCH and shows its busy state
- **GIVEN** a theory item with the version 3, its title "Greetings" changed to "Hi" and its text "Hello" changed to "Hello!", and the `PATCH` held; in a second run the Title field emptied; in a third run the UI language `ru`, a course whose target language is `ru`, the title changed to «Немного теории» and the text to «Падежи: **ёж** и $x^2$»
- **WHEN** the teacher presses "Save", and presses it again while the request is held
- **THEN** when the `Editor`'s check finds nothing (R7-S15), exactly one `PATCH /api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items/{itemId}` is sent, with the body `{"version": 3, "title": "Hi", "payload": {"text": "Hello!"}}`, in the second run `"title": null`, and in the third run exactly `{"version": 3, "title": "Немного теории", "payload": {"text": "Падежи: **ёж** и $x^2$"}}`, every letter as typed (ё kept, nothing escaped or transliterated)
- **AND** while it is held "Save" reads "Saving…" («Сохранение…») with `aria-busy="true"`, is natively disabled and keeps its width, the note keeps its text "Unsaved changes" («Есть несохранённые изменения») with no second "Saving…", "Discard" is natively disabled, and no status is announced
- **AND** the Title field and the textarea stay editable while it is held

#### Scenario: web-content-items/R8-S4 Save with no unsaved changes still sends
- **GIVEN** a theory item with the version 3, no title, the text "Hello" and no unsaved changes
- **WHEN** the teacher presses "Save" and the `PATCH` answers 200 with the version 4
- **THEN** one `PATCH` with `{"version": 3, "title": null, "payload": {"text": "Hello"}}` was sent, the note reads "Saved", and the next Save sends `"version": 4`

#### Scenario: web-content-items/R8-S5 A successful Save
- **GIVEN** the Save of R8-S3 pressed with focus on "Save" and answered 200 with the item whose title is "Hi", text "Hello!" and version 4; in a second run the title typed as "  Hi  " and answered as "Hi"; in a third run the teacher moves focus to the textarea while the request is held; in a fourth run the third run of R8-S3 (UI language `ru`, course language `ru`) answered 200 with the title «Немного теории», the text «Падежи: **ёж** и $x^2$» and the version 4
- **WHEN** the answer arrives
- **THEN** the note reads "Saved" with the `check` icon, "Discard" is disabled, and "Save" reads "Save" and is enabled, with focus on it in the first two runs and in the fourth, and in the textarea in the third
- **AND** the hidden status "Changes saved." («Изменения сохранены.») is announced through the page's status region, with no visible success banner
- **AND** the head's heading reads "Hi", the item's row shows "Hello!", the next Save sends `"version": 4`, and in the second run the Title field shows "Hi" as answered
- **AND** in the fourth run the heading reads «Немного теории», the Title field and the textarea hold «Немного теории» and «Падежи: **ёж** и $x^2$» exactly, the row shows «Падежи: **ёж** и $x^2$» as written (no Markdown, R1-S3), and after the preview delay the box (`lang="ru"`) shows «Падежи: ёж и» with «ёж» in bold followed by the drawn formula

#### Scenario: web-content-items/R8-S6 Typing while a Save runs keeps the new text unsaved
- **GIVEN** a theory item with the version 3 whose text "Hello" was changed to "Hello!", the `PATCH` held, and the teacher typing "?" at the end of the text while it is held
- **WHEN** the `PATCH` answers 200 with the version 4 and the text "Hello!"
- **THEN** the textarea holds "Hello!?", the note reads "Unsaved changes", and the head and the row show the saved "Hello!"
- **AND** "Discard" was natively disabled while the `PATCH` was held, the typing included, and is enabled once the answer arrives
- **AND** the next Save sends `{"version": 4, "title": null, "payload": {"text": "Hello!?"}}`

#### Scenario: web-content-items/R8-S7 Save and the other item requests exclude each other
- **GIVEN** B of the items A, B and C of "Vocabulary" selected at 80rem and wider with unsaved changes; in a first run the `PATCH` of B held; in a second run a move of B held
- **WHEN** in the first run the teacher presses "Up", "Down" and "Delete" in the editor head and "Add item" of any part, and in the second run presses "Save"
- **THEN** in the first run no request besides the held `PATCH` is sent and no dialog or picker opens; in the second run no `PATCH` is sent and the draft stays
- **AND** the head's buttons are not disabled by the guard, so focus is not lost, as R3-S26 says

#### Scenario: web-content-items/R8-S8 Moves and list reloads keep the draft
- **GIVEN** B of the items A, B and C of "Vocabulary" with the version 3, the title "Greetings" and the unsaved text "Hello!"; in a second run the list request after a move failed, so the alert of R3-S12 with "Try again" is shown; in a third run B then saved in another tab with the title "Welcome" and the text "Hello there", so it holds the version 4; in a fourth run B with no unsaved changes, focus in the textarea, and B saved in another tab as in the third run
- **WHEN** the teacher presses "Down" and the move and the list request after it answer, B keeping its version; in the second run presses "Try again" and the list answers
- **THEN** in the first three runs the textarea still holds "Hello!", the note reads "Unsaved changes", no "Discard changes?" dialog opened, and after the move the head reads "Item 3 of 3 in “Vocabulary”"
- **AND** in the first two runs the next Save sends `"version": 3` and succeeds
- **AND** in the third run the head's heading reads "Welcome" and B's row shows "Hello there", the saved state (R8-S2), while the editor keeps "Hello!"; the next Save still sends `"version": 3`, the version the typed text was based on, so the other tab's change is not replaced unseen: it answers 409 and the conflict of R8-S15 follows
- **AND** in the fourth run the editor follows the listed item: the Title field holds "Welcome", the textarea "Hello there", the note reads "Saved", focus stays in the textarea, and the next Save sends `"version": 4`

#### Scenario: web-content-items/R8-S9 Delete with unsaved changes opens only its own dialog
- **GIVEN** B of the items A, B and C with unsaved changes
- **WHEN** the teacher presses "Delete", activates "Keep item", presses "Delete" again and confirms "Delete item"
- **THEN** each press of "Delete" opens the delete dialog of R3-S14 and no "Discard changes?" dialog, and "Keep item" closes it with the draft kept
- **AND** the confirmed delete removes the item as R3-S17 says, the unsaved changes going with it with no further question

#### Scenario: web-content-items/R8-S10 Discard asks before it drops the changes
- **GIVEN** a theory item saved with the title "Greetings" and the text "Hello", its title changed to "Hi" and its text to "Hello!", UI language `en`, in a second run `ru`, and in a third run at 360 CSS px
- **WHEN** the teacher presses "Discard"
- **THEN** a modal dialog "Discard changes?" («Сбросить изменения?») opens with the text "The unsaved changes to this item will be lost." («Несохранённые изменения этого элемента будут потеряны.») and the buttons "Keep editing" («Продолжить редактирование») first and the danger "Discard changes" («Сбросить изменения») second, stacked on phones
- **AND** focus is on "Keep editing" and no request is sent

#### Scenario: web-content-items/R8-S11 "Keep editing" and Escape keep the changes
- **GIVEN** the dialog of R8-S10 opened by "Discard"
- **WHEN** the teacher activates "Keep editing", and in a second run presses Escape
- **THEN** the dialog closes, the Title field holds "Hi" and the textarea "Hello!", the note reads "Unsaved changes", and focus is on "Discard"
- **AND** in a third run the window crosses 64rem while the dialog is open (1100 to 1000 CSS px), so the control that opened it has left the page: "Keep editing" and Escape put focus on the Title field, else on the editor's heading, never on `<body>`; the same fallback holds for every opener of the dialog (R8-S17, R8-S22 to R8-S26, R8-S37)

#### Scenario: web-content-items/R8-S12 "Discard changes" returns to the saved version
- **GIVEN** the dialog of R8-S10 opened by "Discard"
- **WHEN** the teacher activates "Discard changes"
- **THEN** the dialog closes, the Title field holds "Greetings" and the textarea "Hello", the preview shows "Hello", the note reads "Saved", "Discard" is disabled, and focus is on the Title field
- **AND** no request is sent and the next Save sends the same version as before

#### Scenario: web-content-items/R8-S13 Errors at the title are shown at the Title field per code
- **GIVEN** the `PATCH` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "title", "code": "TOO_LONG"}]` after a title of 201 characters; in a second run `INVALID_FORMAT` after the title "!!!"; in a third run `INVALID_TYPE`; in a fourth and a fifth run the first two again with the UI language `ru`
- **WHEN** the teacher presses "Save"
- **THEN** the Title field is marked invalid as web-client R30 says, the message reading "The title is too long: at most 200 characters." in the first run, "Use at least one letter or digit in the title." in the second, "This value is not valid. Please check it." in the third, «Название слишком длинное: не больше 200 символов.» in the fourth (the space between the number and the word is U+00A0) and «Добавьте в название хотя бы одну букву или цифру.» in the fifth
- **AND** focus is on the Title field, the typed title and text stay, no banner is shown, and the textarea is not marked invalid
- **AND** the client sent the 201-character title as typed: it checks no title length itself

#### Scenario: web-content-items/R8-S14 A failure that names no shown field is a banner in the footer
- **GIVEN** a theory item with unsaved changes and the `PATCH` answered 500; in a second run a network error; in a third run 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload", "code": "INVALID_FORMAT"}]`; in a fourth run `[{"field": "version", "code": "REQUIRED"}]`; in a fifth run 400 `MALFORMED_REQUEST` with no `errors`
- **WHEN** the teacher presses "Save"
- **THEN** a danger banner with `role="alert"` is shown at the top of the footer region, above the note and the buttons (below 64rem in the page flow directly above the sticky footer and scrolled into view, R8-S32), reading "Something went wrong. Please try again." in the first two runs, "Some of the entered values are not valid." in the third and the fourth, and "The request could not be understood." in the fifth
- **AND** the typed title and text stay, no field is marked invalid, the note reads "Unsaved changes", and "Save" is enabled with its idle label and focus on it
- **AND** the next press of "Save" removes the banner as the request starts and sends the request again

#### Scenario: web-content-items/R8-S15 A version conflict keeps the typed text and says what happened
- **GIVEN** the item B of "Vocabulary" opened at the version 3, its title "Greetings" changed to "Hi" and its text "Hello" changed to "Hello!", and B then saved in another tab with the title "Welcome" and the text "Hello there", so it holds the version 4
- **WHEN** the teacher presses "Save", the `PATCH` answers 409 `VERSION_CONFLICT`, and the list request of "Vocabulary" sent after it answers
- **THEN** one `GET .../parts/{partId}/items` is sent after the 409, and a danger banner with `role="alert"`, placed as R8-S14 says, reads "This item was changed after you opened it, for example in another tab or on another device. Save again to replace that change with your text, or load the saved version." («Этот элемент изменили после того, как вы его открыли, например в другой вкладке или на другом устройстве. Сохраните ещё раз, чтобы заменить те изменения вашим текстом, или загрузите сохранённую версию.»), followed by the secondary buttons "Save again" («Сохранить ещё раз») and "Load saved version" («Загрузить сохранённую версию»)
- **AND** the Title field still holds "Hi" and the textarea "Hello!", the note reads "Unsaved changes", and focus is on "Save"
- **AND** once the list has answered, the head's heading reads "Welcome" and B's row shows "Hello there", the saved state, while the editor keeps the typed title and text
- **AND** while the list request runs, "Save", "Save again" and "Load saved version" send nothing (the item request guard of R3-S26)

#### Scenario: web-content-items/R8-S16 "Save again" replaces the other change
- **GIVEN** the conflict of R8-S15 after the list answered with B at the version 4
- **WHEN** the teacher presses "Save again", and in a second run the footer's "Save"
- **THEN** in both runs the `Editor`'s check runs first (R7-S15; when it finds errors no `PATCH` is sent) and, when it finds nothing, one `PATCH` is sent with `{"version": 4, "title": "Hi", "payload": {"text": "Hello!"}}`, and on its 200 with the version 5 the banner is gone, the note reads "Saved", the head reads "Hi", the row shows "Hello!", "Changes saved." is announced and focus is on "Save"
- **AND** the change made in the other tab is replaced: a later list request holds B with the title "Hi", the text "Hello!" and the version 5
- **AND** when that `PATCH` answers 409 again (a third change meanwhile), the banner of R8-S15 is shown again and the list is requested again
- **AND** while that `PATCH` runs the banner is gone (it clears as a Save starts, R8-S14), the footer's "Save" reads "Saving…" with `aria-busy="true"`, and after any answer focus is on "Save" (after a 404 on "Close item", R8-S19), never on `<body>`, although the pressed "Save again" has left the page

#### Scenario: web-content-items/R8-S17 "Load saved version" asks first and then shows the stored version
- **GIVEN** the conflict of R8-S15 after the list answered with B at the version 4
- **WHEN** the teacher presses "Load saved version", activates "Keep editing", presses "Load saved version" again and activates "Discard changes"
- **THEN** the first press opens the "Discard changes?" dialog of R8-S10 and sends nothing, and "Keep editing" closes it with the banner and the typed title and text kept and focus on "Load saved version"
- **AND** "Discard changes" shows the stored title "Welcome" and text "Hello there" in the editor and the preview, the banner is gone, the note reads "Saved", focus is on the Title field, and the next Save sends `"version": 4`

#### Scenario: web-content-items/R8-S18 The list request after a conflict fails or no longer holds the item
- **GIVEN** the conflict of R8-S15 with the list request after the 409 answered 500; in a second run the list answering without B, B having been deleted in another tab
- **WHEN** the answer arrives, and in the first run the teacher then presses "Try again" and the list answers with B at the version 4
- **THEN** in the first run the banner keeps its text, adds "The saved version could not be loaded." («Не удалось загрузить сохранённую версию.») and shows the secondary button "Try again" («Повторить попытку») in place of "Save again" and "Load saved version", and the typed title and text stay
- **AND** after "Try again" answers, the banner is that of R8-S15 with "Save again" and "Load saved version", and focus, which was on "Try again", is on "Save again"
- **AND** in the second run the editor shows the state of R8-S19: the item no longer exists

#### Scenario: web-content-items/R8-S19 Saving an item that was deleted in another tab
- **GIVEN** the item B of "Vocabulary" with unsaved changes at 80rem and wider, B deleted in another tab, so the `PATCH` answers 404 `NOT_FOUND`
- **WHEN** the teacher presses "Save"
- **THEN** a danger banner with `role="alert"`, placed as R8-S14 says, reads "This item no longer exists, so the changes cannot be saved. Copy the text if you need it." («Этого элемента больше нет, поэтому изменения нельзя сохранить. Скопируйте текст, если он вам нужен.»), followed by the secondary button "Close item" («Закрыть элемент»), and "Save" and "Discard" are no longer shown
- **AND** the Title field and the textarea keep the typed title and text, which can be selected and copied, the row of B stays until the item is closed, and focus is on "Close item"
- **AND** the Title field and the textarea stay editable (the `Editor` contract has no read-only state), the note reads "Unsaved changes", and choosing another item, a guarded link or the phone back control from this state asks "Discard changes?" as R8-S22 to R8-S26 say, while "Close item" does not (R8-S20)
- **AND** while this state is shown, Enter in the Title field sends nothing: no `PATCH` is sent, the banner stays and focus stays in the Title field

#### Scenario: web-content-items/R8-S20 "Close item" leaves through the gone path
- **GIVEN** the banner of R8-S19 at 80rem and wider; in a second run at 360 CSS px in the editor view; in a third run with "Vocabulary" itself deleted in another tab
- **WHEN** the teacher presses "Close item"
- **THEN** no "Discard changes?" dialog opens, and the item leaves as web-content-items/R3-S13 says: the alert "This item no longer exists. The list has been updated." above the rows, the row removed, the selection and `?item` cleared, the list requested again, and focus on the next row, else the previous row, else that part's "Add item"
- **AND** in the second run the outline is shown as R3-S23 says, and in the third run the part leaves the outline as R3-S28 says
- **AND** when the state of R8-S19 was entered by one of the page's own gone paths with unsaved changes (the clauses of web-content-items/R1-S39, R3-S13, R3-S23 and R3-S28), where the alert, the row or part removal and the list request have already happened, "Close item" shows no second alert, removes nothing and sends no request: it only clears the selection and `?item` and places focus as that scenario says

#### Scenario: web-content-items/R8-S21 The session ends during a Save
- **GIVEN** a logged-in teacher with unsaved changes in an item
- **WHEN** the `PATCH`, and in a second run the list request after a 409, is answered with 401
- **THEN** in both runs the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-items/R8-S22 Choosing another item with unsaved changes asks first
- **GIVEN** at 80rem and wider the rows A, B and C of "Vocabulary" and B open with unsaved changes; in a second run B open with none
- **WHEN** the teacher presses the row of C, activates "Keep editing", presses the row of C again and activates "Discard changes"; in a further run presses the row of B itself
- **THEN** the first press opens the "Discard changes?" dialog of R8-S10 with `?item` still naming B, and "Keep editing" closes it with B open, its draft kept and focus on the row of C
- **AND** after "Discard changes" C is selected as R1-S15 says, with `?item` naming C and focus on the row of C, and choosing B again shows its saved title and text
- **AND** in the second run the press selects C at once with no dialog, and a press on the row of the open item B opens no dialog and keeps the draft

#### Scenario: web-content-items/R8-S23 "Add item" with unsaved changes asks before the picker opens
- **GIVEN** at 80rem and wider B of "Vocabulary" open with unsaved changes and no picker open; in a second run the create answering 500; in a third run the "Add item" of the part "Dialogues" pressed
- **WHEN** the teacher presses "Add item", activates "Keep editing", presses the same "Add item" again, activates "Discard changes" and then picks "Theory"
- **THEN** the first press opens the "Discard changes?" dialog of R8-S10 and no picker: "Add item" keeps `aria-expanded="false"` and nothing is sent, so no dialog ever sits over an open picker; "Keep editing" closes the dialog with B's draft kept and focus on that "Add item"
- **AND** "Discard changes" drops B's unsaved changes (B shows its saved title and text, the note reads "Saved") and the picker opens as R2-S2 says with focus on its entry, and its close rules are those of R2-S8 to R2-S11; picking "Theory" sends the `POST` of R2-S13, and on its 201 the new item is appended, selected and its Title field focused as R2-S14 says
- **AND** in the second run the banner of R2-S16 is shown in the panel with focus on "Theory", and B stays selected with its saved title and text
- **AND** a press of "Add item" while B has no unsaved changes opens the picker at once, as R2 says

#### Scenario: web-content-items/R8-S24 A tree link to another lesson asks first
- **GIVEN** B open with unsaved changes at 80rem and wider with the tree shown, and in a second run at 1024 CSS px with the tree in its drawer
- **WHEN** the teacher activates the tree link of another lesson, and in a third run the link of a part of another lesson; then "Keep editing"; then the same link again and "Discard changes"
- **THEN** each activation opens the "Discard changes?" dialog and the address does not change, and "Keep editing" closes it with B's draft kept and focus on the pressed link
- **AND** after "Discard changes" the other lesson opens as web-content-structure says today (its address and its focus), and the unsaved changes are gone
- **AND** the tree link of a part of the same lesson only brings that part's head into view, as today: no dialog, and B stays open with its draft
- **AND** a Cmd-click, Ctrl-click or middle click on the link of another lesson opens it in a new browser tab as today: no dialog opens, the link's default action is not prevented, and B stays open with its draft

#### Scenario: web-content-items/R8-S25 Rail links and the profile menu's "Profile" ask first
- **GIVEN** B open with unsaved changes at 80rem and wider, and in a second run at 360 CSS px with the tab bar
- **WHEN** the teacher activates a rail link to another page (the courses link), and in a third run the item "Profile" of the profile menu; then "Keep editing"; then the same link again and "Discard changes"
- **THEN** each activation opens the "Discard changes?" dialog and the address does not change, and "Keep editing" closes it with the draft kept and focus on the pressed rail link, or on the profile menu button when the menu item was chosen (the menu has closed)
- **AND** after "Discard changes" the link's page opens with focus where that page puts it today
- **AND** a language choice in the profile menu changes the UI language with no dialog and keeps the draft
- **AND** a Cmd-click, Ctrl-click or middle click on a rail link or on "Profile" opens the page in a new browser tab as today: no dialog opens, the link's default action is not prevented, and the draft stays
- **AND** when the window crosses 64rem while the dialog is open, so the rail and the tab bar swap and the pressed link has left the page, "Keep editing" and Escape put focus on the Title field, else the editor's heading (R8-S11)
- **AND** "Log out" in the profile menu asks as R8-S37 says

#### Scenario: web-content-items/R8-S26 The phone back control asks first
- **GIVEN** at 360 CSS px the editor view of B, opened by a tap from the outline, with unsaved changes
- **WHEN** the teacher presses the title bar's back button, activates "Keep editing", presses the back button again and activates "Discard changes"
- **THEN** the first press opens the "Discard changes?" dialog and the editor view stays, and "Keep editing" closes it with the draft kept and focus on the back button
- **AND** after "Discard changes" the outline is shown as R1-S25 says, with focus on the row of B

#### Scenario: web-content-items/R8-S27 Closing or reloading the tab with unsaved changes
- **GIVEN** B open with unsaved changes after the teacher typed in it; in a second run B with none; in a third run B after a successful Save
- **WHEN** the browser tab is closed or reloaded
- **THEN** in the first run the page cancels the `beforeunload` event, so the browser shows its own leave prompt and the page shows no dialog of its own
- **AND** in the second and third runs nothing is asked and the tab closes or reloads at once

#### Scenario: web-content-items/R8-S28 Browser Back and Forward are not asked
- **GIVEN** at 80rem and wider B open with unsaved changes, chosen by a row press after the teacher came from the course page (the entry was replaced); in a second run at 360 CSS px the editor view of B opened by a tap, with unsaved changes
- **WHEN** the teacher uses the browser's Back (on phones the same as the system back), and in the second run then the browser's Forward
- **THEN** no "Discard changes?" dialog opens and the unsaved title and text are lost without a question: in the first run the browser leaves the lesson page for the course page; in the second run the outline is shown as R1-S25 says, and Forward reopens B with its saved title and text and the note "Saved"
- **AND** no item is ever shown with the unsaved title or text of another item (follow-up issue #666 adds a question for these ways)

#### Scenario: web-content-items/R8-S29 The "How students see it" box
- **GIVEN** a selected theory item whose text holds a heading, a list and `$x^2$`, at 80rem and wider
- **WHEN** the editor is shown
- **THEN** the heading "How students see it" («Как это увидят ученики», an `h3`) is followed by a box with the sunken surface that shows the text through the Theory `View` (the shared content renderer of R4 and R5) in the reading size, with its headings from level 4 and the formula drawn
- **AND** the box is not a live region, holds no field, and sends no request

#### Scenario: web-content-items/R8-S30 The preview follows the typing after a short pause
- **GIVEN** the item of R8-S29 with the text "Hello" and focus in the textarea
- **WHEN** the teacher types " **bold**" with one key every 50 ms and then stops; in a second run types ` $\frac{1$`; in a third run empties the textarea
- **THEN** the box still shows "Hello" while the keys come, and about 300 ms after the last key it shows "Hello bold" with "bold" in bold, while focus stays in the textarea
- **AND** in the second run, after the pause, the unfinished formula is shown as web-content-items/R5-S9 shows a formula that cannot be drawn, and the page, the textarea and the footer keep working
- **AND** in the third run the box shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.»)

#### Scenario: web-content-items/R8-S31 Long input stays inside the editor and the preview
- **GIVEN** a theory text of 20000 characters holding a 300-letter word with no break and a code line of 400 characters, and a title of 200 letters with no space, at 360 CSS px and at 1280 CSS px
- **WHEN** the text and the title are pasted and the preview has updated
- **THEN** at both widths the page has no horizontal scroll: the Title field scrolls its own line, the textarea wraps the long word and scrolls its own content, and the preview box wraps the word and scrolls the code line inside itself as web-content-items/R6 says
- **AND** the footer stays in view (R8-S32) and "Save" can be reached and pressed

#### Scenario: web-content-items/R8-S32 The footer stays in view
- **GIVEN** a selected theory item whose textarea is taller than the visible part of the editor, at 1280x800, and in a second run at 360x800 with the tab bar
- **WHEN** the teacher scrolls the editor (the page on phones) through the form, and moves focus into the Title field and the textarea
- **THEN** at 1280 the footer stays at the bottom of the pane's visible area with a divider on its top edge while the form passes under it, takes its place in the flow at the form's end, and never covers the "How students see it" box
- **AND** at 360 the footer stays directly above the tab bar, with its note on its own line above "Save" and "Discard", which share the width
- **AND** a focused field is never entirely hidden behind the footer or the tab bar
- **AND** in a third run at 360x640 with the UI language `ru` the Save answers 409 (R8-S15), and in a fourth run 404 (R8-S19): the banner is not inside the sticky footer but in the page flow directly above it, after the type's editor, and it is scrolled into view when it appears; the sticky footer keeps its two lines (the note and the buttons), so it never grows with the banner, and the textarea can be scrolled to, focused and copied from
- **AND** from 64rem every footer banner sits at the top of the footer region, above the note and the buttons (R8-S14)

#### Scenario: web-content-items/R8-S33 On phones the type's name stands above the preview
- **GIVEN** at 360 CSS px the editor view of a theory item, UI language `en`, and in a second run `ru`
- **WHEN** the editor view is shown
- **THEN** below the head it shows, in one column, the Title field, the textarea, the footer, the muted small line "Theory" («Теория», the entry's full name), then the heading "How students see it" («Как это увидят ученики») and the box
- **AND** from 64rem there is no type-name line
- **AND** in the second run every text of the editor, the footer, the dialog and the banners is Russian and the page has no horizontal scroll

#### Scenario: web-content-items/R8-S34 The new strings exist in both languages and the limit message stays
- **GIVEN** `en.json` and `ru.json`, read by a bundle test
- **WHEN** the keys of the editor, the footer, the dialog, the banners and the field messages of design.md "Copy" are read
- **THEN** each exists in both bundles with a non-empty text, the busy label "Saving…" («Сохранение…») ends with the single character "…" and differs between the languages, and every Russian number and unit is joined by U+00A0
- **AND** `errors.ITEM_LIMIT_REACHED` keeps its text "You have reached the item limit for this part." («Достигнут предел числа элементов в этой части.») and its banner in the picker (R2-S17); no other message for it is added

#### Scenario: web-content-items/R8-S35 Leaving while a Save runs asks, and a late answer only updates the row
- **GIVEN** at 80rem and wider the items A, B and C of "Vocabulary", B open with the version 3 and its text "Hello" changed to "Hello!", "Save" pressed and the `PATCH` held; in a second run at 360 CSS px the editor view of B, opened by a tap, with the same Save held
- **WHEN** the teacher presses the row of C (in the second run the title bar's back button) and activates "Discard changes", and the `PATCH` then answers 200 with the version 4 and the text "Hello!"; in further runs it answers 409 `VERSION_CONFLICT`, 500, 400 `VALIDATION_FAILED` at `payload.text`, or 404 `NOT_FOUND`
- **THEN** the press opens the "Discard changes?" dialog of R8-S10, since the changes count as unsaved until the Save answers 200, and "Discard changes" leaves as R8-S22 (C selected, focus on the row of C) or R8-S26 (the outline, focus on the row of B) says
- **AND** on the 200 only B's row changes: it shows "Hello!", and choosing B again shows the title and text of the answer with the note "Saved" and a next Save sending `"version": 4`; nothing is announced, no banner is shown and focus stays where the leave put it
- **AND** in the further runs the answer is dropped: no banner, no field error, no list request and no focus change, and the open item or the outline is unchanged; a 401 still runs the session-ended flow of web-auth R6 (R8-S21)
- **AND** the same holds for the list request after a 409 when the teacher leaves while it runs: its answer only updates the rows
- **AND** "Keep editing" in place of "Discard changes" keeps B open, and the answer then acts on B as R8-S5 and R8-S14 to R8-S19 say
- **AND** in a further run the `PATCH` answers (200, 409, 500 or 404, one per run) while the "Discard changes?" dialog opened by the press is still open: the answer acts on B as R8-S5 and R8-S14 to R8-S19 say (its row, its version, its note, its banner) but moves no focus while the dialog is open, and neither does the answer of the list request that follows a 409 (R8-S15, R8-S18), so focus stays in the dialog; the dialog stays open, and "Keep editing" and "Discard changes" then act as R8-S11 and R8-S22 (R8-S26 in the second run) say

#### Scenario: web-content-items/R8-S36 Deleting the part that holds the open item takes its unsaved changes with it
- **GIVEN** at 80rem and wider B of "Vocabulary" open with unsaved changes
- **WHEN** the teacher deletes "Vocabulary" through its delete dialog (web-content-structure/R12) and the delete answers 204
- **THEN** no "Discard changes?" dialog opens, before or after the part's own dialog, whose text "The part and everything in it are deleted. This cannot be undone." already covers the item
- **AND** the selection is cleared as web-content-items/R1-S34 says, and the unsaved changes go with the part with no further question

#### Scenario: web-content-items/R8-S37 Log out with unsaved changes asks first
- **GIVEN** B open with unsaved changes at 80rem and wider, and in a second run at 360 CSS px with the tab bar; in a third run the logout request failing with 500 (web-auth/R4-S3)
- **WHEN** the teacher chooses "Log out" in the profile menu, activates "Keep editing", chooses "Log out" again and activates "Discard changes"
- **THEN** the first choice opens the "Discard changes?" dialog of R8-S10 and sends no logout request, and "Keep editing" closes it with the draft kept and focus on the profile menu button (the menu has closed)
- **AND** after "Discard changes" the logout of web-auth/R4 runs: one logout request is sent and the login page is shown as web-auth/R4-S1 says
- **AND** in the third run the page stays with the translated error of web-auth/R4-S3 and focus on the profile menu button, and the editor still holds the typed title and text with the note "Unsaved changes": the draft is dropped only when the page actually leaves, so the next guarded way out asks again

### Requirement: R16 The first Save of a draft creates the item

The first Save of a draft SHALL send one `POST` with the type, the payload and the title (the title only when it is not null) under the one in-flight guard. On 201 the item is appended last, the draft is cleared, `?item` is replaced by the new id and focus goes to the editor heading. A 400 is placed at the fields as for a `PATCH`; a 409 `ITEM_LIMIT_REACHED`, a 5xx and a network failure show a footer banner and keep the draft; a 404 where the part has left takes it to the gone state.

#### Scenario: web-content-items/R16-S1 Save sends one POST and shows its busy state
- **GIVEN** the draft of R15-S1 open in "Vocabulary" at 80rem and wider, the Title field typed as "Intro" and the `Editor`'s input "Value" typed as "x", the `POST` held, and in a second run the Title field left empty
- **WHEN** the teacher presses "Save", and presses it again while the request is held
- **THEN** when the `Editor`'s check finds nothing (R7-S15), exactly one `POST /api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items` is sent, with the body `{"type": "stub-draft", "payload": {"value": "x"}, "title": "Intro"}`, and in the second run the body `{"type": "stub-draft", "payload": {"value": "x"}}` with no `title` key (a Theory create keeps its body of R2-S13)
- **AND** while it is held "Save" reads "Saving…" with `aria-busy="true"`, is natively disabled and keeps its width, "Discard" is natively disabled, the note keeps "Not saved yet", the fields stay editable, and the draft row and `?item=new` are unchanged
- **AND** an untouched draft is saved the same way: the press sends its `draftPayload` as it is

#### Scenario: web-content-items/R16-S2 A 201 appends the item, selects it and focuses the heading
- **GIVEN** the Save of R16-S1 answered 201 with the item (the title "Intro", the version 1) in "Vocabulary" with two items, at 80rem and wider, UI language `en`
- **WHEN** the answer arrives
- **THEN** the draft row has become the saved row of the item, so "Vocabulary" shows three rows, the third selected with the entry's short name and its outline text, and no row reads "Not saved yet"; the count reads "3 items"
- **AND** `?item` is replaced by the new id (the history length does not grow), the pane shows the head "Item 3 of 3 in “Vocabulary”" with "Up", "Down" and "Delete", the heading "Intro", the footer note "Saved" with the `check` icon, "Discard" disabled, and the "How students see it" box with the `View` in place of the muted line, and focus is on the editor heading (R14's target), not on `<body>`, when it was on "Save" or the body at the answer (a field keeps it, R16-S12)
- **AND** the hidden status "Item added." («Элемент добавлен.») is announced, with no visible success banner, and the next Save is a `PATCH` with `"version": 1`

#### Scenario: web-content-items/R16-S3 On phones the 201 keeps the history entry of the draft
- **GIVEN** the draft of R15-S3 opened at 360 CSS px by a pick that pushed an entry with the marker, and the Save answering 201
- **WHEN** the answer arrives, and then the teacher presses the title bar's back button
- **THEN** `?item=new` was replaced by the new id with the marker kept, the editor view shows the saved item, and focus is on its heading
- **AND** the back button goes back one history entry to the outline (the history length does not grow), where the new row is shown and focus is on it, as R1-S25 says

#### Scenario: web-content-items/R16-S4 The 201 selects the new item once and drops no id
- **GIVEN** the Save of R16-S1 held at 80rem and wider, and in a second run the teacher having pressed the item row of another part before the answer
- **WHEN** the 201 arrives
- **THEN** the page makes exactly one history replace, from `?item=new` to the new id, and no other replace: the unknown-id rule of R1-S17 does not remove `?item` in between, so the new item is selected and the editor pane shows it, not the prompt
- **AND** in the second run the press of the other row had asked "Discard changes?" first (R16-S11), so the case is that answer: with "Keep editing" the 201 acts as above

#### Scenario: web-content-items/R16-S5 A 400 is placed at the fields as for a PATCH
- **GIVEN** the draft of R15-S1 with the Title field typed, the `POST` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.value", "code": "REQUIRED"}, {"field": "title", "code": "TOO_LONG"}]`, and in a second run the same with the UI language `ru`
- **WHEN** the teacher presses "Save"
- **THEN** the Title field shows the message of R8-S13 for `TOO_LONG`, the `Editor` receives `errors` `{"payload.value": ["REQUIRED"]}` and shows its own message, as R7-S6 says, and focus is on the first marked control in document order, the Title field
- **AND** no footer banner is shown, the typed title and the payload stay, the row and the note still read "Not saved yet", "Save" is enabled with its idle label, and the draft stays open
- **AND** the next press of "Save" starts with `errors` `{}` again; a payload error that the `Editor` shows only in part follows R7-S14, and one it shows at no control follows R7-S13, both with the banner of R8-S14

#### Scenario: web-content-items/R16-S6 A 409 limit answer shows the limit message in the footer
- **GIVEN** the part "Vocabulary" shown with 49 items while another tab has filled it to 50, the draft of R15-S1 with a filled payload, and the `POST` answered 409 `ITEM_LIMIT_REACHED`; in a second run the UI language `ru`
- **WHEN** the teacher presses "Save"
- **THEN** a danger banner with `role="alert"`, placed as R8-S14 says, reads "You have reached the item limit for this part." («Достигнут предел числа элементов в этой части.»), the typed title and payload stay, the row and the note read "Not saved yet", "Save" is enabled with focus on it, and no row is added
- **AND** the banner is the `errors.ITEM_LIMIT_REACHED` text, not the generic one, and a 400 for the same request would have been answered first (the backend checks the input before the limit)

#### Scenario: web-content-items/R16-S7 A server error or a network failure keeps the draft
- **GIVEN** the draft with a filled payload and the `POST` answered 500, and in a second run a network error
- **WHEN** the teacher presses "Save"
- **THEN** in both runs a danger banner with `role="alert"` reads "Something went wrong. Please try again." above the note and the buttons (below 64rem in the page flow above the sticky footer, R8-S32), the typed title and payload stay, no row is added, and "Save" is enabled with its idle label and focus on it
- **AND** the next press of "Save" removes the banner as the request starts and sends the request again

#### Scenario: web-content-items/R16-S8 A 404 takes the draft to the gone state
- **GIVEN** the parts "Vocabulary", "Words" and "Dialogues" at 80rem and wider, a draft open in "Words" with its title and payload typed, "Words" deleted in another tab so the `POST` answers 404 `NOT_FOUND`; in a second run the whole lesson deleted in another tab, so the parts request after the 404 answers 404 too
- **WHEN** the teacher presses "Save"
- **THEN** the parts list is requested again and no longer holds "Words", so "Words" leaves the outline with its draft row, the message "This part no longer exists. The list has been updated." is shown above the list as an alert, and the editor pane shows the state of R8-S19 with the typed title and payload kept, `?item=new` kept, the banner of R8-S19 and the button "Close item" with focus on it
- **AND** "Close item" drops the draft, the selection and `?item`, shows no second alert and sends no request, and moves focus to the head of the part after "Words" (else the previous part's head, else "Add part"), as R1-S39 and R3-S28 say, never to `<body>`
- **AND** in the second run the page shows the lesson not-found state of web-content-structure/R9-S6 with focus on its `h1`, and in neither run is a "Save" left that can never succeed
- **AND** the banner of R8-S19 is reused as it is, "This item no longer exists, so the changes cannot be saved. Copy the text if you need it.", though a draft never existed as an item: no new string is added, and the bundle test of R15-S8 counts none

#### Scenario: web-content-items/R16-S9 The session ends during the first Save
- **GIVEN** a logged-in teacher with an edited draft
- **WHEN** the `POST` is answered with 401
- **THEN** the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-items/R16-S10 The first Save and the other requests exclude each other
- **GIVEN** the draft open at 80rem and wider and the `POST` held; in a second run a move or a create of another item held and the draft open
- **WHEN** in the first run the teacher presses "Add item" of any part, a row of another part, "Up" or "Delete" of a part head, and in the second run presses "Save"
- **THEN** in the first run no request besides the held `POST` is sent and no dialog or picker opens, and in the second run no `POST` is sent and the draft stays; the buttons are not disabled by the guard, so focus is not lost
- **AND** the guard is the one of R2-S26 and R3-S26: it covers every item request of any part and excludes part actions

#### Scenario: web-content-items/R16-S11 Leaving while the first Save runs asks, and a late answer only appends the row
- **GIVEN** the draft open at 80rem and wider with "Save" pressed and the `POST` held; in a second run at 360 CSS px with the same Save held
- **WHEN** the teacher presses the row of another item (in the second run the title bar's back button) and activates "Discard changes", and the `POST` then answers 201
- **THEN** the press opens the "Discard changes?" dialog of R8-S10, since the draft counts as unsaved until its Save answers 201, and "Discard changes" leaves as R17-S3 (the other item selected) or R17-S7 (the outline) says
- **AND** the draft does not return and the pane is not reopened: the 201 only appends the item last in its part and the part's count grows, "Item added." is announced, `?item` and focus stay where the leave put them, and no row is selected by the answer
- **AND** the draft's row shown before the answer leaves with the draft, and the appended row is the saved one
- **AND** a 400, 409, 404 or 500 after the leave is dropped: no banner, no field error, no list request and no focus change; a 401 still runs the session-ended flow
- **AND** "Keep editing" in place of "Discard changes" keeps the draft open, and the answer then acts as R16-S2 and R16-S5 to R16-S8 say; while the dialog is open the answer moves no focus

#### Scenario: web-content-items/R16-S12 Text typed while the first Save runs is kept as unsaved changes
- **GIVEN** the draft of R16-S1 at 80rem and wider with the `POST` held and the teacher typing "!" at the end of the Editor's input "Value" (typed "x") while it is held, with focus in that input; in a second run the teacher typing in the Title field; in a third run focus left on "Save" and nothing typed
- **WHEN** the `POST` answers 201 with the item (the title "Intro", the version 1, the payload `{"value": "x"}`)
- **THEN** the row and the head show the saved item, the input holds "x!" (in the second run the Title field holds the typed title), the note reads "Unsaved changes", and the next Save is a `PATCH` with `"version": 1` and the typed values, as R8-S6 says for a saved item
- **AND** focus stays in the field the teacher was typing in, as R8-S5 says, and moves to the editor heading only when it was on "Save" or the body (the third run)
- **AND** `?item` is replaced by the new id once, as R16-S4 says

#### Scenario: web-content-items/R16-S13 A 404 where the part still exists shows the generic banner
- **GIVEN** the draft of R15-S1 open in "Words" with a filled payload, the `POST` answered 404 `NOT_FOUND`, and the parts list requested again still holding "Words"
- **WHEN** the teacher presses "Save"
- **THEN** a danger banner with `role="alert"` reads "Something went wrong. Please try again." above the note and the buttons, the typed title and payload stay, the draft and `?item=new` stay, no row is added, and "Save" is enabled with its idle label and focus on it, as R16-S7 says
- **AND** no gone state is shown and "Close item" does not appear, and the next press of "Save" removes the banner and sends the request again
