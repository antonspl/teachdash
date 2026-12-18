## MODIFIED Requirements

### Requirement: R1 A teacher adds and edits a link item, and the student view shows the url, the title and the note
The type `link` SHALL have the payload `{url, title, note?}` (the payload's own `title`, not the item's), added and edited as items R1 and R4 and stored as sent (a `null` note is dropped). `studentView` SHALL return the allowlist `{url, title, note?}`, no `note` key when absent. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S10).

#### Scenario: item-link/R1-S1 Add an English link item with a note, it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `link` with the payload `{"url": "https://www.example.com/watch?v=abc123&t=30#intro", "title": "Past simple in 5 minutes", "note": "Watch the first 3 minutes.\nThen do the quiz."}`, and then lists the items of the part
- **THEN** the add response is 201 with the type `link`, `position` 1, `version` 1 and a payload with exactly the properties `url`, `title` and `note` equal to the sent ones (the newline kept), and the stored payload and the listed payload equal the sent one

#### Scenario: item-link/R1-S2 Add a Russian link item with a Cyrillic host, Cyrillic is kept exactly
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `link` with the payload `{"url": "https://пример.рф/статьи/ёлка?тема=падежи#начало", "title": "Статья о «падежах»", "note": "Прочитайте до конца."}`
- **THEN** the response is 201 and the payload equals the sent one character by character (the host, the path, the query, the fragment, the guillemets and the "ё" unchanged, no punycode), and the stored payload has the same properties

#### Scenario: item-link/R1-S3 The values are stored raw, with no trim, case change or normalisation
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds an item of the type `link` with the payload `{"url": "HTTPS://Example.COM:8080/A%20b?x=1&y=<b>#Top", "title": "  Spaced   title  ", "note": "<b>Hi</b> $x^2$ <img src=x onerror=alert(1)>"}`
- **THEN** the response is 201 with the payload exactly as sent (the upper-case scheme and host, the percent escape, the spaces of the title, the HTML and the `$` signs untouched), and the stored payload equals the response

#### Scenario: item-link/R1-S4 A missing or null note is not stored
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with the payloads `{"url": "http://example.com", "title": "Dictionary"}` and `{"url": "http://example.com", "title": "Dictionary", "note": null}`
- **THEN** both responses are 201, in the positions 1 and 2, each payload has exactly the properties `url` and `title` (a `null` is dropped), and the stored payloads equal the responses

#### Scenario: item-link/R1-S5 Edit a link item: the payload is replaced, the note with it
- **GIVEN** a logged-in teacher A with an item of the type `link` with the payload `{"url": "https://example.com/a", "title": "Old", "note": "Old note"}` and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"url": "https://example.com/б", "title": "Новая ссылка"}`
- **THEN** the response is 200 with the type `link`, the new payload exactly as sent (replaced, not merged, so there is no `note` any more), `version` 2 and the same `position`, and the stored payload has exactly the properties `url` and `title`

#### Scenario: item-link/R1-S6 Editing a link item follows the link rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `link` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"url": "javascript:alert(1)", "title": "Ok"}`, and then, as a separate request, with `version` 1 and the payload `{"url": "https://example.com", "title": "Ok", "answer": "x"}` (`answer` is a property of no link payload)
- **THEN** each of the two responses is asserted on its own: 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]` for the first and `[{field: "payload", code: "UNKNOWN_FIELD"}]` for the second, neither body contains "javascript", and after each the item keeps its payload and `version` 1

#### Scenario: item-link/R1-S7 Another teacher cannot add or edit a link item
- **GIVEN** a logged-in teacher B, and teacher A with a part and a link item in it
- **WHEN** teacher B adds a link item to teacher A's part and edits teacher A's item with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged (the course, lesson and part levels are items R1-S6 and R1-S7)

#### Scenario: item-link/R1-S8 The student view keeps the url, the title and the note and shows no note that is absent
- **GIVEN** the `link` type and three payloads (unit level): `{url: "https://example.com/a", title: "Dictionary", note: "Use it daily."}`, `{url: "https://пример.рф", title: "Словарь", note: null}` and `{url: "http://example.com", title: "Reading", note: null}`
- **WHEN** `studentView` is called with each payload
- **THEN** each view is an instance of the allowlist record `LinkStudentView` whose record components are exactly `[url, title, note]` in this order (a field added to the payload and not to the view is not in it), holding the url and the title exactly as stored, and the note "Use it daily.", no note and no note, in this order

#### Scenario: item-link/R1-S9 The serialised student view has exactly the allowed keys, in English and Russian
- **GIVEN** the `link` type and two payloads: an English one `{url: "https://example.com/a?b=1", title: "Dictionary", note: "Use it daily."}` and a Russian one `{url: "https://пример.рф/ёлка", title: "Словарь «ё»", note: null}`
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the English JSON is an object whose keys are exactly `url`, `title` and `note`, in this order, with the sent values; the Russian JSON is an object whose keys are exactly `url` and `title`, with no `note` key and no `null` value anywhere

#### Scenario: item-link/R1-S10 The student view of corrupt data throws without echoing stored values
- **GIVEN** the `link` type and payload records built directly (not validated, unit level): (a) a `null` payload (a stored JSON `null`); (b) a payload with a `null` `url`, the title "Secret-title-777" and the note "Secret-note-888"; (c) a payload with the url "https://secret-777.example.com", a `null` `title` and a note
- **WHEN** `studentView` is called with each payload
- **THEN** each call throws `IllegalStateException` (not a `NullPointerException`) and returns no view, and no message contains a stored value, such as "777" or "888"
