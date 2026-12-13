# Proposal

## Clarifications

Issue #297 (`answers-check`). Questions asked and the answers, in the order given. Answers 1 and 2 are the engineer's; answers 3 to 18 (this change's D1 to D16) are marked "decided by the main agent on the engineer's delegation" (unattended run, easiest to undo).

1. Q: What is the scope, contract and reserved R range? A: The text of issue #297 (Scope, Decisions, Size) is the agreed scope, contract and reserved R range: `answers` R10 (set and take back the verdict, refusals) and R11 (the student and the teacher read `checkedAt`), R8 and R9 modified; about 20 scenarios. Only R10 and R11 are used; the new scenarios of the reading go to R11, and R8 and R9 only get `checkedAt` in their property lists. [engineer]
2. Q: Which Flyway number does the migration get? A: V27 for now (last on `main`: V26); the number is assigned at merge, so the branch is rebased on `main` and renumbered if needed (#98 catches duplicates). [engineer]
3. Q: What does `DELETE` do on an answer of an auto-checked type? A: 409 `ANSWER_AUTO_CHECKED`, as `PUT`. Reason: one rule for the whole endpoint, and a verdict cannot exist on such an answer, so there is nothing to take back. Undo: answer 204 instead (loosening is not breaking). [decided by the main agent on the engineer's delegation, D1]
4. Q: Does `DELETE` have a body or a `submittedAt`? A: No; it gives 204 also when the answer is already `unchecked` (issue), and it does not compare `submittedAt`, because a `DELETE` racing a new submit is harmless (the submit has already reset the verdict). Undo: add `submittedAt` to `DELETE`. [decided by the main agent on the engineer's delegation, D2]
5. Q: When is the `PUT` body parsed and how are its errors named? A: After the lookup, so an unknown id is 404 before any 400, as the submit of `answers` R2 does (the body is read as text, at most 64 KiB, and parsed in the service). `result` missing or null: `REQUIRED`; any other value, including a non-string: `INVALID_FORMAT`. `submittedAt` missing or null: `REQUIRED`; anything that D9 does not accept: `INVALID_FORMAT` (a number or a date without a time too); it is compared after truncation to milliseconds. A body over 64 KiB, a malformed body and an empty or non-object body give the codes of the answers R2 submit (413 `FILE_TOO_LARGE` with `limitBytes` 65536, 400 `MALFORMED_REQUEST`, and `REQUIRED` at both fields), all in the input step after the lookup; a body with both fields bad gives both errors in one 400, sorted by field. Unknown properties are ignored. Reason: a bound `@Valid @RequestBody` would run before the lookup and break the uniform 404, and Jackson would give `INVALID_TYPE` for a bad instant. Undo: bind the body in the controller. [decided by the main agent on the engineer's delegation, D3]
6. Q: Which 409 comes first when both apply? A: `ANSWER_AUTO_CHECKED` before `ANSWER_CHANGED`: a verdict that can never be set is not a matter of a stale read. Undo: swap the two checks. [decided by the main agent on the engineer's delegation, D4]
7. Q: What happens when the stored `item_type` is unknown to the registry? A: No scenario: item types are not removed. The code treats it like the reads' corrupt row (a 500 with nothing of the answer logged). Undo: add a scenario and a decision. [decided by the main agent on the engineer's delegation, D5]
8. Q: Which students and lessons does the verdict reach? A: A student assigned to the course, and a lesson of that course, open or closed (as R9); any other combination is the uniform 404. Reason: the teacher reads closed lessons (R9-S3), so they must be able to check what they read. Undo: refuse a closed lesson. [decided by the main agent on the engineer's delegation, D6]
9. Q: How are races handled? A: The locks are taken in the order of the submit (teacher row, course, assignment `FOR KEY SHARE`, answer row `FOR UPDATE`) and the check and the write are one statement `update answers ... where submitted_at = ?`, so a verdict racing a submit, an unassign, a student removal or a teacher deactivation ends 204, 409, 404 or 401, never 500, with no deadlock against the endings. Undo: n/a. [decided by the main agent on the engineer's delegation, D7]
10. Q: What does the migration add? A: V27 adds the nullable column `answers.checked_at timestamptz`, no check constraint (the pair result and `checked_at` is kept by the code: a verdict sets both, a reset and a submit clear `checked_at`). Undo: add a constraint in a later migration. [decided by the main agent on the engineer's delegation, D8]
11. Q: Which forms of `submittedAt` does `PUT` accept? A: An ISO-8601 date-time string with `Z` or a numeric offset (`+01:00`) and 0 to 9 fraction digits; it is compared after truncation to milliseconds, so "2026-03-01T11:00:00.0+01:00" and "2026-03-01T10:00:00Z" are the same instant. A date without a time, a date-time with no offset, a space for the `T`, ten fraction digits and any non-string are `INVALID_FORMAT`. Reason: the client sends back the value it read, and a client in another zone or a library that drops the fraction must not get a refusal for the same instant. Undo: accept only the `Z` form. [decided by the main agent on the engineer's delegation, D9]
12. Q: Does a repeated `PUT` change `checked_at`? A: Yes: every `PUT` that is accepted sets `checked_at` to now, with the same result or another. Reason: `checkedAt` is the time of the last verdict action, which homework review (#424) reads. Undo: keep `checked_at` when the result does not change. [decided by the main agent on the engineer's delegation, D10]
13. Q: Where does the 413 for a body over 64 KiB sit in the order? A: Before the lookup, as the answers R2 submit; every other body refusal comes after the 404 lookup. Reason: the same code reads the body with the same size limit, and the submit already works this way. Undo: move the size check after the lookup. [decided by the main agent on the engineer's delegation, D11]
14. Q: R10-S7 says the seventh body `{"result": "wrong"}` gives `REQUIRED` at `result`, but that body has a result and lacks `submittedAt`; which error does it get? A: `REQUIRED` at `submittedAt`, as the eighth body; the THEN text is corrected (a typo found in pass 1, no behaviour change). Reason: the body has a valid result, and missing and null are the same refusal everywhere (answers R2-S9). Undo: restore the old wording and drop the seventh body. [decided by the main agent on the engineer's delegation, D12]
15. Q: The pass-1 reviewer's F4 (`issue`): the race tests R10-S13 and R10-S14 fail in their WHEN step, not at THEN, because the 501 stub never takes the row lock they wait for; file a follow-up issue? A: No issue; the tests stay as written. Reason: a 501 stub cannot wait on the lock, so no pass-1 test can reach THEN, and pass 2 makes both tests reach THEN (the code gate review sees them pass). Undo: file an issue for a stub that takes the lock. [decided by the main agent on the engineer's delegation, D13]
16. Q: The pass-2 slice reviewer's F5 (low, `issue`, reviewer-3.md): `ISO_OFFSET_DATE_TIME` also accepts a time without seconds (`T10:00Z`) and an offset with seconds, which D9 does not list; file an issue or fix it here? A: Fix it in this PR: `submittedAt` is parsed with a strict formatter (seconds required, offset `Z` or `±hh:mm` only); the other forms are `INVALID_FORMAT`; design decision 2 is updated. No test changes. Reason: review findings are fixed in the same PR, and the narrow parse matches D9 as written. Undo: go back to `ISO_OFFSET_DATE_TIME`. [decided by the main agent on the engineer's delegation, D14]
17. Q: The code-gate-reviewer's F1 (low, `issue`, code-gate-reviewer-1.md): no test covers the D14 rejections; add a test here? A: No; follow-up issue #641. Reason: a new test after the tests gate needs a red proof, and a test of code that already works cannot be red; the code is correct today (the reviewer probed it). Undo: add the test in this PR and request the tests gate again. [decided by the main agent on the engineer's delegation, D15]
18. Q: The code-gate-reviewer's F2 (low, `issue`): a stored unknown `item_type` gives 500 on `PUT` and `DELETE`, untested; file an issue? A: No issue; D5 stands (no scenario for a corrupt row). Reason: the finding only applies if D5 is undone. Undo: file an issue for a corrupt-row test like R8-S13. [decided by the main agent on the engineer's delegation, D16]

Research: one `researcher`, done before the proposal (`.agents/reports/answers-check/clarify.md`). Conclusions: the teacher read is `AnswerReadController`, `AnswerReadService` and `AnswerReadRepository` with one 404 body and the role check in `SecurityConfig` before the lookup; the submit upsert is `AnswerRepository.upsert` and gets `checked_at = null` in its `do update set`; `submitted_at` is `timestamptz` stored truncated to milliseconds; `ItemType.autoChecked()` is on `main` and false for free-text, voice-recording and photo-answer; the exact-property constants `STUDENT_ENTRY` and `TEACHER_ENTRY` are in `AnswersReadApiTest`, with copies in `ChoiceAnswersApiTest`.

## Why

A voice-recording or photo answer is stored `unchecked`, and nothing lets the teacher say whether it is right. This change gives the teacher of the student a verdict `correct` or `wrong` on such an answer, that can be changed or taken back, and shows its time to the student and to the teacher. Homework review (#424) and the screens #481 and #482 build on it.

## What Changes

- New `PUT` and `DELETE /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/items/{itemId}/answer/verdict` (`answers` R10); 204; `ANSWER_AUTO_CHECKED` and `ANSWER_CHANGED` as 409.
- New nullable column `answers.checked_at`, set by a verdict, cleared by `DELETE` and by every submit (the verdict does not stay on a new answer).
- The entries of `answers` R8 and R9 gain `checkedAt` (instant or null) (`answers` R11); R8 and R9 are modified, R8-S1 and R9-S1 change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `answers`: ADDED R10 and R11; MODIFIED R8 and R9 (the property lists and R8-S1, R9-S1).

## Impact

- Backend only: `com.teachdash.answers` (a controller and service for the verdict, `AnswerRepository.upsert`, the response records of R8 and R9, the read repository), Flyway V27. No frontend, no dependency.
- Existing tests that change: `STUDENT_ENTRY` and `TEACHER_ENTRY` in `AnswersReadApiTest` and the copies in `ChoiceAnswersApiTest`.

## Out of scope

- Points, scores, a verdict on auto-checked answers, marks per unit of the types of #541 to #544.
- A comment on the verdict (#421), the history of earlier reviews (#579, which copies the verdict before a resubmit overwrites it), homework review screens (#424, #481, #482).
- Notifications: the event "answer checked" belongs to #525.
