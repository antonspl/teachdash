## MODIFIED Requirements

### Requirement: R1 A teacher adds and edits a video item, and the student view shows the embed data
The type `video` SHALL have the payload `{url, title?}`, added and edited as items R1 and R4 and stored as sent (a `null` title is dropped). `studentView` SHALL return the allowlist `{provider: "youtube", videoId, startSeconds?, title?}`, never the url, no key for an absent value; `startSeconds` is from the query `start`, else `t`, bad values ignored. Corrupt data throws `IllegalStateException`, no stored value in its message (R1-S11).

#### Scenario: item-video/R1-S1 Add an English video item with a title, it is stored and listed exactly
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
- **WHEN** teacher A adds an item of the type `video` with the payload `{"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s&si=abc", "title": "Past simple in 5 minutes"}`, and then lists the items of the part
- **THEN** the add response is 201 with the type `video`, `position` 1, `version` 1 and a payload with exactly the properties `url` and `title` equal to the sent ones, and the stored payload and the listed payload equal the sent one

#### Scenario: item-video/R1-S2 Add a Russian video item with a Cyrillic title, Cyrillic is kept exactly
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
- **WHEN** teacher A adds an item of the type `video` with the payload `{"url": "https://youtu.be/jNQXAC9IVRw?si=xyz", "title": "Разбор «Ёлки»: падежи"}`
- **THEN** the response is 201 and the payload equals the sent one character by character (the guillemets and the "Ё" unchanged), and the stored payload has the same properties

#### Scenario: item-video/R1-S3 The values are stored raw, with no trim, case change or normalisation
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds an item of the type `video` with the payload `{"url": "HTTPS://WWW.YOUTUBE.COM/watch?feature=share&v=dQw4w9WgXcQ&list=PL1&index=2&pp=y#Top", "title": "  Spaced   title <b>Hi</b> $x^2$  "}`
- **THEN** the response is 201 with the payload exactly as sent (the upper-case scheme and host, the extra parameters, the fragment, the spaces, the HTML and the `$` signs untouched, no canonical url), and the stored payload equals the response

#### Scenario: item-video/R1-S4 A missing or null title is not stored
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `video` with the payloads `{"url": "https://youtu.be/dQw4w9WgXcQ"}` and `{"url": "https://youtu.be/dQw4w9WgXcQ", "title": null}`
- **THEN** both responses are 201, in the positions 1 and 2, each payload has exactly the property `url` (a `null` is dropped), and the stored payloads equal the responses

#### Scenario: item-video/R1-S5 Edit a video item: the payload is replaced, the title with it
- **GIVEN** a logged-in teacher A with an item of the type `video` with the payload `{"url": "https://youtu.be/dQw4w9WgXcQ", "title": "Old"}` and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"url": "https://www.youtube.com/shorts/aBc-_123XyZ"}`
- **THEN** the response is 200 with the type `video`, the new payload exactly as sent (replaced, not merged, so there is no `title` any more), `version` 2 and the same `position`, and the stored payload has exactly the property `url`

#### Scenario: item-video/R1-S6 Editing a video item follows the video rules and a bad edit changes nothing
- **GIVEN** a logged-in teacher A with an item of the type `video` with a valid payload and `version` 1
- **WHEN** teacher A edits it with `version` 1 and the payload `{"url": "https://vimeo.com/76979871"}`, and then, as a separate request, with `version` 1 and the payload `{"url": "https://youtu.be/dQw4w9WgXcQ", "answer": "x"}` (`answer` is a property of no video payload)
- **THEN** each of the two responses is asserted on its own: 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.url", code: "INVALID_FORMAT"}]` for the first and `[{field: "payload", code: "UNKNOWN_FIELD"}]` for the second, neither body contains "vimeo", and after each the item keeps its payload and `version` 1

#### Scenario: item-video/R1-S7 Another teacher cannot add or edit a video item
- **GIVEN** a logged-in teacher B, and teacher A with a part and a video item in it
- **WHEN** teacher B adds a video item to teacher A's part and edits teacher A's item with a valid payload
- **THEN** both responses are 404, and teacher A's part still has exactly the one item with its payload and `version` unchanged (the course, lesson and part levels are items R1-S6 and R1-S7)

