# Proposal

## Clarifications

Issue #229. This PR is stacked on branch `student-lesson-view` (PR #269, not merged): the student endpoint scenario (R1-S12) and the student read rule of `media-files` use the student lesson read and `lesson_access`. `lesson-access` is in main. It must merge after #269. The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Payload of type `image`? | `mediaId` (required, UUID string), `caption` (optional, max 1000), `alt` (optional, max 300). Optional fields use the existing `NotBlankIfPresent` pattern; stored raw (no trim), `null` values dropped, an edit replaces the payload (does not merge), as `item-video` and `item-link`. Error codes `REQUIRED`, `TOO_LONG`, `INVALID_FORMAT`, `UNKNOWN_FIELD` as in the existing types. A malformed `mediaId`, an unknown file, another teacher's file and a non-image (audio) file all give 400 `VALIDATION_FAILED` with `payload.mediaId` `INVALID_FORMAT`; unknown and foreign files give the same response (no existence leak). |
| 2 | Mechanism? | `ItemType` gets a default hook returning the media ids a payload references (empty for all existing types; `image` returns its one id). `ItemService.create` and `edit` check each id through a new public media lookup (own teacher, kind image) and write `item_media` rows in the same transaction; an edit replaces the links; a failed edit leaves the old payload and links. The items package depends on a small public media API, not on media persistence. |
| 3 | Table? | `item_media(item_id, media_id)`, primary key `(item_id, media_id)`, an index on `media_id`. `item_id` references `items` `ON DELETE CASCADE`. `media_id` references `media_files` with `ON DELETE NO ACTION` instead of the issue's `RESTRICT`: the same effect for a direct file delete (a referenced file cannot be deleted) but checked at the end of the statement, so a cascade from `users` that removes both items and `media_files` in one statement does not fail. This deviates from the issue text for that reason. Migration V22 (next after V21; renumbered at merge). |
| 4 | Cascades? | Deleting a lesson, a part or the item removes its links and keeps the file; a file referenced from two lessons stays linked to the other after one lesson is deleted. Deleting unreferenced files is #265 (out of scope). |
| 5 | Student view? | Exactly `{url, caption, alt}` with `url` = `/api/media/{mediaId}` (same origin); `caption` and `alt` omitted when absent (`NON_NULL`, like `VideoStudentView`). Corrupt payload throws `IllegalStateException` with no stored value. Through student-content R3 the student lesson endpoint shows it; one endpoint-level scenario reads an open lesson with an image item. |
| 6 | Student read of a file? | `media-files` R3 is MODIFIED: `GET /api/media/{id}` serves the owner teacher, and also a student when an item in a lesson open to that student (a `lesson_access` row for the student, joined `item_media` -> `items` -> `parts` -> `lessons`) references the file. Everything else is unchanged: others, admin, unknown or malformed ids, missing bytes give 404 `NOT_FOUND` with an identical body; no session 401; Range/206/416, `ETag`, `If-Match`/`If-None-Match`, `nosniff`, the sandbox CSP, `Cache-Control: private, no-cache` and no compression hold for the student too. The access check runs before the 304 path, so a student whose lesson is closed gets 404 even with a matching `If-None-Match`. R3-S7 is rewritten (a student without such access gets 404); a new scenario covers a student with an open lesson (200, same bytes and headers, Range gives 206) and the 404 after the teacher closes the lesson. All other R3 scenarios are kept. |
| 7 | Teacher scoping? | At each level the change touches (course, lesson, part, item, file, link): another teacher's file as `mediaId` fails validation; another teacher's student cannot read the file. |
| 8 | Limits? | One image per item; the existing maximum of items per part applies; the caption and alt limits above. No new upload limits (`media-files` owns them). |
| 9 | Languages? | `en` and `ru` (Cyrillic) captions and alt text in the scenarios. |
| 10 | Size? | About 20 scenarios in total: 2 new requirements and the MODIFIED one. |

## Research angles

From the code and the specs (no separate researcher run in this brief):

- **Plug-in point.** `ItemType<P>` (`code`, `payloadClass`, `studentView`, `extraChecks`) and `ItemTypeRegistry` (a bean collection) in `items/domain`; `ItemPayloadValidator` reads the payload with a strict mapper. `ItemController.create` validates before `ItemService.create`; `edit` validates inside `ItemService`. `ItemService` locks user, course, lesson, part (create) and the item (`lockItem`, edit) and checks `VERSION_CONFLICT`.
- **Media.** `MediaFileRepository.findByIdAndTeacher`, `MediaFile.kind` ("image" or "audio"). `MediaController.read` calls `media.find(teacherId, id)`, then `requireBytes`, then `If-Match`, `If-None-Match` and Range in that order. `SecurityConfig` already lets any authenticated user reach `/api/media/{id}`.
- **Student side.** student-content R3 projects items through `studentView`; `lesson_access(course_id, student_id, lesson_id)` says which lessons are open.
- **Precedent.** `item-video` (payload, `NotBlankIfPresent`, student view record, corrupt-data rule).

## Why

A teacher wants to put a picture into a lesson. `media-files` (#233) stores uploaded images, but no item can use one, and a student cannot read a file at all. This change adds the item type `image` (a file reference with an optional caption and alt text), the `item_media` link that later file-based item types reuse, and the rule that lets a student read a file when an item in a lesson open to them uses it.

## What Changes

- New item type `image` with the payload `{mediaId, caption?, alt?}`, added and edited through the existing item endpoints (items R1, R4); content only, no answer.
- The file must exist, be an image and belong to the same teacher, else validation fails (the same response for unknown and foreign files).
- New table `item_media` (migration V22), written in the same transaction as the item payload; an edit replaces the links; deleting a course, lesson, part or item removes the links and keeps the file; a referenced file cannot be deleted.
- `ItemType` gets a default hook for the referenced media ids; `ItemService` checks and links them; the items package uses a small public media API.
- Student view `{url, caption, alt}` with `url` `/api/media/{mediaId}`.
- `media-files` R3 (MODIFIED): a student reads a file used by an item of a lesson open to them.

## Capabilities

### New Capabilities
- `item-image`: R1 (a teacher adds, edits and removes an image item, the file link follows it, and the student sees it) and R2 (the payload follows the limits and the file rules).

### Modified Capabilities
- `media-files`: R3 (the read requirement) also serves a student of an open lesson that uses the file. No new R number.

## Impact

- Backend: new `items/domain/image/` (`ImageItemType`, `ImagePayload`, `ImageStudentView`); `ItemType` default hook; `ItemService` (check and link in the transaction); an `item_media` repository in `items/persistence`; a public lookup in `media/api` (or `media/domain`); `MediaController` and `MediaService` (student access); migration V22.
- Tests: `items/api/ImageItemTest`, `items/api/ImagePayloadTest`, `items/domain/image/ImageItemTypeTest`, a media read test for the student rule, a migration and cascade test.
- Depends on PR #269 (`student-lesson-view`). No new dependency, no new error code, no change to Caddy. `student-content` R3-S4 lists 14 item types; the new type is not added to that scenario (R1-S12 covers the endpoint).

## Out of scope

- Deleting unreferenced files (#265), any new upload limit, audio items (#230, #231), more than one image per item.
- The editor and the student page that shows the image (frontend).
- Image resizing, thumbnails, alt text generation, fetching anything from outside.
