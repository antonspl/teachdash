## MODIFIED Requirements

### Requirement: R1 A teacher adds and edits a numeric item, and the student view hides the number and the tolerance
The type `numeric` SHALL have the payload `{questions: [{text, answer, tolerance, unit?}]}`, added and edited as items R1 and R4. Stored as sent, numbers with "." in every course language. `studentView` SHALL return `{"questions": [{"text", "unit"?}]}` in stored order, no `unit` key when absent, no `answer` or `tolerance`; a `null` payload, question list, question or text throws `IllegalStateException`, no stored value in its message (R1-S9). No student endpoint yet (#125): unit scenarios only.

#### Scenario: item-numeric/R1-S1 Add an English numeric item, it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "Physics B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `numeric` with the payload `{"questions": [{"text": "A train covers 120 km in 2 hours. How fast is it?", "answer": "60", "tolerance": "0.5", "unit": "km/h"}, {"text": "What is 1/4 as a decimal?", "answer": "0.25", "tolerance": "0"}]}` and then lists the items of the part
- **THEN** the add response is 201 with the type `numeric`, `position` 1, `version` 1 and exactly the payload that was sent (the questions in the same order, the numbers as strings, the second question with no `unit` property and no `null` field), and the stored payload and the listed payload equal the sent one

#### Scenario: item-numeric/R1-S2 Add a Russian numeric item, Cyrillic, spaces and number text are kept exactly
- **GIVEN** a logged-in teacher A with the course "Физика 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `numeric` with the payload `{"questions": [{"text": "  Масса тела?  ", "answer": "-0", "tolerance": "0.10", "unit": "кг"}, {"text": "Скорость автобуса?", "answer": "0012.50", "tolerance": "007", "unit": "км/ч"}]}`
- **THEN** the response is 201 and the payload equals the sent one character by character (the spaces around the first text, "-0", "0.10", "0012.50" and "007" not normalised, the decimal point "." kept in a `ru` course), and the stored payload has the same content

#### Scenario: item-numeric/R1-S3 Edit a numeric item: the payload is replaced
- **GIVEN** a logged-in teacher A with an item of the type `numeric` with the payload `{"questions": [{"text": "2 + 2?", "answer": "4", "tolerance": "0"}]}` and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"questions": [{"text": "Pi to two places?", "answer": "3.14", "tolerance": "0.01"}, {"text": "Вес яблока?", "answer": "150", "tolerance": "10", "unit": "г"}]}`
- **THEN** the response is 200 with the type `numeric`, the new payload exactly as sent (replaced, not merged, two questions), `version` 2 and the same `position`, and the stored payload has the two new questions

#### Scenario: item-numeric/R1-S4 Editing a numeric item follows the numeric rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `numeric` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payloads `{"questions": []}` and `{"questions": [{"text": "Q", "answer": "1", "tolerance": "-1"}]}`
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.questions", code: "REQUIRED"}]` and `[{field: "payload.questions[0].tolerance", code: "INVALID_FORMAT"}]`, and the item keeps its payload and `version` 1

#### Scenario: item-numeric/R1-S5 Another teacher cannot add or edit a numeric item
- **GIVEN** a logged-in teacher B, and teacher A with a part and a numeric item in it
- **WHEN** teacher B adds a numeric item to teacher A's part and edits teacher A's item, each with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged

#### Scenario: item-numeric/R1-S6 The student view has the text and the unit, never the number or the tolerance
- **GIVEN** the `numeric` type and a payload with three questions (unit level: there is no student endpoint yet): "Speed?" with the answer "60", the tolerance "0.5" and the unit "km/h"; "Масса?" with "75.5", "0" and the unit "кг"; "Count the sides." with "4", "0" and no unit
- **WHEN** `studentView` is called with the payload
- **THEN** the result is `{"questions": [...]}` with exactly the property `questions` and three entries in the same order, the first two with exactly the properties `text` and `unit` (in this order) holding the stored values, the third with exactly the property `text` (no `unit` key, not `null`), and no entry has `answer` or `tolerance`

#### Scenario: item-numeric/R1-S7 The questions keep their stored order
- **GIVEN** the `numeric` type and a payload with the questions "Q3", "Q1", "Q2" (not in alphabetical order) with any valid numbers
- **WHEN** `studentView` is called twice with the payload
- **THEN** both views are equal and their question texts are exactly `["Q3", "Q1", "Q2"]` (not sorted, not shuffled)

#### Scenario: item-numeric/R1-S8 The serialised student view contains no number or tolerance, in English and Russian
- **GIVEN** the `numeric` type and two payloads: an English one with the questions "Boiling point of water?" (answer "100", tolerance "0.125", unit "°C") and "Speed of sound?" (answer "343.5", tolerance "1.25"), and a Russian one with "Температура кипения воды?" (answer "100", tolerance "0.125", unit "°C") and "Сколько ног у паука?" (answer "8", tolerance "0"), with no question text or unit containing the digits of an answer or a tolerance
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the JSON of each view is an object with the property `questions`, each question has the key `text` and, only when it had a unit, the key `unit` after it, the JSON contains no `answer` or `tolerance` property name and none of the strings "100", "0.125", "343.5", "1.25" and "8" as values, and every text and unit appears exactly

#### Scenario: item-numeric/R1-S9 The student view of corrupt data throws
- **GIVEN** the `numeric` type and payload records built directly (not validated): (a) a `null` `questions` list; (b) a `null` question; (c) a question with a `null` `text`; (d) a `null` payload (a stored JSON `null`)
- **WHEN** `studentView` is called with each payload
- **THEN** each call throws `IllegalStateException` and returns no view, and no message contains a stored text, number or unit
