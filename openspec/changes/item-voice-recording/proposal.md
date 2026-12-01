# Proposal

## Clarifications

Issue #232. This PR is stacked on branch `answers-submit` (archived, #126). It uses `answers` (the submit endpoint and the answer hook on `ItemType`), `items`, `media-files`, `media-cleanup`, `student-content` and `teacher_students`. Issue #237 (photo answers) will reuse the answer files added here. The engineer's decisions, as given:

| # | Decision |
|---|---|
| 1 | New item type `voice-recording`. Payload `{prompt, text, timeLimitSeconds}`: `prompt` Markdown, required, not blank, at most 20000 characters (as the free-text prompt); `text` optional (absent or null, else not blank, at most 20000), the text to read aloud; `timeLimitSeconds` an integer 1 to 180, required. Title and per-part limits come from items R1. No media references in the payload. The student view is `prompt`, `text` (omitted when absent) and `timeLimitSeconds`. |
| 2 | The type is answerable. The answer body is `{"mediaId": "<canonical uuid>"}` through the existing answers submit endpoint. The result is always `unchecked` ("waiting for teacher"). Validation, all giving 400 `VALIDATION_FAILED` at `mediaId` with `INVALID_FORMAT`, one identical body, no echo: not a canonical uuid, an unknown file, a file not owned by this student, a library (teacher) file, a file already linked to another answer (another item or another student). Submitting the same item again with the same file is allowed. A re-submit replaces the link and the old file becomes unlinked (cleanup deletes it after the grace). No teacher verdict exists yet: a re-submit simply resets to `unchecked` (verdict rules are a later issue). |
| 3 | Answer files live in `media-files`. `media_files` gets a nullable `student_id` (FK `users` ON DELETE CASCADE); null means a teacher library file. `teacher_id` of an answer file is the student's teacher at upload time. A new link table `answer_media(student_id, item_id, media_id UNIQUE)`, primary key (student_id, item_id), FK (student_id, item_id) to `answers` ON DELETE CASCADE, FK `media_id` to `media_files` with a delete rule that works when one statement's cascades remove both rows (RESTRICT against NO ACTION is verified in pass 1; `item_media` uses RESTRICT). The answers service writes or replaces the link in the same transaction as the upsert, through a hook on `ItemType` that returns the media ids of a stored answer value. Migration V24. |
| 4 | Student upload: `POST /api/student/media` (role STUDENT), multipart part `file`, response like the teacher upload (201 `{id, kind, contentType, sizeBytes}`). A student with no teacher (no `teacher_students` row) gets 404 `NOT_FOUND`. Formats for answer uploads in this change: WebM (EBML header, DocType "webm") and MP4 (`ftyp` box, any major brand), as browsers record them (Chrome and Firefox WebM/Opus, Safari MP4/AAC); stored as they are, no conversion; kind `audio`; content type `audio/webm` or `audio/mp4`. The teacher library upload rules (media-files R1, including the brand rule of R1-S4) stay unchanged; answer uploads have their own set of types. #237 will add images to it. |
| 5 | Limits: an answer file at most 10 MB (413 `FILE_TOO_LARGE` with `limitBytes`, as the teacher upload); a per-student quota: the sum of the student's answer files at most 200 MB (same error shape as the teacher quota). Answer files do NOT count toward the teacher's 1 GB library quota; the teacher quota sums library files only. The quota is checked under a lock on the student's user row. |
| 6 | Read rule (media-files R3 MODIFIED): an answer file is readable by its student and by its teacher while that student is still the teacher's student (a `teacher_students` row). The library branches apply only to library files (`student_id` null), so a student never reads another student's answer file and nobody reads an answer file through `item_media`. Everyone else gets the same uniform 404. |
| 7 | A teacher cannot put an answer file into an item: the teacher media lookup used by items only finds library files. Any teacher library listing (if one exists) excludes answer files. |
| 8 | Cleanup (media-cleanup R1 MODIFIED): a file is a candidate only if neither `item_media` nor `answer_media` links it (and it is older than the grace). Answer files of a removed student or of a deleted answer go after the grace. |
| 9 | The time limit is a client hint only. The backend does not parse the duration; the 10 MB cap bounds the size. Stated in the design Risks. |
| 10 | The teacher listens through `GET /api/media/{id}` (the extended read rule). Listing answers and results is #129. |
| 11 | Logging: ids, sizes and outcomes only; never the prompt or the text; no file content. |
| 12 | Teacher scoping at every level: another teacher cannot read a student's answer file; a student of teacher A cannot link a file of a student of teacher B. |

