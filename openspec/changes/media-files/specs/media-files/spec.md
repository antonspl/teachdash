## ADDED Requirements

### Requirement: R1 A teacher uploads an image or audio file to their library
`POST /api/teacher/media` (multipart, part `file`, CSRF header like other writes) SHALL store the file in the caller's library and return 201 with `{id, kind, contentType, sizeBytes}`. The type comes only from the bytes, by a magic-number sniffer: images JPEG, PNG, WebP, GIF (`kind` `image`), audio MP3, M4A (`kind` `audio`). The stored and returned `contentType` is the sniffed one, never the client's `Content-Type` or the file name. Anything else, including an empty file, SVG and HTML, gives 415 `UNSUPPORTED_FILE_TYPE` and stores nothing. The file belongs to the teacher (`teacher_id`), not to an item. Only a teacher may upload (401 without a session, 403 for another role or without the CSRF header). The upload file name is not stored, not used in a path and not logged. The key is opaque, `ab/cd/<uuid>`, with no teacher id, item id or upload name. Bytes are streamed to a temp file in the target directory with sha256 computed on the way, moved into place atomically, then the row is inserted, so a failure leaves at most bytes without a row, never a row without bytes. The files are stored as uploaded (no transcoding, resizing or EXIF stripping). Binary content has no `en` or `ru` text, so there are no language scenarios.

#### Scenario: media-files/R1-S1 A teacher uploads a JPEG and gets its id
- **GIVEN** a logged-in teacher A and a valid JPEG of 2000 bytes
- **WHEN** teacher A uploads it as the part `file`
- **THEN** the response is 201 with exactly the properties `id`, `kind` "image", `contentType` "image/jpeg" and `sizeBytes` 2000, and there is one `media_files` row with that id, `teacher_id` of teacher A, the same kind, content type and size, the sha256 of the bytes, and a `storage_key` for which the storage holds exactly the uploaded bytes

#### Scenario: media-files/R1-S2 Each allowed type is accepted with its kind
- **GIVEN** a logged-in teacher A and small valid files of the types PNG, WebP, GIF, MP3 with an ID3 tag, MP3 with only a frame sync and M4A
- **WHEN** teacher A uploads each of them
- **THEN** each response is 201 with the kind and content type "image" "image/png", "image" "image/webp", "image" "image/gif", "audio" "audio/mpeg", "audio" "audio/mpeg" and "audio" "audio/mp4" in that order

#### Scenario: media-files/R1-S3 The type comes from the bytes, not from the name or the header
- **GIVEN** a logged-in teacher A, a valid PNG, and an HTML page
- **WHEN** teacher A uploads the PNG with the file name "song.mp3" and the part header `Content-Type: audio/mpeg`, and the HTML page with the file name "photo.png" and the part header `Content-Type: image/png`
- **THEN** the first response is 201 with kind "image" and content type "image/png", and the second is 415 with code `UNSUPPORTED_FILE_TYPE` and no `errors` property, and only the PNG is stored

#### Scenario: media-files/R1-S4 Other types and empty files are rejected and nothing is stored
- **GIVEN** a logged-in teacher A and these files, each declared as `image/png`: an SVG, a PDF, a MP4 video, a text file with a JPEG file name, a file of zero bytes, and a file with only the first 3 bytes of a PNG signature
- **WHEN** teacher A uploads each of them
- **THEN** each response is 415 with code `UNSUPPORTED_FILE_TYPE` and no `errors` property, and the library has no row and the storage has no stored file and no temp file

#### Scenario: media-files/R1-S5 The key and the row hold no upload name, teacher id or item data
- **GIVEN** a logged-in teacher A and a valid GIF
- **WHEN** teacher A uploads it with the file name "Секретный план урока.gif"
- **THEN** the response is 201 and does not contain "Секретный" or "gif" as a name, the `storage_key` matches `^[0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f-]{36}$` with its first two directories equal to the first four characters of the uuid, it does not contain the id of teacher A, and no `media_files` column holds the upload name

#### Scenario: media-files/R1-S6 The same bytes uploaded twice are two files of the library
- **GIVEN** a logged-in teacher A and teacher B, and one valid PNG
- **WHEN** teacher A uploads the PNG twice and teacher B uploads it once
- **THEN** all three responses are 201 with three different ids, three rows with three different `storage_key` values, the same sha256, and the `teacher_id` of A, A and B

#### Scenario: media-files/R1-S7 Only a teacher with the CSRF header can upload
- **GIVEN** a valid PNG, a logged-in admin, a logged-in student, a logged-in teacher A, and a client with no session
- **WHEN** the client with no session, the admin and the student upload it, and teacher A uploads it without the CSRF header
- **THEN** the responses are 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 403 `FORBIDDEN` and 403 `FORBIDDEN`, and nothing is stored

