## MODIFIED Requirements

### Requirement: R4 A student uploads an answer file, within a size limit and a quota of their own
`POST /api/student/media` (part `file`, CSRF header) SHALL store an answer file and return 201 `{id, kind, contentType, sizeBytes}`. The bytes decide the type: WebM (EBML, DocType `webm`) or MP4 (`ftyp`, brand not on the deny list), kind `audio`; JPEG, PNG or WebP by the library rules, kind `image`; any other type is 415. Files are stored as uploaded, EXIF included. No teacher: 404. At most 10 MB (413 `FILE_TOO_LARGE`) and 200 MB per student (409 `MEDIA_QUOTA_EXCEEDED`), with `limitBytes`; the quota is checked under the user-row lock.

#### Scenario: media-files/R4-S1 A student uploads a WebM and an MP4 recording and gets their ids
- **GIVEN** a logged-in student Anna of teacher A, a valid WebM of 800 bytes (the EBML header with DocType "webm", as Chrome records Opus) and small valid MP4 files with the major brands `M4A `, `isom`, `mp42` and `dash`
- **WHEN** Anna uploads each of them as the part `file`
- **THEN** every response is 201 with exactly the properties `id`, `kind` "audio", `contentType` and `sizeBytes`, the content type "audio/webm" for the WebM and "audio/mp4" for the MP4 files; there is one `media_files` row per upload with `student_id` of Anna, `teacher_id` of teacher A, the same kind, content type and size, the sha256 of the bytes, a `storage_key` for which the storage holds exactly the uploaded bytes (no conversion), and no `item_media` or `answer_media` row

#### Scenario: media-files/R4-S10 The WebM header is parsed element by element, not at a fixed offset
- **GIVEN** a logged-in student Anna of teacher A and four WebM files: one whose EBML header holds extra elements (EBMLVersion, EBMLReadVersion, EBMLMaxIDLength, EBMLMaxSizeLength) before the DocType so that the DocType "webm" starts at byte 40, one with the elements in another order, one with the DocType "webm" starting after the first 64 bytes, and one whose header length claims more bytes than the file holds
- **WHEN** Anna uploads each of them
- **THEN** the first two are 201 with `contentType` "audio/webm", the third and the fourth are 415 `UNSUPPORTED_FILE_TYPE` and nothing is stored for them

#### Scenario: media-files/R4-S2 Other types are refused, and the teacher upload rules stay as they are
- **GIVEN** a logged-in student Anna of teacher A, a logged-in teacher A, and these files: a GIF, an SVG image, an MP3, a WAV, an Ogg file, an HTML page declared as `audio/webm`, an EBML file with DocType "matroska", a WebM cut inside the header, a file starting with a truncated `ftyp` box of fewer than 12 bytes, a text file named "voice.webm", an MP4 file with the major brand `qt  `, one with `heic`, one with `avif` and one with `mif1`, plus a valid WebM and a valid MP4 with the brand `mp42`
- **WHEN** Anna uploads the first fourteen of them to `POST /api/student/media`, and teacher A uploads the valid WebM and the `mp42` MP4 to `POST /api/teacher/media`
- **THEN** each of Anna's responses is 415 `UNSUPPORTED_FILE_TYPE` with no `errors` property and nothing is stored, and each of teacher A's responses is 415 too (media-files R1 and R1-S4 are unchanged: an audio answer file type is not a library type)

#### Scenario: media-files/R4-S3 A missing file, a malformed request, a wrong role, a deactivated student and a missing CSRF header are refused
- **GIVEN** a valid WebM, a logged-in student Anna of teacher A, a logged-in teacher A, a logged-in admin, a student who logged in and is then deactivated, and a client with no session
- **WHEN** Anna sends a multipart upload with no part `file`, one with the part `file` of zero bytes, one with `Content-Type: multipart/form-data` and no boundary, and one without the CSRF header, the client with no session, teacher A, the admin and the deactivated student upload the WebM to `POST /api/student/media`, and Anna uploads the WebM to `POST /api/teacher/media`
- **THEN** the responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "file", code: "REQUIRED"}]` (twice), 400 `MALFORMED_REQUEST` with no `errors` property, 403 `CSRF_INVALID`, 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 403 `FORBIDDEN`, 401 `UNAUTHENTICATED` and, for Anna on the teacher endpoint, 403 `FORBIDDEN`, and nothing is stored

#### Scenario: media-files/R4-S4 A student with no teacher gets 404 before anything is read or stored
- **GIVEN** the test limits of R4-S5, a logged-in student Вера with no `teacher_students` row (removed by her teacher), a valid WebM, an HTML page, a valid WebM of 1500 bytes (above the answer limit of 1000, below the multipart limit of 2500) and a valid WebM of 2600 bytes (above the multipart limit)
- **WHEN** Вера uploads each of them
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property (not 415 and not 413), and no row, stored file or temp file exists

#### Scenario: media-files/R4-S5 An answer file at the limit is accepted, one byte over is rejected with the limit, also over the multipart limit, where the path decides the limit reported
- **GIVEN** the test profile limits of design D7 (answer file 1000 bytes, student quota 3000, multipart 2500, library audio limit 2000, teacher quota 5000), a logged-in student Anna of teacher A, a logged-in teacher A, and valid WebM files of 1000, 1001 and 2600 bytes and a valid PNG padded to 2600 bytes
- **WHEN** Anna uploads each WebM to the running server, and teacher A uploads the padded PNG to `POST /api/teacher/media`
- **THEN** the first response is 201 with `sizeBytes` 1000, the second and the third are 413 `FILE_TOO_LARGE` with `limitBytes` 1000 (the third is over the multipart limit, and still reports the answer limit of the student path) and no `errors` property, only the first file is stored, the teacher's response is 413 with `limitBytes` 2000 as in R2-S3, and the production values of the properties are 10485760 and 209715200

#### Scenario: media-files/R4-S6 The quota counts the student's own answer files only, and reaching it exactly is accepted
- **GIVEN** the test limits of R4-S5, a logged-in student Anna whose answer files hold 2900 bytes (one of 500 bytes uploaded and never submitted among them), a student Борис of the same teacher with 3000 bytes, and teacher A whose library holds 4900 bytes
- **WHEN** Anna uploads a valid WebM of 101 bytes and then one of 100 bytes, and then Борис uploads a valid WebM of 100 bytes
- **THEN** the first response is 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes` 3000 and no `errors` property, with no row and nothing stored, the second is 201 and Anna's answer files then hold exactly 3000 bytes (the never-submitted file counts until media-cleanup deletes it), the third is 409; teacher A's library usage stays 4900 (limits `usedBytes` 4900) and a later library upload of a valid PNG of 100 bytes by teacher A is 201, so the answer files count neither in the teacher's quota nor in each other's

