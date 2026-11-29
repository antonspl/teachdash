# item-link Specification

## Purpose
A teacher adds and edits content items of the type `link`: an http or https URL, a title and an optional note, stored as structured JSON. The backend never fetches the URL. There is no answer. The student view carries the url, the title and the note.

## Requirements

### Requirement: R1 A teacher adds and edits a link item, and the student view shows the url, the title and the note
The type `link` SHALL have the payload `{url, title, note?}` (the payload's own `title`, not the item's), added and edited as items R1 and R4 and stored as sent (a `null` note is dropped). `studentView` SHALL return the allowlist `{url, title, note?}`, no `note` key when absent. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S10). No student endpoint yet (#125): unit scenarios only.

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
- **GIVEN** the `link` type and three payloads (unit level: there is no student endpoint yet): `{url: "https://example.com/a", title: "Dictionary", note: "Use it daily."}`, `{url: "https://пример.рф", title: "Словарь", note: null}` and `{url: "http://example.com", title: "Reading", note: null}`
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

### Requirement: R2 A link payload follows the limits and validation rules
A `link` payload SHALL follow items R2 (also for NUL or a lone surrogate). `url`: required, at most 2000 UTF-16 units (`TOO_LONG`), else `INVALID_FORMAT` unless it has no whitespace or space separator, control, format character or `\`, starts with `http://` or `https://` (ASCII case-insensitive), a non-empty host, no `@` in the authority, an optional ASCII port 1-65535, no leading zero. `title`: required, at most 200. `note`: optional, at most 1000. Blank is `REQUIRED`, checked before length.

#### Scenario: item-link/R2-S1 A payload at every limit is accepted in both languages
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with: (a) a `url` of "https://example.com/" followed by 1980 "a" (2000 characters), a `title` of 200 "a" and a `note` of 1000 "a"; (b) a `url` of "https://пример.рф/" followed by 1982 "я" (2000 characters), a `title` of 200 "Я" and a `note` of 1000 "Я"; (c) a `url` of "https://example.com/" followed by 990 emoji "😀" (2000 UTF-16 code units), a `title` of 100 emoji and a `note` of 500 emoji
- **THEN** all three responses are 201 with the payload exactly as sent, and the stored payloads equal the sent ones

#### Scenario: item-link/R2-S2 A missing or blank url is required
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with the title "Ok" and the `url` missing, `null`, `""`, `"   "`, `"\n\t  "` and 2001 spaces (blank before length)
- **THEN** all six responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "REQUIRED"}]` (not also `INVALID_FORMAT`), and the part has no item

#### Scenario: item-link/R2-S3 A url over 2000 characters is too long
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with the title "Ok" and a `url` of: (a) "https://example.com/" followed by 1981 "a" (2001 characters); (b) "https://example.com/" followed by 991 emoji "😀" (2002 UTF-16 code units); (c) "https://example.com/" followed by 1980 "a" and a space (2001 characters, and not a valid URL)
- **THEN** all three responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "TOO_LONG"}]` (also for (c): `TOO_LONG` wins over `INVALID_FORMAT`), no body contains a `rejectedValue` or the sent text, and the part has no item

#### Scenario: item-link/R2-S4 http and https urls are accepted, in any case, with any port, path, query or fragment
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with the title "Ok" and the `url` "http://example.com", "https://example.com", "HTTP://EXAMPLE.COM", "HtTpS://example.com/a", "https://example.com?q=1", "https://example.com#top", "https://a_b.com", "https://localhost", "https://192.168.0.1:8080/x", "https://a.com:1", "https://a.com:65535/", "https://example.com/@user" and "https://example.com/?email=a@b.com", "https://a.com?e=a@b.com" and "https://a.com#x@y"
- **THEN** all fifteen responses are 201 with the `url` exactly as sent (no change of case, no added slash), and the part has exactly fifteen items

#### Scenario: item-link/R2-S5 Another scheme, or a url without "//", is an invalid format
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with the title "Ok" and the `url` "javascript:alert(1)", "JAVASCRIPT:alert(1)", "data:text/html,hi", "ftp://example.com", "mailto:a@b.com", "file:///etc/passwd", "//example.com", "example.com", "www.example.com/a", "https:/example.com", "https:example.com", "httpx://example.com", "http//example.com", "https://evil.com\\.example.com" (a backslash) and "httpſ://example.com" (U+017F, a long s that is not an ASCII "s")
- **THEN** all fifteen responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]`, no body contains the sent url, and the part has no item

#### Scenario: item-link/R2-S6 A missing host, an IPv6 literal, or a port that is not 1 to 65535 in ASCII digits without a leading zero, is an invalid format
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with the title "Ok" and the `url` "https://", "https:///p", "https://:80", "https://?q=1", "https://#top", "https://a.com:0", "https://a.com:70000", "https://a.com:65536", "https://a.com:", "https://a.com:80a", "https://a.com:-1", "https://a.com:00080", "https://a.com:000000", "https://a.com:٨٠" (Arabic-Indic digits), "https://a.com:80:90", "https://a.com:99999999999999999999" (an overflowing port), "https://[::1]/" and "https://[2001:db8::1]:80"
- **THEN** all eighteen responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]`, and the part has no item

