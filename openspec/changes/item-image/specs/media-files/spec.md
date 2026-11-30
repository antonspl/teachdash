## RENAMED Requirements

- FROM: `### Requirement: R3 The owner teacher reads a file, with Range`
- TO: `### Requirement: R3 The owner teacher or an entitled student reads a file, with Range`

## MODIFIED Requirements

### Requirement: R3 The owner teacher or an entitled student reads a file, with Range
`GET /api/media/{id}` SHALL serve the owner teacher, and a student for whom an item in a lesson open to that student (a `lesson_access` row for the student and the lesson, joined `item_media` to `items`, `parts` and `lessons`) references the file, when the file also belongs to the teacher of that course (others, admins, bad ids and missing bytes: 404 `NOT_FOUND` with one identical body; no session: 401), with Range (206, 416; multi-range or bad `Range`: 200). A 200 and a 206 have the stored `Content-Type`; a 304 has the `ETag` and `Cache-Control` but no `Content-Type` (RFC 9110 section 15.4.5). Every response, for the student too, has `nosniff`, a `sandbox` CSP, the sha256 `ETag` and no compression. The access check comes first, then `If-Match`, so a student whose lesson is closed gets 404 even with a matching `If-None-Match`.

#### Scenario: media-files/R3-S1 The owner reads the whole file with the safe headers
- **GIVEN** a logged-in teacher A who owns a stored MP3 of 5000 bytes
- **WHEN** teacher A requests `GET /api/media/{id}` with `Accept-Encoding: gzip`
- **THEN** the response is 200 with a body equal to the stored bytes, `Content-Length` 5000, `Accept-Ranges` "bytes", `Content-Type` "audio/mpeg", `X-Content-Type-Options` "nosniff", `Content-Security-Policy` "sandbox; default-src 'none'", `Cache-Control` exactly "private, no-cache" (Spring Security's default no-store headers do not replace it, and there is no `Pragma` or `Expires`), `ETag` equal to the quoted sha256 of the bytes, `Content-Disposition` "inline" with no file name, and no `Content-Encoding`

#### Scenario: media-files/R3-S2 A byte range and a suffix range give 206
- **GIVEN** a logged-in teacher A who owns a stored MP3 of 5000 bytes
- **WHEN** teacher A requests the file with `Range: bytes=100-199`, with `Range: bytes=-500` and with `Range: bytes=4999-4999`
- **THEN** the responses are 206 with the bytes 100 to 199, the last 500 bytes and the last byte, `Content-Range` "bytes 100-199/5000", "bytes 4500-4999/5000" and "bytes 4999-4999/5000", and each carries `Accept-Ranges`, `Content-Type` "audio/mpeg" and the safe headers of R3-S1

#### Scenario: media-files/R3-S3 An open end and an end beyond the size are clamped
- **GIVEN** a logged-in teacher A who owns a stored MP3 of 5000 bytes
- **WHEN** teacher A requests the file with `Range: bytes=0-` and with `Range: bytes=4000-9999`
- **THEN** the responses are 206 with the whole file and the bytes 4000 to 4999, `Content-Range` "bytes 0-4999/5000" and "bytes 4000-4999/5000", and the safe headers of R3-S1

#### Scenario: media-files/R3-S4 A range that cannot be satisfied gives 416
- **GIVEN** a logged-in teacher A who owns a stored MP3 of 5000 bytes
- **WHEN** teacher A requests the file with `Range: bytes=5000-5100` and with `Range: bytes=9000-`
- **THEN** both responses are 416 with `Content-Range` "bytes */5000" and the safe headers of R3-S1, and have no file bytes in the body

#### Scenario: media-files/R3-S5 A multi-range or malformed Range is ignored
- **GIVEN** a logged-in teacher A who owns a stored MP3 of 5000 bytes
- **WHEN** teacher A requests the file with `Range: bytes=0-9,20-29`, `Range: bytes=abc`, `Range: bytes=5-2` and `Range: items=0-9`
- **THEN** each response is 200 with the full body, `Content-Length` 5000 and the safe headers of R3-S1, and none is 500

#### Scenario: media-files/R3-S10 If-Range applies the Range only for the current ETag
- **GIVEN** a logged-in teacher A who owns a stored MP3 of 5000 bytes and the `ETag` of its first response
- **WHEN** teacher A requests the file with `Range: bytes=0-99` and `If-Range` equal to that `ETag`, and with `Range: bytes=0-99` and `If-Range` of another value
- **THEN** the first response is 206 with the first 100 bytes and `Content-Range` "bytes 0-99/5000", and the second is 200 with the full body

#### Scenario: media-files/R3-S6 A matching If-None-Match gives 304
- **GIVEN** a logged-in teacher A who owns a stored MP3 and the `ETag` of its first response
- **WHEN** teacher A requests the file with `If-None-Match` equal to that `ETag`, and with `If-None-Match` of another value
- **THEN** the first response is 304 with an empty body and the same `ETag` and `Cache-Control` "private, no-cache" and no `Content-Type`, and the second is 200 with the full body

#### Scenario: media-files/R3-S7 Another teacher, an admin and a student get 404, a stranger gets 401
- **GIVEN** a file F of teacher A, a logged-in teacher B, a logged-in admin, a logged-in student of teacher A with no open lesson using F (F unreferenced; F referenced only by an item of a closed lesson; and a student whose assignment and lesson access were removed, and a student of a deactivated teacher, whose assignments the deactivation removed), a logged-in student of teacher B, a file G of teacher B that an item of a lesson open to the student of teacher A references (written directly to the database, since item-image R2 refuses it), and a client with no session
- **WHEN** teacher B, the admin and each of those students request `GET /api/media/{id}` of F (also with `If-None-Match` of its `ETag`), the student of teacher A requests G, and the client with no session requests F
- **THEN** every response from the logged-in clients is 404 with code `NOT_FOUND` and no `errors` property, carries no `ETag` and contains none of the file's bytes or its content type, all those bodies are equal apart from `instance`, and the last is 401 `UNAUTHENTICATED`

#### Scenario: media-files/R3-S8 An unknown or malformed id is 404
- **GIVEN** a logged-in teacher A who owns a file
- **WHEN** teacher A requests `GET /api/media/` with a random unknown uuid, with "not-a-uuid" and with the id of a file whose row was deleted
- **THEN** each response is 404 with code `NOT_FOUND` and no `errors` property

#### Scenario: media-files/R3-S9 The stored type is served, not the client's header
- **GIVEN** a logged-in teacher A who uploaded a valid PNG with the part header `Content-Type: text/html` and the file name "page.html", and a valid M4A
- **WHEN** teacher A requests both files
- **THEN** the first response has `Content-Type` "image/png" and the second "audio/mp4", both with `X-Content-Type-Options` "nosniff" and no file name in any header

#### Scenario: media-files/R3-S11 If-Match is checked before If-None-Match and Range
- **GIVEN** a logged-in teacher A who owns a stored MP3 of 5000 bytes and the quoted `ETag` of its first response
- **WHEN** teacher A requests the file with `If-Match` of another quoted value, with the weak `If-Match: W/"<etag>"`, with `If-Match: *`, with `If-Match` equal to that `ETag`, with a non-matching `If-Match` together with an `If-None-Match` equal to that `ETag`, and with a non-matching `If-Match` together with `Range: bytes=0-99`
- **THEN** the first and the second (strong comparison) responses are 412 with an empty body and no `Content-Range`, the third and the fourth are 200 with the full body and the safe headers of R3-S1, the fifth is 412 (not 304) and the sixth is 412 (not 206)

#### Scenario: media-files/R3-S12 A row whose bytes are missing from the storage is a 404
- **GIVEN** a logged-in teacher A who owns a `media_files` row whose bytes are missing from the storage (for example after a restore of the database without the media volume)
- **WHEN** teacher A requests `GET /api/media/{id}` of that row, and requests an unknown id
- **THEN** the first response is 404 with code `NOT_FOUND`, no `errors` property and the same body as the second response (the unknown id) apart from `instance`, with no `ETag` and none of the row's metadata

#### Scenario: media-files/R3-S13 A student of an open lesson that uses the file reads it
- **GIVEN** an image F1 of 3000 bytes of teacher A, an image item for F1 in a lesson open for the logged-in student Anna of teacher A
- **WHEN** Anna requests `GET /api/media/{F1}` with `Accept-Encoding: gzip`, with `Range: bytes=100-199`, with `If-None-Match` equal to its `ETag`, and with a non-matching `If-Match`
- **THEN** the first response is 200 with a body equal to the stored bytes and the same headers as R3-S1 (`Content-Type` "image/png", `nosniff`, the sandbox CSP, `Cache-Control` "private, no-cache", the quoted sha256 `ETag`, `Accept-Ranges`, no `Content-Encoding`), the second is 206 with the bytes 100 to 199 and `Content-Range` "bytes 100-199/3000", the third is 304 with an empty body and the same `ETag`, and the fourth is 412 with an empty body

#### Scenario: media-files/R3-S14 The student loses access when the lesson is closed or the item no longer uses the file
- **GIVEN** an image F1 of teacher A used by an image item in a lesson open for the logged-in student Anna, whose first request returned 200 and the `ETag`, and a second student Boris of teacher A to whom the lesson is closed
- **WHEN** Anna requests the file with `If-None-Match` equal to that `ETag` after teacher A closes the lesson for her, then again after teacher A opens it, and then after teacher A edits the item to use another file F2; Boris requests the file throughout
- **THEN** after the close Anna's response is 404 `NOT_FOUND` with no `ETag` (not 304), after the reopen it is 304, after the edit it is 404 again, F2 gives Anna 404 before the edit and 200 after it (a lesson open for her now uses it), and every response to Boris is 404
