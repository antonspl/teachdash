# Proposal

## Clarifications

Issue #423 (`homework-submit`). Run mode: unattended; the questions were delegated. Decisions 1 to 8 are the engineer's (the issue and the brief); D1 to D18 were decided by the orchestrator on the engineer's unattended delegation, each the option easiest to undo. The full clarify log is `.agents/reports/homework-submit/clarify.md`.

1. Backend-only change. Capability `homework`: ADDED R4 (list and read), R5 (send), R6 (lock rules); `answers` R2, R8 and R15 MODIFIED, each copied in full from `openspec/specs/answers/spec.md` at the branch head, with the new scenarios numbered after the last there: R2-S16, R8-S16, R15-S12. [engineer]
2. At most 3 ADDED requirements. Students never choose teachers; one teacher per student. [engineer]
3. No tests that only prove a migration ran (constraints are tested); minimal code comments; one validation rule per field. [engineer]
4. A migration, if one is needed, takes the next free version after V30. [engineer]
5. The `answer` in a homework read item is exactly the `answers` R8 entry (with `previous` of #579 and the new `locked`), built by the same code. [engineer]
6. The homework read and list shapes and the `reviewComment` and `reviewCommentAt` fields are exactly as the issue says (#424 stacks on this change). [engineer]
7. The lock is 409 `HOMEWORK_LOCKED` on the student's own writes, as the issue says; it does not weaken access. [engineer]
8. Issue Scope, Decisions and Depends on as written in #423. Content scenarios cover `en` and `ru`; student data is readable only by the student and the student's teacher; no answer text, comment text or file content in logs (constitution section 5). [engineer]
9. Q: What is `answeredCount`? A: The number of the homework's items for which the student has a stored answer row. Reason: the issue leaves it undefined; the simplest rule, no new state. Undo: redefine in a later change. [decided by the orchestrator on the engineer's unattended delegation, D1]
10. Q: How is "the newest homework holding the item" decided on equal `createdAt`? A: By the order of the teacher list (homework R1-S4): `createdAt` descending, then the smaller id first; the first one decides. Reason: one ordering rule in the capability. Undo: change one query. [decided by the orchestrator on the engineer's unattended delegation, D2]
11. Q: What order and extent has the student list? A: Newest first by `createdAt`, ties by smaller id first as R1-S4; homework of every status, across all the student's courses. Reason: as D2. Undo: change one query. [decided by the orchestrator on the engineer's unattended delegation, D3]
12. Q: Is there a migration or an index? A: No. All columns exist since V29; a student has at most a few hundred homework. Reason: easiest to undo. Undo: add an index in a later change. [decided by the orchestrator on the engineer's unattended delegation, D4]
13. Q: What does the lesson restart do with a locked answer? A: It keeps the locked answer whole with its files and deletes only the answers that are not locked, with their files. Reason: the issue says it keeps the locked ones; the files belong to the answer. Undo: change one delete. [decided by the orchestrator on the engineer's unattended delegation, D5]
14. Q: When is `locked` false? A: For an item in no homework, in a `new` homework, a `redo` item of a `returned` homework, and also a `todo` item of a `returned` homework (the issue locks only `done` items there). Reason: follows the issue literally. Undo: extend the rule. [decided by the orchestrator on the engineer's unattended delegation, D6]
15. Q: What shows for an item of a closed lesson in the homework read? A: `available` false, `content` null, `answer` null (answers R8 does not show the results of a closed lesson), `state` and `locked` as for any item, the other fields as usual. Reason: the issue says "no content"; the answer rule follows R8. Undo: show the answer later. [decided by the orchestrator on the engineer's unattended delegation, D7]
16. Q: What does the send set? A: `sentAt` to the injected clock on every send (a resend after a return overwrites it); `completedAt`, `reviewComment` and the item states are not touched. Reason: the issue names only status and `sentAt`. Undo: keep the first send time. [decided by the orchestrator on the engineer's unattended delegation, D8]
17. Q: What if a submit or restart races a send? A: The lock reads run in the submit or restart transaction after the assignment and access-row locks; the send locks the assignment row, then the homework row `FOR UPDATE` (the same relative order as the teacher's writes). A submit racing a send is either before (stored, then sent) or after (409), never a 500; R5-S5 covers it. Reason: the issue's order of locks and no deadlock with the teacher's writes. Undo: n/a. [decided by the orchestrator on the engineer's unattended delegation, D9]
18. Q: Do 409 `HOMEWORK_LOCKED` and `HOMEWORK_NOT_SENDABLE` carry `errors`? A: No, like the other plain 409 codes (api-errors). Reason: the convention. Undo: add `errors`. [decided by the orchestrator on the engineer's unattended delegation, D10]
19. Q: What code shape? A: A small public homework read component (lock state per item, by repository) that `answers` calls; the homework student read calls a new public `AnswerReadService` method that builds R8 entries for a set of items (the same `studentEntry` code) and a new public `StudentLessonService` per-item projection (the same `studentView` code). No service-to-service cycle. Reason: one code path for R8 and student-content R3. Undo: refactor. [decided by the orchestrator on the engineer's unattended delegation, D11]
20. Q: What does a non-UUID `homeworkId` give? A: The existing path-id convention of the homework endpoints: the one identical 404. Reason: one convention. Undo: n/a. [decided by the orchestrator on the engineer's unattended delegation, D12]

21. Q: Does the teacher's read of an answer (R9) carry `locked`? A: No. `locked` is only in the student's R8 entry; R9 is not modified (the issue reserves only R2, R8 and R15 of answers); R8 and the design say the shared builder adds `locked` for the student read only. Reason: smallest change, keeps R9-S1 as is. Undo: add `locked` to R9 in a later change. [decided by the orchestrator on the engineer's unattended delegation, D13]
22. Q: What shows for the closed-lesson items in the homework read besides `content` and `answer`? A: `type`, `title` and `lessonTitle` stay (R4 says so). Reason: the issue hides only `content`; the titles are the teacher's labels the student saw in the list; nulling later is a narrowing, so this is the easiest to undo. Undo: null the title for a closed lesson. [decided by the orchestrator on the engineer's unattended delegation, D14]
23. Q: R5-S5 said "the submit or the restart is 409" with the send first, also for the lesson restart, while `answers` R15 makes the lesson delete 204 keeping locked answers. Which holds? A: R15: with the send first the lesson restart is 204 and keeps the row of "Three"; the submit and the item restart are 409. The R5-S5 THEN is reworded to say so; the test asserts it. Reason: the requirement text decides, and the scenario already said the row is kept. Undo: reword back. [decided by the orchestrator on the engineer's unattended delegation, D15]
24. Q: The new answers tests need the homework setup helpers (`createHomework`, `addHomeworkItem`, `setItemState`), which lived in `HomeworkApiTest` (#422) and the new `StudentHomeworkApiTest`. May they move? A: Yes: moved up unchanged to `AnswersApiTest`, which both test families extend; no assertion or THEN of an existing test changes. The exact-property sets `STUDENT_ENTRY` and `STUDENT_CHOICE_ENTRY` gain `locked`, as the R8 delta says. Reason: one helper, reachable by both test families. Undo: move them back. [decided by the orchestrator on the engineer's unattended delegation, D16]
25. Q: R4-S4 expected 403 for teacher B after the admin deactivated teacher B, but `SessionRevocationFilter` ends an inactive user's session, so the request is anonymous and gets 401 (reviewer-1 F1). Drop teacher B or expect 401? A: Expect 401 `UNAUTHENTICATED` for teacher B. Teacher A and the admin stay 403. Reason: same number of assertions, and it matches the existing session rule; dropping teacher B would remove a check. Undo: reword back. [decided by the orchestrator on the engineer's unattended delegation, D17]
26. Q: The R6-S3 test checked only that the file links are gone after the teacher's lesson reset, not the `media_files` rows the THEN names (code-gate-reviewer-1 F2). Add the check or leave it? A: Add an assertion that the three file rows are gone; nothing is removed and the THEN is unchanged. Reason: the engineer's rule to fix review findings in the PR; it strengthens the scenario. Undo: drop the three assertions. [decided by the orchestrator on the engineer's unattended delegation, D18]

Stacking: this branch is stacked on `answer-review-history` (PR #660, issue #579), which is not merged yet. The draft PR targets `main` and shows the commits of #579 until #660 merges; this change's own range starts at d67c631f (the head of `answer-review-history` with `main` merged). The modified `answers` requirements are copied from that head, so R2 and R8 already hold `previous`.

Research: two `researcher` angles, done before the proposal (`.agents/reports/homework-submit/clarify.md`). Angle 1 (homework domain): no migration is needed; the statuses and item states exist; "one open homework per item" is code only, so an item can be in several homework of a student after earlier ones complete; the last scenario IDs are R1-S5, R2-S10, R3-S8; R3 already has 409 `HOMEWORK_LOCKED` for the teacher's writes; the lesson-open test is a `lesson_access` row; the student projection of an item is private to `StudentLessonService`. Angle 2 (answer lock points): the last scenarios are R2-S15, R8-S15, R15-S11; the only student answer writes are the PUT and the two DELETEs; R2 has no 409 today; the lock order is assignment before homework.

## Why

A student has no way to see a homework, to hand it in or to be held to it. The teacher's homework (#422) is only readable by her. This change lets the student read the homework with its items and own answers, send it, and be locked out of changing answers after sending, until a return.

## What Changes

- `homework` R4 (added): `GET /api/student/homework` and `GET /api/student/homework/{homeworkId}`.
- `homework` R5 (added): `POST /api/student/homework/{homeworkId}/send`.
- `homework` R6 (added): the lock rule of the student's own writes.
- `answers` R2 (modified): 409 `HOMEWORK_LOCKED` after the lookup and the body validation.
- `answers` R8 (modified): the entry gains `locked`.
- `answers` R15 (modified): the item restart refuses a locked item; the lesson restart keeps locked answers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `homework`: ADDED R4, R5 and R6.
- `answers`: MODIFIED R2, R8 and R15.

## Impact

- Backend only: `com.teachdash.homework` (a student read and send, a lock read component), `com.teachdash.answers` (the lock in the submit and the two restarts, `locked` in the entry, a public method building entries for a set of items), `com.teachdash.studentcontent` (a public per-item projection). No migration, no frontend, no dependency.

## Out of scope

- The teacher's return and completion of a homework and the item states (#424), the notifications 'homework sent' and 'homework returned' (#525), the screens, a migration or index.
- A lock on the teacher's endpoints, including the teacher's reset (#425).
