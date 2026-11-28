## ADDED Requirements

### Requirement: R1 A teacher adds and edits an embed item, and the student view shows the embed data
The type `embed` SHALL have the payload `{url, title}`, added and edited as items R1 and R4 and stored as sent. It is content only: `answer` or `progress` is `UNKNOWN_FIELD`. `studentView` SHALL return the allowlist `{provider, embedId, title}`, provider "drive", "wordwall" or "learningapps", never the url. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S10). No student endpoint yet (#125): unit scenarios only.

#### Scenario: item-embed/R1-S1 Add an English Google Drive embed item, it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `embed` with the payload `{"url": "https://drive.google.com/file/d/1AbC_dEf-GhIjKlMnOp/view?usp=sharing", "title": "Reading worksheet"}`, and then lists the items of the part
- **THEN** the add response is 201 with the type `embed`, `position` 1, `version` 1 and a payload with exactly the properties `url` and `title` equal to the sent ones, and the stored payload and the listed payload equal the sent one

#### Scenario: item-embed/R1-S2 Add a Russian Wordwall embed item with a Cyrillic title, Cyrillic is kept exactly
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `embed` with the payload `{"url": "https://wordwall.net/embed/0123456789abcdef0123456789abcdef?themeId=1&templateId=5", "title": "Игра «Ёлка»: падежи"}`
- **THEN** the response is 201 and the payload equals the sent one character by character (the guillemets and the "Ё" unchanged), and the stored payload has the same properties

#### Scenario: item-embed/R1-S3 Add a LearningApps embed item with the query `app` and with the query `v`
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the payloads `{"url": "https://learningapps.org/watch?app=pn9r7abc5", "title": "Match the words"}` and `{"url": "https://www.learningapps.org/watch?v=pn9r7abc5", "title": "Match the words"}`
- **THEN** both responses are 201, in the positions 1 and 2, each payload equals the sent one, and the stored payloads equal the responses

#### Scenario: item-embed/R1-S4 The values are stored raw, with no trim, case change or normalisation
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds an item of the type `embed` with the payload `{"url": "HTTPS://DRIVE.GOOGLE.COM/file/d/1AbCdEfGhIj/preview?usp=drive_link&resourcekey=0-x#Top", "title": "  Spaced   title <b>Hi</b> $x^2$  "}`
- **THEN** the response is 201 with the payload exactly as sent (the upper-case scheme and host, the query, the fragment, the spaces, the HTML and the `$` signs untouched, no canonical url, no provider or id property), and the stored payload equals the response

#### Scenario: item-embed/R1-S5 Edit an embed item: the payload is replaced, also with another provider
- **GIVEN** a logged-in teacher A with an item of the type `embed` with the payload `{"url": "https://drive.google.com/file/d/1AbCdEfGhIj/view", "title": "Old"}` and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"url": "https://wordwall.net/embed/0123456789abcdef0123456789abcdef", "title": "New"}`
- **THEN** the response is 200 with the type `embed`, the new payload exactly as sent, `version` 2 and the same `position`, and the stored payload equals the response

#### Scenario: item-embed/R1-S6 Editing an embed item follows the embed rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `embed` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"url": "https://miro.com/app/embed/uXjVabc=/", "title": "Board"}`, and then, as a separate request, with `version` 1 and the payload `{"url": "https://wordwall.net/embed/0123456789abcdef0123456789abcdef", "title": "Ok", "progress": 0}` (`progress` is a property of no embed payload)
- **THEN** each of the two responses is asserted on its own: 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]` for the first and `[{field: "payload", code: "UNKNOWN_FIELD"}]` for the second, neither body contains "miro", and after each the item keeps its payload and `version` 1

#### Scenario: item-embed/R1-S7 Another teacher cannot add or edit an embed item
- **GIVEN** a logged-in teacher B, and teacher A with a part and an embed item in it
- **WHEN** teacher B adds an embed item to teacher A's part and edits teacher A's item with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged (the course, lesson and part levels are items R1-S6 and R1-S7)

#### Scenario: item-embed/R1-S8 The student view carries the provider and the embed id for every provider and url form, never the url
- **GIVEN** the `embed` type and these payloads (unit level: there is no student endpoint yet), the first six with the title "Board": `https://drive.google.com/file/d/1AbC_dEf-GhIjKlMnOp/view?usp=sharing`, `https://drive.google.com/file/d/1AbCdEfGhIj/preview`, `HTTPS://DRIVE.GOOGLE.COM/file/d/1AbCdEfGhIj/view#x`, `https://wordwall.net/embed/0123456789abcdef0123456789abcdef?themeId=1`, `https://www.wordwall.net/embed/0123456789abcdef0123456789abcdef`, `https://learningapps.org/watch?app=pn9r7abc5`, and a seventh `https://www.learningapps.org/watch?v=pn9r7abc5&x=1` with the title "  Урок «Ё»  "
- **WHEN** `studentView` is called with each payload
- **THEN** each view is an instance of the allowlist record `EmbedStudentView` whose record components are exactly `[provider, embedId, title]` in this order (a field added to the payload and not to the view is not in it), with the providers "drive", "drive", "drive", "wordwall", "wordwall", "learningapps", "learningapps", the embed ids "1AbC_dEf-GhIjKlMnOp", "1AbCdEfGhIj", "1AbCdEfGhIj", "0123456789abcdef0123456789abcdef", "0123456789abcdef0123456789abcdef", "pn9r7abc5", "pn9r7abc5", the title "Board" for the first six and "  Урок «Ё»  " exactly as stored for the seventh, and no component holds the url

