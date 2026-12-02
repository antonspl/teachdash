# Proposal

## Clarifications

Issue #237. This PR is stacked on branch `item-voice-recording` (archived, #232). It uses the answer files added there (`media_files.student_id`, `answer_media`, `AnswerFileLookup`, the lock order teacher `FOR SHARE` then student `FOR UPDATE` (only for types with `linksFiles()`, which the photo type sets), `AnswerFileSniffer`, the deletion of replaced files), the answers submit endpoint and the answer hook on `ItemType`. The engineer agreed that no separate research was needed, because the research and design of #232 already cover answer files. The engineer's decisions, as given:

| # | Decision |
|---|---|
| 1 | New item type `photo-answer`. Payload `{prompt, maxPhotos}`: `prompt` Markdown, required, not blank, at most 20000 characters (as voice-recording and free-text); `maxPhotos` an integer 1 to 5, required. Title and per-part limits come from items R1. No media references in the payload. The student view is `prompt` and `maxPhotos`. |
| 2 | The type is answerable; the result is always `unchecked`. Answer body `{"mediaIds": ["<uuid>", ...]}`: 1 to `maxPhotos` entries, no duplicates, each an own free answer file of kind `image` (owned by this student, `teacher_id` the student's current teacher, not linked to another answer; files already linked to this same answer are allowed). Errors: missing or null `mediaIds` is `REQUIRED` at `mediaIds`; not an array `INVALID_TYPE`; empty `TOO_SHORT`; more than `maxPhotos` `TOO_LONG` at `mediaIds`; a duplicate `INVALID_FORMAT` at the later index; any entry that is not a canonical uuid, unknown, foreign, a library file, of the wrong kind or linked elsewhere is `INVALID_FORMAT` at `mediaIds[i]`, one identical code, nothing echoed. Errors are sorted as api-errors says (numeric indexes). Extra keys are ignored (as gap-fill and voice-recording). The count limit uses the item's current `maxPhotos`. |
| 3 | A re-submit replaces all link rows of the answer; the files of the old answer that are not in the new one are deleted in the same transaction (rows now, bytes after the commit), as voice-recording does. The lock order is the same as voice-recording's. |
| 4 | media-files R4 MODIFIED: student answer uploads also accept JPEG, PNG and WebP images (kind `image`, the library sniff rules for those formats), stored as uploaded (EXIF kept; the frontend strips it, as the issue decided; see the design Risks). The same 10 MB per answer file and 200 MB per student. The WebM and MP4 audio rules stay unchanged. |
| 5 | A voice-recording item must not accept an image: if the voice hook does not check the kind `audio`, item-voice-recording R2 is MODIFIED to require an audio answer file (an image gives `INVALID_FORMAT`) with a scenario. |
| 6 | student-content R3 MODIFIED: 19 item types, with `photo-answer`. |
| 7 | The teacher reads the photos through `GET /api/media/{id}` (the existing answer-file read rule: only the teacher the file belongs to). Listing answers is #129. Teacher annotations on a photo are out of scope. |
| 8 | Logging: ids, counts and sizes only; never the prompt or file content. |
| 9 | Teacher scoping at every level: another teacher's student's file, another student's file, another teacher's item. |

Fix round after the spec critique, decisions as given:

| # | Decision |
|---|---|
| 10 | R2-S2 is rewritten so that every step is possible: I1 and I5 get their own free files, and the last step uses files that still exist; a file left out of a re-submit is deleted. |
| 11 | Error rule: if `mediaIds` has more than `maxPhotos` entries, only `TOO_LONG` at `mediaIds` is reported and no entry is checked (at most 5 lookups; the 64 KiB body cap bounds parsing). Otherwise every bad entry is reported at `mediaIds[i]`: `INVALID_FORMAT`, at most one error per entry; a repeat of an earlier entry is `INVALID_FORMAT` at the later index whatever the id is; non-string entries are `INVALID_FORMAT`; sorted as api-errors says. Scenarios R2-S12 and R2-S13 added. |
| 12 | R4-S17 keeps the R4-S5 test limits and proves library independence with a 1000-byte library PNG (201, not counted in the student quota). |
| 13 | The R4 text no longer says "EXIF too, else 415"; R4-S2 is counted again after the GIF and SVG swap (fourteen files). |
| 14 | R2-S4 compares bodies per error and adds that a file linked to this same answer and listed again passes (`[F3]` to I1 passes, `[F3, F2]` fails at `mediaIds[1]`). |
| 15 | media-cleanup R1-S14 to R1-S16 cover answer files of any kind; R2-S9 uses exact answers and `answer_media` counts. |

Fix rounds after the final code review and its spec critique, decisions as given:

| # | Decision |
|---|---|
| 16 | Readable image header, both paths. An image upload (the teacher library upload, media-files R1, and the student answer photo upload, R4) is accepted only when its header parses fully and gives a width and height above zero, for each accepted image type (JPEG up to its first SOFn segment, PNG a complete IHDR chunk, WebP a complete VP8, VP8L or VP8X header, GIF the logical screen size). Otherwise it is refused like any unknown type (415, same body). No new dependency, no full decode; one rule for both paths (shared code). Scenarios: a 3-byte file with the JPEG magic is 415 on both endpoints and nothing is stored or counted against any quota; a truncated PNG is 415. This changes media-files library behaviour (R1 MODIFIED, R1-S14). |
| 17 | A free (unlinked) photo of a student uploaded under teacher A is refused at submit after the student moves to teacher B: 400 `INVALID_FORMAT` at its index, like any foreign file; the student must upload it again (item-photo-answer R2-S14). A linked photo of a previous teacher cannot exist, because removing a student deletes their answers and `answer_media` cascades (`answer_media.media_id` is unique). |
| 18 | JPEG scan: no fixed head. The parser walks the whole uploaded file segment by segment, skipping each segment by its length field, and stops at the first SOFn; bounded only by the upload size limit. SOI first; any number of `FF` fill bytes between segments are skipped; standalone RSTn (`D0` to `D7`) and TEM (`01`) are skipped; a second SOI, SOS (`FF DA`) or EOI (`FF D9`) before any SOFn is refused; a segment length under 2 or running past the end of the file is refused; SOFn means `C0` to `CF` except `C4`, `C8`, `CC` (arithmetic-coded variants are accepted); width and height above zero. An EXIF APP1 holding a thumbnail with its own SOFn is skipped as a whole segment, so only the real SOFn counts. |
| 19 | PNG: the signature and a complete IHDR chunk including its 4 CRC bytes (the CRC is not checked); width and height above zero and at most 2^31-1. |
| 20 | WebP: `RIFF`/`WEBP` and a complete `VP8 `, `VP8L` or `VP8X` header. Only the 14-bit fields of VP8 can be zero, and that is refused; VP8L and VP8X store size minus 1, so they cannot be zero. The RIFF size field is not checked against the file size (intended). GIF (library only): a logical screen width or height of 0 is refused. |
| 21 | Order: the bytes check (415) stays before the size check (413), as R4 says; a file over the answer limit with a bad header is 415 (R4-S21). The early `Content-Length` 413 of voice-recording D4 still comes first for requests over the header threshold. |
| 22 | Test fixtures: every "valid" image fixture has a parsable header padded to its size after the header, also the library fixtures of item-image, item-audio, item-label-pictures and media-cleanup tests; the JPEG fixtures with an EXIF block have it before the SOFn. |

Fix round after the code-gate review, decisions as given:

| # | Decision |
|---|---|
| 23 | JPEG SOFn: its declared length must be at least 8 and the whole segment must lie within the file, as for every other segment; otherwise refused. R1-S15 adds a SOF0 declaring length 17 with the file ending after the 5 size bytes, and a SOF0 declaring length 7. |
| 24 | WebP: a VP8 chunk must carry the start code `9D 01 2A` at its data offset 3; a VP8L chunk must start with the signature byte `2F`; otherwise refused. R1-S16 adds a VP8 chunk with a wrong start code and a VP8L chunk with a wrong signature byte. |
| 25 | Test-only, no spec text change: the R4-S18 test also asserts nothing in storage and no temp files; the R2-S14 test compares whole error bodies. |
| 26 | Code nit, no spec change: `MediaSniffer` field and constructor order, constants first. |

Spec-writer notes (no decision taken; each is open to the engineer's change):

- Code nits only, no spec change: a very long line in `VoiceRecordingItemType` and unrelated blank lines in `AnswerFileSniffer` (design Notes, tasks 4.3).
- Decision 5 checked in the code: `VoiceRecordingItemType.validateAnswer` asks `AnswerFileLookup.isFreeAnswerFile(studentId, itemId, mediaId)`, whose query (`MediaFileRepository.isFreeAnswerFile`) has no `kind` condition. Today a voice-recording answer would accept an image file. So item-voice-recording R2 is MODIFIED and R2-S13 is added; the lookup gets the required kind (design D3).
- Decision 4 changes the existing scenario media-files R4-S2, which lists a JPEG and a PNG as refused on the student path; the MODIFIED R4 replaces them in that list with a GIF and an SVG. GIF stays refused (the decision names JPEG, PNG and WebP only).
- R numbers: the issue reserves `item-photo-answer` R1-R2; media-files R4, item-voice-recording R2 and student-content R3 are MODIFIED, so the change had five requirements; the fix round adds media-files R1 (MODIFIED), so it has six.
- The MODIFIED requirement texts are copies of the main ones plus only the intended clause (voice R2 and media-files R4 are kept within 500 characters).

## Research angles

The engineer agreed that none were needed: the research and design of #232 cover answer files. From the code and specs, without a researcher run: `AnswerFileLookup`, `AnswerMediaService.replaceLinks`, `VoiceRecordingItemType`, `AnswerFileSniffer`, `MediaSniffer`, `MediaService` (the student upload), `MediaFileRepository.isFreeAnswerFile`, `answer_media` (V24, primary key (student_id, item_id, media_id), `media_id` unique), and the main specs `media-files`, `media-cleanup`, `student-content`, `answers`, `item-voice-recording`.

## Why

A student who does written work (handwriting, a notebook, a drawing) needs to answer with photos of it, and the teacher checks them. Today there is no such item, and an answer upload accepts only recordings.

## What Changes

- New item type `photo-answer`: a prompt and a limit of 1 to 5 photos; answerable, always `unchecked`.
- The answer body lists the ids of the student's image answer files; a re-submit replaces the whole list and deletes the files left out.
- `POST /api/student/media` also accepts JPEG, PNG and WebP, kind `image` (media-files R4 modified).
- A voice-recording answer now needs an audio file (item-voice-recording R2 modified).
- The student lesson view names the 19th type (student-content R3 modified).
- No migration: `media_files.kind` already allows `image`, and `answer_media` already holds several files per answer.

## Capabilities

### New Capabilities
- `item-photo-answer`: R1 (payload, limits, student view) and R2 (answering with photos).

### Modified Capabilities
- `media-files`: R4 MODIFIED (images in answer uploads); R1 MODIFIED (an image needs a readable header, also in the library).
- `item-voice-recording`: R2 MODIFIED (the file must be audio).
- `student-content`: R3 MODIFIED (R3-S4 lists the 19th type; nothing else changes).

## Impact

- Backend: new `items/domain/photo` type (payload, student view, answer hook); `AnswerFileLookup` and its query get the required kind; `AnswerFileSniffer` accepts the three image formats; one shared header parser used by `MediaSniffer` and `AnswerFileSniffer`; `MediaService` takes the student upload kind from the match; the voice hook passes `audio`.
- Tests: `items/api`, `items/domain/photo`, `answers/api`, `answers/persistence`, `media/api`.
- No new dependency, no migration, no frontend change (the camera and upload UI is a separate FE issue).

## Out of scope

- Listing and reading answers and results (#129); a teacher verdict and the re-submit rule after it; teacher annotations on a photo; stripping EXIF or resizing on the server (the frontend does it); GIF and HEIC photos; a photo order beyond the order sent; the camera UI.
