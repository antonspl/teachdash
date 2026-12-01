## MODIFIED Requirements

### Requirement: R3 The owner teacher or an entitled student reads a file, with Range
`GET /api/media/{id}` SHALL serve a library file to its teacher, and to a student when an item in a lesson open to them references it and it belongs to that course's teacher; an answer file only to its student and to the teacher it belongs to, while the student is still theirs. Anyone else, bad ids and missing bytes get one identical 404 `NOT_FOUND`, no session 401. Range, headers, `ETag` and the access check before `If-Match` and `If-None-Match` are in the scenarios.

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

#### Scenario: media-files/R3-S15 A student reads their own answer file with the safe headers, Range and ETag
- **GIVEN** a logged-in student Anna of teacher A with an answer file F of 3000 bytes (WebM, uploaded through R4) linked to her answer or not linked yet
- **WHEN** Anna requests `GET /api/media/{F}` with `Accept-Encoding: gzip`, with `Range: bytes=100-199`, with `If-None-Match` equal to its `ETag`, and with a non-matching `If-Match`
- **THEN** the first response is 200 with a body equal to the stored bytes and the same headers as R3-S1 (`Content-Type` "audio/webm", `nosniff`, the sandbox CSP, `Cache-Control` "private, no-cache", the quoted sha256 `ETag`, `Accept-Ranges`, no `Content-Encoding`, no file name), the second is 206 with the bytes 100 to 199 and `Content-Range` "bytes 100-199/3000", the third is 304 with an empty body and the same `ETag`, and the fourth is 412 with an empty body

#### Scenario: media-files/R3-S16 The teacher of the student listens, and loses access when the student is no longer theirs
- **GIVEN** a logged-in teacher A with the students Anna and Борис, an answer file F of Anna (WebM) and a second answer file G of Борис (MP4), the `ETag` of F from Anna's first response
- **WHEN** teacher A requests F and G, with `Range: bytes=0-99` and with `If-None-Match` equal to the `ETag`, and then teacher A removes Anna from their students and requests F again, also with the `If-None-Match`
- **THEN** the first requests are 200 (the whole file, `Content-Type` "audio/webm" and "audio/mp4"), 206 and 304 as for the student, and after the removal the response for F is 404 `NOT_FOUND` with no `ETag` (not 304), although `media_files.teacher_id` is still teacher A's, while G is still 200

#### Scenario: media-files/R3-S17 Nobody else reads an answer file, and no item link opens it
- **GIVEN** an answer file F of Anna (a student of teacher A, with a lesson open for her), another student Борис of teacher A and a student Вера of teacher B with lessons open for them, teacher B, an admin, a student of teacher A whose assignment was removed, a client with no session, and an `item_media` row linking F to an image item in the lesson open for Anna and Борис (written directly to the database, since items refuse it)
- **WHEN** Борис, Вера, teacher B, the admin and the removed student each request `GET /api/media/{F}` (also with `If-None-Match` of its `ETag`) and the client with no session requests it; and Anna requests a library file L of teacher A that no item references
- **THEN** every response from a logged-in client is 404 `NOT_FOUND` with no `errors` property, no `ETag`, none of the file's bytes or content type, and bodies equal apart from `instance` (also to the 404 of an unknown id), the one without a session is 401 `UNAUTHENTICATED`, and Anna's request for L is 404 too

#### Scenario: media-files/R3-S18 A removed student still reads their own answer file, their former teacher no longer does
- **GIVEN** a teacher A with a student Anna and her answer file F (WebM) that teacher A read once with a 200
- **WHEN** teacher A removes Anna from their students, and then Anna and teacher A each request `GET /api/media/{F}`
- **THEN** Anna's response is 200 with the whole file (she owns it until media-cleanup deletes it) and teacher A's is 404 `NOT_FOUND`, although `media_files.teacher_id` is still teacher A's

#### Scenario: media-files/R3-S19 A student moved to another teacher does not open their old answer files for the new teacher
- **GIVEN** teacher A with a student Anna and her answer file F (WebM, `teacher_id` of teacher A) that Anna read once (its `ETag` known), a teacher B, and a clock that has not passed the cleanup grace
- **WHEN** teacher A removes Anna from their students, teacher B adds Anna to theirs, and then teacher B, teacher A and Anna each request `GET /api/media/{F}` (teacher B also with `If-None-Match` equal to the `ETag`)
- **THEN** teacher B's response is 404 `NOT_FOUND` with no `errors` property, no `ETag`, none of the file's bytes or content type, and a body equal apart from `instance` to the 404 of an unknown id (not 304); teacher A's response is 404 too, Anna's is 200 with the whole file, and `media_files.teacher_id` is still teacher A's

