# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 14). The answer row is written by `AnswerService` and `AnswerRepository.upsert` (answers R1, R2), the verdict and comment by R10 and R12 (`AnswerLookup`, the row lock `FOR UPDATE`, compared with `submitted_at`), read by the student (R8) and the teacher (R9) through `StudentAnswerResponse` and `TeacherAnswerResponse`. Constitution: section 2 (tests), 3 (package by feature), 5 (no answer or comment text in logs), 7 (simplicity), 8 (teacher scoping: no new endpoint), 9 (both languages in scenarios).

## Goals / Non-Goals

Goals: keep the last review of an overwritten answer in the same row, set in the one upsert statement; both reads give it as `previous`.

Non-goals: a list of earlier reviews, `previous` for the system's own result, a notification, the screens (#580), the homework reads (#423, #424), `previous` in the unchecked list of R14.

## Decisions

1. Migration `V30__answers_previous_review.sql` (next after V29; renumbered at merge if needed, #98): `alter table answers add column` for `previous_result text`, `previous_checked_at timestamptz`, `previous_comment text`, `previous_commented_at timestamptz`, `previous_submitted_at timestamptz`, all nullable, and four check constraints: `previous_result in ('correct','wrong')`; `(previous_result is null) = (previous_checked_at is null)`; `(previous_comment is null) = (previous_commented_at is null)`; `(previous_submitted_at is null) = (previous_result is null and previous_comment is null)`. No length check on `previous_comment`: `comment_text` has none and the length rule stays in code (one rule per field). Pairing checks encode the write rule; one migration drops them if wrong.
2. Submit (R21, D4): the `previous_*` assignment goes into the `on conflict ... do update set` of `AnswerRepository.upsert`. In `DO UPDATE` the right-hand sides read the old row as `answers.<col>` and the new values as `excluded.<col>`; every `previous_*` takes the old row, never `excluded`. Gate: `answers.checked_at is not null` for the verdict part (never `result`, which can be the system's check) and `answers.comment_text is not null` for the comment part. When `answers.checked_at is not null or answers.comment_text is not null`, all five are assigned: `previous_result` and `previous_checked_at` from `answers.result` and `answers.checked_at` if the verdict exists else null, `previous_comment` and `previous_commented_at` from the comment if it exists else null, `previous_submitted_at` from `answers.submitted_at`. Otherwise all five keep their value. A `case when` per column; the condition is written once as a shared SQL fragment, not repeated by hand.
3. Races (R21-S8): the verdict and comment endpoints lock the answer row `FOR UPDATE`, the upsert takes the same row lock in its conflict branch, so a racing pair ends in one order: the submit waits behind a verdict or a comment in progress, sees the committed review and keeps it (a case each for the verdict and the comment), or the review is written after the submit against the old `submittedAt` and is refused 409 `ANSWER_CHANGED`. No 500, no new lock.
4. Endpoints that do not change `previous` (R21-S9 to S11): the verdict and comment writes touch only `result`, `checked_at`, `comment_text` and `commented_at`; restart and reset delete the row; an item edit never writes `answers`. No code change in them; the scenarios prove it.
5. Reads (R22, D3): a new record `PreviousReview(result, checkedAt, comment, commentedAt, answerSubmittedAt)` in `answers/domain`, built from the five columns, null when all are null (by the constraint `previous_submitted_at` is null exactly then, so the check is that one column). `StudentAnswerResponse` and `TeacherAnswerResponse` gain `previous` after `commentedAt`; in the teacher entry `item` stays last. The read queries select the five columns. Times use the formatter of `submittedAt` and `checkedAt` (millisecond precision). The unchecked list (R14) is not touched.
6. Tests: the new tests extend the existing classes where the scenario belongs (`AnswersReadApiTest`, `TeacherAnswersTest`, `SubmitAnswerTest`, `StoredAnswerTest`, `AnswerTableTest`), and a new class `AnswerPreviousReviewApiTest` in `com.teachdash.answers.api` holds R21 and R22. Reviews are set up directly through the repository or SQL, not through the endpoints, except where the scenario WHEN is the endpoint (R21-S9). The races hold their own transactions and wait with `pg_blocking_pids` (no sleep). No test only proves that the migration ran; the constraints are tested (R21-S12).
7. Logs (constitution section 5): no new log line; the code adds no logging, so there is no log scenario for `previous`. R2-S14 and R8-S13 cover the answer text only; the comment kept as `previous` is not captured by a test.
8. R11 (MODIFIED, D5): one sentence changes so that the student's read excepts `previous` (R22); its scenarios and R13 stay as on main.
9. R2-S15 (D7): the issue's "409" on a refused submit does not exist on main; R2-S15 covers 413, 404 and 400.
10. Multiple teachers (section 8): no endpoint is added; the teacher read of R9 keeps its scoping, and R9-S10 names `previous` in another teacher's 404. A share link never exposes student data and no share endpoint is touched.

## Risks / Trade-offs

- A resubmit over a review whose comment or verdict was taken back leaves `previous` as it was when neither exists: accepted, the issue's rule (R21-S7).
- Pairing constraints may reject a future write that sets one half; they are dropped by one migration (Clarification 8).
- One earlier review only: a third rework loses the first review's text; the issue puts a list out of scope.

## Migration Plan

`V30__answers_previous_review.sql` adds nullable columns and constraints; existing rows have all five null, which the constraints accept, so no backfill. Rollback: revert the code; the columns stay unused.
