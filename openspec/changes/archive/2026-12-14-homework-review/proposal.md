# Proposal

## Clarifications

Issue #424 (`homework-review`). Run mode: unattended; all gates and questions were delegated. Decisions 1 to 6 are the engineer's (the issue and the brief); M1, M2 and M3 were decided by the main agent on the engineer's delegation; D1 to D9 were decided by the orchestrator on the engineer's unattended delegation, each the option easiest to undo. The full clarify log is `.agents/reports/homework-review/clarify.md`.

1. Backend-only change. Capability `homework`: ADDED R7 (the teacher reads the answers and marks items), R8 (return and complete), R9 (the waiting count); at most 3 ADDED requirements. `homework` R3 is MODIFIED (M1), copied whole from `openspec/specs/homework/spec.md` at the branch head, the new scenario numbered after the last there: R3-S9. [engineer]
2. Teachers manage students, one teacher per student. Another teacher's access is tested at each level the change touches (course, student, homework, item). Student data is readable only by the student and the student's teacher, never through a share link. [engineer]
3. No tests that only prove a migration ran; minimal code comments; one validation rule per field: the overall `comment` is 1 to 2000 UTF-16 characters and not blank, reusing the #421 comment rule if it is the same. No answer text, comment text or file content in logs. Content scenarios cover `en` and `ru`. [engineer]
4. The per-item `answer` in the teacher homework read is exactly the `answers` R9 entry at the branch head (with `previous` of #579), built by the same code. [engineer]
5. `homework.review_comment` and `review_comment_at` exist since #422; a migration only if something is missing (next free version after V30). [engineer]
6. Issue Scope, Decisions and Depends on as written in #424; requirement IDs only from the reserved range R7 to R9. [engineer]
7. Q: Does the limit of 100 homework per student and course count a completed homework (issue comment of #645)? A: It counts only homework that is not `completed` (`new`, `on review`, `returned`); a completed homework still cannot be deleted. Reason: allowing deletion of a completed homework deletes real data (stop list); the limit change deletes nothing. Undo: remove one condition from the count. [decided by the main agent on the engineer's delegation, M1]
8. Q: How is the limit change recorded? A: `homework` R3 is MODIFIED, copied whole from the branch head with the limit text changed, and R3-S9 is added (100 homework of which some completed: a new one is allowed; 100 not completed: 409). Reason: M1; one predicate in the count. Undo: revert R3 and the predicate. [decided by the orchestrator on the engineer's unattended delegation, D1]
9. Q: What rule has the overall `comment`? A: The shared `CommentText` rule (#421, also the homework instruction): blank gives `REQUIRED`, over 2000 UTF-16 units `TOO_LONG`, NUL or a lone surrogate `INVALID_FORMAT`, a non-string `INVALID_TYPE`, all 400 `VALIDATION_FAILED` at `comment`; stored as sent. An absent body, `{}` or `comment: null` means no comment. Reason: one rule per field; the issue's list omitted `INVALID_FORMAT`, which the shared rule has. Undo: a separate rule. [decided by the orchestrator on the engineer's unattended delegation, D2]
10. Q: What is the item `answer` in the teacher read? A: The `TeacherAnswerResponse` of `answers` R9 (12 fields, `previous` and `item` included, no `locked`), null when unanswered, built by a new `AnswerReadService.teacherEntriesForItems` with the same `teacherEntry` code; the homework service checks ownership first. Items already carry `lessonId` for the verdict and comment paths of #297 and #421. Reason: one code path for the entry. Undo: refactor. [decided by the orchestrator on the engineer's unattended delegation, D3]
11. Q: What does the item state `PUT` do? A: 204; the body `{state}` is `todo`, `done` or `redo` (else 400 at `state`); setting the current state again is 204 with no change; an item not in the homework is 404 before the body 400 and the status 409 (main `homework` R3; see 16); any status but `on review` is 409 `HOMEWORK_NOT_ON_REVIEW`. Reason: the issue and the #422 order. Undo: change one check. [decided by the orchestrator on the engineer's unattended delegation, D4]
12. Q: What do return and complete answer, and in what order do they refuse? A: 204, as the send. Order: 401 and 403, the 404s of `lockWrite`, 400 of the body, 409 `HOMEWORK_NOT_ON_REVIEW`, then 409 `HOMEWORK_ITEMS_ALL_DONE` (return) or `HOMEWORK_ITEMS_OPEN` (complete). Both set `review_comment` and `review_comment_at` from the clock, or null both without a comment. Return: every item not `done` becomes `redo`, the status `returned`, `completedAt` stays null. Complete: status `completed`, `completedAt` from the clock. Verdicts and answer comments are untouched. Reason: the issue and the #422 order. Undo: change one step. [decided by the orchestrator on the engineer's unattended delegation, D5]
13. Q: What order and extent has the waiting count? A: Students by `name collate "und-x-icu"` then id, courses by `title collate "und-x-icu"` then id, `total` the sum of counts, empty is `{total: 0, students: []}`; no new index. Reason: the ordering of the other teacher lists; a scan is fine for a teacher's own homework. Undo: add an index in a later change. [decided by the orchestrator on the engineer's unattended delegation, D6]
14. Q: Is there a migration, and are the 409s carrying `errors`? A: No migration; the 409s are plain, with no `errors` (the api-errors convention); the locks follow the #422 `lockWrite` order. Reason: all columns exist since V29; the convention. Undo: add a migration or `errors`. [decided by the orchestrator on the engineer's unattended delegation, D7]
15. Q: How is the branch based? A: Stacked: branched from bee2a846 (the head of `homework-submit`); the draft PR targets `main` and shows the commits of #579 and #423 until PR #660 and PR #661 merge. The gate ranges start at bee2a846. Reason: PR #660 and #661 are open. Undo: rebase on `main` once they merge. [decided by the orchestrator on the engineer's unattended delegation, D8]

16. Q: On the state `PUT`, does the item 404 come before the body 400? A: Yes: lock, the item 404, the body 400, the status 409, as main `homework` R3 orders the 404 of the item before the 400 (design 3 had the body first). Reason: one check order in the capability. Undo: swap two checks. [decided by the orchestrator on the engineer's unattended delegation, D9]

17. Q: Slice review reviewer-3 F4 (no test of a corrupt stored answer read through `teacherEntriesForItems`) and F5 (the method repeats `entriesForItems`), both low, marked issue: fix in the PR or file issues? A: Fix F5 in the PR (one private method shared by both, 38a4a6b6); F4 is closed by it, because the corrupt-answer handling is then the shared code the existing answers tests cover; no test added. Reason: the standing decision to fix review findings in the PR; adding a test would reopen the tests gate for a path already tested. Undo: add the test. [decided by the orchestrator on the engineer's unattended delegation, D10]

18. Q: code-gate-reviewer-1 F1 (medium): the teacher's write responses (create, patch, add item, remove item) carry `answer: null` on every item, only the read fills it. Options: fill `answer` in every teacher homework response through one helper / drop `answer` from the write responses. A: One helper used by the read and the four writes, so every teacher homework response carries the same R7 entry. Reason: one response shape and one code path; dropping the property would change the shape of existing responses. Undo: call the helper only from the read. [decided by the orchestrator on the engineer's unattended delegation, D11]
19. Q: code-gate-reviewer-1 F2 (low): the state `PUT` renews `updated_at` when the state is already the one sent. A: Touch `updated_at` only when the state changes, as `addItem` does. Reason: Clarification 11 says no change. Undo: always touch. [decided by the orchestrator on the engineer's unattended delegation, D12]
20. Q: code-gate-reviewer-1 F3 (low): the approved test R9-S2 checks only the number of students in its second read. A: Strengthen the test: the second read also checks which students, their order and their counts (no assertion removed, the THEN unchanged); a fresh `reviewer` checks the test diff and the tests gate is requested again. Reason: the standing decision to fix review findings in the PR; it adds assertions and weakens nothing. Undo: revert the test commit. [decided by the orchestrator on the engineer's unattended delegation, D13]
21. Q: final-review-1 findings 1 and 3 (medium): `answer` is filled in every teacher homework response, so a write fails with 500 on a damaged stored answer (the projection runs under the `FOR UPDATE` locks), and R1 says an item has six properties. Options: fill `answer` only in the read (R7) / keep it in the writes and change R1. A: `answer` only in the read; the four writes (create, PATCH, PUT and DELETE of an item) keep the six-property item of R1 and read no answers; R7 says so and gets one scenario (R7-S9). Supersedes 18 (D11). Reason: the engineer's proposed fix; the writes run no answer projection under the `FOR UPDATE` locks and cannot fail on a damaged answer; R1 stays as written. Undo: call the answer helper from the writes again and add `answer` to R1. [decided by the main agent on the engineer's delegation, M2]
22. Q: final-review-1 finding 2 (low): the read of a completed homework shows the item's current answer, which a new answer after the item went into another homework can replace. Options: the current answer in any status (chosen) / keep the reviewed answer of a completed homework as a snapshot (new storage, its own issue). A: The current answer, in any status including `completed`; no snapshot; R7 says it and gets one scenario (R7-S8). Reason: easiest to undo, no new storage or migration. Undo/switch: store a snapshot of each item's answer at completion and read it for a `completed` homework, in its own issue. [decided by the main agent on the engineer's delegation, M3]

Research: two `researcher` angles, done before the proposal (`.agents/reports/homework-review/clarify.md`). Angle 1 (homework domain): no migration is needed; the teacher read already has `sentAt`, `completedAt`, `reviewComment`, `reviewCommentAt` and the items with `lessonId` and `state`, and `no-store`; nothing writes `review_comment` yet and the send does not touch it; the limit is `HomeworkRules.MAX_HOMEWORK` with `HomeworkRepository.countHomework`, called only from `create` under the teacher, course and assignment locks, so one predicate changes it; the last scenario IDs are R1-S5, R2-S10, R3-S8; new 409 codes `HOMEWORK_NOT_ON_REVIEW`, `HOMEWORK_ITEMS_ALL_DONE`, `HOMEWORK_ITEMS_OPEN`. Angle 2 (answers side): `answers` R9 ends at R9-S10; the entry has 12 fields and no `locked`; the builder `AnswerReadService.teacherEntry` is mapped by hand to `TeacherAnswerResponse` in `AnswerReadController`; there is no teacher counterpart of `entriesForItems`; the verdict and comment endpoints are not blocked by the homework status; `CommentText` is the shared comment rule.

## Why

The student can send a homework (#423) but the teacher cannot review it as a whole: she has no single read of the answers, no way to mark items, to send the homework back or to finish it, and no count of what waits for her. This change gives the teacher the read with the answers, the item marks, the return and the completion with an overall comment, and the waiting count. It also stops completed homework from using up the limit of 100.

## What Changes

- `homework` R7 (added): the teacher read gains `answer` per item; `PUT .../items/{itemId}/state`.
- `homework` R8 (added): `POST .../return` and `POST .../complete` with the optional overall `comment`.
- `homework` R9 (added): `GET /api/teacher/homework/waiting`.
- `homework` R3 (modified): the limit of 100 homework counts only homework that is not `completed`; R3-S9 added.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `homework`: ADDED R7, R8 and R9; MODIFIED R3.

## Impact

- Backend only: `com.teachdash.homework` (the teacher read with answers, the state `PUT`, return, complete, the waiting query, the count predicate), `com.teachdash.answers` (a public teacher counterpart of `entriesForItems`, `TeacherAnswerResponse.from`). No migration, no frontend, no dependency. New plain 409 codes `HOMEWORK_NOT_ON_REVIEW`, `HOMEWORK_ITEMS_ALL_DONE` and `HOMEWORK_ITEMS_OPEN`; the `api-errors` capability is not changed.

## Out of scope

- A list of all homework or all unchecked answers across the teacher's students (not planned: the waiting count and the per-student lists are the views).
- Notifications, including 'homework completed' (#525 notifications-homework-events); the screens (#492 and others); a migration or index.
- A lock on the teacher's verdict, comment and reset endpoints (they work in any homework status) and the teacher's reset (#425).
- Deleting a completed homework.

## Stacking

This branch is stacked on `homework-submit` (PR #661, issue #423), itself stacked on `answer-review-history` (PR #660, issue #579). The draft PR targets `main` and shows their commits until both merge; this change's own range starts at bee2a846. The `answers` R9 entry and the homework R4 to R6 are those at that head.
