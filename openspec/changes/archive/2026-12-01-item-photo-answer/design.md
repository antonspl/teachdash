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

**D5. Student upload of images.** `AnswerFileSniffer.sniff(head, fileSize)` first tries WebM and MP4 as before, then the three image formats with the library rules of `MediaSniffer` (JPEG `FF D8 FF`, the PNG signature, `RIFF....WEBP`), returning kind `image` and the content type `image/jpeg`, `image/png` or `image/webp`; GIF is not accepted on the student path. `MediaSniffer.sniff` is changed only by the readable-header rule below. `MediaService.uploadAnswerFile` already takes the kind and content type from the match, and the order teacher, type, size, quota and the limits (10 MB per file, 200 MB per student, the same properties) apply to both kinds; the kind is not used for the limit. The bytes are stored as uploaded, with no conversion or EXIF removal. The read rule, the cleanup and the quota are kind-blind and need no change (media-files R3-S15 to R3-S18 and media-cleanup R1-S14 to R1-S16 cover answer files of any kind and hold for images as for audio; R2-S6 here pins the image read).

**D5a. Readable image header (both paths).** Both sniffers accept an image only when a shared parser in the media domain reads its header fully and finds a width and a height above zero; otherwise the file is refused like an unknown type (415 `UNSUPPORTED_FILE_TYPE`, the same body). JPEG: `FF D8`, then marker segments (each with its length) up to a SOFn segment (SOF0 to SOF15 except DHT, JPG and DAC) holding the height and width; PNG: the signature, then a complete IHDR chunk (length 13, type `IHDR`, width and height above zero); WebP: `RIFF`, size, `WEBP`, then a complete `VP8 ` (frame start code and sizes), `VP8L` (signature byte `2F` and the packed sizes) or `VP8X` (canvas size) header; GIF (library only): `GIF87a` or `GIF89a` and the logical screen width and height. No dependency and no full decode: the parser reads only the header bytes. The head read of the upload is enlarged so that a JPEG with an EXIF block can reach its SOFn (the bound is an implementation constant, large enough for the usual EXIF and ICC segments); a JPEG whose SOFn lies beyond it is refused. This changes media-files library behaviour (R1 MODIFIED, R1-S14), and R4-S18 pins the student path. Test fixtures: see tasks 4.1.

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

- [A valid but exotic image whose header the parser does not handle is refused] -> The parser covers the usual headers of the four formats (D5a); an unusual JPEG (SOFn beyond the head, arithmetic-coded or lossless variants not recognised) or a WebP chunk layout it does not know gets 415 on the library and on the student path, and the student or teacher re-saves the image. Accepted as the price of refusing truncated and fake files without a decoder.
- [A photo uploaded under a previous teacher stays linked to the answer but cannot be submitted again] -> The student view of the old answer keeps working; a re-submit needs a new upload under the current teacher (R2-S14). The hook requires `teacher_id` of the current teacher also for a file linked to the same answer (voice D2), so a photo of a previous teacher is refused like any foreign file.

## Migration Plan

No migration. Merge order: after `item-voice-recording`.