#### Scenario: item-embed/R1-S9 The serialised student view has exactly the allowed keys, in English and Russian
- **GIVEN** the `embed` type and two payloads: an English one `{url: "https://drive.google.com/file/d/1AbCdEfGhIj/view?usp=sharing", title: "Past simple"}` and a Russian one `{url: "https://learningapps.org/watch?app=pn9r7abc5", title: "Падежи"}`
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** each JSON is an object whose keys are exactly `provider`, `embedId` and `title`, in this order, with the values "drive", "1AbCdEfGhIj" and "Past simple" for the English one and "learningapps", "pn9r7abc5" and "Падежи" for the Russian one, with no `null` value anywhere, and neither JSON contains the sent url, "google.com", "learningapps.org", "usp" or "watch"

#### Scenario: item-embed/R1-S10 The student view of corrupt data throws without echoing stored values
- **GIVEN** the `embed` type and payload records built directly (not validated, unit level): (a) a `null` payload (a stored JSON `null`); (b) a payload with a `null` `url` and the title "Secret-title-777"; (c) a payload with the valid url "https://drive.google.com/file/d/Secret-id-222/view" and a `null` title; (d) a payload with the url "https://secret-333.example.com/embed/0123456789abcdef0123456789abcdef" (a url that no longer parses) and the title "Secret-title-444"; (e) a payload with the url "https://drive.google.com/file/d/Secret-id-555!/view" (a bad id) and the title "Ok"; (f) a payload with the url "https://wordwall.net/embed/0123456789abcdef0123456789abcdef?si=a b" (a space outside the id) and the title "Ok"; (g) a payload with the url "https://learningapps.org/watch?app=abc&si=a\n" (a newline outside the id) and the title "Ok"
- **WHEN** `studentView` is called with each payload
- **THEN** each call throws `IllegalStateException` (not a `NullPointerException`) with no cause chained and returns no view, and no message contains a stored value, such as "Secret", "222", "333", "444" or "555"

#### Scenario: item-embed/R1-S11 An embed payload has no answer and no progress
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with a valid payload plus `"answer": "x"`, plus `"progress": 1`, and plus both
- **THEN** all three responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload", code: "UNKNOWN_FIELD"}]` (the property name is not echoed), and the part has no item

### Requirement: R2 An embed payload follows the limits and validation rules
An `embed` payload SHALL follow items R2 (also for NUL or a lone surrogate). `url`: required, at most 2000 UTF-16 units (`TOO_LONG`), else `INVALID_FORMAT` unless it passes the `link` url rules and is one allowed embed, with an exact host, an exact path and no trailing slash: Google Drive `/file/d/<id>/view` or `/preview`, Wordwall `/embed/<32 hex>`, LearningApps `/watch` with one `v` or `app`. `title`: required, at most 200. Blank is `REQUIRED`, before length.

