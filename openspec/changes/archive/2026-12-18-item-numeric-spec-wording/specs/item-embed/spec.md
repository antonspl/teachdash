## MODIFIED Requirements

### Requirement: R1 A teacher adds and edits an embed item, and the student view shows the embed data
The type `embed` SHALL have the payload `{url, title}`, added and edited as items R1 and R4 and stored as sent. It is content only: `answer` or `progress` is `UNKNOWN_FIELD`. `studentView` SHALL return the allowlist `{provider, embedId, title}`, provider "wordwall" or "learningapps", never the url. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S10).

#### Scenario: item-embed/R1-S1 Add an English LearningApps embed item, it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `embed` with the payload `{"url": "https://learningapps.org/watch?app=pn9r7abc5", "title": "Match the words"}`, and then lists the items of the part
- **THEN** the add response is 201 with the type `embed`, `position` 1, `version` 1 and a payload with exactly the properties `url` and `title` equal to the sent ones, and the stored payload and the listed payload equal the sent one

#### Scenario: item-embed/R1-S2 Add a Russian Wordwall embed item with a Cyrillic title, Cyrillic is kept exactly
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `embed` with the payload `{"url": "https://wordwall.net/embed/0123456789abcdef0123456789abcdef?themeId=1&templateId=5", "title": "Игра «Ёлка»: падежи"}`
- **THEN** the response is 201 and the payload equals the sent one character by character (the guillemets and the "Ё" unchanged), and the stored payload has the same properties

#### Scenario: item-embed/R1-S3 Add embed items on the `www` host of each provider
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the payloads `{"url": "https://www.wordwall.net/embed/0123456789abcdef0123456789abcdef", "title": "Quiz"}` and `{"url": "https://www.learningapps.org/watch?app=12345", "title": "Quiz"}`
- **THEN** both responses are 201, in the positions 1 and 2, each payload equals the sent one, and the stored payloads equal the responses

#### Scenario: item-embed/R1-S4 The values are stored raw, with no trim, case change or normalisation
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds an item of the type `embed` with the payload `{"url": "HTTPS://WWW.WORDWALL.NET/embed/0123456789abcdef0123456789abcdef?themeId=1&templateId=5#Top", "title": "  Spaced   title <b>Hi</b> $x^2$  "}`
- **THEN** the response is 201 with the payload exactly as sent (the upper-case scheme and host, the query, the fragment, the spaces, the HTML and the `$` signs untouched, no canonical url, no provider or id property), and the stored payload equals the response