#### Scenario: media-files/R1-S8 The FileStorage contract holds, a failed write leaves nothing, and deleting a teacher removes the rows
- **GIVEN** the `FileStorage` contract run against the disk implementation on a temp directory
- **WHEN** a stream is put under a key and then opened whole, opened from an offset with a length, checked with exists, deleted and checked again, and a put is made with a stream that throws after some bytes
- **THEN** the opened bytes equal the put bytes (whole and in the range), exists is true then false, the failed put throws, leaves no file under the key and no temp file in the directory, and the put returns the sha256 and the size computed while streaming; and deleting a teacher in the database removes the rows of their files by cascade while the bytes stay in the storage (removed later by #265)

### Requirement: R2 Uploads are limited by size per kind and by a library quota, and the teacher can read the limits
The limits SHALL be properties in `application.properties`: image max 10 MB, audio max 30 MB (the kind is the sniffed one), library quota 1 GB per teacher (the sum of `size_bytes` of the teacher's own rows), and the Spring multipart limits SHALL be set explicitly. A file over the limit of its kind gives 413 `FILE_TOO_LARGE` with `limitBytes` (the limit of its kind); a file exactly at the limit is accepted. An upload that would take the library over the quota gives 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes` (the quota); reaching the quota exactly is accepted. A `MaxUploadSizeExceededException` (the request over the multipart limit) is also 413 `FILE_TOO_LARGE`. These responses carry no `errors` property (api-errors R2) and store nothing. The quota check runs under the user row lock (`users.findActiveByIdForUpdate`), so parallel uploads cannot exceed it, and counts only the caller's files. `GET /api/teacher/media/limits` SHALL return 200 with the max size per kind, the allowed types per kind, `usedBytes` and `quotaBytes` of the caller, so the frontend checks a file before sending it and shows usage; only a teacher may call it (401, 403 as in R1).

#### Scenario: media-files/R2-S1 A file exactly at the limit of its kind is accepted
- **GIVEN** a logged-in teacher A, an image limit of L1 bytes and an audio limit of L2 bytes (small values set in the test profile), a valid PNG of exactly L1 bytes and a valid MP3 of exactly L2 bytes
- **WHEN** teacher A uploads each of them
- **THEN** both responses are 201 with `sizeBytes` L1 and L2, and both files are stored

#### Scenario: media-files/R2-S2 A file one byte over the limit of its kind is rejected with that limit
- **GIVEN** a logged-in teacher A, the limits L1 for images and L2 for audio (L2 greater than L1), a valid PNG of L1 plus 1 bytes, and a valid MP3 of L2 plus 1 bytes
- **WHEN** teacher A uploads each of them
- **THEN** the first response is 413 with code `FILE_TOO_LARGE`, `limitBytes` L1 and no `errors` property, the second is 413 with code `FILE_TOO_LARGE`, `limitBytes` L2 and no `errors` property, and no row, stored file or temp file exists

#### Scenario: media-files/R2-S3 A request over the multipart limit is 413 on the real server
- **GIVEN** a logged-in teacher A and the multipart limit of the test profile, and a file of more than that limit
- **WHEN** teacher A uploads the file to the running server
- **THEN** the response is 413 with code `FILE_TOO_LARGE` and no `errors` property, and no row, stored file or temp file exists

#### Scenario: media-files/R2-S4 An upload over the quota is a conflict, reaching it exactly is accepted
- **GIVEN** a logged-in teacher A, a quota of Q bytes (a small value set in the test profile), and teacher A's library holding Q minus 100 bytes in valid PNG files
- **WHEN** teacher A uploads a valid PNG of 101 bytes, and then a valid PNG of 100 bytes
- **THEN** the first response is 409 with code `MEDIA_QUOTA_EXCEEDED`, `limitBytes` Q and no `errors` property, nothing is stored for it, and the second is 201, after which the library holds exactly Q bytes

#### Scenario: media-files/R2-S5 The quota counts only the caller's own files
- **GIVEN** a quota of Q bytes, teacher B whose library holds Q bytes, and a logged-in teacher A with an empty library
- **WHEN** teacher A uploads a valid PNG of 100 bytes
- **THEN** the response is 201, and teacher B's usage is still Q bytes and teacher A's is 100

#### Scenario: media-files/R2-S6 Parallel uploads cannot exceed the quota
- **GIVEN** a logged-in teacher A, a quota of Q bytes and a library holding Q minus 250 bytes, and 6 valid PNG files of 100 bytes
- **WHEN** teacher A uploads the 6 files in parallel (`support/Parallel`)
- **THEN** exactly 2 responses are 201, the other 4 are 409 `MEDIA_QUOTA_EXCEEDED`, none is 500, the library holds Q minus 50 bytes, and exactly 2 files were added to the storage

#### Scenario: media-files/R2-S7 A teacher reads the limits and the usage
- **GIVEN** a logged-in teacher A with one PNG of 1000 bytes and one MP3 of 2000 bytes, teacher B with one PNG of 500 bytes, and the default limits
- **WHEN** teacher A requests `GET /api/teacher/media/limits`
- **THEN** the response is 200 with the max size 10485760 for images and 31457280 for audio, the allowed types `image/jpeg`, `image/png`, `image/webp`, `image/gif` for images and `audio/mpeg`, `audio/mp4` for audio, `usedBytes` 3000 (teacher B's file is not counted) and `quotaBytes` 1073741824; after a rejected upload (415, 413 or 409) `usedBytes` is unchanged

#### Scenario: media-files/R2-S8 Only a teacher can read the limits
- **GIVEN** a client with no session, a logged-in admin and a logged-in student
- **WHEN** each of them requests `GET /api/teacher/media/limits`
- **THEN** the responses are 401 `UNAUTHENTICATED`, 403 `FORBIDDEN` and 403 `FORBIDDEN`

### Requirement: R3 The owner teacher reads a file, with Range
`GET /api/media/{id}` SHALL return the stored bytes to the teacher who owns the file and to nobody else: a foreign, unknown or malformed id, and any other user (another teacher, a student, an admin), gets 404 `NOT_FOUND` with no `errors` property; a request with no session gets 401. The path is shared so that a later change (#229) can add the student rule. With no `Range` header the response is 200 with the full body, `Content-Length` and `Accept-Ranges: bytes`. `Range: bytes=a-b` and the suffix `bytes=-n` give 206 with the bytes and `Content-Range: bytes a-b/size`; a range that cannot be satisfied gives 416 with `Content-Range: bytes */size`. Every media response SHALL carry `Content-Type` from the stored sniffed type, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'`, `Cache-Control: private` and `Content-Disposition: inline`, and SHALL NOT be compressed (no `Content-Encoding`; Caddy's `encode` does not apply to the path). The bytes are read through `FileStorage.open(key, offset, length)`.

#### Scenario: media-files/R3-S1 The owner reads the whole file with the safe headers
- **GIVEN** a logged-in teacher A who uploaded a valid MP3 of 5000 bytes
- **WHEN** teacher A requests `GET /api/media/{id}` with `Accept-Encoding: gzip`
- **THEN** the response is 200 with a body equal to the uploaded bytes, `Content-Length` 5000, `Accept-Ranges` "bytes", `Content-Type` "audio/mpeg", `X-Content-Type-Options` "nosniff", `Content-Security-Policy` "sandbox; default-src 'none'", `Cache-Control` "private", `Content-Disposition` "inline" with no file name, and no `Content-Encoding`

#### Scenario: media-files/R3-S2 A byte range and a suffix range give 206
- **GIVEN** a logged-in teacher A who uploaded a valid MP3 of 5000 bytes
- **WHEN** teacher A requests the file with `Range: bytes=100-199`, with `Range: bytes=-500` and with `Range: bytes=4999-4999`
- **THEN** the responses are 206 with the bytes 100 to 199, the last 500 bytes and the last byte, `Content-Range` "bytes 100-199/5000", "bytes 4500-4999/5000" and "bytes 4999-4999/5000", and each carries `Accept-Ranges`, `Content-Type` "audio/mpeg" and the safe headers of R3-S1

#### Scenario: media-files/R3-S3 An unsatisfiable range gives 416
- **GIVEN** a logged-in teacher A who uploaded a valid MP3 of 5000 bytes
- **WHEN** teacher A requests the file with `Range: bytes=5000-5100` and with `Range: bytes=9000-`
- **THEN** both responses are 416 with `Content-Range` "bytes */5000" and the safe headers of R3-S1, and have no file bytes in the body

#### Scenario: media-files/R3-S4 Another teacher, an admin and a student get 404, a stranger gets 401
- **GIVEN** a file of teacher A, a logged-in teacher B, a logged-in admin, a logged-in student of teacher A, and a client with no session
- **WHEN** teacher B, the admin and the student request `GET /api/media/{id}` of that file, and the client with no session requests it
- **THEN** the first three responses are 404 with code `NOT_FOUND` and no `errors` property and contain none of the file's bytes or its content type, and the last is 401 `UNAUTHENTICATED`

#### Scenario: media-files/R3-S5 An unknown or malformed id is 404
- **GIVEN** a logged-in teacher A who owns a file
- **WHEN** teacher A requests `GET /api/media/` with a random unknown uuid, with "not-a-uuid" and with the id of a file deleted from the database
- **THEN** each response is 404 with code `NOT_FOUND` and no `errors` property

#### Scenario: media-files/R3-S6 The stored type is served, not the client's header
- **GIVEN** a logged-in teacher A who uploaded a valid PNG with the part header `Content-Type: text/html` and the file name "page.html", and a valid M4A
- **WHEN** teacher A requests both files
- **THEN** the first response has `Content-Type` "image/png" and the second "audio/mp4", both with `X-Content-Type-Options` "nosniff" and no file name in any header