#### Scenario: item-embed/R2-S1 A payload at every limit is accepted in both languages
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with: (a) a `url` of "https://drive.google.com/file/d/1AbCdEfGhIj/view?usp=" followed by "a" up to 2000 characters, and a `title` of 200 "a"; (b) a `url` of "https://wordwall.net/embed/0123456789abcdef0123456789abcdef?themeId=" followed by "я" up to 2000 characters, and a `title` of 200 "Я"; (c) a `url` of "https://learningapps.org/watch?app=abc&x=" followed by "😀" up to 2000 UTF-16 code units, and a `title` of 100 emoji
- **THEN** all three responses are 201 with the payload exactly as sent, and the stored payloads equal the sent ones

#### Scenario: item-embed/R2-S2 A missing or blank url is required
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the title "Ok" and the `url` missing, `null`, `""`, `"   "`, `"\n\t  "` and 2001 spaces (blank before length)
- **THEN** all six responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "REQUIRED"}]` (not also `INVALID_FORMAT`), and the part has no item

#### Scenario: item-embed/R2-S3 A url over 2000 characters is too long
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the title "Ok" and a `url` of: (a) "https://drive.google.com/file/d/1AbCdEfGhIj/view?usp=" followed by "a" up to 2001 characters; (b) "https://learningapps.org/watch?app=abc&x=" followed by "😀" up to 2002 UTF-16 code units; (c) "https://wordwall.net/embed/0123456789abcdef0123456789abcdef?x=" followed by "a" up to 2000 characters and a space (2001 characters, and not a valid URL); (d) "https://docs.google.com/" followed by "a" up to 2001 characters (not an allowed provider)
- **THEN** all four responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "TOO_LONG"}]` (also for (c) and (d): `TOO_LONG` wins over `INVALID_FORMAT`), no body contains a `rejectedValue` or the sent text, and the part has no item

#### Scenario: item-embed/R2-S4 Every accepted url form is accepted, in any scheme and host case, with other parameters and a fragment
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the title "Ok" and the `url` "https://drive.google.com/file/d/1AbC_dEf-GhIjKlMnOp/view", "https://drive.google.com/file/d/1AbC_dEf-GhIjKlMnOp/preview", "https://drive.google.com/file/d/1AbCdEfGhIj/view?usp=sharing", "https://drive.google.com/file/d/1AbCdEfGhIj/preview?usp=drive_link&resourcekey=0-x#frag", "http://drive.google.com/file/d/1234567890/view" (a 10-character id), "HTTPS://DRIVE.GOOGLE.COM/file/d/1AbCdEfGhIj/view", "https://drive.google.com/file/d/" followed by 100 "a" and "/view" (a 100-character id), "https://wordwall.net/embed/0123456789abcdef0123456789abcdef", "https://www.wordwall.net/embed/0123456789abcdef0123456789abcdef", "https://wordwall.net/embed/0123456789abcdef0123456789abcdef?themeId=1&templateId=5", "HTTPS://WWW.WORDWALL.NET/embed/0123456789abcdef0123456789abcdef#top", "https://learningapps.org/watch?v=pn9r7abc5", "https://www.learningapps.org/watch?app=12345", "https://learningapps.org/watch?app=abc&x=1" and "https://LearningApps.org/watch?v=1#top"
- **THEN** all fifteen responses are 201 with the `url` exactly as sent (no change of case, no canonical url), and the part has exactly fifteen items

