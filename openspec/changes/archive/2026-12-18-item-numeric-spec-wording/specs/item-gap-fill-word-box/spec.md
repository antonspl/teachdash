## MODIFIED Requirements

### Requirement: R1 A teacher adds and edits a word-box item, and the student view hides which word goes where
The type `gap-fill-word-box` SHALL have the payload `{segments, extraWords}` of `{type: "text", text}` and `{type: "gap", answer}`. `studentView` SHALL return `{"segments": [...], "wordBox": [...]}`: gaps as `{type: "gap"}`, `wordBox` the answers and extras, shuffled with seed `String.join("\u0000", sorted words).hashCode()`, never `answer` or `extraWords`. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S11).

#### Scenario: item-gap-fill-word-box/R1-S1 Add an English word-box item, it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `gap-fill-word-box` with the segments `[text "She ", gap "is", text " a teacher and they ", gap "are", text " doctors."]` (a gap is written `gap "answer"`) and `extraWords` `["was", "be"]`, and then lists the items of the part
- **THEN** the add response is 201 with the type `gap-fill-word-box`, `position` 1, `version` 1 and exactly the payload that was sent (the segments and the extra words in the same order), no segment has a property it was not sent with (no `null` field), and the stored payload and the listed payload equal the sent one

#### Scenario: item-gap-fill-word-box/R1-S2 Add a Russian item without extra words, Cyrillic is kept exactly, "ё" and "е" stay distinct
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `gap-fill-word-box` with the segments `[text "  Выберите слово: «Ёж» и ", gap "ёлка", text ".  "]` and no `extraWords`, then another with the same segments and `extraWords` `null`, and then another with `extraWords` `["елка", "Ёлка"]`
- **THEN** the three responses are 201 and each payload equals the sent one character by character (the leading and trailing spaces of the texts, the guillemets; "елка" and "Ёлка" accepted as extra words, since they differ from the answer "ёлка"), the first two payloads have no `extraWords` property at all (a `null` is dropped), and the stored payloads equal the responses

#### Scenario: item-gap-fill-word-box/R1-S3 Words are stored raw, and the same answer may fill two gaps
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds an item of the type `gap-fill-word-box` with the segments `[gap " go ", text " and ", gap " go ", text ", ", gap "GO"]` and `extraWords` `["go", "é", "é"]` (the last is "e" followed by U+0301, the decomposed letter)
- **THEN** the response is 201 and the answers are exactly `" go "`, `" go "` and `"GO"` (the spaces kept, the same answer in two gaps kept, "GO" and "go" different) and the extra words exactly `"go"`, the composed "é" and the decomposed "é" as three entries in this order, and the stored payload equals the response

#### Scenario: item-gap-fill-word-box/R1-S4 A gap may be first, last, next to another gap or the only segment, and a whitespace-only text may separate gaps
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `gap-fill-word-box` with the segments `[gap "a", text " b ", gap "c"]`, `[gap "a", gap "b", text "c"]` (two adjacent gaps), `[text "a", gap "b", gap "c"]`, `[gap "a"]`, `[text "I ", gap "go", text " ", gap "walk", text " to school."]` and `[gap "go", text "\n", gap "walk", text "  \n\t"]`, each without `extraWords`
- **THEN** all six responses are 201 with the segments exactly as sent (the whitespace-only texts kept), in the positions 1 to 6

#### Scenario: item-gap-fill-word-box/R1-S5 Edit a word-box item: the payload is replaced, the segments and the extra words together
- **GIVEN** a logged-in teacher A with an item of the type `gap-fill-word-box` with the segments `[text "She ", gap "is", text " a teacher."]`, `extraWords` `["are"]` and `version` 1
- **WHEN** teacher A edits it with `version` 1, the segments `[gap "She", text " ", gap "is", text " a teacher."]` and no `extraWords`
- **THEN** the response is 200 with the type `gap-fill-word-box`, the new payload exactly as sent (replaced, not merged, so there are no extra words any more), `version` 2 and the same `position`, and the stored payload has the new segments and no `extraWords`

