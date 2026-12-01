# Proposal

## Clarifications

Issue #126. This PR is stacked on branch `item-label-pictures`. It uses the student lesson view of `student-content` (access rule `StudentContentRepository.findOpenLesson`), `lesson-access`, `course-assignment` and `item-gap-fill`. The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Table? | `answers(student_id, item_id, course_id, result, answer jsonb, item_version, item_snapshot jsonb, submitted_at)`, primary key (student_id, item_id). FK (course_id, student_id) to `course_assignments` ON DELETE CASCADE; FK item_id to `items` ON DELETE CASCADE. So answers go with their item, part, lesson, course, unassign, student removal and teacher deactivation (all through the existing cascades: teacher_students to course_assignments). Migration V23 (renumbered at merge if needed). An index for the FK on (course_id, student_id). |
| 2 | Result values and answerable types? | `result` is one of `correct`, `wrong`, `unchecked`. In this change only gap-fill can be answered and it is checked automatically (correct or wrong). `unchecked` is a valid stored state reserved for types checked by the teacher (#232 voice, #237 photo); no scenario creates it here. Item types get an answer hook on `ItemType` (for example an answer class plus a check); a type without it cannot be answered: submit returns the uniform 404 NOT_FOUND, so non-answerable items like theory look the same as unknown items. |
| 3 | Snapshot? | The snapshot is the item version plus a full copy of the item payload at submit time, stored in the answer row. Editing an item keeps old answers and results (no re-check). The snapshot and the accepted answers are never returned to the student. |
| 4 | Endpoint and access? | `PUT /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer`, role STUDENT. Access: the lesson is open to the student (a `lesson_access` row, as `StudentContentRepository.findOpenLesson`) and the item belongs to that lesson. Unknown, closed, foreign or malformed ids, an item of another lesson, or a non-answerable type give one identical 404 NOT_FOUND. The submit transaction takes a `FOR SHARE` lock on the `lesson_access` row, so a concurrent close cannot leave an answer on a closed lesson. |
| 5 | Gap-fill body and check? | Body `{"answer": ["...", "..."]}`: one string per gap, in gap order. A wrong count, a null entry, a non-string or a string over 200 characters gives 400 VALIDATION_FAILED (field paths `answer` and `answer[i]`). A blank string is accepted and is simply not equal to any accepted answer, so it is wrong. The result is correct iff every gap's string exactly equals one of that gap's accepted answers (raw comparison, no trim, case or Unicode normalisation; per-language normalisation is #127). Scenarios in `en` and `ru`, including "ёлка" against "елка" being wrong for now. |
| 6 | Response and re-submit? | 200 `{"itemId", "result", "submittedAt"}` only: no accepted answers, no per-gap detail (the right answer after a wrong pick, the blank-answer UX and the transcript are #135). A re-submit overwrites the row (no attempt history); the result is recomputed against the current item. |
| 7 | Teacher scoping? | Another teacher's student, course, lesson or item gives 404. A teacher or admin calling the student endpoint gets 403 under the existing security config (`/api/student/**` is `hasRole("STUDENT")`). |
| 8 | Logging? | Never log the answer text or the snapshot; log IDs, the result and sizes only (constitution section 5). |
| 9 | "Backups first" from the issue? | An operational step, not a requirement; noted in design Risks. |
| 10 | Not in this change? | Reading answers, for the student and for the teacher (#129); the unassign cleanup rules for other cases (#128); answer normalisation (#127). |

Fix round after the spec critique, decisions as given:

| # | Decision |
|---|---|
| 11 | Order: role, then lookup and access (the uniform 404), then body validation (400). The body is bound as raw JSON and the type's hook validates it after the lookup, so a malformed or wrongly typed body on a non-answerable, unknown or foreign item gives the same 404. |
| 12 | A NUL or a lone surrogate in an `answer[i]` is `INVALID_FORMAT`; the error never echoes the value. An empty body and JSON `null` are 400 `REQUIRED` at `answer`. |
| 13 | No trigger enforces that the item belongs to a lesson of `course_id` open to the student: R1 says the service writes only such rows; a direct insert tests the FKs, the key and the result check only; the course match is proven through the endpoint (R2-S4). |
| 14 | The lock guarantees that no answer is written after the close commits; answers submitted before a close stay. A deterministic concurrency scenario proves it (R2-S12). |
| 15 | No MODIFIED deltas. Answers are deleted by existing cascades: student-enrolment R4 and R7 (student removal, teacher deactivation), lesson-access (lesson and assignment data) and course-assignment (unassign). This is noted in design and in the Purpose line written at archive. |
| 16 | Precision: `submittedAt` compared at millisecond precision with the injected clock; the 200-character limit counts UTF-16 code units (as the gap-fill 100 rule), with an emoji case at the boundary; after an edit a resubmit is validated against the current payload (also when the gap count changes). |
| 17 | The row has an `item_type` column. The snapshot holds the item type, title and payload (plus the `item_version` column). `check` may return `unchecked`; the resubmit rule after a teacher verdict is left to #232 and #237. A dangling media id in a snapshot is #129's concern. |
| 18 | More scenarios: removed student and student of a deactivated teacher get 404; close then reopen keeps the old answer and a resubmit works; two students get separate rows. |
| 20 | The endpoint reads the raw body as a String, any content type (ignored), and parses JSON only after the lookup. Broken JSON on an answerable item is 400 `MALFORMED_REQUEST` with no `errors` (the code `api-errors` R1-S8 uses). |
| 21 | No production test hook: the concurrency scenario uses test-held database transactions and a `pg_locks` wait query. All errors are reported together (the count at `answer`, the entries at `answer[i]`), sorted as strings by field. |
| 22 | One error order for every body: sorted by field with list indexes compared as numbers, then code (what `FieldErrorCodes` does and what item-label-pictures R2-S8 and R2-S10 pin). `api-errors` R1 is MODIFIED to say so: "sorted as strings" becomes "sorted by field (list indexes compared as numbers), then code". Decision 21's "sorted as strings" is replaced by this. |
| 23 | The submit endpoint reads at most 64 KiB; a larger body gets 413 before any lookup, with the existing code `FILE_TOO_LARGE` and `limitBytes` 65536 (media-files shape; the name says file, but it is the only too-large code). Trailing tokens after the JSON value (`{"answer":["a"]} xyz`) are broken JSON: 400 `MALFORMED_REQUEST`. |
| 24 | The hook `validateAnswer` gets a context (student id, course id) and returns the answer value to store; `check` gets the same context. The service sorts the errors, not the types. The item row is read `FOR KEY SHARE` in the submit transaction (no scenario: a race; code review). |
| 19 | One list of what is not in the change: the proposal's Out of scope; the design has none. |

Spec-writer notes (no decision taken): the error codes of the 400 are the ones of `api-errors` R1: a missing `answer` or a null entry `REQUIRED`, a wrong JSON type `INVALID_TYPE`, a wrong count `TOO_SHORT` or `TOO_LONG` at `answer`, a string over 200 `TOO_LONG` at `answer[i]`.

## Research angles

From the code and the specs, no separate researcher run in this brief: the gap-fill payload `{segments: [{type: "text", text} | {type: "gap", answers: [string]}]}` (gaps identified by their 0-based position, up to 25 gaps, 5 answers each, 100 characters); `items.version` (an edit updates the payload in place, `ItemService`); `SecurityConfig` (`/api/student/**` is `hasRole("STUDENT")`); `StudentContentRepository.findOpenLesson` (the access join); `AssignmentEnding` (student removal and teacher deactivation delete the `teacher_students` rows, which cascade to `course_assignments` and `lesson_access`).

## Why

Students read an open lesson but cannot answer. The first answerable type, gap-fill, needs a stored answer, a stored result and the item as the student saw it, so that a later edit of the item does not change what the student answered.

## What Changes

- New table `answers` keyed (student, item), with a snapshot of the item, deleted with its item, part, lesson, course, assignment, student and teacher.
- New endpoint `PUT /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer`, open only for an item of an open lesson, and one 404 for everything else.
- An answer hook on `ItemType` (body validation and check); gap-fill is the first answerable type, checked by exact string match per gap into `correct` or `wrong`. The result `unchecked` is a valid stored state that no scenario creates yet.

## Capabilities

### New Capabilities
- `answers`: R1 (stored answer and its deletion), R2 (the submit endpoint) and R3 (the gap-fill check).

### Modified Capabilities
- `api-errors`: R1 only, the sort order of `errors` (decision 22). `student-enrolment` R4 and R7 are not modified: what happens to the answers on student removal and teacher deactivation is stated as ADDED requirements in `answers`.

## Impact

- Backend: new package `answers` (controller, service, repository, request and response records); `ItemType` gets the answer hook, implemented by `GapFillItemType`; migration `V23__answers.sql`.
- Tests: `answers/api` and `answers/persistence` tests, one per scenario.
- No new dependency, no frontend change.
- Depends on PR #269 (student-lesson-view) and the stacked branches below it.

## Out of scope

- Reading answers, for the student and for the teacher (#129).
- Unassign cleanup rules for other cases (#128).
- Per-language answer normalisation (#127).
- The right answer after a wrong pick, the blank-answer UX and the transcript (#135).
- Answering the other item types, the teacher-checked types (#232 voice, #237 photo) and any scenario that creates `unchecked`.
- Attempt history, the resubmit rule after a teacher verdict (#232, #237), dangling media ids in a snapshot (#129).
