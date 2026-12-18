## MODIFIED Requirements

### Requirement: R1 A teacher adds and edits a sort item, and the student view does not show which word is in which column
The type `sort` SHALL have the payload `{columns: [{title, words: [...]}]}`, as items R1 and R4, stored as sent. `studentView` SHALL return `{"titles": [...], "words": [...]}`: `titles` in stored order, `words` all words sorted by `String.compareTo`, then `Collections.shuffle(list, new Random(seed))`, seed = `String.join("\u0000", sorted words).hashCode()`. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S10).

#### Scenario: item-sort/R1-S1 Add an English sort item, it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `sort` with the payload `{"columns": [{"title": "Animals", "words": ["cat", "dog", "horse"]}, {"title": "Fruits", "words": ["apple", "pear", "plum"]}]}` and then lists the items of the part
- **THEN** the add response is 201 with the type `sort`, `position` 1, `version` 1 and exactly the payload that was sent (the columns and the words in the same order), no column has a property it was not sent with, and the stored payload and the listed payload equal the sent one

#### Scenario: item-sort/R1-S2 Add a Russian sort item, Cyrillic is kept exactly, "ё" and "е" stay distinct
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `sort` with the payload `{"columns": [{"title": "Деревья", "words": ["ёлка", "дуб"]}, {"title": "Хвоя", "words": ["елка", "Ёж", "Еж"]}]}`
- **THEN** the response is 201 and the payload equals the sent one character by character (the words "ёлка" and "елка", "Ёж" and "Еж" as distinct values in this order), and the stored payload has the same columns

#### Scenario: item-sort/R1-S3 Edit a sort item: the payload is replaced
- **GIVEN** a logged-in teacher A with an item of the type `sort` with the columns `[{"title": "Cats", "words": ["cat"]}, {"title": "Dogs", "words": ["dog"]}]` and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"columns": [{"title": "Pets", "words": ["dog", "cat"]}, {"title": "Wild", "words": ["wolf", "fox"]}, {"title": "Birds", "words": ["owl"]}]}`
- **THEN** the response is 200 with the type `sort`, the new payload exactly as sent (replaced, not merged), `version` 2 and the same `position`, and the stored payload has the new three columns

#### Scenario: item-sort/R1-S4 Values are stored raw, with no trim, case change or normalisation
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds an item of the type `sort` with the columns `{" Verbs ", [" Go ", "GO", "go"]}` and `{"Accents", ["é", "é"]}` (written as {title, words}; the first "é" is U+00E9, the second is "e" followed by U+0301, the same letter decomposed)
- **THEN** the response is 201 and the titles and the five words are exactly these strings in this order (the spaces kept, "GO" and "go" both kept, the composed and the decomposed "é" both kept as different values), and the stored payload has the same columns

#### Scenario: item-sort/R1-S5 Editing a sort item follows the sort rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `sort` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payloads `{"columns": [{"title": "A", "words": ["a"]}]}` and `{"columns": [{"title": "A", "words": ["a"]}, {"title": "B", "words": ["a"]}]}`
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.columns", code: "TOO_SHORT"}]` and `[{field: "payload.columns[1].words[0]", code: "INVALID_FORMAT"}]`, and the item keeps its payload and `version` 1

#### Scenario: item-sort/R1-S6 Another teacher cannot add or edit a sort item
- **GIVEN** a logged-in teacher B, and teacher A with a part and a sort item in it
- **WHEN** teacher B adds a sort item to teacher A's part and edits teacher A's item with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged

#### Scenario: item-sort/R1-S7 The student view lists the titles in order and the words in the seeded shuffled order
- **GIVEN** the `sort` type and a payload with the columns `[{"title": "Animals", "words": ["cat", "dog", "horse"]}, {"title": "Fruits", "words": ["apple", "pear", "plum"]}]` (unit level)
- **WHEN** `studentView` is called with the payload
- **THEN** the result has exactly the properties `titles` and `words`, in this order, with `titles` equal to `["Animals", "Fruits"]` and `words` equal to `["cat", "horse", "apple", "pear", "dog", "plum"]` (the words sorted by `String.compareTo` are `["apple", "cat", "dog", "horse", "pear", "plum"]`; then shuffled with the seed `-340958345`, the hash of the sorted words joined with U+0000; a sort-only implementation fails), there is no column of a word and no other property

#### Scenario: item-sort/R1-S8 The shuffled order is the same on every call, in Russian too, and does not depend on which column holds which word
- **GIVEN** the `sort` type and a payload with the columns `[{"title": "Мужской род", "words": ["стол", "дом"]}, {"title": "Женский род", "words": ["книга", "лампа"]}, {"title": "Средний род", "words": ["окно", "море"]}]` (unit level)
- **WHEN** `studentView` is called three times with the same payload, once with a payload where only the order of the columns differs (`Женский род`, `Средний род`, `Мужской род`), and once with the English payload of R1-S7 where the words `cat` and `apple` swap columns (`Animals` has `apple`, `dog`, `horse`; `Fruits` has `cat`, `pear`, `plum`)
- **THEN** the three results are equal, each with `titles` equal to `["Мужской род", "Женский род", "Средний род"]` and `words` equal to `["стол", "лампа", "море", "книга", "дом", "окно"]` (the sorted words `["дом", "книга", "лампа", "море", "окно", "стол"]` shuffled with the seed `1038494108`), the payload with the reordered columns gives `titles` equal to `["Женский род", "Средний род", "Мужской род"]` and the same `words` in the same order (the `words` order does not depend on the order of the columns, while `titles` follow the stored column order), and the English payload with `cat` and `apple` swapped gives its own `titles` unchanged and the same `words` as R1-S7, `["cat", "horse", "apple", "pear", "dog", "plum"]`

#### Scenario: item-sort/R1-S9 The serialised student view has no column of a word, in English and Russian
- **GIVEN** the `sort` type and two payloads: an English one with the columns `{"Animals", ["cat", "dog"]}` and `{"Fruits", ["apple", "pear"]}` and a Russian one with the columns `{"Глаголы", ["бежать", "читать"]}` and `{"Существительные", ["ёжик", "мышь"]}` (unit level)
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the JSON of each view is an object with exactly the properties `titles` and `words`, both arrays of strings, `titles` with the 2 titles and `words` with the 4 words, and it contains no property name `columns`, no nested array, no index and no other property, and every title and every word appears exactly once as an array element

#### Scenario: item-sort/R1-S10 The student view of corrupt data fails without echoing the stored values
- **GIVEN** the `sort` type and corrupt payloads built in the test: a `null` payload (a stored JSON `null`), `columns` `null`, a `null` column, a column with a `null` title, a column with `words` `null` and a column with a `null` word, each (except the first two) next to a valid column with the title "secret-title" and the word "secret-word" (unit level)
- **WHEN** `studentView` is called with each payload
- **THEN** each of the six calls throws `IllegalStateException`, and no message contains "secret-title", "secret-word" or any stored value