#### Scenario: item-embed/R2-S5 A url that is not an allowed host is an invalid format, lookalikes and other providers included
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the title "Ok" and the `url` "https://docs.google.com/file/d/1AbCdEfGhIj/view", "https://drive.google.com.evil.com/file/d/1AbCdEfGhIj/view", "https://evildrive.google.com/file/d/1AbCdEfGhIj/view", "https://www.drive.google.com/file/d/1AbCdEfGhIj/view", "https://wordwall.net.x.com/embed/0123456789abcdef0123456789abcdef", "https://notwordwall.net/embed/0123456789abcdef0123456789abcdef", "https://sub.wordwall.net/embed/0123456789abcdef0123456789abcdef", "https://learningapps.org.x.com/watch?app=1", "https://xlearningapps.org/watch?app=1", "https://de.learningapps.org/watch?app=1", "https://miro.com/app/embed/uXjVabc=/", "https://docs.google.com/presentation/d/1AbCdEfGhIj/embed", "https://www.youtube.com/embed/dQw4w9WgXcQ", "https://padlet.com/teacher/board", "https://www.canva.com/design/DAF1AbCdEfG/view", "https://disk.yandex.ru/i/AbCdEfGhIj", "https://quizlet.com/123456/cards", "https://view.genial.ly/1AbCdEfGhIj" and "https://wordwаll.net/embed/0123456789abcdef0123456789abcdef" (U+0430, a Cyrillic "а", not an ASCII "a")
- **THEN** all nineteen responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]`, no body contains the sent url, and the part has no item

#### Scenario: item-embed/R2-S6 The link url rules also apply to an embed url
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the title "Ok" and the `url` "javascript:alert(1)", "ftp://drive.google.com/file/d/1AbCdEfGhIj/view", "//wordwall.net/embed/0123456789abcdef0123456789abcdef", "wordwall.net/embed/0123456789abcdef0123456789abcdef", "https://user@drive.google.com/file/d/1AbCdEfGhIj/view", "https://drive.google.com:443/file/d/1AbCdEfGhIj/view", "https://wordwall.net:0/embed/0123456789abcdef0123456789abcdef", " https://learningapps.org/watch?app=1", "https://learningapps.org/watch?app=1 ", "https://learningapps.org/watch?app=1\n", "https://drive.google.com\\file/d/1AbCdEfGhIj/view" (a backslash), "https://learningapps.org/watch?app=1&x=a​" (a zero-width space in the query), "httſs://learningapps.org/watch?app=1" (U+017F, a long s) and "KTTPS://learningapps.org/watch?app=1" (U+212A, a Kelvin sign, not an ASCII "K")
- **THEN** all fourteen responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]`, no body contains "javascript", and the part has no item

#### Scenario: item-embed/R2-S7 A Google Drive url with a wrong path or id is an invalid format
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the title "Ok" and the `url` "https://drive.google.com/", "https://drive.google.com/file/d/1AbCdEfGhIj", "https://drive.google.com/file/d/1AbCdEfGhIj/", "https://drive.google.com/file/d//view", "https://drive.google.com/file/d/short/view", "https://drive.google.com/file/d/123456789/view" (9 characters), "https://drive.google.com/file/d/" followed by 101 "a" and "/view", "https://drive.google.com/file/d/1AbCdEfGhI!/view", "https://drive.google.com/file/d/1AbCdEfGhI%20/view", "https://drive.google.com/file/d/1AbCdEfGhIЯ/view" (a Cyrillic letter), "https://drive.google.com/file/d/1AbCdEfGhIj/view/", "https://drive.google.com/file/d/1AbCdEfGhIj/edit", "https://drive.google.com/file/d/1AbCdEfGhIj/view/extra", "https://drive.google.com/file/u/0/d/1AbCdEfGhIj/view", "https://drive.google.com/open?id=1AbCdEfGhIj", "https://drive.google.com/uc?id=1AbCdEfGhIj", "https://drive.google.com/drive/folders/1AbCdEfGhIj" and "https://drive.google.com/file/d/1AbCdEfGhIj/VIEW"
- **THEN** all eighteen responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]`, and the part has no item

#### Scenario: item-embed/R2-S8 A Wordwall url with a wrong path or id is an invalid format, the share link included
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the title "Ok" and the `url` "https://wordwall.net/", "https://wordwall.net/embed", "https://wordwall.net/embed/", "https://wordwall.net/resource/12345/my-quiz" (a share link), "https://wordwall.net/resource/12345", "https://wordwall.net/play/12345/my-quiz", "https://wordwall.net/embed/12345", "https://wordwall.net/embed/0123456789abcdef0123456789abcde" (31 characters), "https://wordwall.net/embed/0123456789abcdef0123456789abcdef0" (33), "https://wordwall.net/embed/0123456789ABCDEF0123456789ABCDEF" (upper-case hex), "https://wordwall.net/embed/0123456789abcdef0123456789abcdeg", "https://wordwall.net/embed/0123456789abcdef0123456789abcdef/", "https://wordwall.net/embed/0123456789abcdef0123456789abcdef/extra" and "https://wordwall.net/Embed/0123456789abcdef0123456789abcdef"
- **THEN** all fourteen responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]`, and the part has no item

