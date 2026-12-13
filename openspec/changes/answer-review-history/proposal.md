# Proposal

## Clarifications

Issue #579 (`answer-review-history`). Run mode: unattended; the questions were delegated. Questions asked and the answers, in the order given. Answers 1 to 7 are the engineer's; the rest are marked as decided by the main agent. The full clarify log is `.agents/reports/answer-review-history/clarify.md`.

1. Q: What is the scope, storage, submit rule, reading shape and what is out of scope? A: The text of issue #579 (Scope, Decisions, Depends on, Size) as written: five nullable columns on `answers` (`previous_result`, `previous_checked_at`, `previous_comment`, `previous_commented_at`, `previous_submitted_at`), one earlier review kept and replaced by the next; the rule on submit in the same upsert as the overwrite; the verdict and comment endpoints, the restart and the reset, and an item edit as the issue says; the reads of R8 and R9 gain `previous`; out of scope: a list of more than one earlier review, `previous` for the system's own check, a notification. [engineer]
2. Q: Which requirements are added? A: ADDED `answers` R21 (the teacher's last review is kept as `previous` on a resubmit) and R22 (the student and the teacher read `previous`); no other ADDED requirement (at most 3). Unused numbers stay unused. [engineer]
3. Q: Which requirements are modified? A: MODIFIED R1, R2, R8 and R9, each copied in full from `openspec/specs/answers/spec.md` on main, with the new scenarios numbered after the last on main: R1-S11, R2-S15, R8-S15, R9-S10. R8-S1 and R9-S1 (the exact properties) change to include `previous`. R1: the overwrite keeps the `previous_*` columns as R21 sets them. R2: the refused submits change nothing, including `previous_*`. [engineer]
4. Q: What is the shape of `previous` in the entries? A: Exactly as the issue says: `{result, checkedAt, comment, commentedAt, answerSubmittedAt}`, or `null` when no `previous_*` column is set; inside it `result`, `checkedAt`, `comment` and `commentedAt` are null where that part was absent. #423 and #424 stack on this and reuse these entries. [engineer]
5. Q: What rules on tests and code? A: No tests that only prove a migration or a backfill ran (the constraints are still tested); minimal code comments; one validation rule per field. [engineer]
6. Q: Which content and scoping scenarios? A: Scenarios cover `en` and `ru` content where the change handles content (for example a Russian comment kept as `previous`). The reads already test another teacher's access and no endpoint is added, so no new scoping scenario, except where an existing one must name `previous` (R9-S10). [engineer]
7. Q: What may reach logs and exception messages? A: No answer text or comment text in logs (constitution section 5), and no new log line is added by this change (no logging is added, so no log scenario). [engineer]
8. Q: Which constraints does the migration carry? A: Migration `V30__answers_previous_review.sql` (next after V29 on main; renumbered at merge if needed, #98). Constraints: `previous_result in ('correct','wrong')`; `(previous_result is null) = (previous_checked_at is null)`; `(previous_comment is null) = (previous_commented_at is null)`; `(previous_submitted_at is null)` equals "all four other `previous_*` columns are null". R21 has a scenario in which the table refuses each violation. No database length check on `previous_comment` (the comment has none; the length rule stays in code). Options: no pairing checks, or pairing checks. Reason: they encode the write rule, and one migration drops them if wrong; adding them later may meet bad rows. Undo: a migration dropping them. [decided by the main agent on the engineer's delegation, D1]
9. Q: Are R10 to R14 modified? A: No. R21 states, with its own scenarios, that the verdict and comment endpoints (PUT and DELETE) act on the current answer only and never change `previous_*`, that restart (R15) and reset (R16) delete the row with its `previous`, and that an item edit does not touch it. Their scenarios stay true. Undo: modify them in a later change. [decided by the main agent on the engineer's delegation, D2]
10. Q: Where does `previous` sit in the JSON? A: After `commentedAt` in both entries; in R9 `item` stays last. The unchecked list of R14 gets no `previous`. Reason: the smallest change; the issue names only R8 and R9. Undo: reorder or add later. [decided by the main agent on the engineer's delegation, D3]
11. Q: How is the rule implemented? A: In `AnswerRepository.upsert`, the `previous_*` assignment is in the same `INSERT ... ON CONFLICT DO UPDATE` as the overwrite, with a `case` per column on the old row (`answers.<col>`, never `excluded.<col>`), gated on `answers.checked_at is not null` for the verdict (never on `result`, which can be the system's check) and `answers.comment_text is not null` for the comment. When the old row has either, all five columns are replaced (an absent part is null); when it has neither, all five stay. A racing verdict, and a racing comment, each end with one outcome and no 500 (the row lock, as R10-S13 and R12-S10; R21-S8 has a case for each). Undo: n/a. [decided by the main agent on the engineer's delegation, D4]
12. Q: R11 on main says "The student's read has no other property of the verdict", which `previous` contradicts. A: MODIFIED R11, copied in full from main, changing only that sentence to "Apart from `previous` (answers R22), which describes the earlier answer, the student's read has no other property of the verdict."; its scenarios are unchanged and no new test is needed. R13 stays: its nulls are about the current answer. Options: (a) modify R11; (b) leave R11 and note the exception only in R22, which leaves the main spec inconsistent. Reason: one sentence, scenarios untouched. Undo: drop the R11 delta. [decided by the main agent on the engineer's delegation, D5]
13. Q: Is a comment racing a submit covered? A: Yes: R21-S8 has a case with an uncommitted comment write on a second answered row; the submit waits behind it and keeps that comment as `previous`, one outcome, no 500. [decided by the main agent on the engineer's delegation, D6]
14. Q: The issue says a refused submit is "400, 404, 409"; why does R2-S15 differ? A: R2 on main has no 409 on the submit; the refusals are 413, 404 and 400 (403 and 401 come before the lookup, R2-S5), and R2-S15 covers 413, 404 and 400. 409 exists only on the verdict and comment endpoints. [decided by the main agent on the engineer's delegation, D7]
15. Q (tests phase): The choice-answer tests (dropdown, test, true-false and the other item types) check the exact entry properties through their own constants `STUDENT_CHOICE_ENTRY` and `TEACHER_CHOICE_ENTRY` in `ChoiceAnswersApiTest`, which the spec stage did not name; with `previous` in the entries 40 of them fail. A: Add `"previous"` after `"commentedAt"` in both (in the teacher set before `"item"`), as in the R8-S1 and R9-S1 constants; no assertion removed, no THEN changed. Options: edit the constants / leave the tests red. Reason: they assert the exact property set that R8-S1 and R9-S1 change. Undo: revert commit 5fccb1db. Checked by `reviewer-1.md` and `reviewer-2.md` (no weakening). [decided by the orchestrator in the unattended run, D8]
16. Q (tests phase): Where does R8-S15 live? A: In `StudentAnswersTest`, the class of the R8 tests; `AnswersReadApiTest`, named in task 1.3, is only their base class. Undo: move the test. [decided by the orchestrator in the unattended run, D9]
17. Q (code phase): R2-S15 says the student sends ["a", "b"] to the item of "Shut", but the approved test sends ["cat", "dog"] (code-gate-reviewer-1 F1). A: Align the scenario wording to the test; the THEN is unchanged and the test stays as approved. Options: change the wording / change the test (a tests re-request) / file an issue. Reason: the smallest change, inside the PR; the values do not matter to the THEN (the lesson is closed, so 404). Undo: revert the wording commit. [decided by the orchestrator in the unattended run, D10]

Research: one `researcher` angle, done before the proposal (`.agents/reports/answer-review-history/clarify.md`). Code facts: the submit is one native `INSERT ... ON CONFLICT (student_id, item_id) DO UPDATE` that nulls `checked_at`, `comment_text` and `commented_at`; in `DO UPDATE` the old row is `answers.<col>`, so `previous_*` can be set in the same statement; the verdict and comment endpoints lock the row `FOR UPDATE` and compare `submitted_at`, so a racing submit waits and sees the committed review; V27 and V28 added no pairing constraints and no database length limit; R8 and R9 list their exact properties (R8-S1, R9-S1); no homework read returns answer entries on main yet; the last scenarios on main are R1-S10, R2-S14, R8-S14 and R9-S9.

## Why

A new submit overwrites the answer row, so the teacher's verdict and comment vanish and neither side can see what was asked in the rework loop. This change keeps the last review of the overwritten answer as `previous`, in the same row, and shows it in both result reads. The screens (#580) and the homework reads (#423, #424) build on it.

## What Changes

- New migration `V30__answers_previous_review.sql`: five nullable columns on `answers` with the constraints of Clarification 8.
- `answers` R21 (added): a submit over an answer with a verdict or a comment keeps that review as `previous`; with neither, `previous` stays; the system's own result is never kept; the verdict and comment endpoints, the restart, the reset and an item edit are covered by scenarios.
- `answers` R22 (added): the student's and the teacher's answer reads give `previous` in each entry, or `null`.
- `answers` R1, R2, R8, R9 and R11 (modified): R11 excepts `previous` in its sentence on the student's read; the overwrite keeps `previous_*` as R21 says; a refused submit changes nothing, `previous_*` included; the entries of R8 and R9 gain `previous`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `answers`: ADDED R21 and R22; MODIFIED R1, R2, R8, R9 and R11.

## Impact

- Backend only: `com.teachdash.answers` (`AnswerRepository.upsert` and the read queries, `StudentAnswerResponse`, `TeacherAnswerResponse` and a new `PreviousReview` record). One Flyway migration. No frontend, no dependency.

## Out of scope

- A list of more than one earlier review, `previous` for the result of the system's own check, a notification about it.
- The screens (#580), the homework reads (#423, #424) and `previous` in the unchecked list of R14.