#### Scenario: item-gap-fill-word-box/R1-S6 Editing a word-box item follows the word-box rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `gap-fill-word-box` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the segments `[text "No gap here."]`, and with the segments `[text "I ", gap "go"]` and `extraWords` `["go"]`
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.segments", code: "REQUIRED"}]` and `[{field: "payload.extraWords[0]", code: "INVALID_FORMAT"}]`, and the item keeps its payload and `version` 1

#### Scenario: item-gap-fill-word-box/R1-S7 Another teacher cannot add or edit a word-box item
- **GIVEN** a logged-in teacher B, and teacher A with a part and a word-box item in it
- **WHEN** teacher B adds a word-box item to teacher A's part and edits teacher A's item with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged

#### Scenario: item-gap-fill-word-box/R1-S8 The student view keeps the text, shows gaps without an answer and lists answers and extra words as one box
- **GIVEN** the `gap-fill-word-box` type and two payloads with the same segments `[text "I ", gap "go", text " to school and ", gap "ran", text " home, ", gap "go", text " again."]`, the first with `extraWords` `["went", "run"]` and the second with `extraWords` `["swam", "jump"]` (unit level)
- **WHEN** `studentView` is called with each payload
- **THEN** each result has exactly the properties `segments` and `wordBox`; `segments` has seven entries in the same order: `{type: "text", text: "I "}`, `{type: "gap"}` (no other property), `{type: "text", text: " to school and "}`, `{type: "gap"}`, `{type: "text", text: " home, "}`, `{type: "gap"}` and `{type: "text", text: " again."}`; the `segments` of the two views are equal; `wordBox` is a list of strings that holds exactly "go" twice, "ran" and the two extra words of that payload (five entries); the two `wordBox` lists have the same size, and no property of either view marks a word as extra

#### Scenario: item-gap-fill-word-box/R1-S9 The serialised student view has no `answer` and no `extraWords` key, in English and Russian
- **GIVEN** the `gap-fill-word-box` type and two payloads: an English one with the segments `[text "He ", gap "walks", text " and she ", gap "runs", text "."]` and `extraWords` `["swims"]`, and a Russian one with the segments `[text "Мой ", gap "Ёжик", text " любит ", gap "ежевику", text "."]` and `extraWords` `["ёжик", "ежик"]`, with no text containing the words "answer" or "extraWords"
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the JSON of each view is an object whose keys are exactly `segments` and `wordBox`, in this order, each gap is exactly `{"type":"gap"}`, it contains no `answer` and no `extraWords` property name, every text segment appears exactly with `type` before `text`, and `wordBox` holds exactly the answers and extra words of the payload (three entries for the English one, four for the Russian one, "Ёжик" and "ёжик" as different entries)

#### Scenario: item-gap-fill-word-box/R1-S10 The box order is the seeded shuffle of the sorted words and does not depend on the gap order
- **GIVEN** the `gap-fill-word-box` type, the payload `[text "A ", gap "c", text " B ", gap "a", text " C ", gap "b"]` with `extraWords` `["d", "e"]`, and a second payload with the same texts but the gaps reordered to the answers "b", "c", "a" and `extraWords` `["e", "d"]`
- **WHEN** `studentView` is called twice with the first payload and once with the second
- **THEN** the `wordBox` of all three views is exactly `["c", "e", "b", "d", "a"]` (the words sorted by `String.compareTo` give `["a", "b", "c", "d", "e"]`; `Collections.shuffle(list, new Random(seed))` with the seed `String.join("\u0000", sortedWords).hashCode()` gives this order, which differs from the sorted one)

#### Scenario: item-gap-fill-word-box/R1-S11 The student view of corrupt data throws
- **GIVEN** the `gap-fill-word-box` type and payload records built directly (not validated): (a) a segment of an unknown type `image`; (b) a text segment with a `null` `text`; (c) a `null` segment; (d) a gap segment with a `null` `answer`; (e) a valid gap with `extraWords` `["x", null]`; (f) `segments` `null`; (g) `segments` an empty list; (h) a `null` payload (a stored JSON `null`)
- **WHEN** `studentView` is called with each payload
- **THEN** each call throws `IllegalStateException` and returns no view, and the message of each is a fixed text that does not contain the stored value (for case (a), not the word `image`)