#### Scenario: item-embed/R1-S5 Edit an embed item: the payload is replaced, also with another provider
- **GIVEN** a logged-in teacher A with an item of the type `embed` with the payload `{"url": "https://wordwall.net/embed/0123456789abcdef0123456789abcdef", "title": "Old"}` and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"url": "https://learningapps.org/watch?app=pn9r7abc5", "title": "New"}`
- **THEN** the response is 200 with the type `embed`, the new payload exactly as sent, `version` 2 and the same `position`, and the stored payload equals the response

#### Scenario: item-embed/R1-S6 Editing an embed item follows the embed rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `embed` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"url": "https://miro.com/app/embed/uXjVabc=/", "title": "Board"}`, and then, as a separate request, with `version` 1 and the payload `{"url": "https://wordwall.net/embed/0123456789abcdef0123456789abcdef", "title": "Ok", "progress": 0}` (`progress` is a property of no embed payload)
- **THEN** each of the two responses is asserted on its own: 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]` for the first and `[{field: "payload", code: "UNKNOWN_FIELD"}]` for the second, neither body contains "miro", and after each the item keeps its payload and `version` 1

#### Scenario: item-embed/R1-S7 Another teacher cannot add or edit an embed item
- **GIVEN** a logged-in teacher B, and teacher A with a part and an embed item in it
- **WHEN** teacher B adds an embed item to teacher A's part and edits teacher A's item with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged (the course, lesson and part levels are items/R1-S6 and items/R1-S7)

#### Scenario: item-embed/R1-S8 The student view carries the provider and the embed id for every provider and url form, never the url
- **GIVEN** the `embed` type and these payloads (unit level), the first four and the sixth with the title "Board": `https://wordwall.net/embed/0123456789abcdef0123456789abcdef?themeId=1`, `https://www.wordwall.net/embed/0123456789abcdef0123456789abcdef`, `HTTPS://WORDWALL.NET/embed/0123456789abcdef0123456789abcdef#x`, `https://learningapps.org/watch?app=pn9r7abc5`, and a fifth `https://www.learningapps.org/watch?x=1&app=pn9r7abc5#v=2` with the title "  Урок «Ё»  ", and a sixth `https://wordwall.net/ru/embed/0123456789abcdef0123456789abcdef?themeId=1` (a language segment)
- **WHEN** `studentView` is called with each payload
- **THEN** each view is an instance of the allowlist record `EmbedStudentView` whose record components are exactly `[provider, embedId, title]` in this order (a field added to the payload and not to the view is not in it), with the providers "wordwall", "wordwall", "wordwall", "learningapps", "learningapps", "wordwall", the embed ids "0123456789abcdef0123456789abcdef" (for the first three and the sixth, the sixth the same as without the language segment) and "pn9r7abc5" (for the fourth and the fifth), the title "Board" for the first four and the sixth and "  Урок «Ё»  " exactly as stored for the fifth, and no component holds the url

#### Scenario: item-embed/R1-S9 The serialised student view has exactly the allowed keys, in English and Russian
- **GIVEN** the `embed` type and two payloads: an English one `{url: "https://wordwall.net/embed/0123456789abcdef0123456789abcdef?themeId=1", title: "Past simple"}` and a Russian one `{url: "https://learningapps.org/watch?app=pn9r7abc5", title: "Падежи"}`
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** each JSON is an object whose keys are exactly `provider`, `embedId` and `title`, in this order, with the values "wordwall", "0123456789abcdef0123456789abcdef" and "Past simple" for the English one and "learningapps", "pn9r7abc5" and "Падежи" for the Russian one, with no `null` value anywhere, and neither JSON contains the sent url, "wordwall.net", "learningapps.org", "themeId" or "watch"

#### Scenario: item-embed/R1-S10 The student view of corrupt data throws one fixed message without echoing stored values
- **GIVEN** the `embed` type and payload records built directly (not validated, unit level): (a) a `null` payload (a stored JSON `null`); (b) a payload with a `null` `url` and the title "Secret-title-777"; (c) a payload with the valid url "https://wordwall.net/embed/0123456789abcdef0123456789abcdef" and a `null` title; (d) a payload with the url "https://secret-333.example.com/embed/0123456789abcdef0123456789abcdef" (a url that no longer parses) and the title "Secret-title-444"; (e) a payload with the url "https://wordwall.net/embed/Secret-id-555" (a bad id) and the title "Ok"; (f) a payload with the url "https://wordwall.net/embed/0123456789abcdef0123456789abcdef?si=a b" (a space outside the id) and the title "Ok"; (g) a payload with the url "https://learningapps.org/watch?app=abcd&si=a\n" (a newline outside the id) and the title "Ok"
- **WHEN** `studentView` is called with each payload
- **THEN** each call throws `IllegalStateException` (not a `NullPointerException`) with no cause chained and returns no view, the message is the same one fixed string in all seven cases, and it contains no stored value, such as "Secret", "777", "333", "444" or "555"

#### Scenario: item-embed/R1-S11 An embed payload has no answer and no progress
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with a valid payload plus `"answer": "x"`, plus `"progress": 1`, and plus both
- **THEN** all three responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload", code: "UNKNOWN_FIELD"}]` (the property name is not echoed), and the part has no item
