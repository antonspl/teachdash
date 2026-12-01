# Design

## Context

See proposal.md. item-image added the `item_media` table, the media lookup and the student read rule of `media-files` R3; item-audio made the file check kind-aware (`ItemType.mediaKind`, `ItemService.requireOwnMedia`). `label-pictures` is the first type with several files and the first whose file errors need a path. `matching` is the model for the seeded shuffle and the repeat checks, `gap-fill-word-box` for the limits-then-structure order.

## Goals / Non-Goals

**Goals:**
- A `label-pictures` item with 2 to 12 pictures, a mode, optional extra labels, and a student view that does not reveal the pairing.
- One generic way for a type to report where its media references are.

**Non-Goals:**
- Answer checking (#126), the editor and widgets (frontend), upload limits, any new table.

## Decisions

**D1. Plug-in.** `items/domain/labelpictures/LabelPicturesItemType` (`@Component`, code `label-pictures`, `payloadClass` `LabelPicturesPayload`), the records `LabelPicturesPayload(String mode, List<LabelPicture> pictures, List<String> extraLabels)`, `LabelPicture(String mediaId, String label, String alt)`, `LabelPicturesStudentView(String mode, List<StudentPicture> pictures, List<String> labels)` and `StudentPicture(String url, String alt)` (`@JsonInclude(NON_NULL)`, key order = component order, `labels` null in the mode "type"). The student records are allowlists: the label is never copied into a picture.

**D2. Payload rules.** Limits (Bean Validation, reported together, so a count error and an entry error on different fields come in one response, one per field, sorted by field with numeric indexes): `mode` `@NotNull` (`REQUIRED`) and one of the three codes (`INVALID_FORMAT`); `pictures` `@NotEmpty @Size(min 2, max 12)` with `@Valid` entries (the count error and the entry errors are reported together) (a null entry `REQUIRED`); in a picture `mediaId` `@NotBlank` plus the canonical-UUID check, `label` `@NotBlank @Size(max 100)`, `alt` `@NotBlankIfPresent @Size(max 300)`; `extraLabels` `@Size(max 5)` with `@NotBlank @Size(max 100)` entries. A Jackson type error is thrown before validation and comes alone. After the limits pass, `extraChecks` reports together: `extraLabels` present in the mode "type" (`payload.extraLabels` `INVALID_FORMAT`), then the repeats with a `HashSet` of exact strings as in matching: labels against earlier labels, `mediaId` against earlier `mediaId`, each extra label against all labels and earlier extra labels, reported at the later value. Values are stored as sent, `null` dropped, an edit replaces the payload.

`FieldErrorCodes` drops the container node names `<list element>`, `<iterable element>`, `<map value>` and `<map key>` of a violation path, so a null list entry is reported at `pictures[i]` or `extraLabels[i]`.

**D3. Media references.** `ItemType` replaces `List<UUID> mediaIds(P)` with `List<MediaRef> mediaRefs(P)` (default empty), `MediaRef(String path, UUID id)` a new record in `items/domain`; `mediaKind()` stays. `ImageItemType` and `AudioItemType` return `("mediaId", id)`, `LabelPicturesItemType` returns `("pictures[i].mediaId", id)` for each picture in order. `ItemPayloadValidator.Validated` carries the references. `ItemService.requireOwnMedia(teacherId, kind, refs)` looks up all referenced media ids in one database query (not one per reference), inside the same transaction, and collects one `FieldErrorDetail("payload." + path, INVALID_FORMAT)` per failing one, then throws them together (sorted like the other errors); for one reference it gives the same body as before, so the item-image and item-audio tests stay green unchanged. In an edit the order is: payload rules, then the version, then the files (a bad payload with a stale version is a 400). The file checks run after the payload passed, so their errors come alone. `item_media` is written with the distinct ids of the references (item-image D3 and D4: same transaction, replaced on edit, removed with the item, part, lesson and course by cascade); the repeat check makes the ids distinct, the `distinct` in the writer is a guard.

**D4. Student view.** `LabelPicturesItemType.studentView` builds the pictures in stored order with `url` "/api/media/" plus the parsed UUID's canonical text and the stored `alt`. In "pick" and "drag", `labels` = labels plus extra labels in one list, shuffled with `Collections.shuffle(list)` and a fresh random source, no seed and no sort step: a new random order on every call, so it may equal the answer order by chance on one load (accepted); the list is one for the whole item, so the order carries no pairing and the split between labels and extra labels is not recoverable from it. One list for the whole item. In "type", `labels` is null and so omitted. A corrupt payload (null payload, mode, `pictures`, picture, `mediaId` or label; a mode outside the three; a `mediaId` that is not a canonical UUID; a null extra label) throws `IllegalStateException` with a fixed message, no cause and no stored value. Student-content R3 already projects every item through `studentView`.

**D5. Student read of the bytes.** Unchanged from item-image: the student reads `/api/media/{id}` when an item of a lesson open to them references the file. R1-S10 checks it for each picture of an item; the `item_media` link makes every picture of the item readable. The student's refusal for a file no open lesson uses, and the loss of access when the lesson closes, are `media-files` R3-S7 and R3-S14; no scenario is added here.

**D6. Teacher scoping, languages, limits.** Every query is scoped by the current teacher (constitution section 8); R1-S4 covers each level and the file. Scenarios use English and Russian labels (section 9). Limits: 2 to 12 pictures, label 100, alt 300, 5 extra labels of 100; the 50 items per part limit applies; no byte limit is added.

## Risks / Trade-offs

- [A teacher-written alt can reveal the label] -> Not validated; the UI should warn the teacher (frontend, out of scope).

- [A random order may equal the answer order on one load] -> Accepted; the view lists labels in one shuffled list, so the order carries no pairing; R1-S7 checks that the order changes between calls and the content does not.
- [Changing the hook touches image and audio] -> Their paths and error body stay the same; their tests stay green unchanged.

## Migrations

None. The `item_media` table of item-image is reused.