## ADDED Requirements

### Requirement: R4 A student uploads an answer file, within a size limit and a quota of their own
`POST /api/student/media` (part `file`) SHALL store a recording as an answer file, 201 `{id, kind, contentType, sizeBytes}`. Checks in order: authentication, role, CSRF, the student's teacher (none: 404), a `Content-Length` over the limit plus the allowance (413 before the body is parsed), the container (WebM or MP4 only, else 415), size over 10 MB (413 `FILE_TOO_LARGE`), the student quota (409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes`), the teacher answer cap (409, no `limitBytes`).

#### Scenario: media-files/R4-S1 A student uploads a WebM and an MP4 recording and gets their ids
- **GIVEN** a logged-in student Anna of teacher A, a valid WebM of 800 bytes (the EBML header with DocType "webm", as Chrome records Opus) and small valid MP4 files with the major brands `M4A `, `isom`, `mp42` and `dash`
- **WHEN** Anna uploads each of them as the part `file`
- **THEN** every response is 201 with exactly the properties `id`, `kind` "audio", `contentType` and `sizeBytes`, the content type "audio/webm" for the WebM and "audio/mp4" for the MP4 files; there is one `media_files` row per upload with `student_id` of Anna, `teacher_id` of teacher A, the same kind, content type and size, the sha256 of the bytes, a `storage_key` for which the storage holds exactly the uploaded bytes (no conversion), and no `item_media` or `answer_media` row

#### Scenario: media-files/R4-S10 The WebM header is parsed element by element, not at a fixed offset
- **GIVEN** a logged-in student Anna of teacher A and four WebM files: one whose EBML header holds extra elements (EBMLVersion, EBMLReadVersion, EBMLMaxIDLength, EBMLMaxSizeLength) before the DocType so that the DocType "webm" starts at byte 40, one with the elements in another order, one with the DocType "webm" starting after the first 64 bytes, and one whose header length claims more bytes than the file holds
- **WHEN** Anna uploads each of them
- **THEN** the first two are 201 with `contentType` "audio/webm", the third and the fourth are 415 `UNSUPPORTED_FILE_TYPE` and nothing is stored for them

#### Scenario: media-files/R4-S11 A request announced as too large by its Content-Length is refused before its body is read
- **GIVEN** the test limits of R4-S5 (answer file 1000 bytes, allowance `teachdash.media.answer-upload-allowance-bytes` 100 in the test profile, so the threshold is 1100, below the multipart limit 2500; production allowance 65536), a logged-in student Anna of teacher A, and a chunked upload (no `Content-Length`) of a valid WebM of 1001 bytes
- **WHEN** a raw socket test sends the headers of a multipart upload by Anna with `Content-Length: 1101`, then another with `Content-Length: 2400`, then one with `Content-Length: 2400` and a partial body, each with no further bytes, and reads the response within a timeout; and Anna sends the chunked upload
- **THEN** each of the three raw responses is 413 `FILE_TOO_LARGE` with `limitBytes` 1000 and no `errors` property, received within the timeout while the body is still unsent; the chunked upload is 413 `FILE_TOO_LARGE` with `limitBytes` 1000 from the existing size check; nothing is stored in the storage or in `media_files` for any of them

#### Scenario: media-files/R4-S12 The teacher's answer cap counts the answer files of all their students, also removed ones, and not the library
- **GIVEN** the test limits of R4-S5 and a teacher answer cap of 4000 bytes (`teachdash.media.teacher-answer-quota-bytes`, production 5368709120), teacher A with the students Борис (answer files of 900 bytes) and Вера (none) and a removed student Anna whose answer files of 3000 bytes are not yet cleaned, a library of teacher A holding 4900 bytes, and a student Глеб of teacher B with answer files of 3000 bytes
- **WHEN** Вера uploads a valid WebM of 101 bytes and then one of 100 bytes, and then Борис uploads one of 100 bytes
- **THEN** the first response is 409 `MEDIA_QUOTA_EXCEEDED` with no `limitBytes` and no `errors` property and no number from the other students' usage, with no row and nothing stored; the second is 201 (the answer files of teacher A then hold exactly 4000 bytes: Anna's 3000, Борис's 900 and Вера's 100); the third is 409 of the same shape; the library files of teacher A and the files of teacher B's student do not count, and a student's own 409 at the student quota (R4-S6) still carries `limitBytes` 3000

