# Proposal

## Clarifications

Issue #128. Branch `answers-lifecycle`, from `main`. The decisions, as given:

| # | Decision | Decided by |
|---|---|---|
| 1 | Scope: one ADDED requirement in `answers`, R6; R7 stays unused; no MODIFIED requirement; no migration. Reason: #126 already specified, built and tested the rest of the issue (see "What #126 already covers"). | Main agent, on the engineer's delegation |
| 2 | Backups: #128 does not wait for #11 (database backups) and #234 (media backups). It fixes the bug now and adds no new deletion. Both stay separate issues, to be done before the first release (M2). | The engineer, 2026-12-04 (not a delegated answer) |
| 3 | No research: the cause and the fix are known. | Main agent, on the engineer's delegation |
| 4 | Course delete has no scenario: no endpoint exists (#131); the fix covers it. R6's three endings stay. | Main agent, on the engineer's delegation (confirmed at the spec gate, after the spec critique) |

## Research angles

None agreed: the main agent decided (decision 3), on the engineer's delegation, that the cause and the fix are known. The facts come from the code (`AnswerService`, `AnswerRepository`, the assignment, student removal and teacher deactivation paths) and from a throwaway PostgreSQL 17 run, see Why.

## Why

Issue #128 asks that unassigning a student, removing a student or deactivating a teacher leaves no answer behind, and that a student's later assignment starts clean. #126 (`answers`) already built this by cascades (`answers` is deleted with its assignment, V23; the answer-file link goes with its answer, V24). One thing is missing: a bug.

The first submit of a gap-fill item racing the end of the student's assignment (unassign, student removal, or teacher deactivation, which uses the same cascade) can deadlock in PostgreSQL. The submit locks the `lesson_access` row `FOR SHARE` and then its insert needs the `course_assignments` row (foreign key check); the ending request holds the `course_assignments` row (its delete) and its cascade needs the `lesson_access` row. PostgreSQL aborts one of them, and `ApiExceptionHandler` turns that into a 500 (read from the code). The loser is rolled back, so data stays consistent, but the user gets an error and the order is not what the specs promise.

Evidence, exactly: the deadlock was reproduced in SQL on the real migrations, with a pause widening the window, not through the API, for the unassign, for the `teacher_students` delete (which student removal and teacher deactivation share) and for a course delete (its cascade reaches `course_assignments` and `lesson_access`); each deadlocks without the fix and is clean with it (spec critic). The deactivation and removal endpoints themselves were not run. No course-delete endpoint exists yet: #131 will add it and inherits the fix. Resubmit against unassign, submit against lesson delete and submit against item delete do not deadlock (SQL). File types (`linksFiles`) lock the teacher row first and are not affected (from code).

## What #126 already covers

| Line of the issue | Covered by |
|---|---|
| Item edit keeps the answer | answers R1-S3, R1-S4 |
| Item, part, lesson, course delete delete their answers only | answers R1-S5 |
| Unassign deletes that student's answers in that course only | answers R1-S6 |
| Student removal and teacher deactivation delete the answers | answers R1-S7 |
| Close and reopen keep the answer | answers R1-S8 |
| Unassign by another teacher's student | course-assignment R3 (not repeated here) |

Not covered before this change: the race above, and the answer file after an unassign followed by a new assignment (R6-S5; expected green on the first run).

## What Changes

- New requirement `answers` R6 with five scenarios: three races (unassign, student removal, teacher deactivation) against a first submit, the ending already in progress when the submit arrives, and unassign with an answer file followed by a new assignment.
- Fix in `AnswerService.submit`: lock the student's `course_assignments` row `FOR KEY SHARE`, in its own statement, before the open-lesson lock. No migration, no new endpoint, no response change.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `answers`: one ADDED requirement, R6. No existing requirement changes.

## Impact

- Backend: `AnswerService` and `AnswerRepository` (one query). No migration, no dependency, no frontend change.
- Tests: `answers/api` race tests; they hold database locks of their own (no sleep, no production hook).

## Out of scope

- Database and media backups (#11, #234): separate issues, before M2.
- Reading answers (#129); answer normalisation (#127).
- Any new deletion of answers or files; the file bytes still go only through media-cleanup after the grace.
