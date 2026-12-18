## MODIFIED Requirements

### Requirement: R1 A teacher adds and edits a true / false item, and the student view hides the answers
The type `true-false` SHALL have the payload `{allowNotStated?, statements}` of `{text, answer}` with `answer` `true`, `false` or `not-stated`, as items R1 and R4, stored as sent (a null `allowNotStated` is dropped). `studentView` SHALL return `{"allowNotStated": boolean, "statements": [{"text"}]}` as an allowlist, in stored order, without `answer`. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S9).

#### Scenario: item-true-false/R1-S1 Add an English true / false item with "not stated", it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `true-false` with the payload `{"allowNotStated": true, "statements": [{"text": "London is the capital of France.", "answer": "false"}, {"text": "Water boils at 100 degrees Celsius at sea level.", "answer": "true"}, {"text": "The teacher has a brother.", "answer": "not-stated"}]}` and then lists the items of the part
- **THEN** the add response is 201 with the type `true-false`, `position` 1, `version` 1 and exactly the payload that was sent (the statements in the same order), no property it was not sent with (no `null` field), and the stored payload and the listed payload equal the sent one

#### Scenario: item-true-false/R1-S2 Add a Russian item without allowNotStated, Cyrillic text is kept exactly
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `true-false` with the payload `{"statements": [{"text": "  «Ёж» — это животное. ", "answer": "true"}, {"text": "Ёлка и елка — одно и то же слово.", "answer": "false"}]}`
- **THEN** the response is 201 and the payload equals the sent one character by character (the spaces of the first text and the guillemets kept, "Ёлка" and "елка" untouched) with no `allowNotStated` property, and the stored payload has the same statements and no `allowNotStated` key

#### Scenario: item-true-false/R1-S3 allowNotStated false is stored as sent, null is dropped
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `true-false` with the payloads `{"allowNotStated": false, "statements": [{"text": "A cat is an animal.", "answer": "true"}]}` and `{"allowNotStated": null, "statements": [{"text": "A cat is an animal.", "answer": "true"}]}`
- **THEN** both responses are 201 in the positions 1 and 2, the first payload has `"allowNotStated": false`, the second has no `allowNotStated` property (the null is dropped, not stored as `null`), and the stored payloads equal the response payloads

#### Scenario: item-true-false/R1-S4 Edit a true / false item: the payload is replaced, not merged
- **GIVEN** a logged-in teacher A with an item of the type `true-false` with the payload `{"allowNotStated": true, "statements": [{"text": "Sofia is in Bulgaria.", "answer": "true"}, {"text": "Sofia has a metro of ten lines.", "answer": "not-stated"}]}` and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"statements": [{"text": "Sofia has a metro of ten lines.", "answer": "false"}, {"text": "Sofia is in Bulgaria.", "answer": "true"}, {"text": "Sofia is a port.", "answer": "false"}]}`
- **THEN** the response is 200 with the type `true-false`, the new payload exactly as sent (the new order, three statements, no `allowNotStated` property), `version` 2 and the same `position`, and the stored payload equals it

#### Scenario: item-true-false/R1-S5 Editing follows the true-false rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `true-false` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payloads `{"statements": [{"text": "The sky is blue.", "answer": "not-stated"}]}` and `{"allowNotStated": true, "statements": []}`
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.statements[0].answer", code: "INVALID_FORMAT"}]` and `[{field: "payload.statements", code: "REQUIRED"}]`, and the item keeps its payload and `version` 1

#### Scenario: item-true-false/R1-S6 Another teacher cannot add or edit a true / false item
- **GIVEN** a logged-in teacher B, and teacher A with a part and a `true-false` item in it
- **WHEN** teacher B adds a `true-false` item to teacher A's part and edits teacher A's item with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged

#### Scenario: item-true-false/R1-S7 The student view keeps the texts in order and has no answer, allowNotStated is false when missing, and a bad answer does not matter
- **GIVEN** the `true-false` type and two payloads: `{"allowNotStated": true, "statements": [{"text": "Rome is in Italy.", "answer": "true"}, {"text": "Rome has a river called Seine.", "answer": "false"}, {"text": "The guide speaks Italian.", "answer": "not-stated"}]}` and `{"allowNotStated": null, "statements": [{"text": "Rome is in Italy.", "answer": "false"}]}` and a third `{"statements": [{"text": "Rome is in Italy.", "answer": null}, {"text": "Rome is big.", "answer": "garbage"}]}` (unit level)
- **WHEN** `studentView` is called with each payload, and with the second payload again with `"answer": "true"` and with `"answer": "false"`
- **THEN** the first result has exactly the properties `allowNotStated` (true) and `statements`, with three statements in the stored order, each with exactly the property `text` (no `answer`, no index); the second has `allowNotStated` false (the property exists) and one statement with only `text`; the third still returns a view with the two texts only (`studentView` does not read `answer`); and the second payload with `"answer": "true"` and the same with `"answer": "false"` serialise to equal JSON

#### Scenario: item-true-false/R1-S8 The serialised student view contains no answer, in English and Russian
- **GIVEN** the `true-false` type and two payloads whose texts contain none of the strings "true", "false", "not-stated" and "answer": an English one with `allowNotStated` true and the statements "Paris is in France." (`true`), "Paris is in Spain." (`false`), "The guide is tall." (`not-stated`), and a Russian one without `allowNotStated` with the statements "Москва стоит на Волге." (`false`), "Волга впадает в Каспийское море." (`true`)
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the JSON of each view is an object with exactly the properties `allowNotStated` and `statements`, `allowNotStated` is a JSON boolean, every statement is an object with exactly the property `text`, no JSON string value equals "true", "false" or "not-stated", the JSON contains no property named `answer`, and every text appears exactly

#### Scenario: item-true-false/R1-S9 The student view of corrupt data fails without echoing stored values
- **GIVEN** the `true-false` type and four payloads built in memory, not validated: a null payload (a stored JSON `null`); `statements` null; `statements` with the statements "Berlin is in Germany." and a `null` element; and `statements` with "Berlin is in Germany." and a statement whose `text` is null
- **WHEN** `studentView` is called with each payload
- **THEN** each call throws `IllegalStateException`, and no message contains "Berlin is in Germany."