#### Scenario: media-files/R4-S13 A Content-Length over the threshold is checked only after authentication, role, CSRF and the teacher lookup
- **GIVEN** the test limits of R4-S11, a logged-in student Anna of teacher A, a logged-in student Вера with no teacher, a logged-in teacher A, and a client with no session
- **WHEN** each of them sends the headers of a multipart upload to `POST /api/student/media` with `Content-Length: 2400` and no body (Anna also once without the CSRF header, the others with it), and a raw socket test reads each response within a timeout
- **THEN** the responses are 401 `UNAUTHENTICATED` for the client with no session, 403 `FORBIDDEN` for teacher A, 404 `NOT_FOUND` for Вера, 403 `CSRF_INVALID` for Anna without the header, and 413 `FILE_TOO_LARGE` with `limitBytes` 1000 only for Anna with the header; the first four are never 413; nothing is stored

#### Scenario: media-files/R4-S14 When the student quota and the teacher cap are both exceeded, the student quota answer is returned
- **GIVEN** the test limits of R4-S12, a logged-in student Anna of teacher A whose answer files hold 2950 bytes (student quota 3000), a student Борис of teacher A whose answer files hold 1000 bytes (so the answer files of teacher A hold 3950 bytes, cap 4000), and a valid WebM of 101 bytes
- **WHEN** Anna uploads the WebM
- **THEN** the response is 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes` 3000 and no `errors` property (not the cap's answer without `limitBytes`), and nothing is stored

#### Scenario: media-files/R4-S15 An upload that brings the teacher's answer total to exactly the cap succeeds, one byte over is refused
- **GIVEN** the test limits of R4-S12, teacher A whose answer files hold 3899 bytes (a removed student Anna's 3000 and Борис's 899, not yet cleaned) and a student Вера of teacher A with no earlier files, and valid WebM files of 102, 101 and 100 bytes
- **WHEN** Вера uploads the file of 102 bytes, then the one of 101 bytes, then the one of 100 bytes
- **THEN** the first response is 409 `MEDIA_QUOTA_EXCEEDED` (the total would be 4001) with no `limitBytes` and no `errors` property and nothing stored; the second is 201 and the answer files of teacher A then hold exactly 4000 bytes; the third is 409 of the same shape as the first; the bounded overshoot under parallel uploads of different students is not tested (design Risks)

#### Scenario: media-files/R4-S2 Other types are refused, and the teacher upload rules stay as they are
- **GIVEN** a logged-in student Anna of teacher A, a logged-in teacher A, and these files: a JPEG, a PNG, an MP3, a WAV, an Ogg file, an HTML page declared as `audio/webm`, an EBML file with DocType "matroska", a WebM cut inside the header, a file starting with a truncated `ftyp` box of fewer than 12 bytes, a text file named "voice.webm", an MP4 file with the major brand `qt  `, one with `heic`, one with `avif` and one with `mif1`, plus a valid WebM and a valid MP4 with the brand `mp42`
- **WHEN** Anna uploads the first fourteen of them to `POST /api/student/media`, and teacher A uploads the valid WebM and the `mp42` MP4 to `POST /api/teacher/media`
- **THEN** each of Anna's responses is 415 `UNSUPPORTED_FILE_TYPE` with no `errors` property and nothing is stored, and each of teacher A's responses is 415 too (media-files R1 and R1-S4 are unchanged: an answer file type is not a library type)

#### Scenario: media-files/R4-S3 A missing file, a malformed request, a wrong role, a deactivated student and a missing CSRF header are refused
- **GIVEN** a valid WebM, a logged-in student Anna of teacher A, a logged-in teacher A, a logged-in admin, a student who logged in and is then deactivated, and a client with no session
- **WHEN** Anna sends a multipart upload with no part `file`, one with the part `file` of zero bytes, one with a JSON body, one with an empty non-multipart body, one with `Content-Type: multipart/form-data` and no boundary, and one without the CSRF header, the client with no session, teacher A, the admin and the deactivated student upload the WebM to `POST /api/student/media`, and Anna uploads the WebM to `POST /api/teacher/media`
- **THEN** the responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "file", code: "REQUIRED"}]` (four times), 400 `MALFORMED_REQUEST` with no `errors` property, 403 `CSRF_INVALID`, 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 403 `FORBIDDEN`, 401 `UNAUTHENTICATED` and, for Anna on the teacher endpoint, 403 `FORBIDDEN`, and nothing is stored

