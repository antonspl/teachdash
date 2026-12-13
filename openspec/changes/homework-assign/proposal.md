# Proposal

## Clarifications

Issue #422 (`homework-assign`). Questions asked and the answers, in the order given. Answer 1 is the engineer's own run decision; answers 2 to 22 (this change's D2 to D22, answer 2 being the issue's own text) are marked "decided by the main agent on the engineer's delegation" (unattended run, easiest to undo).

1. Q: Where does the branch start? A: From `answers-comment` (#421, archived, not merged) at feacd2a0, chained after #297 (`answers-check`) and #421, whose PRs are not merged. The PR opens against `main` and its diff includes their commits until they merge; the gate ranges start at feacd2a0. [engineer's decision for this run, D1]
2. Q: What is the scope, contract and reserved R range? A: The text of issue #422 (Scope, Decisions, Size) is the agreed scope. New capability `homework`, ADDED R1 (create, list, read), R2 (edit, add and remove items, delete) and R3 (refusals: access, type, limits, locked status); no other requirement is added (at most 3 backend requirements, about 20 scenarios). Backend only, one layer. Flyway V29 (V27 and V28 are taken on this branch; the number is reassigned at merge if `main` has moved). Cascades and the trigger delete homework rows as the issue says; answers are never deleted by this change. [engineer, via the issue]
3. Q: What is the shape of the list? A: A plain JSON array of at most 100 entries (the per-student-and-course limit), ordered `created_at` descending, then `id`; no paging. Undo: add paging. [decided by the main agent on the engineer's delegation, D2]
4. Q: How are item positions kept? A: An added item gets `max(position) + 1` (1 for the first); a removal leaves a gap (the trigger and the cascade paths leave gaps anyway); items are read ordered by position; no unique constraint on `(homework_id, position)`. Undo: renumber on removal. [decided by the main agent on the engineer's delegation, D3]
5. Q: Is `PATCH` partial? A: No, a full replace: `title`, `instruction` and `dueDate` must all be present (a missing key is 400 `REQUIRED` at that field), and `null` clears the field. Undo: make it a merge patch. [decided by the main agent on the engineer's delegation, D4]
6. Q: Which changes touch `updated_at`? A: `PATCH`, an item add and an item remove (an item removed by the cascade or the trigger does not). The no-op `PUT` does not. Undo: leave `updated_at` alone. [decided by the main agent on the engineer's delegation, D5]
7. Q: In which order does the item `PUT` check its refusals? A: Malformed or unknown ids 404, input 400 (there is no body), `HOMEWORK_LOCKED`, then the item already in this homework gives 200 with no change (no other 409 rule is checked), then `LESSON_NOT_OPEN`, `ITEM_NOT_ANSWERABLE`, `ITEM_IN_HOMEWORK`, `HOMEWORK_ITEM_LIMIT_REACHED`. On create the item rules come per item in the same order, the first failing item names the error, then `HOMEWORK_LIMIT_REACHED`. Undo: change the order. [decided by the main agent on the engineer's delegation, D6]
8. Q: How are the status and item state spelled? A: As the issue spells them: status `new`, `on review`, `returned`, `completed`; item state `todo`, `done`, `redo`. Only `new` and `todo` are written by this change. Undo: n/a. [decided by the main agent on the engineer's delegation, D7]
9. Q: How is `dueDate` validated? A: A value of the wrong JSON type is 400 `INVALID_TYPE`; a string that is not `YYYY-MM-DD` or not an existing date is `INVALID_FORMAT`; `null` or missing on create is none; the date is not compared with today. Undo: change the codes. [decided by the main agent on the engineer's delegation, D8]
10. Q: How is `itemIds` validated on create? A: Missing, null or empty is `REQUIRED` at `itemIds`; more than 50 is `TOO_LONG` at `itemIds` (400); a null entry is `REQUIRED` at `itemIds[i]`; a non-UUID entry is `INVALID_FORMAT` at `itemIds[i]`; a duplicate is `INVALID_FORMAT` at `itemIds[i]` of the later copy. `HOMEWORK_ITEM_LIMIT_REACHED` is reached by the item `PUT` only. Undo: change the codes. [decided by the main agent on the engineer's delegation, D9]
11. Q: What is answerable? A: `ItemType.answerable()` as it is on this branch (it is true for more types than the issue's "today" list, because #541 to #544 are merged here); the rule follows the method, no list is copied into the spec. Undo: n/a. [decided by the main agent on the engineer's delegation, D10]
12. Q: Does `LESSON_NOT_OPEN` replace the 404 of the answers submit? A: No. `LESSON_NOT_OPEN` is a new 409 code of this change, as the issue says; the answers submit keeps its 404 for a closed lesson. Undo: n/a. [decided by the main agent on the engineer's delegation, D11]
13. Q: Does the delete-impact count homework? A: No, unchanged: it counts `lesson_access` rows only, and the move of an item to another lesson (#432) is not done here. Undo: count homework in a later change. [decided by the main agent on the engineer's delegation, D12, D16]
14. Q: Which text rules do `title` and `instruction` follow? A: One rule per field, as elsewhere: `title` is optional (missing or `null` is none on create; `null` clears on PATCH) and a present value follows the part-title rule (`@Title`, same codes; a blank value is 400 `REQUIRED`, see D18); `instruction` follows the #421 comment-text rule (blank `REQUIRED`, over 2000 UTF-16 units `TOO_LONG`, a NUL or a lone surrogate `INVALID_FORMAT`), extracted from `AnswerCommentService` into one shared helper used by both. Undo: copy the rule. [decided by the main agent on the engineer's delegation, D13]
15. Q: How is `ITEM_IN_HOMEWORK` made race-safe? A: The check runs holding the student's `course_assignments` row `FOR UPDATE`, as the issue says, after the teacher and course locks (the order of the answers submit), so two parallel requests cannot put one item in two open homework. Undo: a unique index on open homework items. [decided by the main agent on the engineer's delegation, D14]
16. Q: What is a student who is not assigned to the course? A: The uniform 404, as in answers. Undo: n/a. [decided by the main agent on the engineer's delegation, D15]
17. Q: Does `api-errors` R2 change for the `errors` of the create 409s? A: Yes, a MODIFIED R2 lists `LESSON_NOT_OPEN`, `ITEM_NOT_ANSWERABLE` and `ITEM_IN_HOMEWORK` of the homework create as carrying `errors` `[{field: "itemIds[i]", code}]` for the first failing item (new scenario R2-S7); the item `PUT` and the other codes carry none. Undo: drop the delta and the `errors`. [decided by the main agent on the engineer's delegation, D17]
18. Q: What is a blank `title` of a homework? A: 400 `REQUIRED` at `title`, on create and on `PATCH` alike, the rule of a part title (one rule per field); `OptionalTitle`'s blank-is-none is not used. Undo: treat blank as none. [decided by the main agent on the engineer's delegation, D18]
19. Q: Which `dueDate` values are accepted? A: Exactly `YYYY-MM-DD` (four-digit year, no sign, no extra digits) and a real calendar date; anything else is 400 `INVALID_FORMAT` at `dueDate` (for example `+2026-03-20`, `12026-03-20`, `2026-3-5`, `2026-02-30`); a wrong JSON type is `INVALID_TYPE`. Undo: accept ISO-8601 extended years. [decided by the main agent on the engineer's delegation, D19]
20. Q: What if a student reaches 100 homework that cannot be deleted? A: Accepted as a risk, no spec change: the limit of 100 counts homework in every status and a non-`new` homework cannot be deleted, so once #423 and #424 add other statuses a student with 100 non-`new` homework is stuck; not reachable in this change. The point was added to #424 as a comment (https://github.com/antonspl/teachdash/issues/424#issuecomment-7670692900). Undo: count only non-`completed` homework or allow deleting a `completed` one. [decided by the main agent on the engineer's delegation, D20]
21. Q: Which strings are accepted as an `itemIds` entry? A: Only a canonical hyphenated 8-4-4-4-12 hex UUID, either case; any other string (for example `1-1-1-1-1` or 32 hex digits with no hyphens) is 400 `INVALID_FORMAT` at `itemIds[i]`. Undo: accept what `UUID.fromString` accepts. [decided by the main agent on the engineer's delegation, D21]
22. Q: In which order does the item `PUT` and `DELETE` refuse? A: Every 404 first (course, student, homework, and the item: unknown, another teacher's, another course's, and for `DELETE` an item not in this homework), then the 400 input check, then `HOMEWORK_LOCKED`, following the issue's order 403, 401, 404, 400, 409; so a `PUT` of an unknown item to a locked homework is 404. Undo: put `HOMEWORK_LOCKED` before the item 404. [decided by the main agent on the engineer's delegation, D22]
23. Q: Where does the test of `api-errors/R2-S7` go, which task 1.1 does not name? A: In the new `HomeworkRefusalsApiTest`, so no existing test file (`FieldRejectionErrorsTest`) is changed. Undo: move the test method into `FieldRejectionErrorsTest`. [decided by the orchestrator in the unattended run, tests phase, D23]
24. Q: The tests of R2-S8, R2-S9 and R2-S10 pass in pass 1, because their WHEN is an existing endpoint and the behaviour is the V29 cascades and trigger, which are pass-1 schema migration (constitution §2 allows it). Make them red? A: No; keep them as written and passing, since the behaviour they check is the approved pass-1 migration, and splitting the cascades and trigger into a later migration only to show red would add a migration for no product reason. They count as new tests that pass at Red, not as red ones. Undo: move the cascades and trigger into a pass-2 migration V30 so the three go red. [decided by the orchestrator in the unattended run, tests phase, D24]

Research: two `researcher` angles, done before the proposal (`.agents/reports/homework-assign/clarify.md`). Conclusions: `ItemType.answerable()` is the one test of answerability; `answers` has the FK to `course_assignments (course_id, student_id)` with cascade (V23), unassign and course delete delete the assignment explicitly, student removal and teacher deactivation delete `teacher_students`, which cascades to it; the answers lock order is user `FOR UPDATE`, course `FOR UPDATE`, assignment (`AnswerRepository.lockAssignment`); a 409 with a field error is `ApiException.field(CONFLICT, code, field)`; the comment rule is private in `AnswerCommentService.textCode`; there is no trigger in any migration yet, so V29 adds the first; content deletes are single statements cascading by FK.

## Why

A teacher needs to give one student a set of exercises to do at home. The answers already exist (#126, #128, #297, #421); this change adds the homework itself: a set of existing items for one student of one course, which the teacher creates, edits and deletes. Sending, answering and review of homework (#423, #424) build on it.

## What Changes

- New tables `homework` and `homework_items` (V29), the first trigger of the repo (a homework left with no items is deleted), the foreign key to `course_assignments` with cascade as `answers`.
- New endpoints under `/api/teacher/courses/{courseId}/students/{studentId}/homework`: `POST`, `GET`, `GET /{homeworkId}`, `PATCH /{homeworkId}`, `PUT` and `DELETE /{homeworkId}/items/{itemId}`, `DELETE /{homeworkId}` (`homework` R1, R2).
- Refusals with the new 409 codes `LESSON_NOT_OPEN`, `ITEM_NOT_ANSWERABLE`, `ITEM_IN_HOMEWORK`, `HOMEWORK_ITEM_LIMIT_REACHED`, `HOMEWORK_LIMIT_REACHED` and `HOMEWORK_LOCKED` (`homework` R3).
- One shared text-rule helper extracted from `AnswerCommentService` (no behaviour change).

## Capabilities

### New Capabilities

- `homework`: R1 (create, list, read), R2 (edit, add and remove items, delete), R3 (refusals: access, type, limits, locked status).

### Modified Capabilities

- `api-errors`: R2 (the create 409 item-rule codes carry `errors`; new scenario R2-S7).

## Impact

- Backend only: a new package `com.teachdash.homework` (api, domain, persistence), Flyway V29, the text helper shared with `com.teachdash.answers`. No frontend, no dependency.
- `api-errors` R2 is MODIFIED (D17): the create 409s `LESSON_NOT_OPEN`, `ITEM_NOT_ANSWERABLE` and `ITEM_IN_HOMEWORK` carry `errors` `[{field: "itemIds[i]", code}]`; other codes still carry none.

## Out of scope

- Sending, answering and review of homework (#423, #424), the status changes beyond `new`, `reviewComment` writes.
- Refusing teacher-only items (#427), the move of an item to another lesson (#432), delete-impact counts of homework.
- Homework for a group, a teacher list of all homework or all unchecked answers across students (not planned), paging of the list, notifications.
