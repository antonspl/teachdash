# Proposal

## Clarifications

Issue #425 (`answers-restart`). Questions asked and the answers, in the order given. Answers 1 and 2 are the engineer's; answers 3 to 10 (the run's D1 to D9, D3 and D9 being the engineer's own) are marked as the brief gave them.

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