#### Scenario: item-embed/R2-S9 A LearningApps url with a wrong path, query or id is an invalid format
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the title "Ok" and the `url` "https://learningapps.org/", "https://learningapps.org/watch", "https://learningapps.org/watch?x=1", "https://learningapps.org/watch?v=", "https://learningapps.org/watch?app=", "https://learningapps.org/watch?v=abc&app=def" (both), "https://learningapps.org/watch?app=1&v=2", "https://learningapps.org/watch?v=1&v=2", "https://learningapps.org/watch?v=1&v=1" (a duplicate), "https://learningapps.org/watch?app=1&app=2", "https://learningapps.org/watch?v=" followed by 33 "a", "https://learningapps.org/watch?v=ab_c", "https://learningapps.org/watch?v=%61bc", "https://learningapps.org/watch?v=абв" (Cyrillic letters), "https://learningapps.org/watch?%76=1" (a percent-encoded name is not `v`), "https://learningapps.org/watch?V=1", "https://learningapps.org/watch?v=1;app=2", "https://learningapps.org/watch/?v=1", "https://learningapps.org/watch/1", "https://learningapps.org/display?v=1" and "https://learningapps.org/view1234567"
- **THEN** all twenty-one responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]`, and the part has no item

#### Scenario: item-embed/R2-S10 A missing or blank title is required before the length is checked, a title over 200 characters is too long
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with a valid `url` and the `title` missing, `null`, `""`, `"   "`, `"\t"`, 201 spaces, 201 Cyrillic letters ("Я"), 101 emoji "😀" (202 UTF-16 code units) and a no-break space U+00A0 only (not blank: `Character.isWhitespace` is false for it), and with the `title` "   " together with the `url` "https://miro.com/1"
- **THEN** the first six responses are 400 with `errors` exactly `[{field: "payload.title", code: "REQUIRED"}]` (201 spaces are blank, checked before the length), the next two are 400 with `errors` exactly `[{field: "payload.title", code: "TOO_LONG"}]`, the no-break space is 201 with the title exactly as sent, the last response is 400 with `errors` exactly `[{field: "payload.title", code: "REQUIRED"}, {field: "payload.url", code: "INVALID_FORMAT"}]` (all errors come together), no body contains a `rejectedValue` or the sent text, and the part has exactly one item

#### Scenario: item-embed/R2-S11 A wrong JSON type is an invalid type
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with a valid payload changed so that: `url` is 5, `url` is `["https://wordwall.net/embed/0123456789abcdef0123456789abcdef"]`, `url` is true, `title` is 5 and `title` is `["Привет"]`
- **THEN** all five responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_TYPE"}]` for the first three and `[{field: "payload.title", code: "INVALID_TYPE"}]` for the last two, no body contains "Привет", and the part has no item

#### Scenario: item-embed/R2-S12 An unknown property is rejected and stops further checks
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with a valid payload plus `"provider": "drive"`, plus `"embedId": "1AbCdEfGhIj"`, and with `{"url": "ftp://x", "title": "", "provider": "wordwall"}`
- **THEN** all three responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload", code: "UNKNOWN_FIELD"}]` (the property name is not echoed, and the third reports no `url` or `title` error), and the part has no item

#### Scenario: item-embed/R2-S13 Errors come one per field and sorted by field
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with: (a) the `url` "javascript:x" and the `title` "  "; (b) a `url` of 2001 characters containing a space and a `title` of 201 "Я"; (c) the `url` "   " and the `title` "Ok"; (d) the `url` "https://miro.com/1" and a `title` of 201 spaces
- **THEN** all four responses are 400 with code `VALIDATION_FAILED` and `errors` exactly (a) `[{field: "payload.title", code: "REQUIRED"}, {field: "payload.url", code: "INVALID_FORMAT"}]`, (b) `[{field: "payload.title", code: "TOO_LONG"}, {field: "payload.url", code: "TOO_LONG"}]`, (c) `[{field: "payload.url", code: "REQUIRED"}]`, (d) `[{field: "payload.title", code: "REQUIRED"}, {field: "payload.url", code: "INVALID_FORMAT"}]` (one error per field), and the part has no item

#### Scenario: item-embed/R2-S14 A NUL character or a lone surrogate in a field is rejected as `payload`
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `embed` with the `url` `"https://learningapps.org/watch?app=ab\u0000"` and the `title` `"a\ud800b"` (JSON escapes: the NUL and the lone high surrogate are characters of the string), each with the other field valid
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload", code: "INVALID_FORMAT"}]` (as items R2-S5), no body contains the rejected value, and the part has no item
