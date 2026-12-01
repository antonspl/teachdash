# Proposal

## Clarifications

Issue #230. This PR is stacked on branch `item-image` (PR #270, not merged), which is stacked on `student-lesson-view` (PR #269, not merged): it reuses the `item_media` link, the `ItemType.mediaIds` hook, the media lookup and the student read rule of `media-files` R3 from item-image. It must merge after #270 and #269. The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Payload of type `audio`? | `mediaId` (required, canonical lowercase 36-char UUID, as item-image), `script` (optional Markdown, max 20000 UTF-16 units, stored raw like theory text), `scriptHidden` (optional boolean; absent means false; a non-boolean is `INVALID_TYPE`, like every other wrong JSON type). There is no payload `title`: the item-level `title` (shown to the student by student-content R3) is used. Optional strings use `NotBlankIfPresent`; nulls dropped; an edit replaces. `scriptHidden` without a script is accepted and has no effect. |
| 2 | File rules? | The file must be the teacher's own audio file: unknown, foreign and own image file all give 400 `payload.mediaId` `INVALID_FORMAT` (same no-leak rule as item-image). Reuse the `ItemType.mediaIds` hook, the `item_media` links and the media lookup (generalise it to a kind parameter if needed); no migration. |
| 3 | Student view? | Exactly `{url, script}` with `url` = `/api/media/{mediaId}`; `script` omitted when absent or `scriptHidden` is true; `scriptHidden` never appears. The teacher always sees the full payload. A corrupt payload throws `IllegalStateException` with no stored value. |
| 4 | Student access to the bytes? | The `media-files` R3 rule from item-image unchanged. One endpoint-level scenario: a student reads an open lesson with an audio item, then GETs its `url` with a `Range` header and gets 206 with the `Content-Type` of the stored audio. |
| 5 | Links? | One scenario: adding, editing to another file and deleting an audio item writes, replaces and removes its `item_media` row and keeps the files (the generic cascades are already proven in item-image R1-S6). |
| 6 | Teacher scoping? | Another teacher gets 404 on the item at each level (course, lesson, part, item); another teacher's audio file fails validation. |
| 7 | Playback speed? | A frontend concern, out of scope. |
| 8 | Limits? | One audio file per item; the existing maximum of items per part; upload format, size and length limits belong to `media-files`. |
| 9 | Languages? | `en` and `ru` (Cyrillic) script scenarios. |
| 10 | Size? | About 15 scenarios: 14 in `item-audio` (R1 8, R2 6) plus the MODIFIED `student-content` R3 (R3-S4 covers all 16 types including `audio`; its other four scenarios copied verbatim). |

Fix round after the spec critique (draft PR #271), the engineer's decisions:

| # | Question | Engineer's answer |
|---|---|---|
| 11 | Error mixing? | Jackson type errors are thrown before bean validation and come alone. R2-S6 (a) is `mediaId` "bad" plus `script` "  " giving `[mediaId INVALID_FORMAT, script REQUIRED]`; a new case (e) mixes a type error with constraint errors and only the type error comes back. "One error per field" holds among constraint errors. |
| 12 | Hidden script in R3-S4, no-script case? | The R3-S4 audio item has `scriptHidden` true and a distinctive script string, which must appear nowhere in the body. R1-S7 adds case (e): `{mediaId, scriptHidden: true}` with no script gives exactly `{url}`. |
| 13 | Mechanism named? | `ItemType` gets a default method `mediaKind()`; `ItemService.requireOwnImages` becomes a kind-aware check (kind from the type registry in create, from the locked item's type in edit); the item-image tests stay green. |
| 14 | R1-S4? | A fourth request: `version` 7 with a foreign file G gives 409 `VERSION_CONFLICT`. |
| 15 | Cross-reference? | The design says: an audio file in an image item is item-image R2-S3, the reverse is item-audio R2-S3. |
| 16 | Out of scope? | Blocking the deletion of a linked file is item-image R1-S6 (`RESTRICT`); file deletion is #265. |

## Research angles

From the code and the specs (no separate researcher run in this brief): the plug-in point (`ItemType`, `mediaIds` hook, `ItemService` check and link) and the media lookup (`MediaLookup.findImage`) are in place from item-image; `theory` is the model for the raw Markdown text and its 20000 limit; `image` is the model for everything else.

## Why

A teacher wants a listening exercise: an uploaded recording with an optional script, which the teacher can hide from the student. `media-files` stores audio and item-image added the link and the student read rule, but no item type can use an audio file.

## What Changes

- New item type `audio` with the payload `{mediaId, script?, scriptHidden?}`, added and edited through the existing item endpoints (items R1, R4); content only, no answer.
- The file must exist, be an audio file and belong to the same teacher, else validation fails (the same response for unknown, foreign and image files).
- The `item_media` link of item-image follows the item; the media lookup takes a kind.
- Student view `{url, script}`; the script is left out when it is hidden.

## Capabilities

### New Capabilities
- `item-audio`: R1 (add, edit, remove, link, student view) and R2 (limits and file rules).

### Modified Capabilities
- `student-content`: R3-S4 covers all 16 item types including `audio`; the other R3 scenarios are unchanged.

## Impact

- Backend: new `items/domain/audio/` (`AudioItemType`, `AudioPayload`, `AudioStudentView`); the media lookup in `media/domain` gets a kind parameter; `ItemType` gets the default method `mediaKind()`; `ItemService.requireOwnImages` becomes a kind-aware check (kind from the registry in create, from the locked item's type in edit); the item-image tests stay green. No migration, no new dependency, no new error code.
- Tests: `items/api/AudioItemTest`, `items/api/AudioPayloadTest`, `items/domain/audio/AudioItemTypeTest`, and the extended student-content R3-S4 test.
- Depends on PR #270 (`item-image`) and #269 (`student-lesson-view`).

## Out of scope

- Playback speed, the player and the editor (frontend).
- Blocking the deletion of a linked file is item-image R1-S6 (`RESTRICT`) and deleting files is #265. Upload format, size and length limits (`media-files`), transcripts generated from audio, more than one file per item, deleting unreferenced files (#265).