#### Scenario: media-files/R4-S7 Parallel uploads of one student cannot exceed the quota
- **GIVEN** the test limits of R4-S5, a logged-in student Anna whose answer files hold 2750 bytes, and 6 valid WebM files of 100 bytes
- **WHEN** Anna uploads the 6 files in parallel (`support/Parallel`)
- **THEN** exactly 2 responses are 201, the other 4 are 409 `MEDIA_QUOTA_EXCEEDED`, none is 500, Anna's answer files hold 2950 bytes, the bytes of every rejected upload are deleted before its 409 is sent, and the storage holds exactly 2 new files

#### Scenario: media-files/R4-S8 An answer file belongs to the student's teacher and is invisible to the teacher's library and to items
- **GIVEN** a student Anna of teacher A and a student Вера of teacher B, each with an uploaded answer file (F and H), teacher A with a library audio file L and the `item-audio` and `item-image` types
- **WHEN** teacher A adds an audio item with the `mediaId` F, an audio item with H, and an image item with F, and teacher A requests `GET /api/teacher/media/limits`
- **THEN** the item responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "payload.mediaId", code: "INVALID_FORMAT"}]` (as for an unknown file), no `item_media` row exists, `F` has `teacher_id` of teacher A and `H` of teacher B, and the limits show `usedBytes` of the library only (L)

#### Scenario: media-files/R4-S9 Deleting a student's user row removes the rows of their answer files after the assignment has ended
- **GIVEN** a student Anna of teacher A with two answer files, one linked by her answer to a voice-recording item, and a student Борис with one linked answer file
- **WHEN** teacher A removes Anna from their students (which ends her assignments and deletes her answers and links), and then Anna's user row is deleted in the database
- **THEN** after the first step Anna's answers and `answer_media` row are gone and her two `media_files` rows stay; the delete of the user row succeeds, Anna's `media_files` rows are gone by cascade, Борис's rows and link stay, and the bytes of Anna's files stay in the storage (removed later by media-cleanup R2)

#### Scenario: media-files/R4-S11 A student uploads a JPEG, a PNG and a WebP photo and gets their ids, the bytes are kept as uploaded
- **GIVEN** a logged-in student Anna of teacher A, a JPEG of 900 bytes with an EXIF block (a GPS tag) in its first bytes, a PNG of 700 bytes and a WebP of 600 bytes (`RIFF`, `WEBP`), each valid by the library rules, and the test limits of R4-S5
- **WHEN** Anna uploads each of them as the part `file` to `POST /api/student/media`
- **THEN** every response is 201 with exactly the properties `id`, `kind` "image", `contentType` ("image/jpeg", "image/png", "image/webp") and `sizeBytes`; there is one `media_files` row per upload with `student_id` of Anna, `teacher_id` of teacher A, the sha256 of the bytes and a `storage_key` for which the storage holds exactly the uploaded bytes (the EXIF block is still in the JPEG), and no `item_media` or `answer_media` row; Anna's answer files hold 2200 bytes

#### Scenario: media-files/R4-S12 A photo follows the answer limit and the quota, a near miss is refused, and the library keeps its own limits
- **GIVEN** the test limits of R4-S5 (answer file 1000, student quota 3000), a logged-in student Anna whose answer files hold 1900 bytes, a logged-in teacher A, valid PNG files of 1000 and 1001 bytes, valid JPEG files of 600 and 100 bytes, a PNG of 1000 bytes for the library, a GIF, an HTML page declared as `image/jpeg`, a text file named "photo.jpg" and a JPEG cut after 2 bytes
- **WHEN** Anna uploads the PNG of 1000 bytes, the PNG of 1001 bytes, the JPEG of 600 bytes, the JPEG of 100 bytes, the GIF, the HTML page, the text file and the cut JPEG, and teacher A uploads the library PNG of 1000 bytes to `POST /api/teacher/media`
- **THEN** the responses for Anna are 201 `image` (the PNG of 1000 bytes, Anna now holds 2900), 413 `FILE_TOO_LARGE` with `limitBytes` 1000 and no `errors` property, 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes` 3000, 201 `image` (Anna now holds exactly 3000), and 415 `UNSUPPORTED_FILE_TYPE` for the GIF, the HTML page, the text file and the cut JPEG; only the two accepted files are stored for Anna; teacher A's response is 201, its row has no `student_id`, the limits show `usedBytes` 1000 for the library, and Anna's answer files still hold 3000 bytes