#### Scenario: item-link/R2-S7 A url with userinfo is an invalid format
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with the title "Ok" and the `url` "https://user@example.com", "https://user:pass@example.com/", "https://@example.com", "https://example.com@evil.com/" and "https://a.com:80@b.com"
- **THEN** all five responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]`, no body contains "evil", and the part has no item

#### Scenario: item-link/R2-S8 A url with whitespace, a control or a format character is an invalid format and is never trimmed
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with the title "Ok" and the `url` " https://example.com" (leading space), "https://example.com " (trailing space), "https://exa mple.com", "https://example.com/a b", "https://example.com\n", "https://example.com/\t", "https://example.com/\u0007" (a control character), "https://example.com\u200b" (a zero-width space, a format character), "https://exam\u200bple.com", "https://example.com/\u00a0" (a no-break space), "https://example.com/\u3000", "https://example.com/\u2028", "https://example.com/\ufeff", "https://example.com/\u0085" and "https://example.com/\udb40\udc01" (U+E0001, a format character outside the BMP), and, as an accepted case that proves the check walks code points, a `url` of "https://example.com/" followed by "😀"
- **THEN** the first fifteen responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]`, the emoji url is 201 exactly as sent, and the part has exactly one item

#### Scenario: item-link/R2-S9 A missing or blank title is required, over 200 characters is too long
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with the `url` "https://example.com" and the `title` missing, `null`, `""`, `"   "`, `"\t"`, 201 spaces, 201 Cyrillic letters ("Я") and 101 emoji "😀" (202 UTF-16 code units)
- **THEN** the first six responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.title", code: "REQUIRED"}]`, the last two are 400 with `errors` exactly `[{field: "payload.title", code: "TOO_LONG"}]` (201 spaces are blank, not too long), no body contains a `rejectedValue` or the sent text, and the part has no item

#### Scenario: item-link/R2-S10 A present blank note is required before the length is checked, a note over 1000 characters is too long
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with a valid `url` and `title` and the `note` `""`, `"   "`, `"\n\t"`, 1001 spaces, 1001 Cyrillic letters ("Я"), 501 emoji "😀" (1002 UTF-16 code units) and a no-break space U+00A0 only (not blank: `Character.isWhitespace` is false for it), and with the `note` "   " together with the `url` "ftp://x"
- **THEN** the first four responses are 400 with `errors` exactly `[{field: "payload.note", code: "REQUIRED"}]` (1001 spaces are blank, checked before the length), the next two are 400 with `errors` exactly `[{field: "payload.note", code: "TOO_LONG"}]`, the no-break space is 201 with the note exactly as sent, the last response is 400 with `errors` exactly `[{field: "payload.note", code: "REQUIRED"}, {field: "payload.url", code: "INVALID_FORMAT"}]` (all errors come together), and the part has exactly one item

#### Scenario: item-link/R2-S11 A wrong JSON type is an invalid type
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with a valid payload changed so that: `url` is 5, `url` is `["https://example.com"]`, `url` is true, `title` is 5, `title` is `["Привет"]`, `note` is 5 and `note` is `["Привет"]`
- **THEN** all seven responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_TYPE"}]` for the first three, `[{field: "payload.title", code: "INVALID_TYPE"}]` for the next two and `[{field: "payload.note", code: "INVALID_TYPE"}]` for the last two, no body contains "Привет", and the part has no item

#### Scenario: item-link/R2-S12 An unknown property is rejected and stops further checks
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with a valid payload plus `"preview": true`, plus `"answer": "x"`, and with `{"url": "ftp://x", "title": "", "href": "https://example.com"}`
- **THEN** all three responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload", code: "UNKNOWN_FIELD"}]` (the property name is not echoed, and the third reports no `url` or `title` error), and the part has no item

#### Scenario: item-link/R2-S13 Errors come one per field and sorted by field
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with: (a) the `url` "javascript:x" and the `title` "  "; (b) a `url` of 2001 characters containing a space, a `title` of 201 "Я" and a `note` of 1001 "я"; (c) the `url` "   " and the `title` "Ok"
- **THEN** all three responses are 400 with code `VALIDATION_FAILED` and `errors` exactly (a) `[{field: "payload.title", code: "REQUIRED"}, {field: "payload.url", code: "INVALID_FORMAT"}]`, (b) `[{field: "payload.note", code: "TOO_LONG"}, {field: "payload.title", code: "TOO_LONG"}, {field: "payload.url", code: "TOO_LONG"}]`, (c) `[{field: "payload.url", code: "REQUIRED"}]` (one error per field), and the part has no item

#### Scenario: item-link/R2-S14 A NUL character or a lone surrogate in a field is rejected as `payload`
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `link` with the `url` `"https://exa\u0000mple.com"`, the `title` `"a\u0000b"`, the `note` `"a\ud800b"` (JSON escapes: the NUL and the lone high surrogate are characters of the string), each with the other fields valid
- **THEN** all three responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload", code: "INVALID_FORMAT"}]` (as items R2-S5), no body contains the rejected value, and the part has no item
