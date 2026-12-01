# Proposal

## Clarifications

Issue #232. This PR is stacked on branch `answers-submit` (archived, #126). It uses `answers` (the submit endpoint and the answer hook on `ItemType`), `items`, `media-files`, `media-cleanup`, `student-content` and `teacher_students`. Issue #237 (photo answers) will reuse the answer files added here. The engineer's decisions, as given:

| # | Decision |
|---|---|
| 1 | New item type `voice-recording`. Payload `{prompt, text, timeLimitSeconds}`: `prompt` Markdown, required, not blank, at most 20000 characters (as the free-text prompt); `text` optional (absent or null, else not blank, at most 20000), the text to read aloud; `timeLimitSeconds` an integer 1 to 180, required. Title and per-part limits come from items R1. No media references in the payload. The student view is `prompt`, `text` (omitted when absent) and `timeLimitSeconds`. |
| 2 | The type is answerable. The answer body is `{"mediaId": "<canonical uuid>"}` through the existing answers submit endpoint. The result is always `unchecked` ("waiting for teacher"). Validation, all giving 400 `VALIDATION_FAILED` at `mediaId` with `INVALID_FORMAT`, one identical body, no echo: not a canonical uuid, an unknown file, a file not owned by this student, a library (teacher) file, a file already linked to another answer (another item or another student). Submitting the same item again with the same file is allowed. A re-submit replaces the link and the old file becomes unlinked (cleanup deletes it after the grace). No teacher verdict exists yet: a re-submit simply resets to `unchecked` (verdict rules are a later issue). |
| 3 | Answer files live in `media-files`. `media_files` gets a nullable `student_id` (FK `users` ON DELETE CASCADE); null means a teacher library file. `teacher_id` of an answer file is the student's teacher at upload time. A new link table `answer_media(student_id, item_id, media_id UNIQUE)`, primary key (student_id, item_id), FK (student_id, item_id) to `answers` ON DELETE CASCADE, FK `media_id` to `media_files` with a delete rule that works when one statement's cascades remove both rows (RESTRICT, as `item_media`; see decisions 13 and 18). The answers service writes or replaces the link in the same transaction as the upsert, through a hook on `ItemType` that returns the media ids of a stored answer value. Migration V24. |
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
- The student's teacher is checked first on the upload (404 before the bytes are read); the order after it is type, size, quota, as media-files R2.
- The answer submit takes the user-row lock of the file's `teacher_id` before it reads the file, as the item path does, so a cleanup run racing a submit never gives 500 (design D5).

Fix round after the spec critique, decisions as given:

| # | Decision |
|---|---|
| 13 | `teacher_students` has no cascade from `users`: R4-S9 first ends the assignment (`AssignmentEnding`), then deletes the user row. `answer_media.media_id` uses RESTRICT like `item_media`, no "verify in pass 1" hedge. |
| 14 | A student's submits that link files are serialised: the submit locks the student's user row FOR UPDATE before the link check (only for types whose answer has media refs). Order: upsert the answer, then replace its link rows. The same file to two items in parallel gives one 200, one 400 `INVALID_FORMAT` and one link; the same file to the same item in parallel gives two 200 and one link. |
| 15 | Unknown extra properties in the voice answer body are ignored, like gap-fill (R2-S8). |
| 16 | The MODIFIED media-files R3 and media-cleanup R1 are copies of the main text plus only the intended clause. |
| 17 | A re-submit with a different file deletes the replaced file in the same transaction (row now, bytes after the commit as cleanup does; the orphan-bytes sweep covers failures). Lock order: the file teacher's user row as the cleanup takes it, then the student. A retake does not burn quota. An uploaded file that is never submitted counts toward the quota until cleanup, the grace counted from the upload. |
| 18 | `answer_media` primary key (student_id, item_id, media_id), `media_id` UNIQUE; a re-submit replaces all link rows of the answer. #237 will extend the R4 formats (images) and may allow several files. |
| 19 | The multipart-too-large handler reports the limit of the endpoint path (student answer upload 10 MB, teacher upload as before); R4-S4 and R4-S5 cover files between the answer limit and the multipart limit and above the multipart limit. |
| 20 | WebM: the EBML header elements are parsed (no fixed offset) within the first 64 bytes, DocType "webm" (R4-S10). MP4: any `ftyp` major brand except the deny list `qt  `, `heic`, `heix`, `avif`, `mif1`, `msf1`; the video-only risk stays in design Risks. |
| 21 | More scenarios: teacher deactivation with answer files (R2-S9); a removed student still reads their own answer file and the former teacher no longer does (R3-S18, R3-S17 split); a deactivated student's upload is 401 and a student on `POST /api/teacher/media` is 403 (R4-S3). The lock query is the one the cleanup uses, not the active-only one (design D5). |

Fix round after the code review (code in 3945c0f2), decisions as given:

| # | Decision |
|---|---|
| 22 | (Superseded by decision 30; kept as history.) Every answer submit starts by locking the user row of the student's current teacher (from `teacher_students`; none gives the uniform 404) `FOR SHARE`, then the student's row `FOR UPDATE`, before the `lesson_access` and item locks: the order of the teacher paths and of the cleanup, so no deadlock with item edit or delete, student removal or teacher deactivation. |
| 23 | An own free answer file also needs the file's `teacher_id` to equal the student's current teacher; a file from a previous teacher is refused like any other (`INVALID_FORMAT`). |
| 24 | `AnswerContext` carries the item id, and an `AnswerFileLookup` interface (`items.domain`, implemented in media) serves the answer hook. |
| 25 | An MP4 `ftyp` box size must be at most the file size. |

