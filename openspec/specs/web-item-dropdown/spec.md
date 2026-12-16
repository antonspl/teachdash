# web-item-dropdown Specification

## Purpose
The List choice (dropdown) item in the web client: the teacher's editor, where gaps with 2 to 5
options and one starred correct option are typed in a text area, the check before Save and the
backend 400 shown at the text area, the interactive view with one select for each gap in the
item preview, the lesson preview and the student page, and the item's row in the lesson outline,
in English and Russian, on desktop and phones, and by keyboard.

## Requirements

### Requirement: R1 The List choice type and its editor

The client SHALL register the item type `dropdown` (full name "List choice", short name "List"). Its `Editor` is one text area of gap markup in the dropdown form `[is/was*/are]`, with a hint and a limits line that shows the typed gaps as "n of 25". The Editor emits the parsed segments on each change, never on mount. A new item opens as a local draft: `initialPayload` returns `null`, `draftPayload` returns `{segments: []}`.

#### Scenario: web-item-dropdown/R1-S1 The dropdown entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `dropdown` is read and its functions are called
- **THEN** it is the third entry of the registry, after Theory and gap fill, its names are the keys `items.types.dropdown.short`, `.full` and `.description` of the catalogue ("List", "List choice", "The student picks the word for each gap from a list."; «Выбор», «Выбор из списка», «Ученик выбирает слово для каждого пропуска из списка.»), and its icon is `tPick`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, and `draftPayload("en")` and `draftPayload("ru")` return `{"segments": []}`
- **AND** the entry has no `AnswerResult` and no `answerBody`: the student's answer and result are the later requirements R5 and R6 of this capability (#531)

#### Scenario: web-item-dropdown/R1-S2 The editor is a labelled text area of markup with a hint and a limits line
- **GIVEN** a selected dropdown item whose payload is the segments text "The cat ", gap with the options "is", "was", "are" and `correct` 1, text " here.", at 80rem and wider, in a second run at 360 CSS px, and in a third run a Russian course with the UI language `ru` and the payload text «Кошка », gap «спят», «спит», «спать» with `correct` 1, text « дома.»
- **WHEN** the editor is shown
- **THEN** below the Title field there is a native `textarea` labelled "Text with gaps" («Текст с пропусками»), 12 visible rows, vertically resizable, in the body font and size, with no `maxlength`, holding `The cat [is/was*/are] here.` (in the third run «Кошка [спят/спит*/спать] дома.») and carrying the content language as `lang`
- **AND** directly under it the muted `--text-small` hint reads "Write each gap in square brackets, separate its options with a slash and put a star after the correct one, for example: The cat [is/was*/are] here. To use [ ] / * or \ as plain text, put a backslash before it." (Russian «Пропуск пишите в квадратных скобках, варианты разделяйте косой чертой, а после правильного поставьте *, например: Кошка [спят/спит*/спать] дома. Чтобы использовать [ ] / * или \ как обычный текст, поставьте перед ним обратную косую черту.»)
- **AND** under the hint a muted `--text-small` limits line reads "Gaps: 1 of 25. Each gap has 2 to 5 options of up to 100 characters. Text between gaps: up to 500 characters." (Russian «Пропусков: 1 из 25. В каждом пропуске от 2 до 5 вариантов, каждый не длиннее 100 символов. Текст между пропусками: не больше 500 символов.», the space before each unit U+00A0), the count in tabular figures, and "51 segments" is not shown
- **AND** the text area is described by the hint and the limits line (`aria-describedby`, always, not only on an error), the limits line is not a live region and has no `role`, both wrap without clipping or a horizontal scroll at 360 CSS px, and the page adds no key handler to the text area (Tab moves on); the layout, the footer and the preview area are those of the Theory editor

