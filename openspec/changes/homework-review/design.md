# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 16). The homework is read and written by `com.teachdash.homework` (`HomeworkService` with `lockWrite`, `HomeworkRepository` with `JdbcClient`, `HomeworkController`; `StudentHomeworkService` for the student). The teacher's entry of an answer is built by `AnswerReadService.teacherEntry` and mapped to `TeacherAnswerResponse` in `AnswerReadController`; `CommentText` (items/domain) is the shared comment rule. Constitution: section 2 (tests), 3 (package by feature), 5 (no student text in logs), 7 (simplicity), 8 (a teacher reads only own students; student data never through a share link), 9 (scenarios in `en` and `ru`).

## Goals / Non-Goals

Goals: the teacher reads a homework with the answers, marks items, returns and completes with an overall comment, and reads the waiting count; the limit counts open homework only.

Non-goals: notifications (#525), screens, a list of all homework, a lock on the verdict and comment endpoints, deleting a completed homework.

## Decisions

1. No migration and no index (Clarifications 13, 14): `state`, `sent_at`, `completed_at`, `review_comment` and `review_comment_at` exist since V29, the highest version is V30. The waiting query filters by `teacher_id` and `status` and may scan; a teacher has at most a few thousand homework.
2. Read with answers (R7): `HomeworkService.read` calls a new public `AnswerReadService.teacherEntriesForItems(studentId, courseId, itemIds)` after the ownership lookup (teacher, course, assignment, homework). It reuses `findForItems` and `project` with the empty-rows guard and the same `teacherEntry` code, and returns a map by item id; items with no entry get `answer` null. The controller maps each entry with a new `TeacherAnswerResponse.from(TeacherAnswer)` that `AnswerReadController` uses too, so the entry equals the R9 entry property for property. The caller checks ownership; the method does not. No bean cycle: `homework` calls `answers`, `answers` calls `homework` only through `HomeworkLockReader`, which does not call back. `Cache-Control: no-store` is already set on this read.
3. State `PUT` (R7): `lockWrite` (below), then the item lookup in the homework (404), then the body `{state}` is parsed (`todo`, `done`, `redo`, else 400 at `state` with `REQUIRED`, `INVALID_FORMAT` or `INVALID_TYPE`; no body or a body that is not an object is `REQUIRED`, invalid JSON or trailing text is 400 `MALFORMED_REQUEST` with no `errors`, as `HomeworkService.parse` and `property` do), then the status check (409 `HOMEWORK_NOT_ON_REVIEW`), then one update of `homework_items.state` and `homework.updated_at`. The current state set again is 204 and changes nothing observable. 204 with no body.
4. Return and complete (R8): `lockWrite`, parse the body (absent body, `{}`, `comment: null` and a body that is not an object mean none, invalid JSON or trailing text is 400 `MALFORMED_REQUEST` with no `errors`, as `HomeworkService.parse` and `property` do; a present `comment` goes through `CommentText.errorCode`: blank `REQUIRED`, over 2000 UTF-16 units `TOO_LONG`, NUL or lone surrogate `INVALID_FORMAT`, non-string `INVALID_TYPE`, 400 `VALIDATION_FAILED` at `comment`; stored as sent), then 409 `HOMEWORK_NOT_ON_REVIEW`, then count the items not `done`: for return zero is 409 `HOMEWORK_ITEMS_ALL_DONE`, for complete more than zero is 409 `HOMEWORK_ITEMS_OPEN`. Return sets the items not `done` to `redo` and the status to `returned`; complete sets `completed` and `completed_at` from the injected clock. Both set `review_comment` and `review_comment_at` (the clock) or both to null, and `updated_at`. Verdicts, answer comments and answers are not touched. The 409s are plain with no `errors` (Clarification 14). 204 with no body.
5. Lock order (Clarification 14): as the teacher's writes of #422, `lockWrite` locks the teacher row, the course and the assignment (404 if gone), then the homework row `FOR UPDATE` (404 if not the student's in this course). The student's send locks the assignment, then the homework, the same relative order, so there is no inversion. The order of refusals for the three writes: 403 and 401 (filter), 404, 400, 409. The state `PUT` checks the item 404 before the body 400, as main `homework` R3 (Clarification 16). R8-S10 holds the race of the state `PUT`, complete, return and the student's send behind the lock.
6. Limit (R3, M1): `HomeworkRepository.countHomework` gets `and status <> 'completed'`. It is called only from `HomeworkService.create` under the existing locks; nothing else depends on it. `HOMEWORK_LOCKED` for deleting a completed homework stays.
7. Waiting count (R9): one query on `homework` joined to `users` (student name) and `courses` (title) with `teacher_id` = the caller and `status = 'on review'`, grouped by student and course, ordered by `name collate "und-x-icu"`, `student_id` and `title collate "und-x-icu"`, `course_id`; the service nests the rows into students with courses and sums `total`. A student or course with no waiting homework has no row. The path `/api/teacher/**` is teacher-only in `SecurityConfig`, so no path rule is added; `Cache-Control: no-store`. A teacher's students are all homework with her `teacher_id`, and homework ends with its assignment, course, student or teacher (R2-S10), so there is no extra filter.
8. Error codes: `HOMEWORK_NOT_ON_REVIEW`, `HOMEWORK_ITEMS_ALL_DONE` and `HOMEWORK_ITEMS_OPEN` are new plain 409 codes; the `api-errors` capability has no list of codes and is not changed.
9. Logs (constitution section 5): no new log line carries a title, an answer, a comment or a file content; R7-S7, R8-S9 check the read, the state `PUT`, return and complete.
10. Tests: new classes in `com.teachdash.homework.api` for R7 to R9, R3-S9 in the class of R3's limits (`HomeworkRefusalsApiTest`). Setup creates homework, answers and states directly (repository or SQL), never through unimplemented endpoints; the verdict and comment of an answer are set directly or through the existing endpoints of #297 and #421. The existing tests of R3 stay valid.
11. Multiple teachers (section 8): every endpoint scopes by the teacher (and her student, course, homework and item); another teacher's data is the one identical 404. No share link reads a homework or an answer. A teacher's own student's answers are returned only through her endpoints.

## Risks / Trade-offs

- A waiting query by `teacher_id` and `status` has no index and scans; accepted (Clarification 13).
- A `todo` item set to `done` with the student's answer still `wrong` is allowed; the overall status is the teacher's choice, only the item state and the status are tied.
- A resend after a return keeps `reviewComment` until the next return or completion replaces it (R5-S2).

## Migration Plan

None. Rollback: revert the code.
