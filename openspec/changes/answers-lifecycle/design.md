# Design

## Context

See proposal.md. `AnswerService.submit` first reads the item type; for a type that links files it locks the teacher row `FOR SHARE` and the student row `FOR UPDATE`. It then locks the `lesson_access` row `FOR SHARE` (`lockOpenLesson`), reads the item `FOR KEY SHARE` and upserts the answer, whose foreign key needs the `course_assignments` row. An unassign, a student removal or a teacher deactivation deletes the `course_assignments` row (the removal and deactivation delete the `teacher_students` row in `AssignmentEnding`), and the cascade then deletes `lesson_access` and `answers`.

## Goals / Non-Goals

**Goals:** a submit racing the end of the assignment is 200 or the uniform 404, the ending request is 204, no 500, no answer left.

**Non-Goals:** no new deletion, no change of the cascades, no backups (proposal, decision 2); no retry of a deadlock in the handler.

## Decisions

**D1 The submit locks the assignment first.** Before `lockOpenLesson`, `AnswerRepository` locks the (course, student) row of `course_assignments` with `select ... for key share`, in a statement of its own (one joined statement does not guarantee which row is locked first). No row gives the existing uniform 404. `FOR KEY SHARE` is compatible with the foreign-key checks of the inserts (`lesson_access`, `answers`) and with the open, close and assign paths, and conflicts only with the delete of the row, so a submit and an ending now meet on the first row either of them touches. Alternatives: a retry on deadlock (hides the cause, the loser may repeat), `FOR SHARE` (also blocks non-key updates that never happen here), changing the cascades or the foreign keys (a migration, more risk).

**D2 Lock order for the file types:** teacher row, student row, then the assignment, the access row, the item. The new lock comes after the existing two, as the teacher paths take them. No race scenario for the file types: their submit takes the teacher row `FOR SHARE` first, which already serialises it with every ending (the deactivation's `UPDATE users` and the removal conflict with it).

**D3 Lock order checked against every other writer (from the code, to be confirmed by tests and review):**

| Writer | Order | Cycle with the submit? |
|---|---|---|
| assign | teacher `FOR UPDATE`, course `FOR UPDATE`, plain read of `teacher_students` (no student row lock), insert of a new assignment row (`on conflict do nothing`) | no, it does not wait for the row it inserts |
| open lesson | teacher, course, insert `lesson_access` (foreign key `KEY SHARE` on the assignment) | no, `KEY SHARE` is compatible |
| close lesson | teacher, course, delete `lesson_access` only | no, the submit holds `lesson_access` after the assignment; R2-S12 stays |
| unassign | teacher, course, plain read of `teacher_students`, delete assignment, cascade `lesson_access`, `answers` | same order as the submit now |
| student removal | `AssignmentEnding`: delete `teacher_students`, cascade to assignment, `lesson_access`, `answers` | same order |
| teacher deactivation | plain `UPDATE users`, then `invalidateLinks`, `joinLinks.delete`, `AssignmentEnding.endAll` (as removal) | same order; the `UPDATE` conflicts with a file-type submit's teacher `FOR SHARE` |
| course delete (no endpoint yet, #131) | delete `courses`, cascade to `course_assignments`, `lesson_access` | deadlocked without the fix (SQL), same order with it; #131 inherits the fix |
| lesson, part, item delete | teacher `FOR UPDATE`, then course row, then the child rows; never the assignment row | no |
| item edit | teacher `FOR UPDATE`, course, lesson, part, then the item `FOR UPDATE` (the submit waits for it at its item read), then the item's media rows | no, nothing the submit holds is needed after the item |
| media cleanup | teacher `FOR UPDATE`, then `media_files` rows (no student row); the `lesson_access` join is a read for access checks only | no assignment row |

The submit never takes the course or lesson row. The table is read from the code; a code reviewer checks it again.

**D4 Tests (no sleep, no production hook).** S1 to S3 hold the item row `FOR UPDATE` in a test transaction: the submit reaches its item read holding `lesson_access` and stops; the ending request then runs until it waits (on the submit, directly or through it, by `pg_blocking_pids` and `pg_locks`, as `MediaCleanupAnswerRaceTest`); the test releases the lock. Today this ordering is a deadlock and one request is a 500; with the fix the submit is 200, the ending 204. S4 (red without the fix too) holds `FOR SHARE` on the `lesson_access` row, which blocks the cascade delete after the assignment row is deleted, but not the old submit's own `FOR SHARE`: without the fix the submit takes that share lock and then waits for the assignment row, and the cascade waits for the submit (deadlock); with the fix the submit waits for the assignment row, then sees none: 404. Without the fix S4 is also red, in one of two forms by timing: either the submit or the unassign gets the 500 (if the unassign is aborted, the submit is 200 and its answer stays while the assignment survives); the tests assert both statuses and the final state, so either form fails. Red relies on PostgreSQL's default `deadlock_timeout` of 1 s: the holder releases after both requests wait, so each red test takes at least 1 s (no sleep). S5 needs no change: the cascades and the cleanup exist, so it is expected green in pass 1 (it closes a gap in the scenarios, not in the code).

## Risks / Trade-offs

- A race test that cannot be made red is not proof of the fix: it is reported at the tests gate as such. S4 is expected red in pass 1, in either of two forms (see D4), and relies on the default `deadlock_timeout` of 1 s.
- Teacher deactivation was not run in SQL; S3 is its first run.
- One more row lock per submit: a primary-key lookup on `course_assignments`, no measurable cost.
- Migrations: none. Dependencies: none.