#### Scenario: item-video/R1-S8 The student view carries the provider and the video id for every accepted url form, never the url
- **GIVEN** the `video` type and these payloads (unit level), each with the title "Clip": `https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=x&list=PL1`, `https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ`, `https://m.youtube.com/watch?v=dQw4w9WgXcQ`, `HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ`, `https://youtu.be/jNQXAC9IVRw?si=abc`, `https://www.youtube.com/shorts/aBc-_123XyZ`, `https://www.youtube.com/embed/dQw4w9WgXcQ`, `https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ`, `https://youtube-nocookie.com/embed/dQw4w9WgXcQ`, `https://www.youtube.com/live/dQw4w9WgXcQ#t=5`, and one payload with the url `https://youtu.be/dQw4w9WgXcQ` and no title
- **WHEN** `studentView` is called with each payload
- **THEN** each view is an instance of the allowlist record `VideoStudentView` whose record components are exactly `[provider, videoId, startSeconds, title]` in this order (a field added to the payload and not to the view is not in it), with the provider "youtube", the video id of the url ("dQw4w9WgXcQ", "dQw4w9WgXcQ", "dQw4w9WgXcQ", "dQw4w9WgXcQ", "jNQXAC9IVRw", "aBc-_123XyZ", "dQw4w9WgXcQ", "dQw4w9WgXcQ", "dQw4w9WgXcQ", "dQw4w9WgXcQ" and, for the payload without a title, "dQw4w9WgXcQ", in this order), no start time, the title "Clip" and no title for the last one, and no component holds the url

#### Scenario: item-video/R1-S9 The start time is read from the query `start` or `t` and is otherwise ignored
- **GIVEN** the `video` type and the url `https://www.youtube.com/watch?v=dQw4w9WgXcQ` with the query added or changed (unit level): `&start=90`, `&t=90`, `&t=90s`, `&t=1m30s`, `&t=1h2m3s`, `&t=359999`, `&start=10&t=20` (both), `&t=1h`, `&t=2m`, `&t=1h30s`, `&t=1m60s`, `&start=0&t=45` (an ignored `start`, a valid `t`), `&start=abc&t=1m30s`, `&t=10&t=20` (the first occurrence counts); and, as ignored cases, `&t=0`, `&start=0`, `&t=0m0s`, `&t=0s`, `&t=360000`, `&t=`, `&t=abc`, `&t=1x`, `&t=-5`, `&t=+90`, `&t=1.5`, `&t=30s1m`, `&t=1m1m`, `&t=١٢` (Arabic-Indic digits), `&T=90`, `&%74=90` (a percent-encoded name), `&t=1H`, `&t=abc&t=20` (the first `t` is invalid, so no start time), `&t=1h2m3s4`, `&start=0&start=30` (only the first `start` counts, and it is ignored), `&t=99999999999999999999` and `#t=90` (the fragment); and the url `https://youtu.be/dQw4w9WgXcQ?t=45`
- **WHEN** `studentView` is called with each payload
- **THEN** the start times are 90, 90, 90, 90, 3723, 359999, 10 (`start` wins), 3600, 120, 3630, 120, 45 (`t` after an ignored `start`), 90, 10 (the first `t`) and 45 for the `youtu.be` url, and every ignored case gives a view with the video id and no start time (no exception, no error)

#### Scenario: item-video/R1-S10 The serialised student view has exactly the allowed keys, in English and Russian
- **GIVEN** the `video` type and two payloads: an English one `{url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&start=90", title: "Past simple"}` and a Russian one `{url: "https://youtu.be/jNQXAC9IVRw", title: null}`
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the English JSON is an object whose keys are exactly `provider`, `videoId`, `startSeconds` and `title`, in this order, with the values "youtube", "dQw4w9WgXcQ", 90 and "Past simple"; the Russian JSON is an object whose keys are exactly `provider` and `videoId`, with no `startSeconds` or `title` key and no `null` value anywhere; and neither JSON contains the sent url, "youtu.be" or "watch"

#### Scenario: item-video/R1-S11 The student view of corrupt data throws without echoing stored values
- **GIVEN** the `video` type and payload records built directly (not validated, unit level): (a) a `null` payload (a stored JSON `null`); (b) a payload with a `null` `url` and the title "Secret-title-777"; (c) a payload with the url "https://secret-777.example.com/watch?v=dQw4w9WgXcQ" (a url that no longer parses as a YouTube video) and the title "Secret-title-888"; (d) a payload with the url "https://www.youtube.com/watch?v=Secret-id-999999" (a bad video id); (e) a payload with the url "https://youtu.be/dQw4w9WgXcQ?si=a b" (a space in the query); (f) a payload with the url "https://youtu.be/dQw4w9WgXcQ?si=a\n" (a newline in the query)
- **WHEN** `studentView` is called with each payload
- **THEN** each call throws `IllegalStateException` (not a `NullPointerException`) with no cause chained and returns no view, and no message contains a stored value, such as "777", "888" or "999"
