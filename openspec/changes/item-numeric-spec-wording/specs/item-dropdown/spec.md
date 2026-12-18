## MODIFIED Requirements

### Requirement: R1 A teacher adds and edits a dropdown item, and the student view hides the correct mark
The type `dropdown` SHALL have the payload `{segments}` of `{type: "text", text}` and `{type: "gap", options: [string], correct: int}` (0-based index), added with items R1 and edited with items R4, stored as sent. `studentView` SHALL return `{"segments": [...]}` as an allowlist: gaps as `{type: "gap", options}`, never `correct`. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S10).

#### Scenario: item-dropdown/R1-S1 Add an English dropdown item, it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `dropdown` with the segments `[text "She ", gap ["is", "was", "are"] -> 1, text " a teacher yesterday."]` (a gap is written `gap [options] -> correct`) and then lists the items of the part
- **THEN** the add response is 201 with the type `dropdown`, `position` 1, `version` 1 and exactly the payload that was sent (the options in the same order, `correct` 1), no segment has a property it was not sent with (no `null` field), and the stored payload and the listed payload equal the sent one

#### Scenario: item-dropdown/R1-S2 Add a Russian dropdown item, Cyrillic is kept exactly, "ё" and "е" stay distinct
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `dropdown` with the segments `[text "  Выберите слово: «Ёж» и ", gap ["ёлка", "елка", "Ёлка"] -> 2, text ".  "]`
- **THEN** the response is 201 and the payload equals the sent one character by character (the leading and trailing spaces of the texts, the guillemets, the three options "ёлка", "елка" and "Ёлка" as three distinct options in this order, `correct` 2), and the stored payload has the same segments

#### Scenario: item-dropdown/R1-S3 Options are stored raw, with no trim, case change or normalisation
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds an item of the type `dropdown` with one gap whose options are `" go "`, `"GO"`, `"go"`, `"é"` (U+00E9) and `"é"` written as "e" followed by U+0301 (the same letter, decomposed), with `correct` 2
- **THEN** the response is 201 and the options are exactly these five strings in this order (the spaces kept, "GO" and "go" both kept, the composed and the decomposed "é" both kept as different strings) with `correct` 2, and the stored payload has the same five options and `correct`

#### Scenario: item-dropdown/R1-S4 A gap may be first, last, next to another gap or the only segment
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `dropdown` with the segments `[gap, text, gap]`, `[gap, gap, text]` (two adjacent gaps), `[text, gap, gap]` and `[gap]`, each gap with two options
- **THEN** all four responses are 201 with the segments exactly as sent, in the positions 1 to 4

#### Scenario: item-dropdown/R1-S5 Edit a dropdown item: the payload is replaced, the options and the correct index are replaced together
- **GIVEN** a logged-in teacher A with an item of the type `dropdown` with the segments `[text "She ", gap ["is", "are"] -> 0, text " a teacher and he ", gap ["is", "are"] -> 0, text " a doctor."]` and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the segments `[gap ["She", "He"] -> 0, text " is a teacher and he ", gap ["is", "'s", "are"] -> 1, text " a doctor."]`
- **THEN** the response is 200 with the type `dropdown`, the new payload exactly as sent (replaced, not merged), `version` 2 and the same `position`, and the stored payload has the new segments, so the gap at index 1 now has three options and `correct` 1

#### Scenario: item-dropdown/R1-S6 Editing a dropdown item follows the dropdown rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `dropdown` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the segments `[text "No gap here."]` and `[gap ["a", "b"] -> 2]`
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.segments", code: "REQUIRED"}]` and `[{field: "payload.segments[0].correct", code: "INVALID_FORMAT"}]`, and the item keeps its payload and `version` 1

#### Scenario: item-dropdown/R1-S7 Another teacher cannot add or edit a dropdown item
- **GIVEN** a logged-in teacher B, and teacher A with a part and a dropdown item in it
- **WHEN** teacher B adds a dropdown item to teacher A's part and edits teacher A's item with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged

#### Scenario: item-dropdown/R1-S8 The student view keeps the text and shows each gap with its options and no correct mark
- **GIVEN** the `dropdown` type and a payload with the segments `[text "I ", gap ["go", "goes", "went"] -> 1, text " to school.", gap ["a", "b"] -> 0]` (unit level)
- **WHEN** `studentView` is called with the payload
- **THEN** the result is `{"segments": [...]}` with exactly the property `segments` and four segments in the same order: `{type: "text", text: "I "}`, `{type: "gap", options: ["go", "goes", "went"]}`, `{type: "text", text: " to school."}` and `{type: "gap", options: ["a", "b"]}`, a gap has no other property (no `correct`, no index), the options keep the stored order, and two payloads that differ only in `correct` give identical views

#### Scenario: item-dropdown/R1-S9 The serialised student view contains no `correct` key, in English and Russian
- **GIVEN** the `dropdown` type and two payloads: an English one with the gaps `["goes", "walks"] -> 1` and `["brings", "bring", "bringing"] -> 0`, and a Russian one with the gaps `["Ёжик", "ёжик", "ежик"] -> 2` and `["мышь", "мыши"] -> 0`, each with text segments that do not contain the word "correct"
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the JSON of each view is an object with the property `segments`, it contains no `correct` property name, each gap's `options` appear exactly and in stored order, and every text segment appears exactly

#### Scenario: item-dropdown/R1-S10 The student view throws IllegalStateException on corrupt stored data
- **GIVEN** the `dropdown` type and corrupt stored payloads (unit level; validation never lets them in): (a) `segments` null; (b) `segments` empty; (c) a null segment; (d) a segment of the type `image`; (e) a segment with a null `type`; (f) a text with a null `text`; (g) a gap with null `options`; (h) a gap with empty `options`; (i) a gap with one option; (j) a gap whose options contain a null; (k) a gap with a null `correct`; (l) a gap with `correct` -1; (m) a gap `["a", "b"]` with `correct` 2 (out of range); (n) a null payload (a stored JSON `null`)
- **WHEN** `studentView` is called with each payload
- **THEN** every call throws `IllegalStateException` (not a `NullPointerException`, not a partial view), and the message contains no stored text, option or type value
