# Design

## Context

See proposal.md. item-image (PR #270) added the `ItemType.mediaIds` hook, the `item_media` table, `MediaLookup.findImage(teacherId, id)` used by `ItemService.create` and `edit`, and the student read rule of `media-files` R3. `audio` is the second type that uses them. The `theory` type is the model for raw Markdown text (`@Size(max = 20000)`), `image` for the file reference and the student view.

## Goals / Non-Goals

**Goals:**
- An `audio` item with a file reference, an optional script, and a flag that hides the script from the student.

**Non-Goals:**
- Playback speed and the player (frontend), upload limits (`media-files`), more than one file per item, any new table.

## Decisions

**D1. Plug-in.** `items/domain/audio/AudioItemType` (`@Component`, code `audio`, `payloadClass` `AudioPayload`), the records `AudioPayload(String mediaId, String script, Boolean scriptHidden)` and `AudioStudentView(String url, String script)` (`@JsonInclude(NON_NULL)`, key order = component order). `mediaIds` returns the one parsed `mediaId`.

**D2. Payload rules.** (Constraint errors are reported together, one per field and sorted; a Jackson type error, such as a wrong JSON type for any field, is thrown before bean validation and comes alone, as in the other types.) `mediaId` as in item-image (`@NotBlank` plus the canonical-UUID check, `INVALID_FORMAT`); `script` is `@NotBlankIfPresent @Size(max = 20000)`; stored as sent, `null` dropped, the edit replaces the payload. `scriptHidden` is a `Boolean`; a JSON value that is not a boolean gives `payload.scriptHidden` `INVALID_TYPE`, as every wrong JSON type (Clarification 1). There is no payload title: the item-level title serves. `scriptHidden` without a script is accepted and ignored. The file checks run after the payload passed (items R2 order), so their error comes alone.

**D3. File check.** `ItemType` gets a second default method, `String mediaKind()` (default none, used only with a non-empty `mediaIds`); `ImageItemType` returns "image" and `AudioItemType` "audio". The media lookup generalises `findImage` to a kind parameter (for example `find(teacherId, id, kind)`). `ItemService.requireOwnImages` is renamed to a kind-aware check (for example `requireOwnMedia(teacherId, kind, mediaIds)`): in `create` the kind comes from the type found in the registry for the request's type code, in `edit` from the type of the locked item. A missing, foreign or wrong-kind file gives the one 400 `payload.mediaId` `INVALID_FORMAT` response, with no existence leak; the version check still comes first (R1-S4). An audio file in an image item is covered by item-image R2-S3, an image file in an audio item by item-audio R2-S3. Links, transaction, replacement on edit and cascades are item-image D3 and D4 unchanged; no migration. The existing item-image tests must stay green after the rename.

**D4. Student view.** `AudioItemType.studentView` builds `AudioStudentView` field by field: `url` "/api/media/" plus the parsed UUID's canonical text; `script` only when stored and `scriptHidden` is not true; `scriptHidden` is never copied. A corrupt payload (null payload, null or non-canonical `mediaId`) throws `IllegalStateException` with a fixed message and no cause. The teacher endpoints return the stored payload, so the teacher sees the hidden script. Student-content R3 already projects every item through `studentView`.

**D5. Student read of the bytes.** Unchanged from item-image D6: the student reads `/api/media/{id}` when an item of a lesson open to them references the file, with Range, 206 and the stored `Content-Type`. R1-S8 checks it for an audio file; the Range logic is not changed.

**D6. Teacher scoping, languages, limits.** Every query is scoped by the current teacher (constitution section 8); R1-S5 covers each level. Scenarios use English and Russian (section 9). One file per item; the 50 items per part limit applies; the payload is at most about 20000 UTF-16 units, no byte limit is added.

## Risks / Trade-offs

- [A script that is hidden in the student view is still stored raw and shown to the teacher] -> By design; the student view is an allowlist and R1-S7 checks that the hidden text appears nowhere.

## Migrations

None. The `item_media` table of item-image is reused.
