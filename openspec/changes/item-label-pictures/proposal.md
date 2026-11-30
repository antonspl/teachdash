# Proposal

## Clarifications

Issue #231. This PR is stacked on branch `media-cleanup` (PR #272), which is stacked on `item-audio` (PR #271), `item-image` (PR #270) and `student-lesson-view` (PR #269); none is merged. It reuses the `item_media` link, the media lookup and the student read rule of `media-files` R3 from item-image, and the kind-aware file check from item-audio. It must merge after them. The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Payload of type `label-pictures`? | `{mode, pictures, extraLabels?}`. `mode` required, one of "type", "pick", "drag" (anything else `INVALID_FORMAT`; a wrong JSON type `INVALID_TYPE`). `pictures`: 2 to 12 entries (empty or missing `REQUIRED`, 1 `TOO_SHORT`, over 12 `TOO_LONG`, a null entry `REQUIRED`), each `{mediaId, label, alt?}`: `mediaId` a canonical lowercase UUID (as item-image), `label` required, max 100, stored raw; `alt` optional, max 300, `NotBlankIfPresent`. `extraLabels` (distractors) optional, max 5, each required non-blank, max 100; allowed only in the modes "pick" and "drag" (present in the mode "type": `payload.extraLabels` `INVALID_FORMAT`). |
| 2 | Repeats? | `INVALID_FORMAT` at the later occurrence: a repeated label, a repeated `mediaId` (the same image twice), an extra label equal to a label or to another extra label. Exact string match (as word-box and matching). A value with its own error is not compared. |
| 3 | Media references? | Generalise the hook: a type returns its media references with field paths (`ItemType.mediaRefs(P)` returning (path, id) pairs); `image` and `audio` return ("mediaId", id); `label-pictures` returns ("pictures[i].mediaId", id). `ItemService.requireOwnMedia` reports one `INVALID_FORMAT` per failing reference at `payload.<path>`, sorted like other errors; unknown, foreign and audio file all the same (no leak). Only distinct ids go to `item_media` (repeats are rejected first anyway, so no duplicate-key 500). The item-image and item-audio behaviour and tests stay unchanged. |
| 4 | Student view? | Exactly `{mode, pictures, labels}`: `pictures` in stored order, each exactly `{url, alt}` with `alt` omitted when absent and never the label; `labels` = labels plus extra labels shuffled with a seeded `Random` whose seed comes from the sorted labels and extra labels only (independent of the picture order and the pairing), the same on every request; one shuffled list for the whole item; `labels` omitted in the mode "type". A corrupt payload throws `IllegalStateException` with a fixed message. |
| 5 | Answer checking? | Comparing the student's labels (case, whitespace, alternatives) belongs to #126 answers-submit and is out of scope. The mode "type" has one label per picture (no alternatives) for now. |
| 6 | Links and cascades? | `item_media` rows are written, replaced and removed with the item (one scenario; the generic cascades are proven in item-image). Teacher scoping at each level (course, lesson, part, item, file); another teacher's image fails validation. |
| 7 | Endpoint-level scenario? | A student reads an open lesson with a "pick" item and can GET each picture url (200); the labels are shuffled and no pairing is exposed. |
| 8 | Languages? | `en` and `ru` (Cyrillic) labels. |
| 9 | Size? | About 18-20 new scenarios (20: R1 10, R2 8, R3 2) plus the MODIFIED `student-content` R3 (R3-S4 covers all 17 types including `label-pictures`; its other four scenarios copied verbatim). |

Details the writer fixed from the decisions, for the engineer to confirm at the spec gate: the shuffle starts from the list of labels and extra labels sorted together by `String.compareTo`, and the seed is `String.join("\u0000", sortedLabels + sortedExtraLabels).hashCode()` (as matching); `mode` missing or `null` is `REQUIRED`, every other string, blank ones included, is `INVALID_FORMAT`; `extraLabels` `[]` is accepted in every mode; the limits (Bean Validation style) are checked first, then the structure rules (extra labels in the mode "type", repeats), then the files, as in word-box and matching.

## Research angles

From the code and the specs (no separate researcher run in this brief): the plug-in point (`ItemType`, `mediaIds` and `mediaKind` hooks, `ItemService.requireOwnMedia`, `ItemPayloadValidator.Validated`) is in place from item-image and item-audio; `matching` and `gap-fill-word-box` are the models for the seeded shuffle, the repeat rules and the ordering of errors; `image` is the model for the file reference and the student view.

## Why

A teacher wants a "label the pictures" exercise: two or more uploaded pictures, each with its correct label, which the student types, picks from a drop-down or drags from a box. No item type has several files or a label list that must not reveal which label goes with which picture.

## What Changes

- New item type `label-pictures` with the payload `{mode, pictures: [{mediaId, label, alt?}], extraLabels?}`, added and edited through the existing item endpoints (items R1, R4).
- Every picture file must exist, be an image and belong to the same teacher, else validation fails at the picture's own path (the same response for unknown, foreign and audio files).
- The `item_media` links of item-image follow the item (one row per distinct file).
- Student view `{mode, pictures: [{url, alt?}], labels?}`: no label next to a picture; `labels` (not in the mode "type") is one seeded shuffled list of the labels and the extra labels.
- The media hook is generalised from a list of ids to a list of references with field paths.

## Capabilities

### New Capabilities
- `item-label-pictures`: R1 (add, edit, remove, links, student view), R2 (limits and structure rules) and R3 (file rules and their paths).

### Modified Capabilities
- `student-content`: R3-S4 covers all 17 item types including `label-pictures`; the other R3 scenarios are unchanged.

## Impact

- Backend: new `items/domain/labelpictures/` (`LabelPicturesItemType`, `LabelPicturesPayload`, `LabelPicture`, `LabelPicturesStudentView`, `LabelPicturesStudentPicture`); `ItemType.mediaIds` becomes `mediaRefs` (a new record `MediaRef(path, id)`), with `ImageItemType` and `AudioItemType` adapted; `ItemPayloadValidator.Validated` and `ItemService` carry the references; `requireOwnMedia` reports one error per failing reference. No migration, no new dependency, no new error code.
- Tests: `items/api/LabelPicturesItemTest`, `items/api/LabelPicturesPayloadTest`, `items/domain/labelpictures/LabelPicturesItemTypeTest`, and the extended student-content R3-S4 test; the item-image and item-audio tests stay green unchanged.
- Depends on PRs #272, #271, #270 and #269.

## Out of scope

- Checking the student's answer (case, whitespace, alternatives, partial credit) is #126 answers-submit; the editor and the drag, pick and type widgets are frontend.
- Alternative labels for the mode "type", more than one label per picture, reusing one file for two pictures of an item, an upload limit (media-files), deleting unreferenced files (#265).
