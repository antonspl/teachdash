# Proposal

## Clarifications

Issue #425 (`answers-restart`). Questions asked and the answers, in the order given. Answers 1 and 2 are the engineer's; answers 3 to 14 (the run's D1 to D13, D3, D9 and D13 being the engineer's own) are marked as the brief gave them; 11 to 13 were added in the tests phase and 14 in the code phase.

1. Q: What is the scope, contract and reserved R range? A: The text of issue #425 (Scope, Decisions, Size) is the agreed scope, contract and reserved R range: `answers` R15 (student restarts one item or a lesson) and R16 (teacher resets), ADDED only; R8 and R9 are not modified; the homework lock 409 `HOMEWORK_LOCKED` is #423's; the `previous` review column of #579 does not exist yet, so a scenario does not assert it (it would go with the row). [engineer]
2. Q: What may reach logs, traces and metrics, and how is teacher scoping tested? A: No answer text, comment text or file content in logs (constitution section 5); teacher scoping at every level, with another teacher's access tested (section 8); student data is never reachable through a share link (the issue's decision; no share endpoint is touched); content in both languages where content is handled. [engineer]
3. Q: How are answer files deleted? A: By the replace rule the issue names (`item-voice-recording` R2, `item-photo-answer` R2): the file row in the same transaction as the answer row, the bytes after the commit, a failed byte delete left to media-cleanup R2, the quota freed at once; on both sides, `AnswerMediaService` is reused. This is the issue's written decision. Undo: n/a. [engineer's decision, D3, from the issue text]
4. Q: Where does the branch start? A: From `answers-comment` (#421, archived, not merged) at feacd2a0, not from `main`. The PR opens against `main` and its diff includes the earlier changes' commits until their PRs merge; the gate ranges start at feacd2a0. [engineer's decision for this run, D9, from the run brief]
5. Q: Is an item of the lesson that cannot be answered (theory, embed, link) a 204 or a 404? A: The uniform 404 on both sides, as the submit (R2-S3); an answerable item of the lesson with no stored answer is 204. Undo: one condition. [decided by the main agent on the engineer's delegation, D1]
6. Q: What access does each side need? A: The teacher reset needs the student assigned to the teacher's own course and the lesson in that course; no `lesson_access` row is needed (open, closed or never opened is 204). The student restart needs the lesson open for the student (the access row), as R2. Undo: n/a. [decided by the main agent on the engineer's delegation, D2]
7. Q: Which locks, and what about races? A: Student: the submit order (teacher `FOR SHARE` and student `FOR UPDATE` through `lockTeacherAndStudent`, assignment `FOR KEY SHARE`, access row `FOR SHARE`, item `FOR KEY SHARE` for the item endpoint). Teacher: the order of `AnswerLookup` (teacher `FOR UPDATE`, course `FOR UPDATE`, assignment `FOR KEY SHARE`) with a new lookup that needs no answer row. A race ends 204 or the uniform 404, never 500. Undo: n/a. [decided by the main agent on the engineer's delegation, D4]
8. Q: What happens to a verdict or comment write, and to a submit, after a restart or reset? A: A verdict or comment write on that item is 404 (no row, as R10-S8 and R12-S6); the student can submit again at once (200, a fresh row with no verdict and no comment). Undo: n/a. [decided by the main agent on the engineer's delegation, D5]
9. Q: Which content languages do the scenarios cover? A: One Russian-course scenario per requirement plus Cyrillic names in the 404 matrices; no English and Russian pair per operation, because the deletes read no content. Undo: add a pair. [decided by the main agent on the engineer's delegation, D6]
10. Q: Logging and migration? A: No new log lines; one scenario per requirement that no answer, comment or file content is logged. No migration: `answer_media` cascades with the answer row and the `media_files` rows are deleted by the service (D8). Undo: n/a. [decided by the main agent on the engineer's delegation, D7 and D8]

11. Q: Which new tests pass at Red, and how do the race tests fail? A: R15-S8 passes at Red for a real reason (the 403 and 401 by role in `SecurityConfig`, before the stub); the race scenarios R15-S9, R15-S10, R16-S8 and R16-S9 fail in WHEN under the 501 stub, as accepted in #297 (answers-check D13); the other 16 fail at THEN on the 501. Undo: n/a. [decided by the main agent on the engineer's delegation, D10]
12. Q: How are the multi-run scenarios laid out? A: R15-S9 gives the student three answered lessons and runs close, lesson delete with close, then unassign in that order; R16-S8 runs submit, close, removal, deactivation, unassign and reads the fresh row right after the submit run; R16-S6 asserts `Cache-Control` with `no-store` on the DELETE 404s as its THEN says (Spring Security's default headers give it); R16-S5 keeps the empty unchecked list after the reset and also reads the list after the new submit (1 entry). Undo: reorder or split the runs in the test. [decided by the main agent on the engineer's delegation, D11]
13. Q: Are the low findings of the pass-1 review (reviewer-1 F2-F4, marked `issue`) filed or fixed? A: Fixed in this PR (the engineer's standing rule to fix review findings in the PR); the shared test helpers moved to `AnswerReviewApiTest`. Undo: n/a. [decided by the main agent on the engineer's delegation, D12]
14. Q: R15-S10 and R16-S9 say no file row of the student exists after a delete or reset racing an unassign, but the unassign keeps the file row for media-cleanup (answers R6-S5); which way? Options: (a) change both THENs to say the file row stays for media-cleanup, as R6-S5, and drop the two file-row assertions in the tests; (b) make the unassign delete answer files at once, which contradicts R6-S5 and changes another capability. A: (a), the engineer's choice on 2026-12-13 after the issue was parked (found in pass 2, reviewer-6 F6). The clause is conditional on the status, as the scenarios still allow a 204 (spec-critic-3 F5, decided by the main agent on the engineer's delegation); in the order these scenarios set the unassign wins and the request is 404. Undo: restore the two THEN clauses and the assertions and implement (b), which also needs R6-S5 changed. [engineer's decision, D13]

Research: two `researcher` angles, done before the proposal (`.agents/reports/answers-restart/clarify.md`). Code and locks: the student path reuses the submit order and `AnswerMediaService.replaceLinks(student, item, List.of())`; `AnswerLookup.lockAndFind` needs an answer row, so the teacher side needs a new lookup; `answer_media` cascades on the answer delete and `media_files` is `ON DELETE RESTRICT`; a closed lesson has no `lesson_access` row and closing keeps answers; the answers package has no loggers. Spec shape: the 404 and 403 matrices of R2, R8, R9, R10, R12 and the race and log templates carry over; the issue's replace rule is the one of `item-voice-recording` R2-S2 and `item-photo-answer` R2-S3, not the keep-until-cleanup rule.

## Why

A student cannot take an answer back to start an item or a lesson again, and a teacher cannot clear a student's answers to let them redo a lesson. This change gives the student a restart of one item or one open lesson and the teacher a reset of one own student's item or lesson, both deleting the whole answer row with its file, so the student can answer again at once. Homework locks (#423) and the screens build on it.

## What Changes

- New `DELETE /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer` and `DELETE .../lessons/{lessonId}/answers` (`answers` R15): 204, also when nothing is stored; the lesson must be open for the student.
- New `DELETE /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/items/{itemId}/answer` and `DELETE .../lessons/{lessonId}/answers` (`answers` R16): 204 for an open, closed or never opened lesson of an own student.
- The row goes with its result, verdict, comment and `answer_media` links; the answer files go by the replace rule of `item-voice-recording` R2.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `answers`: ADDED R15 and R16 only; no existing requirement is modified.

## Impact

- Backend only: `com.teachdash.answers` (a student restart controller and service, a teacher reset controller and service, delete methods in `AnswerRepository`, a teacher lookup), `AnswerMediaService` (a bulk delete of links and files for a lesson). No migration, no frontend, no dependency.

## Out of scope

- The homework locks (409 `HOMEWORK_LOCKED`) on these endpoints (#423) and the `previous` review column and history (#579).
- Screens (the restart and reset buttons), notifications, a reset across all students or a whole course, undoing a deletion.