Fix round after the final code review, decisions as given:

| # | Decision |
|---|---|
| 26 | Security fix of the read check: a teacher reads an answer file only when the file's `teacher_id` is that teacher AND the student is currently the teacher's student (`findReadable`, answer-file branch, adds `m.teacher_id = :user`). New scenario media-files R3-S19: teacher A removes Anna, Anna is added to teacher B before the cleanup grace passes, B gets the same 404 for her old answer file. |
| 27 | Upload type and length are documented, not enforced: answer uploads are checked by container only (WebM or MP4, D4); a file with a video track is accepted as audio; the backend does not check the duration against `timeLimitSeconds`; the time limit is enforced by the UI only; the 10 MB limit bounds the size. One line in media-files R4 and the design Risks. |
| 28 | Early size rejection: on `POST /api/student/media` a request whose `Content-Length` is larger than `answer-max-bytes` plus a fixed 64 KiB multipart allowance gets 413 `FILE_TOO_LARGE` with `limitBytes` of the answer limit before the body is read (no temp file, no storage write); a request with no `Content-Length` goes through the existing checks (R4-S11; the allowance is configurable by decision 34). The quota checks move before the storage write: under the locks (teacher row `FOR SHARE`, student row `FOR UPDATE`) the backend checks the student quota and the teacher cap including the new file's size, then writes the bytes, then inserts the row; the teacher library upload is unchanged. |
| 29 | New teacher cap on answer files: `teachdash.media.teacher-answer-quota-bytes`, production 5 GB (5368709120), test profile 4000. It sums all files with `student_id` not null and the teacher's `teacher_id`, across all students, including removed students' files not yet cleaned. A student upload over it gets 409 `MEDIA_QUOTA_EXCEEDED` with no `limitBytes` (the student quota 409 carries `limitBytes`; the cap's carries only the code, so the student does not learn other students' usage). The library quota (`student_id` null) is unchanged and separate. Parallel uploads of different students of one teacher can overshoot the cap by at most the sizes of the uploads running at the same time: accepted, a design trade-off (R4-S12). It replaces the gap "nothing limits a teacher's total". |
| 30 | The answer submit takes the teacher row `FOR SHARE` and the student row `FOR UPDATE` only when the item type links files (a type hook `linksFiles()`, default false, true for `voice-recording`, the clause on a submit that clears a link is dropped by decision 32). Other types take only the `lesson_access` and item locks of answers D4, as before (R2-S11). This narrows decision 22. |
| 31 | Code nit only, no spec change: import order in `ApiExceptionHandler`. |

Fix round after the spec critique, decisions as given:

| # | Decision |
|---|---|
| 32 | Design D2: drop the sentence "a submit that clears a link still locks". |
| 33 | media-files R4-S7: THEN becomes "nothing is written to storage or `media_files` for a rejected upload" (the quota checks precede the write). |
| 34 | The multipart allowance is configurable, `teachdash.media.answer-upload-allowance-bytes`, production 65536, test profile 100 (threshold 1000 + 100 = 1100, below the multipart limit 2500). R4-S11 covers a Content-Length between 1101 and 2500 with the early 413 and `limitBytes` 1000. |
| 35 | Order of the student upload: authentication, role, CSRF, the student's teacher lookup (none: 404), and only then the `Content-Length` check, all before the multipart body is parsed (lazy multipart resolution). R4-S13: with a Content-Length over the threshold an anonymous caller gets 401, a teacher 403, a student without a teacher 404, never 413. |
| 36 | R4-S11 is tested with a raw socket: headers with a large Content-Length and no or a partial body, the 413 expected within a timeout, nothing in storage or `media_files`; no temp-file claim. |
| 37 | Quota order: the student quota first, then the teacher cap; both exceeded gives the student-quota 409 with `limitBytes` (R4-S14). |
| 38 | Boundary scenario R4-S15: exactly the cap succeeds, one byte over gives the cap 409, also for a student with no earlier files. The bounded overshoot under parallel uploads is not tested (design Risks). |
| 39 | Design Risks: when the teacher cap is full all the teacher's students are blocked until removed students' files pass the grace or the teacher removes students; the teacher has no usage view yet. Design notes for the frontend (a later change): a generic message for a 409 without `limitBytes`. |
| 40 | R2-S11 has no timing: while a test transaction holds the student's row `FOR UPDATE`, a free-text submit completes and a voice submit is seen waiting (`pg_locks` or `pg_stat_activity`). D5: `AnswerService` reads the item's type unlocked first, then the teacher row `FOR SHARE` and the student row `FOR UPDATE` (file types only), then the `lesson_access` and item locks, under which the item is read again; a changed type or a gone item follow the existing answers rules. |
| 41 | D4 and Risks: the type sniff and the body read happen before the locks; under the locks only the quota checks, the storage write and the insert run. The locks are held during a write of up to 10 MB, so cleanup, teacher deactivation and student removal wait for it: accepted. |
| 42 | Design Risks "stale `teacher_id`" rewritten to match D6 and R3-S19; new scenario item-voice-recording R2-S12: after Anna moves to teacher B, submitting her old file F to a voice item gives 400 `INVALID_FORMAT` at `mediaId`. |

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