Spec-writer notes (no decision taken; each follows an existing convention and is open to the engineer's change):

- R numbers: the repository has no registry of reserved R ranges beyond the issue texts. The issue gives `item-voice-recording` R1-R2 and leaves `media-files` open: the highest in `media-files` is R3, so this change takes R4 (new, student upload of answer files) and modifies R3 (read rule). It also modifies `media-cleanup` R1 and `student-content` R3 (its R3-S4 names the 17 item types and must name 18; no new rule). Six requirements in all.
- Body errors other than the ones of decision 2 follow answers R2-S7: a missing, null or empty body is `REQUIRED` at `mediaId`; a non-string `mediaId` is `INVALID_TYPE`; broken JSON is `MALFORMED_REQUEST`. What an unknown extra property in the body does is not specified (open question for the engineer).
- The student's teacher is checked first on the upload (404 before the bytes are read); the order after it is type, size, quota, as media-files R2.
- The answer submit takes the user-row lock of the file's `teacher_id` before it reads the file, as the item path does, so a cleanup run racing a submit never gives 500 (design D5).

## Research angles

From the code and the specs, no separate researcher run in this brief: `media_files` (V20: `teacher_id` not null, kind image or audio), `MediaSniffer`, the quota and the user-row lock in `MediaService`, the read query and the cleanup candidate queries in `MediaFileRepository`, `MediaLookup`, `item_media` (V22, `ON DELETE RESTRICT`), `answers` (V23, primary key (student_id, item_id)) and the answer hooks of `ItemType` (`validateAnswer`, `check`, `AnswerContext`).

## Why

Speaking practice needs an item the student answers with a recording, and the teacher listens to it later. Today there is no item for it, no way for a student to upload a file, and no file kind that belongs to a student's answer instead of the teacher's library.

## What Changes

- New item type `voice-recording`: prompt, optional text to read aloud, time limit of 1 to 180 seconds; answerable, always `unchecked`.
- Answer files in `media-files`: new `POST /api/student/media` (WebM and MP4 recordings, 10 MB, 200 MB per student), new `media_files.student_id`, new table `answer_media`, migration V24.
- `GET /api/media/{id}` serves an answer file to its student and to their teacher (R3 modified).
- Cleanup treats `answer_media` as a reference (media-cleanup R1 modified).
- The student lesson view names the new type (student-content R3 modified).

## Capabilities

### New Capabilities
- `item-voice-recording`: R1 (payload, limits, student view) and R2 (answering with an answer file).

### Modified Capabilities
- `media-files`: R3 MODIFIED (read rule for answer files); R4 ADDED (student upload of answer files, limits, quota).
- `media-cleanup`: R1 MODIFIED (candidates: no `item_media` and no `answer_media` link).
- `student-content`: R3 MODIFIED (R3-S4 lists the 18th type; nothing else changes).

## Impact

- Backend: new `items/domain/voice` type (payload, student view, answer hook); an `ItemType` hook for the media ids of an answer; `AnswerService` writes the `answer_media` link; `media` package: student upload endpoint, answer-file sniff set, quotas, read rule, cleanup candidates; migration `V24__answer_files.sql`.
- Tests: `items/api`, `items/domain/voice`, `answers/api`, `media/api`, `media/persistence`, `media/cleanup`.
- No new dependency, no frontend change (the recording UI is a separate FE issue).

## Out of scope

- Reading answers and results for the student and the teacher (#129); a teacher verdict and the re-submit rule after it; images in answer uploads (#237); parsing the duration or converting the recording; a listing of a student's answer files; the recording UI.