#### Scenario: web-item-dropdown/R1-S3 The gap counter follows the typed text
- **GIVEN** the editor of R1-S2 over an item with unsaved changes, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the text is cleared, then `a [b*/c] [d*/e]` is typed, then ` [x` is added, then the text becomes 25 gaps `[a*/b]`, and then 26
- **THEN** the counter reads "Gaps: 0 of 25", then "Gaps: 2 of 25", then "Gaps: 2 of 25" (an unclosed `[` is not a gap), then "Gaps: 25 of 25", then "Gaps: 26 of 25" (Russian «Пропусков: 26 из 25»), the number being the gaps of the parsed text
- **AND** at "26 of 25" the line has the same look as at 25: no colour, icon or role changes, nothing is announced, and the client neither blocks typing nor stops Save for it (the backend's 400 says the rule, R2-S6)

#### Scenario: web-item-dropdown/R1-S4 Typing emits the parsed segments, mounting emits nothing, a gap with no star keeps its text
- **GIVEN** the editor of R1-S2 shown over a saved item with no unsaved changes (a component test)
- **WHEN** it mounts, then the teacher types " Go" at the end of the text and deletes it again, then replaces the text with `The cat [is/was/are] here.` (no star), then with `The cat [ is * / was / are ] here.`
- **THEN** the mount calls no `onChange` and the note reads "Saved" with "Discard" disabled; each typed character calls `onChange` once with `{"segments": ...}` equal to `parseGapMarkup(text, "dropdown")` of the whole text, so after " Go" the note reads "Unsaved changes" and after the deletion the payload equals the saved one, the note reads "Saved" and "Discard" is disabled again
- **AND** the text with no star emits a gap with the options "is", "was", "are" and `correct` 0, and the text area keeps `The cat [is/was/are] here.` as typed (the text is not rewritten to `[is*/was/are]`, since the payload equals what the text parses to); the third text emits the same payload as the one with the star after "is", and keeps its spaces

#### Scenario: web-item-dropdown/R1-S5 The text area is rewritten from the payload only when it no longer matches
- **GIVEN** the editor of R1-S2 over a saved item whose payload is the text "The cat ", gap "is", "was", "are" with `correct` 1, text " here.", in which the teacher has typed the text `The cat [ is / was* / are ] here.` (the same payload) with the caret in the middle, and a component test over a stubbed save
- **WHEN** the teacher types a character, then a Save succeeds with the answer's payload equal to what was sent, then in a second run presses "Discard" and confirms "Discard changes", and in a third run the draft is reset by "Load saved version" (R8-S17)
- **THEN** while typing and after the Save the text and the caret stay as typed, spaces included
- **AND** after "Discard changes" or "Load saved version" the text area shows `toMarkup` of the saved payload, `The cat [is/was*/are] here.`

#### Scenario: web-item-dropdown/R1-S6 `toMarkup` writes the star after the correct option and parsing it back gives the same payload
- **GIVEN** the dropdown form of `parseGapMarkup` and `toMarkup` (a Vitest table, one case per row; the parser module is not changed by this change)
- **WHEN** payloads of gaps with two and with five options, with `correct` 0, 2 and 4, options holding `/`, `*`, `[`, `]` and `\` (written escaped), Cyrillic options with ё and е, an emoji option and a text segment holding a newline are written with `toMarkup(segments, "dropdown")` and read with `parseGapMarkup(markup, "dropdown")`
- **THEN** each markup has one unescaped star, at the end of the correct option (`[is/was*/are]` for `correct` 1), and the parsed segments equal the written ones with no error
- **AND** a payload whose `correct` is outside the options is written with no star, and `toMarkup` of a payload that is not `{segments: array}` returns the empty string and does not throw

#### Scenario: web-item-dropdown/R1-S7 A pick of "List choice" opens the draft and the first Save creates the item, against the real backend
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 CSS px (`desktop-chromium`) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
- **WHEN** the teacher activates the entry "List choice", types `The cat [is/was*/are] here.` into the text area, and presses "Save" once
- **THEN** after the pick no request of any kind has been sent, the editor shows the empty text area with the counter "Gaps: 0 of 25", and the muted preview line "Appears here after you save the item." stands in place of the box (R15-S1, R15-S2)
- **AND** at 1280 CSS px the part holds one row "List, Not saved yet" with `?item=new`; at 360 CSS px no draft row is shown, since the outline is not shown (R15-S3), and `?item=new` is in the address
- **AND** after "Save" exactly one `POST` is sent with the body `{"type": "dropdown", "payload": {"segments": [{"type": "text", "text": "The cat "}, {"type": "gap", "options": ["is", "was", "are"], "correct": 1}, {"type": "text", "text": " here."}]}}` and no `title` key (R16-S1)
- **AND** the answer 201 gives the new id in the address, the note "Saved", the preview box with the text and one select "Gap 1", and focus on the editor heading (R16-S2); at 1280 CSS px the part holds exactly one row "List, The cat ___ here." with the new id, and at 360 CSS px the editor view stays (R16-S3), and after the title bar's back button the outline shows that one row

#### Scenario: web-item-dropdown/R1-S8 Discarding an edited dropdown draft sends nothing, against the real backend
- **GIVEN** the draft of R1-S7 open and edited with the text `The cat [is*/was`, at 1280 CSS px and in two runs at 360 CSS px
- **WHEN** the teacher presses "Discard", and then "Discard changes"
- **THEN** "Discard changes?" is asked first (R17-S1), and after "Discard changes" focus is on the part's "Add item" and the part holds no item: at 1280 CSS px the draft row is gone, at 360 CSS px the outline is shown (R17-S7) with no draft row
- **AND** no `POST` and no other request of the item was sent during the run

### Requirement: R2 Errors: the check before Save and the backend 400 at the text area

The Editor's check (web-content-items R7-S15) SHALL stop Save, before any request, on a markup syntax error and on a gap with fewer than 2 or more than 5 options, no or two correct marks, a blank or a repeated option. One mapper turns the check's errors and a backend 400 at `payload.segments` paths into messages that name the gap by number and quote it, in one list under the text area; `payload.segments` `TOO_LONG` reads as too many gaps. The text area is marked and takes focus.

#### Scenario: web-item-dropdown/R2-S1 Wrong star and option count stop the Save, with a message for each gap
- **GIVEN** a dropdown item with unsaved changes whose text is `The cat [is/was] here and [a*] [b*/c*/d]` (gap 1 has no star, gap 2 has one option, gap 3 has two stars), UI language `en`, in a second run the first Save of a draft with that text, and in a third run the first text with the UI language `ru` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent (no `PATCH`, no `POST`), the check returns the errors `payload.segments` `["NO_CORRECT", "TWO_CORRECT"]` and `payload.segments[3].options` `["TOO_SHORT"]`, and the text area is marked `aria-invalid="true"` and takes focus
- **AND** under the hint and the limits line a list of three messages in text order, each with the alert icon, reads "Gap 1 “[is/was]” has no correct option. Put a star after the correct one, for example was*.", "Gap 2 “[a*]” has fewer than 2 options. Add another option after a slash." and "Gap 3 “[b*/c*/d]” has more than one correct option. Keep the star on one option only." (Russian «В пропуске 1 «[is/was]» не отмечен правильный вариант. Поставьте * после правильного, например идёт*.», «В пропуске 2 «[a*]» меньше 2 вариантов. Добавьте ещё один вариант через косую черту.» and «В пропуске 3 «[b*/c*/d]» отмечено несколько правильных вариантов. Оставьте * только у одного.»)
- **AND** since one control is marked for two payload keys the footer banner "Some of the entered values are not valid." is added (R7-S14) and focus stays on the text area, the typed text stays, "Save" is enabled with its idle label, and the note keeps its text ("Unsaved changes", for a draft "Not saved yet")

#### Scenario: web-item-dropdown/R2-S2 More than five options, a blank option and a repeated option stop the Save
- **GIVEN** a dropdown item with unsaved changes, UI language `en` and in further runs `ru`, and one run for each of the texts `[a*/b/c/d/e/f]` (six options), `[a*//b]` (a blank option), `[ a* / a ]` (a repeated option, typed with spaces) and `[a*/b/c/d/e/f/f]` (seven options, the last repeated) and `[<b>a*/$$a$$/$$a$$]` (a repeated option, with characters a renderer would act on)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent, the check returns `payload.segments[0].options` `["TOO_LONG"]` for the first text, `payload.segments[0].options[1]` `["REQUIRED"]` for the second and `payload.segments[0].options[1]` `["INVALID_FORMAT"]` for the third (at the later of the two equal options, the parser having trimmed both), and the messages are "Gap 1 “[a*/b/c/d/e/f]” has more than 5 options. Remove the extra ones.", "Gap 1 “[a*//b]” has an empty option. Write the option or remove the extra slash." and "Gap 1 “[a*/a]” lists an option twice. List each option once." (Russian «В пропуске 1 «[a*/b/c/d/e/f]» больше 5 вариантов. Уберите лишние.», «В пропуске 1 «[a*//b]» есть пустой вариант. Напишите вариант или уберите лишнюю косую черту.» and «В пропуске 1 «[a*/a]» вариант указан дважды. Укажите каждый вариант один раз.»)
- **AND** the quote is the gap's normalized markup, `toMarkup` of the snapshot's segment (the third text, typed `[ a* / a ]`, is quoted `[a*/a]`), except for a missing or a second star, which quote the gap as typed (R2-S1: `[is/was]` and `[b*/c*/d]` are shown as typed, since a star the teacher did not type must not appear in the quote)
- **AND** the fifth text gives `payload.segments[0].options[2]` `["INVALID_FORMAT"]` and the message "Gap 1 “[<b>a*/$$a$$/$$a$$]” lists an option twice. List each option once.", the quote shown as plain text (the row's text holds the characters, no `b` element and no formula)
- **AND** a gap whose option count is wrong reports no blank and no repeated option (the backend skips its structure rules when a limit fails; a missing or a second star is still reported, as the parser finds it): the fourth text gives the message for more than 5 options alone, and the repeat shows after the count is fixed

#### Scenario: web-item-dropdown/R2-S3 A markup syntax error stops the Save as in the gap-fill editor
- **GIVEN** a dropdown item with unsaved changes whose text is `The cat [is*/was here.`, in a second run the first Save of a draft with the text `A] b`, in a third run the text `[a*/b [c]`, and in a fourth and a fifth run the first two with the UI language `ru` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent, and the text area is marked `aria-invalid="true"` and takes focus, with no banner, and the check returns the key `payload.segments` with the code `UNCLOSED` in the first run, `STRAY` in the second and `NESTED` in the third
- **AND** the list holds in the first run "Gap 1 “[is*/was here.” is not closed. Add ] after it." (Russian «Пропуск 1 «[is*/was here.» не закрыт. Добавьте ] после него.»), in the second "A ] after “A” has no [ before it. Write \] to use it as text." (Russian «После «A» стоит ] без парной [. Напишите \], чтобы использовать её как текст.») and in the third "Gap 1 “[a*/b [c]” has a second [. Write \[ to use it as text." (Russian «В пропуске 1 «[a*/b [c]» есть вторая [. Напишите \[, чтобы использовать её как текст.»), the messages of the gap-fill editor (`items.gapFill.errors.unclosed`, `.nested` and `.stray`)
- **AND** the quoted snippet of a syntax error is the markup from the opening `[` to the end of its line (for a stray `]` the text before it on its line), as in web-content-items R10-S2; several errors are listed in the order of their offsets

#### Scenario: web-item-dropdown/R2-S4 The first Save of an untouched draft shows the "add a gap" message, against the real backend
- **GIVEN** the real backend, the draft of R1-S7 open and untouched in a part with no item, the UI language `en`, at 1280 CSS px and in a run at 360 CSS px, and in a third run a Russian course and the UI language `ru`
- **WHEN** the teacher presses "Save"
- **THEN** one `POST` is sent with the body `{"type": "dropdown", "payload": {"segments": []}}`, the answer is 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.segments", "code": "REQUIRED"}]`, and the text area shows "Add at least one gap, for example [is/was*/are]." (Russian «Добавьте хотя бы один пропуск, например [идут/идёт*/иду].») with the danger border, the alert icon and no `role="alert"`
- **AND** focus is on the text area, no footer banner is shown, the note still reads "Not saved yet", "Save" is enabled with its idle label, and no row with an id has been added

#### Scenario: web-item-dropdown/R2-S5 A backend 400 is mapped to a gap number and a message
- **GIVEN** the text `I [a*/b] go [c*/d] to [e*/f] and [g*/h] with [i*/j].` of an item with unsaved changes (the gaps 1 to 5 are the segments 1, 3, 5, 7 and 9, the texts the even indexes up to 10), a component test with the `PATCH` answered by a stubbed 400 `VALIDATION_FAILED` with one error in turn (a state the client's own check never lets through, except where scenario R2-S6 says it comes from the real backend), UI language `en`, and each again in `ru`
- **WHEN** the teacher presses "Save" and the `PATCH` is answered with one error of those named below, one run for each
- **THEN** `payload.segments[1].options` `TOO_SHORT` shows "Gap 1 “[a*/b]” has fewer than 2 options. Add another option after a slash."; `payload.segments[3].options` `TOO_LONG` shows "Gap 2 “[c*/d]” has more than 5 options. Remove the extra ones."; `payload.segments[5].options[1]` `REQUIRED` shows "Gap 3 “[e*/f]” has an empty option. Write the option or remove the extra slash."; `payload.segments[7].options[1]` `INVALID_FORMAT` shows "Gap 4 “[g*/h]” lists an option twice. List each option once."; `payload.segments[9].options[0]` `TOO_LONG` shows "An option in gap 5 “[i*/j]” is longer than 100 characters. Shorten it."
- **AND** `payload.segments[1].correct` `REQUIRED` and `INVALID_FORMAT` show "Gap 1 “[a*/b]” has no correct option. Put a star after the correct one, for example was*."; `payload.segments` `REQUIRED` shows "Add at least one gap, for example [is/was*/are]."; `payload.segments` `TOO_LONG` shows "Use at most 25 gaps." (too many gaps); `payload.segments[0].text` `TOO_LONG` shows "The text before gap 1 is longer than 500 characters. Add a gap or shorten it."; `payload.segments[10].text` `TOO_LONG` (the last text) shows "The text after the last gap is longer than 500 characters. Add a gap or shorten it."
- **AND** when the snapshot holds no gap and the `PATCH` is answered 400 with `payload.segments[0].text` `TOO_LONG`, the message is "The text is longer than 500 characters. Add a gap or shorten it." and names no gap
- **AND** in `ru` the messages are those of the key list of design.md "Copy" (the seven keys `items.gapFill.errors.*` for the syntax, too-many-gaps and text-too-long messages, the others `items.dropdown.errors.*`), with the number and the unit of a limit separated by U+00A0 and the quotes «»
- **AND** in every run the gap number is the 1-based count of gaps up to the segment of the path in the payload the Editor snapshotted when the check ran at the Save press, the quote is the gap's normalized markup of that snapshot, except that the no-correct and two-correct messages, also under `.correct`, quote the typed slice (D7; in this text the two are the same), the text area is marked and focused, the typed text stays, and the limit numbers (25, 500, 100, 5, 2) come from one constants module used for message text and the limits line; how a long quote wraps is proved in R2-S6 (a jsdom run measures no layout)

#### Scenario: web-item-dropdown/R2-S6 A limit the client does not check comes back from the real backend
- **GIVEN** the real backend, the draft of R1-S7 open, UI language `en`, one run for each of three texts: `The cat [` followed by 101 letters "a" and `*/b] here.`; 501 letters "a" followed by ` [is*/was]`; and 26 gaps `[a*/b]` written one after the other, each run on `desktop-chromium` (1280 CSS px), `phone-chrome` and `phone-safari` (360 CSS px)
- **WHEN** the teacher presses "Save"
- **THEN** the check finds no error and one `POST` is sent, and the answer 400 `VALIDATION_FAILED` gives `payload.segments[1].options[0]` `TOO_LONG`, `payload.segments[0].text` `TOO_LONG` and `payload.segments` `TOO_LONG` in the runs
- **AND** the text area shows "An option in gap 1 “M” is longer than 100 characters. Shorten it." (M the gap's whole markup), "The text before gap 1 is longer than 500 characters. Add a gap or shorten it." and "Use at most 25 gaps.", is marked and focused, no row with an id is added, and the typed text stays (the client compares no text, option or gap count with its limit)
- **AND** in the first text's run at 360 CSS px (`phone-chrome` and `phone-safari`) the list wraps the quote of 101 letters with no space inside its row (`overflow-wrap: anywhere` on the field error look), the row stays inside the pane, and the page has no horizontal scroll

#### Scenario: web-item-dropdown/R2-S7 The check and a 400 read the same
- **GIVEN** the Editor of R1-S2 over the text `The cat [a*] here` with unsaved changes, UI language `en` (a component test)
- **WHEN** the teacher presses "Save" and the check returns `payload.segments[1].options` `["TOO_SHORT"]`, and in a second run the Editor is given the same `errors` object through its prop as a stubbed 400 would deliver it
- **THEN** both runs show the one message "Gap 1 “[a*]” has fewer than 2 options. Add another option after a slash.": the mapper reads only the `errors` prop and the snapshot, so the same keys and codes give the same list
- **AND** a code with no message of its own at a path (for example `INVALID_TYPE` at `payload.segments[1].options`) falls back to `fieldErrors.<code>` ("This value is not valid. Please check it.") under the text area

#### Scenario: web-item-dropdown/R2-S8 Two payload keys add the footer banner, one does not, and the list lives until the next Save
- **GIVEN** the text `[a*/a]` of an item with unsaved changes, and in a second run `[a*/a] [b*]`
- **WHEN** the teacher presses "Save" (the check returns the errors), types in the text area, and presses "Save" again
- **THEN** in the first run the check returns one key, `payload.segments[0].options[1]`, the text area is marked with its one message and no banner is shown; in the second run it returns two keys (`payload.segments[0].options[1]` and `payload.segments[2].options`), the text area is marked with two messages and the banner "Some of the entered values are not valid." is added, and focus is on the text area, not on the banner
- **AND** while the teacher types the messages and the marks stay as they were (the list is built once when the errors arrive, from the snapshot of the Save press, and is not a live check), the text area is described by the hint, the limits line and the list, and the list has no `role="alert"` and is not a live region
- **AND** when the next Save starts the Editor receives `errors` `{}`, so the list and the mark are gone before the check runs and come back only if the check or the backend finds an error again, and a text area with no message shown has no `aria-invalid`

#### Scenario: web-item-dropdown/R2-S9 An error the Editor cannot place falls back to the banner
- **GIVEN** an item with unsaved changes and the text `The cat [is*/was] here`, and the `PATCH` answered (a stubbed response) 400 `VALIDATION_FAILED` with `[{"field": "payload.segments[1].type", "code": "INVALID_FORMAT"}]` in the first run, with `[{"field": "payload.segments[0].text", "code": "UNKNOWN_FIELD"}]` in the second, and with `[{"field": "payload.segments[9].options[0]", "code": "REQUIRED"}]` (a segment index the sent payload does not have) in the third (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** in every run the Editor shows no message for the key, the text area is not marked, and the footer banner "Some of the entered values are not valid." is shown with focus on "Save", as web-content-items R7-S13 says

#### Scenario: web-item-dropdown/R2-S10 Twenty-five faulty gaps keep the footer reachable
- **GIVEN** a dropdown item with unsaved changes whose text is 25 gaps `[a*]` one after the other, at 1280 CSS px and at 360 CSS px, against the real backend (the check stops the Save, so no request is made)
- **WHEN** the teacher presses "Save"
- **THEN** the list shows 25 messages "Gap 1 “[a*]” has fewer than 2 options. ..." to "Gap 25 “[a*]” has fewer than 2 options. ...", the footer banner is added (25 keys), focus is on the text area, and no request is sent
- **AND** the page has no horizontal scroll at 360 CSS px, and "Save" and the banner stay reachable: the sticky footer keeps its place and the focused text area is not hidden under it or under the tab bar

#### Scenario: web-item-dropdown/R2-S11 An item stored with an edge space or a no-break space saves unchanged until its text is edited
- **GIVEN** two dropdown items stored through the real API (`POST` of the options `["go", " go"]` with `correct` 0 between the texts "Say " and " now.", and of the options `["\u00A0", "go"]` with `correct` 1 in the same place; item-dropdown stores options raw and accepts both), each opened in the editor at 1280 CSS px (`desktop-chromium`), and the same two payloads served by a stubbed `GET` in a component test, UI language `en`
- **WHEN** the teacher changes only the Title and presses "Save", and in a further run types a character in the text area, deletes it again and presses "Save"
- **THEN** in the first runs the check finds nothing, since it validates the payload Save would send and an untouched item's payload is its stored one: one `PATCH` is sent with the stored `payload` unchanged, `" go"` and U+00A0 included, the answer is 200 and the note reads "Saved"
- **AND** in the further runs the first change made the payload what the text parses to, with the options trimmed at the edges, so the check applies: the first item gives `payload.segments[1].options[1]` `["INVALID_FORMAT"]` and the message "Gap 1 “[go*/go]” lists an option twice. List each option once.", the second gives `payload.segments[1].options[0]` `["REQUIRED"]` and the message "Gap 1 “[/go*]” has an empty option. Write the option or remove the extra slash.", no request is sent, and the teacher fixes the text to save

### Requirement: R3 The interactive view: one select for each gap

The `View` of `dropdown` SHALL show the projected text with a native `<select>` for each gap, named "Gap n": the first option is the selectable empty "Choose", the others are in the stored order. Without `onAnswer` it keeps its own state, with no request and no result. `project` drops `correct`, and no `correct` reaches the DOM. A select is at least `--answer-width` wide and, with its side margins, at most the line wide, so a long option never scrolls the page.

#### Scenario: web-item-dropdown/R3-S1 The view shows the text with a select for each gap
- **GIVEN** a dropdown content (a component test of the `View`) with the segments text "The cat ", gap "is", "was", "are", text " here and the ", gap "dog", "cat", text " there.", UI language `en`, in a second run the UI language `ru` with a Russian content and the content language `ru`, and in a third run (`en`) the text segment "Use <b>x</b>, **a**, $$a$$ and [l](u): " followed by a gap with the options `<i>a</i>`, `**b**`, `$$c$$` and `[d](u)`
- **WHEN** the `View` is shown with no `answer`, `onAnswer`, `disabled` or `errors` prop
- **THEN** the text is plain, in the reading size, with its spaces and line breaks kept (`white-space: pre-wrap`, wrapping anywhere), and two native selects, "Gap 1" and "Gap 2" (Russian «Пропуск 1»), stand inline in it, each with the content language as `lang`
- **AND** each select holds an empty first option "Choose" («Выберите», with the UI language as its `lang`) which is selected at the start, and then its options in the stored order ("is", "was", "are"; "dog", "cat"), not shuffled and not sorted, in every render; the value of an option is its 0-based index
- **AND** in the third run the text and the four options are shown literally as stored: the text node holds the characters `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)`, the select holds four options with those texts, and the markup has no `b`, `i`, `strong`, `a` or formula element made from them
- **AND** the selects carry no key handler of the page, and the empty option is a real option (not `disabled`, not `hidden`)

#### Scenario: web-item-dropdown/R3-S2 A pick stays local and the empty option takes it back
- **GIVEN** the `View` of R3-S1 in the preview box of a selected dropdown item
- **WHEN** the teacher picks "was" in "Gap 1", then "cat" in "Gap 2", then "Choose" in "Gap 1"
- **THEN** each select shows what was picked, and after the last pick "Gap 1" shows "Choose" and "Gap 2" "cat"
- **AND** no request is sent, no result or mark is shown, there is no check button, the note and the draft do not change, and Enter in a select does nothing of the page's (no dialog, no request, no submit; the browser may still open its own list)

#### Scenario: web-item-dropdown/R3-S3 `project` drops the correct mark and the DOM has no trace of it
- **GIVEN** the `dropdown` entry (a unit test) and the payload `{"segments": [{"type": "text", "text": "The cat "}, {"type": "gap", "options": ["is", "was", "are"], "correct": 1}, {"type": "text", "text": " here."}]}`, and the payloads `null`, `{"segments": "x"}`, and segments holding a `null` and a segment of an unknown type
- **WHEN** `project` is called with each, and the `View` is rendered over the first result
- **THEN** the first result is `{"segments": [{"type": "text", "text": "The cat "}, {"type": "gap", "options": ["is", "was", "are"]}, {"type": "text", "text": " here."}]}`, its JSON holds no key `correct` (the mirror of item-dropdown/R1-S8 and R1-S9), and the other payloads do not throw
- **AND** the markup of the `View` holds no `correct`, no star, no `selected` or `data-*` attribute that tells which option is right: the options differ only in their text and index value, and the empty option is the one selected at the start

#### Scenario: web-item-dropdown/R3-S4 A long option does not widen the page, in English and Russian, at 360 px
- **GIVEN** a dropdown item in the preview whose gap holds the options "no" and one of 100 letters "a" picked, in a second run a Russian option of 100 letters «я» picked, at 360 CSS px and at 1100 CSS px, and in a third run 25 gaps and a text segment of 500 letters with no space at 360 CSS px (a browser test)
- **WHEN** the preview is shown, the long option is picked, and the teacher focuses the last select
- **THEN** the select is at least `--answer-width` wide, with its two `--space-inline` side margins at most as wide as its line (the box's width at 360 CSS px), at least `--control-height` high, and shows the long option on one line cut with an ellipsis (`text-overflow: ellipsis`), and the page has no horizontal scroll
- **AND** the select keeps its width when another option is picked (its width is that of its widest option), the long word of the third run wraps (`overflow-wrap: anywhere`), the selects wrap with the text, and the focused select is not hidden by the sticky footer or the tab bar (WCAG 2.4.11)
- **AND** "Choose" and the other short options are shown whole in a select with short options (a select with only short options is as wide as its widest option, and no wider than the line)

#### Scenario: web-item-dropdown/R3-S5 The select has the look of the other fields
- **GIVEN** the preview of R3-S1 at 1280 CSS px (a browser test with computed styles)
- **WHEN** a select is measured, and then hovered with a pointer and focused with the keyboard
- **THEN** it has `--control-height` as its minimum height, a `--border-width` border in `--color-control-border`, the corner radius `--radius`, an explicit `--color-surface` background and `--color-text` text colour in the `--text-reading` size, the native arrow hidden (`appearance: none`) and the app's own chevron icon inset from the right edge by `--border-width` plus `--space-group`, and a margin of `--space-inline` beside the words
- **AND** under a pointer the border is `--color-text-muted` (only under `@media (hover: hover)`), and the keyboard focus shows the global focus ring

#### Scenario: web-item-dropdown/R3-S6 Keyboard order and the accessible name
- **GIVEN** the item of R3-S1 in the editor at 80rem and wider, and in a second run at 360 CSS px
- **WHEN** the teacher tabs from the Title field
- **THEN** the order is the Title field, the text area, "Save", "Discard" when enabled, then "Gap 1" and "Gap 2" of the preview in the order of the text
- **AND** arrows, Home, End and typing a letter change the native select as the browser does it, with no key handler of the page, and Escape and Enter in a select do nothing of the page's: no dialog, no request, no submit of the editor form, since the preview is outside it (the browser may open or close its own list on Enter, Space or Escape)

### Requirement: R4 The preview, the lesson preview, the student page and the outline row

The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, a pick is lost on Discard, on "Load saved version" and on another item. Until the answer issue (#531) a student sees the same `View`, live and with no "Send" button (web-student-content R3-S3). `outlineText` SHALL return the first non-blank line of the text with each gap written as `___`, which the row shows wrapped and never clamped.

#### Scenario: web-item-dropdown/R4-S1 The preview follows the typed text and keeps the picks by gap index
- **GIVEN** a selected dropdown item with the text `The cat [is*/was/are] here and the [dog*/cat].`, in the editor at 80rem and wider (a component test, the preview delay passed), with "was" picked in the first preview select
- **WHEN** the teacher adds a gap at the end of the markup, and in a second run adds a gap before the first one, and in a third run changes the first gap to `[is*/was]` after picking "are"
- **THEN** after the preview delay the preview shows three selects "Gap 1", "Gap 2" and "Gap 3"; in the first run "was" stays in "Gap 1"
- **AND** in the second run the pick stays with its select's index, so it shows in the new "Gap 1" if that gap has an option at that index and as "Choose" if it has not; in the third run "Gap 1" shows "Choose", not the option now at another place (a pick whose index no option has counts as no pick)
- **AND** in further runs the picks are cleared by a confirmed "Discard changes", by "Load saved version" (R8-S17) and by opening another item, including another dropdown item, whose selects show "Choose": the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-dropdown/R4-S2 The preview of an empty or gap-less text
- **GIVEN** a selected dropdown item whose payload is `{"segments": []}` (the text cleared by the teacher), and in a second run the text "Only text" with no gap
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box, and the second run shows the text with no select
- **AND** the preview of a draft shows the muted line of R15-S2 and no box, whatever is typed

#### Scenario: web-item-dropdown/R4-S3 `outlineText` writes each gap as ___ and gives the first non-blank line
- **GIVEN** the `dropdown` entry (a unit test), and the payloads: text "\n\nThe cat ", gap "is", "was" with `correct` 0, text " here.\nSecond line"; gap "a", "b" and gap "c", "d"; text "Hello"; `{"segments": []}`; `null`; `{"segments": "x"}`; `{"segments": [null, {"type": "text", "text": "Hi"}]}`; and a Russian payload text «Кошка », gap «спит», «спят», text « дома.»
- **WHEN** `outlineText` is called with each
- **THEN** the results are "The cat ___ here.", "______", "Hello", "", "", "", "Hi" (a null segment is skipped), and «Кошка ___ дома.»
- **AND** the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-dropdown/R4-S4 The row shows the icon, the short name and the text, wrapped
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a dropdown item "The cat ___ here and the ___ there, and then they all went home together, even on holidays.", at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the dropdown item «Кошка ___ дома, а собака ___ во дворе каждый день недели, даже в праздники.»
- **WHEN** the teacher opens the lesson page, and chooses the dropdown row
- **THEN** the row has the muted icon `tPick` and the short name "List" (Russian «Выбор») in the type column, which fits `--type-label-width` (3rem; 5.5rem in Russian) without breaking the word, and the text wrapped on as many lines as it needs, never clamped
- **AND** the accessible name of the row is "List, The cat ___ here and the ___ there, and then they all went home together, even on holidays." and the selected row is marked as the other rows are, the editor heading of the item is "List choice" («Выбор из списка»), and the page has no horizontal scroll at 360 CSS px

#### Scenario: web-item-dropdown/R4-S5 The lesson preview page shows the selects and sends nothing
- **GIVEN** a lesson with a dropdown item of two gaps, a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher picks an option in each select
- **THEN** the item shows its text with the selects "Gap 1" and "Gap 2" in the reading column, each holding "Choose" at the start and then the picked option, and no heading when the item has no title
- **AND** no request is sent for the picks, nothing is announced, there is no form and no button of the item, and the DOM holds no `correct` of any gap

#### Scenario: web-item-dropdown/R4-S6 Until #531 a student sees the live selects and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a dropdown item (its `content` the student's shape `{"segments": [... {"type": "gap", "options": [...]}]}`, with no `correct`), a theory item and an item of an unregistered type, in a component test over a stubbed lesson, in `en` and in `ru`
- **WHEN** the page is shown and the student picks an option in a select
- **THEN** the dropdown item shows its text with the selects "Gap n" and no "Send" button, since its entry has no `AnswerResult` (web-student-content R3-S3), the pick stays in the select, and no request is sent for it
- **AND** this is the state the issue accepts until #531 adds the answer frame, the controlled mode and `AnswerResult` (R5 and R6 of this capability); the unregistered item keeps its muted line and the theory item is shown as usual
