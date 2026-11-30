# Design

## Context

See proposal.md. Items hold a registered type (`ItemType<P>`: `code`, `payloadClass`, `studentView`, `extraChecks`, collected by `ItemTypeRegistry`) in `items/domain`; `ItemPayloadValidator` reads the payload into the type's record with a strict mapper and runs Bean Validation. `ItemController.create` validates before `ItemService.create`; `edit` validates inside `ItemService`, which locks user, course, lesson, part (create) or the item (`lockItem`, edit) and checks `VERSION_CONFLICT`. The `video` type (item-video) is the model for payload fields and the student view. `media-files` (#233) owns `media_files`, `MediaFileRepository.findByIdAndTeacher`, `MediaFile.kind` and `MediaController.read`. This branch is stacked on `student-lesson-view` (PR #269) and must merge after it.

## Goals / Non-Goals

**Goals:**
- An `image` item with a file reference, a caption and alt text, linked to the file in `item_media` in the same transaction.
- A student reads a file only when an item in a lesson open to them references it.

**Non-Goals:**
- Deleting unreferenced files (#265), audio items (#230, #231), upload limits, the editor and the student page (frontend), more than one image per item.

## Decisions

**D1. Plug-in.** `items/domain/image/ImageItemType` (`@Component`, code `image`, `payloadClass` `ImagePayload`), the records `ImagePayload(String mediaId, String caption, String alt)` and `ImageStudentView(String url, String caption, String alt)` (`@JsonInclude(NON_NULL)`, key order = component order). `ItemType` gets a default method, for example `List<UUID> mediaIds(P payload)`, returning an empty list; all existing types keep it, `ImageItemType` returns the one parsed `mediaId` (Clarification 2).

**D2. Payload rules.** `mediaId` is `@NotBlank` plus a UUID-format constraint (`INVALID_FORMAT`), `caption` is `@NotBlankIfPresent @Size(max = 1000)`, `alt` is `@NotBlankIfPresent @Size(max = 300)`, stored as sent, `null` dropped, the edit replaces the payload, as `video`. Blank is `REQUIRED` before length; wrong types, unknown properties, NUL and lone surrogates come from the generic pipeline (items R2). The format check is part of validation, so it is reported together with the other field errors (R2-S7). The file checks of D3 run only after the payload passed, so their error comes alone.

**D3. File check and link, in `ItemService`.** After the payload is valid, and after the locks and the `VERSION_CONFLICT` check (so a version conflict is reported as before), `ItemService.create` and `edit` call the type's `mediaIds` hook and check each id through a new small public API of the media package (for example `MediaLookup.findImage(teacherId, id)`, built on `findByIdAndTeacher` and `kind = 'image'`; the items package does not use media persistence). A missing, foreign or non-image file gives the one response of Clarification 1: 400 `VALIDATION_FAILED` with `payload.mediaId` `INVALID_FORMAT`, no existence leak (unknown and foreign are one code path). Then the item row and the `item_media` rows are written in the same transaction; an edit deletes the item's old rows and inserts the new ones; a failed add or edit rolls back, leaving the old payload, `version` and links. Create validates in the controller before the service (as today), so the file check lives in the service for both create and edit. The existing locking order is unchanged; the check reads `media_files` without locking it, and the foreign key (D4) rejects a file deleted in between.

**D4. Table `item_media`, migration V22.** `item_media(item_id uuid not null references items(id) on delete cascade, media_id uuid not null references media_files(id) on delete no action, primary key (item_id, media_id))` and an index on `media_id` (the read rule joins on it). **Deviation from the issue:** the issue says `ON DELETE RESTRICT` for `media_id`; this change uses `NO ACTION`. For a direct delete of a referenced file the effect is the same (the delete fails). `RESTRICT` is checked immediately, row by row, so a cascade from `users` that removes both `items` (and with them `item_media`) and `media_files` in one statement could fail depending on the order of the cascade; `NO ACTION` is checked at the end of the statement, when the links are already gone (R1-S9). Deleting a course, lesson or part cascades down to `items` and so to `item_media`; the file stays in the library. The version number V22 is the next after V21 and is renumbered at merge (#98).

**D5. Student view.** `ImageItemType.studentView` builds `ImageStudentView` field by field: `url` is "/api/media/" plus the `mediaId` (same origin, no host, no `mediaId` key), `caption` and `alt` as stored or absent. It throws `IllegalStateException` with a fixed message and no cause on corrupt data (a `null` payload, a `null` or non-UUID `mediaId`). Student-content R3 already projects every item through `studentView`, so the student lesson endpoint shows the image with no change; R1-S12 checks it. R3-S4 of student-content lists 14 types and is not changed.

**D6. Student read of a file (`media-files` R3, MODIFIED).** `MediaController.read` today calls `media.find(teacherId, id)`. It now asks the media service for the file as the owner or as a reader: for the logged-in user, the file is found when `media_files.teacher_id` is the user (teacher), or, for a student, when this query returns a row: `item_media` joined to `items`, `parts`, `lessons` and `lesson_access` where `media_id` = the id and `lesson_access.student_id` = the user (the lesson id and course id match through the joins). Any other case, and an unknown or malformed id, is one `NotFound` with the same body. The access check runs first, before `requireBytes`, `If-Match`, `If-None-Match` and Range, so a closed lesson gives 404 even with a matching `If-None-Match`; the headers, the Range logic and the `ETag` are the same code for owner and student. Admins and teachers other than the owner still get 404. `SecurityConfig` already lets any authenticated user reach the path. The query is one indexed lookup (`item_media_media_idx`, `lesson_access_lesson_idx`), done once per request. `Cache-Control: private, no-cache` makes a browser revalidate each time, so a closed lesson stops serving the file at the next request.

**D7. Teacher scoping and languages.** Every query is scoped by the current teacher (constitution section 8): the file lookup uses the teacher id, and the items levels are covered by items R1-S6 and R1-S7 and by R1-S6 here. Another teacher's file as `mediaId` fails validation (R2-S4); a student of another teacher cannot read the file (media-files R3-S7). Captions and alt text are plain Unicode; scenarios use English and Russian (constitution section 9) and no language is hard-coded.

**D8. Limits.** One image per item (the payload has one `mediaId`); the limit of 50 items per part applies; the caption and alt limits are in D2; no payload byte limit (about 1300 UTF-16 units, far under the Caddy body limit) and no new upload limit (`media-files` R2).

## Risks / Trade-offs

- [`NO ACTION` instead of `RESTRICT`] -> Same effect for a direct delete, and it lets a user cascade work (R1-S8, R1-S9). Stated in the proposal as a deviation.
- [A file is deleted between the check and the insert] -> Rejected by the foreign key; no file delete exists yet (#265), and the check and the insert are in one transaction.
- [A student can read a file as long as one open lesson uses it, also by guessing nothing: ids are random UUIDs] -> The rule is the access control; no list endpoint exposes ids except the lesson the student may read.
- [A student of a deactivated teacher] -> The rule above does not look at the teacher's state (the joined `lesson_access` row decides); see the open question in the proposal's report. No decision is taken here.
- [A rollback after use leaves `image` rows with an unknown type] -> Accepted; the rows stay inert.

## Migration Plan

V22 creates `item_media` (empty; no backfill, existing items have no file). Rollback: the previous version ignores the table. Merge order: #269 (`student-lesson-view`) first; renumber V22 if another migration merged before.
