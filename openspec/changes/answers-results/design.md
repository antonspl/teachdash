# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 8). Answers are stored by answers R1 to R3 in `answers` (V23), which has every column needed (`result`, `answer`, `item_version`, `item_snapshot`, `submitted_at`) and the index `(course_id, student_id)`. No read endpoint exists. File bytes of voice and photo answers are already served by `GET /api/media/{id}` (media-files R3) to the student and their current teacher.

Constitution: section 8 (the teacher sees only own students' data; the admin does not read answers; tests for another teacher's data), section 5 (answers never in logs), section 9 (scenarios in `en` and `ru`), section 3 (package by feature: `answers/api`, `api/dto`, `domain`, `persistence`).

## Goals / Non-Goals

Goals: two read endpoints (answers R8, R9) with scoping at every level, an explicit projection of the accepted answers for the student, one statement per read.

Non-goals: see the proposal's out of scope list. No file work: the ids go out, the bytes come through the existing media read.

## Decisions

1. No migration. Flyway migrations added: none.
2. `itemChanged` is `items.version <> answers.item_version`, computed in SQL. An edit bumps the version, even a title-only one; a move does not; a resubmit rewrites `item_version`, so it is false again.
3. `answer` is the stored JSON as it is per type (gap-fill an array of strings, voice `{mediaId}`, photo `{mediaIds}`), written to the response as a JSON node, not re-typed. It is the value the student sent, so the contract of `validateAnswer` for every type, a new one too, is that it stores only what the student sent, never key data or a derived field; a type that cannot keep this must not be answerable. `answer_media` is ON DELETE RESTRICT, so a linked file does not dangle; no answerable type has files in its payload today, so the snapshot holds no media ids.
4. `acceptedAnswers`: a new default method on `ItemType` returning null; `GapFillItemType` overrides it and returns an explicit projection: a list with one list of strings per gap, in gap order, built from the segments of the snapshot payload and nothing else. The student response property is always present (`null` for types without it). The projection is chosen by the type code stored on the answer (`item_type`) and applied to the snapshot payload, never the current item. The snapshot payload of every entry is converted to the payload class of its type and the hook is called, whatever the type, so one corrupt snapshot fails the read (design 7). A new type shows nothing until it overrides the hook; the property names no payload field, so a payload change cannot leak by itself. Alternative rejected: pass the snapshot payload through (leaks every future field), or ask `studentView` for it (it is about the lesson read and must stay free of keys).
5. Teacher `item` is the snapshot read as `{type, title, payload}`, and written as it is. The teacher is allowed the key (the payload holds it), so there is no projection here; the check is on the types: `type` is a string, `title` is a string or null (an item title is optional, items R1-S13, so an untitled item has `title` null in its snapshot, and the entry has `item.title` present and null), and `payload` is an object. A missing `title` property is corrupt, because the submit always writes it, so it is a 500 like `{}`. The student read never uses the title.
6. One SQL statement per read, as `StudentContentRepository.findOpenLesson` does: the student read starts from `lesson_access` joined to `lessons` (same course), then `left join parts`, `left join items` and `left join answers` on the item and the student, ordered by part position and item position. No rows means 404; rows whose answer is null are skipped, so a lesson with no answers or no parts gives `[]`. The teacher read starts from `courses` (owner = caller) joined to `course_assignments` (student) and `lessons` of the course, with no `lesson_access` condition, so open and closed both read. The access check and the data come from one statement in both reads, so a close in progress cannot show the accepted answers of a closed lesson after a separate check, and the scoping of the teacher read cannot go stale between check and read (a plain read, no row lock: a read of a snapshot taken before the close is the same as a read before it).
7. Errors: the same exceptions and handlers as the lesson read and lesson-access R2 (404 `NOT_FOUND` through `ApiException`, 403 and 401 through the existing security rules, which also cover the removed student and the deactivated teacher). `Cache-Control: no-store` comes from Spring Security's default headers, which `SecurityConfig` does not turn off, so it is on every response and needs no controller code; the scenarios still check it on 200 and 404. One rule for a corrupt snapshot, as the lesson read: the service catches any failure while reading or projecting a snapshot, a Jackson failure included, and rethrows `IllegalStateException` with the ids only and no cause, as `StudentLessonService.project` does, because `ApiExceptionHandler.handleUnexpected` logs the message and the cause chain and a Jackson message can quote the value. Failures covered, student read: a type code not registered, a payload that cannot be converted, a snapshot without a payload, a segment of an unknown type, a gap with null or empty `answers`; teacher read: a snapshot whose `type` is not a string, whose `title` property is missing or neither a string nor null, or whose `payload` is not an object. The result is the generic 500 `INTERNAL_ERROR`; the log line holds ids only, never an answer, a snapshot or a key (constitution section 5).

   Principle: no value the submit can legally store gives a 500 in either read. Checked against `AnswerService`, the payload classes and the validation of the three answerable types: (a) snapshot `title` null: legal, teacher read gives `item.title` null, student read does not read it; (b) voice-recording `text` absent or null: legal, both reads pass it through or ignore it (the student projection is null for the type); (c) gap-fill segments: a text segment has no `answers` and a gap segment has no `text`, both legal, so the projection reads only `answers` of segments of type `gap` and ignores every other property; (d) a blank or empty submitted gap answer is legal (`entryError` rejects only null, non-string, too long and forbidden characters): it is stored and given as sent, result `wrong`; (e) photo-answer has no optional field, and its `maxPhotos` and the voice `timeLimitSeconds` are never read by the answers reads. Nothing else found. Scenarios: the untitled voice item without `text` in R8-S1 and R9-S1, a voice item with `text` in R8-S8 and R9-S4, a blank gap answer in R8-S7.
8. The order is by the current positions of parts and items. An item deleted takes its answers with it (answers R1); the lesson of an item is the one it is in now.
9. Conflict check with existing rules, done: no rule in the constitution or a main spec forbids showing accepted answers here. item-gap-fill R1 is about `studentView`, student-content R3 about the lesson read, answers R2 about the submit response; all three stay true, so there is no MODIFIED requirement.

Types: `com.teachdash.answers.api` gets one controller class for the two GETs (or one per role if it reads better), DTO records `StudentAnswerResponse` and `TeacherAnswerResponse` with the fields on separate lines, an `AnswerReadService` in `domain` and the new statements in `AnswerRepository` (or a new `AnswerReadRepository`).

## Risks / Trade-offs

- A key leaked through the student read is the main risk. Mitigation: the projection is explicit and per type, the key comes from the snapshot of an answered item only, and R8-S5, R8-S6, R8-S7 and R8-S9 test it.
- A student can resubmit with the accepted answers (the engineer's decision) and make any answer `correct`. Accepted by the engineer; a later check of "first attempt" is out of scope (attempt history).
- A corrupt snapshot fails the whole read, as a corrupt item fails the whole lesson read. Accepted: the data is written by the submit, so it is a defect to see, not to hide.

## Migration Plan

None. Rollback is removing the two endpoints.

## Open Questions

None.
