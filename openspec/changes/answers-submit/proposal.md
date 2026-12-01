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

Spec-writer notes (no decision taken): the error codes of the 400 are the ones of `api-errors` R1: a missing `answer` or a null entry `REQUIRED`, a wrong JSON type `INVALID_TYPE`, a wrong count `TOO_SHORT` or `TOO_LONG` at `answer`, a string over 200 `TOO_LONG` at `answer[i]`.

## Research angles

From the code and the specs, no separate researcher run in this brief: the gap-fill payload `{segments: [{type: "text", text} | {type: "gap", answers: [string]}]}` (gaps identified by their 0-based position, up to 25 gaps, 5 answers each, 100 characters); `items.version` (an edit updates the payload in place, `ItemService`); `SecurityConfig` (`/api/student/**` is `hasRole("STUDENT")`); `StudentContentRepository.findOpenLesson` (the access join); `AssignmentEnding` (student removal and teacher deactivation delete the `teacher_students` rows, which cascade to `course_assignments` and `lesson_access`).

## Why

Students read an open lesson but cannot answer. The first answerable type, gap-fill, needs a stored answer, a stored result and the item as the student saw it, so that a later edit of the item does not change what the student answered.

## What Changes

- New table `answers` keyed (student, item), with a snapshot of the item, deleted with its item, part, lesson, course, assignment, student and teacher.
- New endpoint `PUT /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer`, open only for an item of an open lesson, and one 404 for everything else.
- An answer hook on `ItemType`; gap-fill is the first answerable type, checked by exact string match per gap into `correct` or `wrong`. The result `unchecked` is a valid stored state that no scenario creates yet.

## Capabilities

### New Capabilities
- `answers`: R1 (stored answer and its deletion), R2 (the submit endpoint) and R3 (the gap-fill check).

### Modified Capabilities
- None. `student-enrolment` R4 and R7 are not modified: what happens to the answers on student removal and teacher deactivation is stated as ADDED requirements in `answers`.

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
- Attempt history.
