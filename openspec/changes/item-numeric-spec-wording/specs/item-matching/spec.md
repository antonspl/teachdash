## MODIFIED Requirements

### Requirement: R1 A teacher adds and edits a matching item, and the student view hides the pairing
The type `matching` SHALL have the payload `{pairs: [{left, right}]}`, as items R1 and R4, stored as sent. `studentView` SHALL return `{"left": [...], "right": [...]}`: `left` in stored order, `right` the sorted rights shuffled with `new Random(seed)`, seed = `String.join("\u0000", sortedLefts + sortedRights).hashCode()` (independent of pairs); no pair index. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S11).

#### Scenario: item-matching/R1-S1 Add an English matching item, it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `matching` with the payload `{"pairs": [{"left": "apple", "right": "яблоко"}, {"left": "dog", "right": "собака"}, {"left": "house", "right": "дом"}]}` and then lists the items of the part
- **THEN** the add response is 201 with the type `matching`, `position` 1, `version` 1 and exactly the payload that was sent (the pairs in the same order), no pair has a property it was not sent with, and the stored payload and the listed payload equal the sent one

#### Scenario: item-matching/R1-S2 Add a Russian matching item, Cyrillic is kept exactly, "ё" and "е" stay distinct
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `matching` with the payload `{"pairs": [{"left": "Ёж", "right": "животное"}, {"left": "Еж", "right": "колючка"}, {"left": "ёлка", "right": "дерево"}, {"left": "елка", "right": "хвоя"}]}`
- **THEN** the response is 201 and the payload equals the sent one character by character (the four lefts "Ёж", "Еж", "ёлка" and "елка" as four distinct values in this order), and the stored payload has the same pairs

#### Scenario: item-matching/R1-S3 Values are stored raw, with no trim, case change or normalisation
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds an item of the type `matching` with the pairs `{" Go ", "идти"}`, `{"GO", "ехать"}`, `{"go", "ходить"}`, `{"é", "e1"}` (U+00E9) and `{"é", "e2"}` where the left is "e" followed by U+0301 (the same letter, decomposed)
- **THEN** the response is 201 and the five lefts are exactly these strings in this order (the spaces kept, "GO" and "go" both kept, the composed and the decomposed "é" both kept as different values), and the stored payload has the same five pairs

#### Scenario: item-matching/R1-S4 A left may equal a right, and a pair may have the same text on both sides
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `matching` with the pairs `[{"left": "go", "right": "went"}, {"left": "went", "right": "go"}]` and `[{"left": "no", "right": "no"}, {"left": "ok", "right": "ok"}]`
- **THEN** both responses are 201 with the pairs exactly as sent, in the positions 1 and 2

#### Scenario: item-matching/R1-S5 Edit a matching item: the payload is replaced
- **GIVEN** a logged-in teacher A with an item of the type `matching` with the pairs `[{"left": "cat", "right": "кошка"}, {"left": "dog", "right": "собака"}]` and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"pairs": [{"left": "dog", "right": "пёс"}, {"left": "bird", "right": "птица"}, {"left": "fish", "right": "рыба"}]}`
- **THEN** the response is 200 with the type `matching`, the new payload exactly as sent (replaced, not merged), `version` 2 and the same `position`, and the stored payload has the new three pairs

#### Scenario: item-matching/R1-S6 Editing a matching item follows the matching rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `matching` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payloads `{"pairs": [{"left": "cat", "right": "кошка"}]}` and `{"pairs": [{"left": "cat", "right": "кошка"}, {"left": "cat", "right": "кот"}]}`
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.pairs", code: "TOO_SHORT"}]` and `[{field: "payload.pairs[1].left", code: "INVALID_FORMAT"}]`, and the item keeps its payload and `version` 1

#### Scenario: item-matching/R1-S7 Another teacher cannot add or edit a matching item
- **GIVEN** a logged-in teacher B, and teacher A with a part and a matching item in it
- **WHEN** teacher B adds a matching item to teacher A's part and edits teacher A's item with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged

#### Scenario: item-matching/R1-S8 The student view lists the lefts in order and the rights in the seeded shuffled order
- **GIVEN** the `matching` type and a payload with the pairs `[{"left": "apple", "right": "яблоко"}, {"left": "dog", "right": "собака"}, {"left": "house", "right": "дом"}, {"left": "tree", "right": "дерево"}]` (unit level)
- **WHEN** `studentView` is called with the payload
- **THEN** the result has exactly the properties `left` and `right`, in this order, with `left` equal to `["apple", "dog", "house", "tree"]` and `right` equal to `["собака", "яблоко", "дом", "дерево"]` (the rights sorted by `String.compareTo` are `["дерево", "дом", "собака", "яблоко"]`; then shuffled with the seed `783176451`, computed from the sorted lefts `apple`, `dog`, `house`, `tree` and the sorted rights; a sort-only implementation fails), there is no pair index and no other property

#### Scenario: item-matching/R1-S9 The shuffled order is the same on every call and does not depend on the pairing, in Russian too
- **GIVEN** the `matching` type and a payload with the pairs `[{"left": "Москва", "right": "Russia"}, {"left": "Париж", "right": "France"}, {"left": "Лондон", "right": "England"}, {"left": "Берлин", "right": "Germany"}]` (unit level)
- **WHEN** `studentView` is called three times with the same payload, once with a payload with the same pairs in the reverse order (`Берлин`, `Лондон`, `Париж`, `Москва` with `Germany`, `England`, `France`, `Russia`), and once with a payload with the lefts in the original order and the same four rights assigned differently (`Москва` with `Germany`, `Париж` with `France`, `Лондон` with `Russia`, `Берлин` with `England`)
- **THEN** the three results are equal, each with `left` equal to `["Москва", "Париж", "Лондон", "Берлин"]` and `right` equal to `["Germany", "France", "Russia", "England"]` (the sorted rights `["England", "France", "Germany", "Russia"]` shuffled with the seed `525389863`, computed from the sorted lefts `Берлин`, `Лондон`, `Москва`, `Париж` and the sorted rights), and the payload with the same pairs in the reverse order gives `left` equal to `["Берлин", "Лондон", "Париж", "Москва"]` and `right` equal to `["Germany", "France", "Russia", "England"]`, exactly the same right order as the original, and the payload with the different assignment gives `left` and `right` equal to the original's (the view does not depend on the pairing)

#### Scenario: item-matching/R1-S10 The serialised student view has no pairing, in English and Russian
- **GIVEN** the `matching` type and two payloads: an English one with the pairs `{"cat", "кошка"}`, `{"dog", "собака"}` and a Russian one with the pairs `{"Ёжик", "hedgehog"}`, `{"мышь", "mouse"}` (unit level)
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the JSON of each view is an object with exactly the properties `left` and `right`, each an array of the same length as the number of pairs, and it contains no property name `pairs`, no index and no other property, and every left and every right appears exactly once as an array element

#### Scenario: item-matching/R1-S11 The student view of corrupt data fails without echoing the stored values
- **GIVEN** the `matching` type and corrupt payloads built in the test: a `null` payload (a stored JSON `null`), `pairs` `null`, a `null` pair, a pair with a `null` left and a pair with a `null` right, each (except the first two) next to a valid pair with the text "secret-pair"; the surviving right of the pair with the `null` left is "secret-right" and the surviving left of the pair with the `null` right is "secret-left" (unit level)
- **WHEN** `studentView` is called with each payload
- **THEN** each of the five calls throws `IllegalStateException`, and no message contains "secret-pair", "secret-right", "secret-left" or any other stored value
