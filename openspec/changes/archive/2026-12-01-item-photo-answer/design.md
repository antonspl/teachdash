# Design

## Context

See proposal.md. This branch is stacked on `item-voice-recording` (archived), which added the answer files: `media_files.student_id`, `answer_media(student_id, item_id, media_id)` with a primary key over all three and a unique `media_id`, `AnswerFileLookup` (implemented by `AnswerMediaService`), `AnswerFileSniffer`, `AnswerMediaService.replaceLinks` (replaces all link rows and deletes the files left out, rows now and bytes after the commit), the `answerMediaIds` hook of `ItemType` and the lock order (taken for the types whose `ItemType.linksFiles()` is true) teacher `FOR SHARE`, then student `FOR UPDATE`, then the `lesson_access` and item locks. This change reuses all of it.

## Goals / Non-Goals

**Goals:**
- A `photo-answer` item a student answers with photos of their written work; the answer is waiting for the teacher.
- Image answer uploads within the existing limits; the teacher reads the photos through the existing read rule (only the teacher the file belongs to, `media_files.teacher_id`), and the photos count toward the student quota and the teacher's answer cap like any answer file; quotas are checked before the bytes are stored.

**Non-Goals:** the camera and upload UI, listing answers (#129), a teacher verdict, annotations, server-side EXIF stripping or resizing, GIF and HEIC photos.

## Decisions

**D1. Type.** `items/domain/photo/PhotoAnswerItemType` (`@Component`, code `photo-answer`), records `PhotoAnswerPayload(String prompt, Integer maxPhotos)` and `PhotoAnswerStudentView(String prompt, int maxPhotos)` (key order = component order). Constraints: `prompt` `@NotBlank @Size(max = 20000)`, `maxPhotos` `@NotNull @Min(1) @Max(5)` (`INVALID_FORMAT` outside the range, `INVALID_TYPE` for a non-integer, as voice-recording R1). No `mediaRefs`. `studentView` throws `IllegalStateException` with a fixed message on corrupt data.

**D2. Answer hook.** `answerable()` is true; `check` returns `unchecked`. `validateAnswer` reads `mediaIds`: missing, null or an empty body is `REQUIRED` at `mediaIds`; a value that is not an array `INVALID_TYPE`; an empty array `TOO_SHORT`; more entries than the item's current `maxPhotos` `TOO_LONG`. If there are more entries than that, only `TOO_LONG` at `mediaIds` is reported and no entry is looked up, so the work is bounded to at most 5 lookups (the 64 KiB request body cap bounds the parsing; a 1000-entry list is a `TOO_LONG`, R2-S12). Otherwise it checks each entry in order, at most one error per entry, all `INVALID_FORMAT` at `mediaIds[i]`: an entry that is not a string or not a canonical lowercase hyphenated UUID, an entry equal to an earlier one (at the later index, whatever the id is), and an entry the `AnswerFileLookup` does not accept (no code tells the cases apart, so nothing leaks; R2-S13). The errors are sorted by the existing sorting of api-errors. The stored value is `{"mediaIds": [...]}` with canonical text and the sent order; `answerMediaIds` returns the parsed ids.

**D3. The kind in the lookup.** `AnswerFileLookup.isFreeAnswerFile(studentId, itemId, mediaId)` gets a fourth parameter, the required kind (`AnswerFileKind` or the strings `audio` and `image`), and the query in `MediaFileRepository.isFreeAnswerFile` adds `and m.kind = :kind`. The voice-recording hook passes `audio` (today it has no kind condition, so it would accept an image: item-voice-recording R2-S13), the photo-answer hook passes `image`. Everything else of the query stays: `student_id` of the student, `teacher_id` of the student's current teacher, no link of another answer.

**D4. Locks and the transaction.** Unchanged from voice-recording D5: `PhotoAnswerItemType` overrides `linksFiles()` to true, so a submit locks the student's current teacher's user row `FOR SHARE`, then the student's row `FOR UPDATE`, then the answer upsert, then `replaceLinks` with the ids of the new answer. `replaceLinks` already deletes the links, inserts the new ones, and deletes the answer files that were linked before and are not in the new list. The submit takes the teacher's row `FOR SHARE` first, so a teacher's edit of the item (which locks it `FOR UPDATE`) is serialised with it. The validation of the files runs under the same locks, so two parallel submits of one student are serialised (R2-S8).

**D5. Student upload of images.** `AnswerFileSniffer.sniff(head, fileSize)` first tries WebM and MP4 as before, then the three image formats by the header rules of D5a, returning kind `image` and the content type `image/jpeg`, `image/png` or `image/webp`; GIF is not accepted on the student path. `MediaSniffer.sniff` is changed only by the readable-header rule below. `MediaService.uploadAnswerFile` already takes the kind and content type from the match, and the order teacher, type, size, quota and the limits (10 MB per file, 200 MB per student, the same properties) apply to both kinds; the kind is not used for the limit. The bytes are stored as uploaded, with no conversion or EXIF removal. The read rule, the cleanup and the quota are kind-blind and need no change (media-files R3-S15 to R3-S18 and media-cleanup R1-S14 to R1-S16 cover answer files of any kind and hold for images as for audio; R2-S6 here pins the image read).

**D5a. Readable image header (both paths).** Both sniffers accept an image only when a shared parser in the media domain reads its header and finds a width and a height above zero; otherwise the file is refused like an unknown type (415 `UNSUPPORTED_FILE_TYPE`, the same body). No dependency and no decode; the parser reads only the header fields.
- JPEG: no fixed head. The parser walks the whole uploaded file segment by segment, skipping each segment by its length field, and stops at the first SOFn; it is bounded only by the upload size limit. Rules: SOI (`FF D8`) first; between segments any number of `FF` fill bytes are skipped; the standalone markers RSTn (`D0` to `D7`) and TEM (`01`) are skipped; a second SOI, an SOS (`FF DA`) or an EOI (`FF D9`) before any SOFn is refused; a segment length under 2 or running past the end of the file is refused. A SOFn segment must declare a length of at least 8 and lie wholly within the file, like every other segment, else it is refused. SOFn means the markers `C0` to `CF` except `C4` (DHT), `C8` (JPG) and `CC` (DAC); arithmetic-coded variants are accepted. Width and height must be above zero. An EXIF APP1 segment holding a thumbnail with its own SOFn is skipped as a whole segment, so only the real SOFn counts.
- PNG: the signature and a complete IHDR chunk (length 13, type `IHDR`, the 13 data bytes and the 4 CRC bytes; the CRC is not checked); width and height above zero and at most 2^31-1.
- WebP: `RIFF`, a size, `WEBP` and a complete `VP8 `, `VP8L` or `VP8X` header; a VP8 chunk must carry the start code `9D 01 2A` at its data offset 3 and a VP8L chunk must start with the signature byte `2F`, else refused. Only the 14-bit fields of VP8 can be zero, and that is refused; VP8L and VP8X store the size minus 1, so they cannot be zero. The RIFF size field is not compared with the file size (intended).
- GIF (library only): `GIF87a` or `GIF89a` and the logical screen width and height; a width or height of 0 is refused.

Order on the student path stays as media-files R4 says: the bytes check (415) comes before the size check (413), so a file over the answer limit with a bad header is 415 (R4-S21). The early `Content-Length` 413 of voice-recording D4 (R4-S11) still comes first for requests over the header threshold. This changes media-files library behaviour (R1 MODIFIED, R1-S14 to R1-S16), and R4-S18 to R4-S21 pin the student path.

Test fixtures: every "valid" image fixture, in these tests and in the library tests of item-image, item-audio, item-label-pictures and media-cleanup, has a parsable header and is padded to its size after the header (tasks 4.1).

**D6. Library and items.** The library-only filters (`MediaLookup`, the teacher `usedBytes`) test `student_id is null`, not the kind, so an image answer file is invisible to items and to the teacher's library and quota as an audio one is (media-files R4-S8 still holds for an image answer file).

**D7. No migration.** `media_files.kind` already allows `image`; `answer_media` already allows several files per answer (V24).

**D8. Languages, logging.** Prompts and student names are plain Unicode; scenarios use English and Russian (constitution section 9). Logs carry ids, counts, sizes and outcomes only (constitution section 5), never the prompt or file content (R2-S10). Teacher scoping (constitution section 8): every query is scoped by the student, the student's teacher or `teacher_students`; R2-S6 and R2-S7 cover another student, another teacher's student, another teacher and the item of another teacher.

## Risks / Trade-offs

- [Photos can carry location data (EXIF)] -> The backend stores photos as uploaded (decided in #233, kept here). The frontend resizes photos and strips EXIF before upload. A modified client can skip this, but then it only exposes the student's own location to their teacher, who alone (with the student) can read the file.
- [A file is accepted as an image from its header only] -> The header is parsed (D5a) but the pixels are not decoded; a corrupt image is served as the stored type with `nosniff` and a sandbox CSP, only to the student and their teacher.
- [An uploaded photo that is never submitted counts toward the student's quota until media-cleanup deletes it] -> As for recordings (voice-recording Risks); a replaced or left-out photo is deleted at once (R2-S3).
- [`maxPhotos` lowered after an answer] -> The stored answer keeps its photos; a re-submit is checked against the current limit (R2-S2).
- [Up to 5 photos of 10 MB per answer] -> 200 MB per student bounds the total; no separate per-answer cap.
- [A re-submit resets a result] -> By decision 2 there is no verdict yet; a later issue defines the rule.

- [A valid but exotic image whose header the parser does not handle is refused] -> The parser covers the usual headers of the four formats (D5a); arithmetic-coded and progressive JPEGs are accepted, but a WebP chunk layout it does not know (the first chunk is not VP8, VP8L or VP8X) or a damaged header gets 415 on the library and on the student path, and the student or teacher re-saves the image. Accepted as the price of refusing truncated and fake files without a decoder.
- [The JPEG walk reads the whole file until the first SOFn] -> It skips each segment by its length, so the work is linear in the file size and bounded by the upload size limit (10 MB on the student path).
- [A free photo uploaded under a previous teacher] -> A free photo of Anna uploaded under teacher A is refused at submit with 400 `INVALID_FORMAT` at its index after she moves to teacher B, like any foreign file (voice D2); she has to upload it again (R2-S14). A linked photo of a previous teacher cannot exist: removing a student deletes their answers, `answer_media` cascades, and `answer_media.media_id` is unique.

## Notes

Code nits with no spec change: shorten the very long line in `VoiceRecordingItemType` and remove the unrelated blank lines in `AnswerFileSniffer` (tasks 4.3).

## Migration Plan

No migration. Merge order: after `item-voice-recording`.
