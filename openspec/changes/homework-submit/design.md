# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 22). The homework is read and written by `com.teachdash.homework` (`HomeworkRepository` with `JdbcClient`; the teacher's endpoints, homework R1 to R3, and 409 `HOMEWORK_LOCKED` for the teacher's writes). The answer row is written by `AnswerService.submit` and `AnswerRestartService` (answers R2, R15) and read by `AnswerReadService.studentEntry` (R8); the student projection of an item is `StudentLessonService.studentView` (student-content R3). Constitution: section 2 (tests), 3 (package by feature), 5 (no student text in logs), 7 (simplicity), 8 (a student reads only own data; the teacher and admin get 403 on the student endpoints), 9 (scenarios in `en` and `ru`).

## Goals / Non-Goals

Goals: the student lists and reads own homework with own answers; sends it; own writes are locked as the issue says.

Non-goals: return and completion of a homework (#424), notifications (#525), screens, a lock on the teacher's endpoints.

## Decisions

1. No migration and no index (Clarification 12): `sent_at`, `completed_at`, `review_comment`, `review_comment_at`, `state`, `position` and `created_at` exist since V29, and the highest version is V30. The list query filters by `student_id` and may scan; a student has at most a few hundred homework.
2. Paths and security: `/api/student/**` is student-only in `SecurityConfig` (teacher and admin 403, visitor 401), so the new controller adds no path rule. Every miss (another student's homework, unknown id, non-UUID id) is `ApiException.notFound()`; the lookup is by `id` and `student_id` in one query (Clarification 20). `Cache-Control: no-store` on both reads. `POST .../send` returns 204 with no body.
3. List (R4): one query by `student_id`, joined to the course title, ordered by `created_at` descending then `id` ascending (Clarification 11), with `itemCount` and `answeredCount` as correlated counts (answered = a row in `answers` for the student and the item, Clarification 9). Plain array, `[]` when none.
4. Read (R4): the homework row joined to the course title and the teacher's `users.name` (`teacherName`), then the items in position order with lesson id and title and the stored `state`. Per item: the projection comes from a new public per-item method of `StudentLessonService` that calls the same `studentView` code as the lesson read (student-content R3, no accepted answers in `content`); `available` is true when a `lesson_access` row exists for the student and the lesson; for a closed lesson `content` and `answer` are null (Clarification 15). `answer` comes from a new public method of `AnswerReadService` that builds R8 entries for a set of items by the same `studentEntry` code, so the entry equals the R8 entry property for property, `previous` and `locked` included. The shared builder adds `locked` only for the student's read (R8 and this read): the teacher's entry (R9) is not changed and has no `locked` (Clarification 21). An item of a closed lesson keeps `type`, `title` and `lessonTitle` (Clarification 22). `reviewComment` and `reviewCommentAt` are the homework's columns, null when absent.
5. Lock (R6): a small public component in `com.teachdash.homework` (for example `HomeworkLockReader`) answers, by repository, for a set of items of a student, which are locked: for each item the current homework is the first row ordered by `created_at` descending then `id` ascending among the student's homework holding it (Clarification 10); locked, answered or not (the item is locked, no answer row is needed), when its status is `on review` or `completed`, or `returned` with the item state `done`. `answers` calls it from `AnswerService.submit`, `AnswerRestartService` and `AnswerReadService`; `homework` calls `AnswerReadService`, which does not call back into `homework` services except this component, so there is no bean cycle (Clarification 19).
6. Submit (answers R2): the lock read runs in the submit transaction after the assignment lock, the open-lesson lookup (access row `FOR SHARE`) and the body validation, before the upsert; a locked item, answered or not, is 409 `HOMEWORK_LOCKED` with no `errors` property (Clarification 18). The order of refusals is 413, 404, 400, 409.
7. Restart (answers R15): the item restart checks the lock after the 404 lookup in the same transaction and answers 409 `HOMEWORK_LOCKED` also for a locked item with no answer row; the lesson restart deletes the media links, files and rows of the answers of the lesson that are not locked and keeps the locked ones whole (Clarification 13); both are 204 when nothing is deleted. The teacher's reset (`AnswerResetService`) is not changed.
8. Send (R5): one transaction locks the student's assignment row (as the teacher's writes lock teacher, course and assignment), then the homework row `FOR UPDATE`; if its status is `new` or `returned` it is set to `on review` with `sent_at` from the injected clock and `updated_at` renewed, otherwise 409 `HOMEWORK_NOT_SENDABLE`. If the assignment row is gone when it is locked (the student was removed meanwhile), the result is the same 404. Unanswered items do not block it. A submit or restart racing it takes the assignment lock first and reads the lock state after, so it either completes before the send or sees `on review` and gets 409 (Clarification 17); the unique-violation and lock-timeout paths are not reached, so no 500.
9. Logs (constitution section 5): no new log line carries a title, instruction, answer, comment or file content; R4-S5 checks it for the reads and the send.
10. Tests: new classes in `com.teachdash.homework.api` for R4 to R6; R2-S16 in `SubmitAnswerTest`, R8-S16 and the change of R8-S1 in the R8 test classes, R15-S12 in the restart test class. Setup creates homework, answers and states directly (repository or SQL), never through unimplemented endpoints; the races hold their own transaction and wait with `pg_blocking_pids` (no sleep). Existing tests that assert the exact entry properties (the R8-S1 constants, `ChoiceAnswersApiTest`'s `STUDENT_CHOICE_ENTRY`) gain `locked` after `previous`; no assertion is removed.
11. Multiple teachers (section 8): the student endpoints are scoped by the student; another student's homework, even of the same teacher, is the one 404. No share link touches homework.

## Risks / Trade-offs

- A list by `student_id` has no index and scans; accepted (Clarification 12).
- The lock rule needs a read per submit and per restart; a small query by item ids, in an existing transaction.
- A `todo` item of a returned homework is open (Clarification 14); a later change can lock it.
- A resend overwrites `sentAt`; the first send time is not kept (Clarification 16).

## Migration Plan

None. Rollback: revert the code.
