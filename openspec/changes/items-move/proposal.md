# Move an item to another part, lesson or course

## Clarifications

Source: issue #432 "[BE] items-move: move an item to another own part, also in another lesson or course". Unattended run: every decision below was made by the main agent on the engineer's delegation; each is the option easiest to undo.

Main agent notes:

1. The item columns `teacher_only`, `max_attempts` and `hint` of #427, #530 and #430 are not on main; the spec does not depend on them and does not mention them. The row is updated, not copied, so every item column travels with it.
2. The `homework` R2 delta is copied from main; #427 runs later and merges its own change.
3. Deleting the answers on a move to another lesson is specified by the issue; it is not a stop-list question.
4. Reserved requirement range: `items` R10 and R11 only.
5. Engineer preferences, carried into the tasks: minimal code comments; readable style (record fields on separate lines); one validation rule per field; no migration-only tests.

Decided by the main agent on the engineer's delegation:

- D1 Live focus: when a live session's focus item is the moved item (any move, since the item always leaves its part), the focus item is cleared (the followed part is kept, the state's `updatedAt` is unchanged as live-lesson R7-S10) and `state-changed` is sent after commit; on a move to another lesson the source lesson's live drafts of the item are dropped as for a delete (`LessonContentDeleted` on every move, D13). Reason: it matches the delete case; refusing while live needs a new error code. Undo: drop the clear.
- D2 Homework: a move to another lesson removes the item from homework of every status (new, on review, returned, completed), as an item delete does; a homework left empty is deleted. Reason: the issue says every homework; it matches delete. Undo: restrict by status.
- D3 Delete-impact (content-delete-impact R2) is used as is, as the issue accepts; no new endpoint.
- D4 The three target ids follow the lesson-copy rule: missing, null or blank is `REQUIRED`, non-canonical is `INVALID_FORMAT`, non-string is `INVALID_TYPE`, each at its field.
- D5 A target lesson not in the target course, or a target part not in the target lesson, is 404 with the same body as an unknown or foreign id.
- D6 Order of refusals: 403, 401, malformed path id 404, input 400, 404 (source or target), same part 400 `VALIDATION_FAILED` with the error `INVALID_FORMAT` at `targetPartId`, `LANGUAGE_PAIR_MISMATCH` 409, `ITEM_LIMIT_REACHED` 409.
- D7 `position` is optional; absent or null means the end; otherwise the R6 integer rules (`INVALID_TYPE` for float, string, boolean or object); clamped to 1..(target count + 1).
- D8 The moved item keeps `id`, `version`, media links and `createdAt`; `updatedAt` is now; shifted items in both parts are unchanged; the `updatedAt` of parts, lessons and courses is unchanged.
- D9 Locks: teacher row, courses in id order, lessons in id order, parts in id order; on a move to another lesson the answer deletion follows the answer-submit order (assignment, access, item) so a racing submit cannot deadlock or leave an answer with the old course; a race test proves it (design 4).
- D10 No migration.
- D11 The same-part refusal is 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "targetPartId", code: "INVALID_FORMAT"}]`. Precedent: live-lesson R7-S3 (an item of another part is 400 with an entry on `itemId`, answered with `INVALID_FORMAT`). No new code. Undo: switch to a new code. Decided by the main agent on the engineer's delegation.
- D12 `answers` R1 is MODIFIED: its text is copied from main and only the deletion sentence gets "and when its item moves to another lesson (items R11)"; no new answers scenario (items R11 covers it). The `answers` and `homework` Purpose lines are updated at archive. Reason: the spec must not contradict; no open change touches answers R1. Undo: drop the delta. (decided by the main agent on the engineer's delegation)
- D13 `LessonContentDeleted(source lesson)` is published on every move; the hub drops only drafts of items the lesson no longer holds, so a same-lesson move keeps the drafts. No `live-lesson` delta: items R11 holds the move behaviour. Undo: add a cross-reference later. (decided by the main agent on the engineer's delegation)
- D14 The cross-lesson cleanup locks the assignments of the students holding answers to the item in student id order, then their access rows to the source lesson in student id order, then the item row (the submit order: assignment, access, item). (decided by the main agent on the engineer's delegation)
- D15 R10-S5 sends each non-string id in its own body, because `api-errors` stops reading the body at the first wrong type (as R10-S8 case 11 and `CopyLessonRefusalTest`), so three `INVALID_TYPE` errors in one body cannot occur (reviewer-1 F1). D4 is kept: each non-string id is `INVALID_TYPE` at its field. Undo: revert this edit. (decided by the main agent on the engineer's delegation)
- D16 The cross-lesson cleanup locks the item row `FOR UPDATE` after the assignment and access locks, so a text or choice submit in flight cannot commit an answer to a moved item (reviewer-4 F3). The item row lock is proven by the deterministic test R11-S9 (reviewer-5 F5), not by R11-S7 alone; R11-S7 stays as the free-running race. Undo: revert the fix commit and drop R11-S9 and its test. (decided by the orchestrator on the engineer's delegation)
- D17 `MoveItemLiveTest` (R11-S5, approved test) is changed so the owner's stream accepts a `draft-changed` before the `state-changed`, because the hub sends them from two tasks in no fixed order (same as item and part delete on main); the THEN is unchanged and no assertion is dropped (reviewer-5 F4). Undo: revert the test change. (decided by the orchestrator on the engineer's delegation)

## Research

- **Data impact (researcher-2).** `update items set part_id` is safe for the database (no composite key with lesson or course; the unique `(part_id, position)` is deferred). Item media travel with the row. Answers have the key `(student_id, item_id)` and a `course_id` that references the course assignment, so they cannot stay with an item that changes lesson; they are deleted by item id, not through `lesson_access`, so closed-lesson answers go too; answer media links cascade on the answer but `media_id` is restrict, so links go first and files after commit. `homework_items` cascades on the item and the trigger `homework_items_empty` deletes an empty homework. `live_sessions.focus_item_id` is nulled only on item delete.
- **Code path (researcher-1).** No route clash: R6 is `PATCH .../items/{itemId}/position`, the new route is `POST .../items/{itemId}/move`. `MoveItemRequest` is the R6 DTO, so the move has a new DTO. Body ids use `@NotBlank @CanonicalUuid String` as `CopyLessonRequest`. `ItemService.lockForWrite` and `ItemRepository.lockPart` give the part lock; `LessonService.copyOwn` locks courses in id order and `LessonRepository` has the language pair check; the part limit is `teachdash.items.max-per-part`.

## Why

A teacher who put an item in the wrong part, lesson or course can only delete and re-create it, losing its id, media links and history. A move keeps the item and fixes the structure.

## What Changes

- `POST /api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items/{itemId}/move` (items R10): moves the item to an own target part (same or another lesson or course of the same language pair) and returns it as items R1.
- Effects (items R11): a move to another lesson deletes the answers to the item and removes it from every homework; a move inside one lesson keeps both; a focused live item is cleared.
- `homework` R2 is modified so that its "answers are never deleted" and "homework left empty is deleted" rules fit the move; `answers` R1 gets the move as one more reason an answer is deleted.
- No migration, no new dependency, no new error code.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `items`: R10 and R11 added.
- `homework`: R2 modified (text, plus scenario S11 and S12).
- `answers`: R1 modified (one sentence added to its text; its scenarios are copied from main).

## Impact

- Backend: `items` (controller, `ItemService`, a request DTO, repository queries), `lessons` and `answers` (deletion by item id), `homework` (delete by item id), `live` (focus clear and `LessonContentDeleted` on every move).
- Specs: `items` R10, R11 added; `homework` R2 and `answers` R1 modified; at archive the Purpose lines of `answers` and `homework` are updated.

## Size

2 ADDED requirements (R10, R11), within the backend limit of 3; the MODIFIED `homework` R2 and `answers` R1 do not count. About 20 scenarios.

## Out of scope

- The frontend (the move dialog, the delete-impact warning before a move).
- A new delete-impact endpoint; the count of students whose lesson is closed.
- The item columns of #427, #530 and #430 and the `homework` change of #427.
- Moving whole parts or lessons; moving an item to another teacher's content.