#### Scenario: media-files/R4-S4 A student with no teacher gets 404 before anything is read or stored
- **GIVEN** the test limits of R4-S5, a logged-in student Вера with no `teacher_students` row (removed by her teacher), a valid WebM, an HTML page, a valid WebM of 1500 bytes (above the answer limit of 1000, below the multipart limit of 2500) and a valid WebM of 2600 bytes (above the multipart limit)
- **WHEN** Вера uploads each of them
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property (not 415 and not 413), and no row, stored file or temp file exists

#### Scenario: media-files/R4-S5 An answer file at the limit is accepted, one byte over is rejected with the limit, also over the multipart limit, where the path decides the limit reported
- **GIVEN** the test profile limits of design D7 (answer file 1000 bytes, student quota 3000, multipart 2500, library audio limit 2000, teacher quota 5000), a logged-in student Anna of teacher A, a logged-in teacher A, and valid WebM files of 1000, 1001 and 2600 bytes and a valid PNG padded to 2600 bytes
- **WHEN** Anna uploads each WebM to the running server, and teacher A uploads the padded PNG to `POST /api/teacher/media`
- **THEN** the first response is 201 with `sizeBytes` 1000, the second and the third are 413 `FILE_TOO_LARGE` with `limitBytes` 1000 (the third is over the multipart limit, and still reports the answer limit of the student path) and no `errors` property, only the first file is stored, the teacher's response is 413 with `limitBytes` 2000 as in R2-S3, and the production values of the properties are 10485760 and 209715200

#### Scenario: media-files/R4-S6 The quota counts the student's own answer files only, and reaching it exactly is accepted
- **GIVEN** the test limits of R4-S5, a logged-in student Anna whose answer files hold 2900 bytes (one of 500 bytes uploaded and never submitted among them), a student Борис of teacher B with 3000 bytes, and teacher A whose library holds 4900 bytes
- **WHEN** Anna uploads a valid WebM of 101 bytes and then one of 100 bytes, and then Борис uploads a valid WebM of 100 bytes
- **THEN** the first response is 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes` 3000 and no `errors` property, with no row and nothing stored, the second is 201 and Anna's answer files then hold exactly 3000 bytes (the never-submitted file counts until media-cleanup deletes it), the third is 409 (the quota of Борис is his own); teacher A's library usage stays 4900 (limits `usedBytes` 4900) and a later library upload of a valid PNG of 100 bytes by teacher A is 201, so the answer files count neither in the teacher's quota nor in each other's

#### Scenario: media-files/R4-S7 Parallel uploads of one student cannot exceed the quota
- **GIVEN** the test limits of R4-S5, a logged-in student Anna whose answer files hold 2750 bytes, and 6 valid WebM files of 100 bytes
- **WHEN** Anna uploads the 6 files in parallel (`support/Parallel`)
- **THEN** exactly 2 responses are 201, the other 4 are 409 `MEDIA_QUOTA_EXCEEDED`, none is 500, Anna's answer files hold 2950 bytes, nothing is written to storage or `media_files` for a rejected upload, and the storage holds exactly 2 new files

#### Scenario: media-files/R4-S8 An answer file belongs to the student's teacher and is invisible to the teacher's library and to items
- **GIVEN** a student Anna of teacher A and a student Вера of teacher B, each with an uploaded answer file (F and H), teacher A with a library audio file L and the `item-audio` and `item-image` types
- **WHEN** teacher A adds an audio item with the `mediaId` F, an audio item with H, and an image item with F, and teacher A requests `GET /api/teacher/media/limits`
- **THEN** the item responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "payload.mediaId", code: "INVALID_FORMAT"}]` (as for an unknown file), no `item_media` row exists, `F` has `teacher_id` of teacher A and `H` of teacher B, and the limits show `usedBytes` of the library only (L)

#### Scenario: media-files/R4-S9 Deleting a student's user row removes the rows of their answer files after the assignment has ended
- **GIVEN** a student Anna of teacher A with two answer files, one linked by her answer to a voice-recording item, and a student Борис with one linked answer file
- **WHEN** teacher A removes Anna from their students (which ends her assignments and deletes her answers and links), and then Anna's user row is deleted in the database
- **THEN** after the first step Anna's answers and `answer_media` row are gone and her two `media_files` rows stay; the delete of the user row succeeds, Anna's `media_files` rows are gone by cascade, Борис's rows and link stay, and the bytes of Anna's files stay in the storage (removed later by media-cleanup R2)
