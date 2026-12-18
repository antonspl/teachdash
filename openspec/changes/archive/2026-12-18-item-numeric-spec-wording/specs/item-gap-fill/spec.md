## MODIFIED Requirements

### Requirement: R1 A teacher adds and edits a gap-fill item, and the student view hides the answers
The type `gap-fill` SHALL have the payload `{segments}` of `{type: "text", text}` and `{type: "gap", answers: [string]}`, added and edited as items R1 and R4; a gap is its 0-based position among the gaps; text and answers are stored as sent. `studentView` SHALL return `{"segments": [...]}` as an allowlist: texts with `text`, gaps as `{type: "gap"}` only. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S10).

#### Scenario: item-gap-fill/R1-S1 Add an English gap-fill item, it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `gap-fill` with the payload `{"segments": [{"type": "text", "text": "I "}, {"type": "gap", "answers": ["go", "walk"]}, {"type": "text", "text": " to school every day."}]}` and then lists the items of the part
- **THEN** the add response is 201 with the type `gap-fill`, `position` 1, `version` 1 and exactly the payload that was sent (the segments in the same order, `go` before `walk`), no segment has a property it was not sent with (no `null` field), and the stored payload and the listed payload equal the sent one

#### Scenario: item-gap-fill/R1-S2 Add a Russian gap-fill item, Cyrillic is kept exactly, "ё" and "е" stay distinct
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `gap-fill` with the payload `{"segments": [{"type": "text", "text": "  Вставьте слово: «Ёж» и "}, {"type": "gap", "answers": ["ёлка", "елка", "Ёлка"]}, {"type": "text", "text": ".  "}]}`
- **THEN** the response is 201 and the payload equals the sent one character by character (the leading and trailing spaces of the text segments, the guillemets and the three answers "ёлка", "елка" and "Ёлка" as three distinct answers in this order), and the stored payload has the same segments

#### Scenario: item-gap-fill/R1-S3 Answers are stored raw, with no trim, case change or normalisation
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds an item of the type `gap-fill` with one gap whose answers are `" go "`, `"GO"`, `"go"`, `"é"` (U+00E9) and `"é"` written as "e" followed by U+0301 (the same letter, decomposed)
- **THEN** the response is 201 and the answers are exactly these five strings in this order (the spaces kept, "GO" and "go" both kept, the composed and the decomposed "é" both kept as different strings), and the stored payload has the same five answers

#### Scenario: item-gap-fill/R1-S4 A gap may be first, last, next to another gap or the only segment
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `gap-fill` with the segments `[gap, text, gap]`, `[gap, gap, text]` (two adjacent gaps), `[text, gap, gap]` and `[gap]`
- **THEN** all four responses are 201 with the segments exactly as sent, in the positions 1 to 4

#### Scenario: item-gap-fill/R1-S5 Edit a gap-fill item: the payload is replaced, the gaps are numbered anew
- **GIVEN** a logged-in teacher A with an item of the type `gap-fill` with the segments `[text "She ", gap ["is"], text " a teacher and he ", gap ["is"], text " a doctor."]` and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"segments": [gap ["She"], text " is a teacher and he ", gap ["is", "'s"], text " a doctor."]}` (the first gap is now a different one, and one gap has two answers)
- **THEN** the response is 200 with the type `gap-fill`, the new payload exactly as sent (replaced, not merged), `version` 2 and the same `position`, and the stored payload has the new segments, so the gap at index 1 now has the answers "is" and "'s"

#### Scenario: item-gap-fill/R1-S6 Editing a gap-fill item follows the gap-fill rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `gap-fill` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payloads `{"segments": [{"type": "text", "text": "No gap here."}]}` and `{"segments": [{"type": "gap", "answers": []}]}`
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.segments", code: "REQUIRED"}]` and `[{field: "payload.segments[0].answers", code: "REQUIRED"}]`, and the item keeps its payload and `version` 1

#### Scenario: item-gap-fill/R1-S7 Another teacher cannot add or edit a gap-fill item
- **GIVEN** a logged-in teacher B, and teacher A with a part and a gap-fill item in it
- **WHEN** teacher B adds a gap-fill item to teacher A's part and edits teacher A's item with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged

#### Scenario: item-gap-fill/R1-S8 The student view keeps the text and shows each gap as a bare gap
- **GIVEN** the `gap-fill` type and a payload with the segments `[text "I ", gap ["go", "walk"], text " to school.", gap ["x"]]` (unit level)
- **WHEN** `studentView` is called with the payload
- **THEN** the result is `{"segments": [...]}` with exactly the property `segments` and four segments in the same order: `{type: "text", text: "I "}`, `{type: "gap"}`, `{type: "text", text: " to school."}` and `{type: "gap"}`, a gap has no other property (no answers, no count, no length, no index), and the two gaps with different answer lists give identical views

#### Scenario: item-gap-fill/R1-S9 The serialised student view contains no accepted answer, in English and Russian
- **GIVEN** the `gap-fill` type and two payloads: an English one with the gaps `["goes", "walks"]` and `["brings"]`, and a Russian one with the gaps `["Ёжик", "ёжик", "ежик"]` and `["мышь"]`, each with text segments that do not contain any answer
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the JSON of each view is an object with the property `segments`, and it contains no accepted answer string as a substring, nor the property name `answers`, and every text segment appears exactly

#### Scenario: item-gap-fill/R1-S10 The student view of corrupt data throws without echoing stored values
- **GIVEN** the `gap-fill` type and payload records built directly (not validated, unit level): (a) a `null` payload (a stored JSON `null`); (b) `segments` `null`; (c) a `null` segment; (d) a segment of the unknown type "secret-type"; (e) a text segment with a `null` `text`; (f) an empty `segments` list
- **WHEN** `studentView` is called with each payload
- **THEN** each call throws `IllegalStateException` with a fixed message (not a `NullPointerException`) and returns no view, the messages of (c), (d), (e) and (f) are identical, and no message contains "secret-type" or any other stored value
