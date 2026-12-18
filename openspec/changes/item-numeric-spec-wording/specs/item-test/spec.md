## MODIFIED Requirements

### Requirement: R3 The student view hides the correct options, and a question may have none
`studentView` SHALL return `{"questions": [{"text", "multiple", "options": [{"text"}]}]}` as an allowlist in key order, options in stored order, no `correct` key or index; `multiple` is the stored setting (false when absent), never from `correct`. A question with no correct option, or with `multiple` true and all options correct, SHALL be accepted. Corrupt data throws `IllegalStateException`, no stored value in its message (R3-S5).

#### Scenario: item-test/R3-S1 A question with no correct option and one with all options correct are accepted, `multiple` is kept only where sent
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds an item of the type `test` with the payload `{"questions": [{"text": "What do you think?", "options": [{"text": "Yes", "correct": false}, {"text": "No", "correct": false}]}, {"text": "Pick all.", "multiple": true, "options": [{"text": "A", "correct": true}, {"text": "B", "correct": true}, {"text": "C", "correct": true}]}, {"text": "Pick one.", "options": [{"text": "A", "correct": true}, {"text": "B", "correct": false}]}]}` and then edits it with `version` 1 so that the first question's option "Yes" is correct
- **THEN** the add response is 201 with the payload exactly as sent and the edit response is 200 with `version` 2 and the edited payload exactly as sent, and neither payload, stored or listed, has a `multiple` property in the first and the third question (only "Pick all." keeps `"multiple": true`)

#### Scenario: item-test/R3-S2 The student view shows `multiple` from the stored setting, not from the correct marks
- **GIVEN** the `test` type and a payload with five questions (unit level): "Q1" with the options "A" (correct), "B", "C" and no `multiple`; "Q2" with `"multiple": true` and "A" (correct), "B" (correct), "C"; "Q3" with `"multiple": true` and "A", "B" (both not correct); "Q4" with `"multiple": false` and "A" (correct), "B"; "Q5" with `"multiple": null` and "A" (correct), "B"
- **WHEN** `studentView` is called with the payload
- **THEN** the result is `{"questions": [...]}` with exactly the property `questions` and five entries in the same order, each with exactly the properties `text`, `multiple` and `options`, `multiple` is `false`, `true`, `true`, `false` and `false` (the stored setting, with absent and `null` as false, whatever the correct marks), each option has exactly the property `text`, and the options of each question have the stored texts in the stored order

#### Scenario: item-test/R3-S3 The options keep their stored order, "all of the above" stays last
- **GIVEN** the `test` type and the payload with one question "Which are fruits?" with `"multiple": true` and the options "apple" (correct), "pear" (correct), "bread", "all of the above" (in this order) and a second question with the options "c", "a", "b" (all different, "a" correct)
- **WHEN** `studentView` is called twice with the payload
- **THEN** both views are equal, the first question's option texts are exactly `["apple", "pear", "bread", "all of the above"]` and the second's are exactly `["c", "a", "b"]` (not sorted, not shuffled)

#### Scenario: item-test/R3-S4 The serialised student view contains no correct mark, in English and Russian
- **GIVEN** the `test` type and two payloads: an English one with the questions "Past of go?" (options "went" correct, "goed") and "Pick verbs." (with `"multiple": true`, options "run" correct, "walk" correct, "table"), and a Russian one with "Столица России?" (options "Москва" correct, "Ёж") and "Выберите глаголы." (with `"multiple": true`, options "бежать" correct, "идти" correct, "стол"), with no text containing the word "correct" or "multiple"
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the JSON of each view is an object with the property `questions`, each question has the keys `text`, `multiple`, `options` in this order, each option is exactly `{"text": ...}`, the JSON contains no `correct` property name, no `true` or `false` other than the values of `multiple`, and every text appears exactly

#### Scenario: item-test/R3-S5 The student view of corrupt data throws
- **GIVEN** the `test` type and payload records built directly (not validated): (a) a `null` question; (b) a question with a `null` `text`; (c) a question with `null` `options`; (d) a `null` option; (e) an option with a `null` `text`; (f) an option with a `null` `correct`; (g) a payload with a `null` `questions` list (`new TestPayload(null)`); (h) a `null` payload (a stored JSON `null`)
- **WHEN** `studentView` is called with each payload
- **THEN** each call throws `IllegalStateException` and returns no view, and no message contains a stored text

#### Scenario: item-test/R3-S6 The student view is the same whatever the answer key
- **GIVEN** the `test` type and three payloads (unit level) with the same question texts, options, order and `multiple`: the question "Which are right?" with `"multiple": true` and the options "A", "B", and the question "Pick one." with `"multiple": false` and the options "A", "B", "C"; and the answer keys: in the first payload "A" and "B" are correct in the first question and "A" in the second, in the second payload only "A" is correct in the first question and "B" in the second, in the third payload no option is correct in the first question and "C" is correct in the second
- **WHEN** `studentView` is called with each payload and each view is serialised to JSON with the application's JSON mapper
- **THEN** the three views are equal and the three JSON strings are identical, the first question has `multiple` `true` and the second `false` in all of them, and nothing in a view tells which option is correct, or how many
