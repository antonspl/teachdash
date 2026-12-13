# Proposal

## Clarifications

Issue #421 (`answers-comment`). Questions asked and the answers, in the order given. Answers 1 to 8 are the engineer's; answers 9 to 18 (this change's D1 to D10) are marked "decided by the main agent on the engineer's delegation" (unattended run, easiest to undo).

1. Q: What is the scope, contract and reserved R range? A: The text of issue #421 (Scope, Decisions, Size) is the agreed scope, contract and reserved R range. [engineer]
2. Q: Where does the branch start? A: From `answers-check` (#297, PR #640, archived, not merged) at 3b592360, not from `main`, because #421 depends on #297. The PR opens against `main` and its diff includes #297's commits until #640 merges; the gate ranges start at 3b592360. [engineer's decision for this run]
3. Q: Which requirements does the change use? A: ADDED `answers` R12 (the teacher of the student sets, replaces and removes the comment, with the refusals), R13 (the student and the teacher read `comment` and `commentedAt`) and R14 (the teacher's list of unchecked answers of one student in one course). MODIFIED R8 and R9: each copied whole from this branch's `openspec/specs/answers/spec.md`, with `comment` and `commentedAt` added to the property lists (the requirement text, R8-S1 and R9-S1; both null in the existing scenarios); the existing scenarios are kept and the new read scenarios go to R13 (R8-S14 and R9-S9 stay the last of R8 and R9). Only R12 to R14 are used; at most 3 ADDED requirements, about 20 scenarios. [engineer]
4. Q: Which Flyway number does the migration get? A: V28 (V27 is taken by #297); the number is reassigned at merge if `main` has moved (#98 catches duplicates). [main agent note]
5. Q: What may reach logs, traces and metrics? A: No answer text and no comment text (constitution section 5); R12 has a log scenario like answers R10-S15 with distinctive Russian text, for an accepted and a refused body. [engineer]
6. Q: Which languages do the scenarios cover? A: `en` and `ru` content wherever content is handled, for example a Russian comment and the counting of emoji as UTF-16 units. [engineer]
7. Q: How is teacher scoping tested? A: At every level the change touches, another teacher's access too (constitution section 8): course, student, lesson, item and answer for R12; course and student for R14; student data is never reachable through a share link (the issue's decision; it holds, and per Clarification 21 its trace is design.md section 9, not a scenario clause). [engineer]
8. Q: In which order are the refusals checked? A: As answers R9 and R10: role 403 (student, admin), deactivated teacher or no session 401, malformed or unknown id 404, input 400, then 409. [engineer]
9. Q: Is a comment allowed on an answer of an auto-checked type? A: Yes, on an answer of any type; there is no `ANSWER_AUTO_CHECKED` for a comment. Reason: a comment is not a verdict, and the teacher may want to explain a wrong gap-fill answer. Undo: refuse auto-checked types as the verdict does. [decided by the main agent on the engineer's delegation, D1]
10. Q: Does `DELETE` have a body or a `submittedAt`? A: No; it gives 204 also when there is no comment, it does not compare `submittedAt`, and an item with no answer row is 404 (as #297 D2). Undo: add `submittedAt` to `DELETE`. [decided by the main agent on the engineer's delegation, D2]
11. Q: How are the `PUT` body and its errors handled? A: As #297 D3 and D11: 413 `FILE_TOO_LARGE` over 64 KiB before the lookup, the body parsed after the lookup (404 before 400). `text` missing, null or blank (`AnswerText` blank: whitespace or a space separator) is `REQUIRED`; a non-string `INVALID_TYPE` (as the free-text answer); over 2000 UTF-16 units `TOO_LONG`; a NUL or a lone surrogate `INVALID_FORMAT`; the text is stored as given, not trimmed, newlines allowed. `submittedAt` as #297 D3, D9 and D14 (`REQUIRED` or `INVALID_FORMAT`, strict format, compared in milliseconds). All field errors come in one 400, sorted by field, and a refused value is never echoed. Undo: change the codes. [decided by the main agent on the engineer's delegation, D3]
12. Q: Does a repeated `PUT` with the same text change `commentedAt`? A: Yes: every accepted `PUT` sets `commentedAt` to now, truncated to milliseconds, also with the same text (as #297 D10). Undo: keep the time for an unchanged text. [decided by the main agent on the engineer's delegation, D4]
13. Q: How do the comment and the verdict interact? A: They are independent: a verdict `PUT` or `DELETE` keeps the comment, and a comment `PUT` or `DELETE` keeps `result` and `checkedAt`. A new submit clears the comment, `commentedAt` and the verdict in the same upsert statement (answers R1 overwrite). Undo: keep the comment across submits (the territory of #579, which copies it into the `previous` review before the overwrite). [decided by the main agent on the engineer's delegation, D5]
14. Q: What does the migration add? A: V28 adds the nullable columns `answers.comment_text text` and `answers.commented_at timestamptz`, no check constraint (as #297 D8; the code keeps the pair). Undo: add a constraint in a later migration. [decided by the main agent on the engineer's delegation, D6]
15. Q: Which answers does the list hold and where do its fields come from? A: Those with `result = 'unchecked'` and no filter on the type (voice and photo answers are `unchecked` in practice), of a course of the teacher and an assigned student (else the uniform 404 of R9), in open and closed lessons (no `lesson_access` join); `itemType` and `itemTitle` from the answer's snapshot as the issue says, `lessonTitle` from the lesson now. Undo: change the source. [decided by the main agent on the engineer's delegation, D7]
16. Q: How is the list ordered and capped? A: `submittedAt` ascending, ties by `lessonId` then `itemId`; at most 200 entries and no truncation signal (a header or a field added later is additive). Undo: add paging or a flag. [decided by the main agent on the engineer's delegation, D8]
17. Q: Where does the code live? A: The list extends `AnswerReadController`, `AnswerReadService` and `AnswerReadRepository` (response record `UncheckedAnswerResponse`); the comment endpoint is new `AnswerComment*` classes beside `AnswerVerdict*`. Undo: move the classes. [decided by the main agent on the engineer's delegation, D9]
18. Q: How are races and access changes handled? A: As #297 D7: the same lock order, so a comment racing a submit, an unassign, a student removal or a teacher deactivation ends 204, 409, 404 or 401, never 500. Undo: n/a. [decided by the main agent on the engineer's delegation, D10]
19. Q: In which order are the ties of the list compared? A: By `lessonId` then `itemId`, each in its canonical lowercase text order, which equals the Postgres `uuid` byte order; the R14-S4 test uses fixed ids so that the order is known. Undo: order by positions. [decided by the main agent on the engineer's delegation, D11]
20. Q: Where do `itemType` and `itemTitle` of the list come from? A: Both from the answer's snapshot `item_snapshot` (keys `type` and `title`), as the issue text says, not from the `item_type` column. A snapshot without a `type` or `title` key, or with a non-string `type`, is the corrupt row of R9: a 500 with nothing logged, no new scenario (as #297 D5). Undo: read the `item_type` column. [decided by the main agent on the engineer's delegation, D12]
21. Q: Do R12-S7 and R14-S5 have a share-link clause? A: No: a share link never exposes student data and another teacher's course is the uniform 404 already; the constitution section 8 trace stays in design.md. Undo: add a share-link scenario. [decided by the main agent on the engineer's delegation, D13]
22. Q: Is a body-size case with a student or visitor added to R12-S8 (403 or 401 before 413)? A: No, and no follow-up issue: 401 and 403 come from the security filter chain, which runs before the controller reads the body, as for R10; the role scenarios already cover the order. Undo: add a 403-before-413 case. [decided by the main agent on the engineer's delegation, D14]
23. Q: The spec-critic's F8 (low, round 2): Clarification 7 still named a share-link scenario clause that answer 21 drops; is that a contradiction of an engineer decision? A: No: the clause was the brief's paraphrase, the engineer's written decision (issue #421: student data is never readable through a share link) is unchanged and holds; Clarification 7 is reworded to it and points to answer 21. Undo: restore the scenario clause. [decided by the main agent on the engineer's delegation, D15]

Research: one `researcher` per angle, done before the proposal (`.agents/reports/answers-comment/clarify.md`). Conclusions: the verdict pattern of #297 carries over (`AnswerVerdictController`, `AnswerVerdictService`, `AnswerVerdictRepository` with `lockAnswer`, the one conditional update on `submitted_at`, the body read as text); the text rules come from `FreeTextItemType` and `AnswerText`, the codes from `common/FieldErrorCodes`; `AnswerRepository.upsert` clears `checked_at` on conflict and gets the two comment columns; `answers.result` is a stored text column, so the list needs no type filter and no new index (`answers_course_student_idx` exists); R9's 404 comes from `findForTeacher`, so the list needs a separate existence check to tell `[]` from 404; `STUDENT_ENTRY` and `TEACHER_ENTRY` in `AnswersReadApiTest` are the exact-property constants.

## Why

The teacher can say whether a voice or photo answer is right (#297), but cannot say why. This change gives the teacher of the student a short text comment on any answer, shown to the student and to the teacher, and a list of the answers of one student that still wait for a check, so the teacher finds them without opening every lesson. Homework review (#424), the history of reviews (#579) and the screens build on it.

## What Changes

- New `PUT` and `DELETE /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/items/{itemId}/answer/comment` (`answers` R12); 204; `ANSWER_CHANGED` as 409.
- New nullable columns `answers.comment_text` and `answers.commented_at` (V28), set by the comment, cleared by `DELETE` and by every submit.
- The entries of `answers` R8 and R9 gain `comment` and `commentedAt` (string or null, instant or null) (`answers` R13); R8 and R9 are modified, R8-S1 and R9-S1 change.
- New `GET /api/teacher/courses/{courseId}/students/{studentId}/answers/unchecked` (`answers` R14): the unchecked answers of one student in a course, oldest first, at most 200, no content, `no-store`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `answers`: ADDED R12, R13 and R14; MODIFIED R8 and R9 (the property lists and R8-S1, R9-S1).

## Impact

- Backend only: `com.teachdash.answers` (a controller, service and repository for the comment, `AnswerRepository.upsert`, the response records of R8 and R9, the read controller, service and repository for the list), Flyway V28. No frontend, no dependency.
- Existing tests that change: `STUDENT_ENTRY` and `TEACHER_ENTRY` in `AnswersReadApiTest` and the copies in `ChoiceAnswersApiTest`.

## Out of scope

- Voice comments (not planned) and a list across all students (not planned).
- Points, scores, the history of earlier reviews (#579, which copies the comment and the verdict before a resubmit overwrites them), homework review screens (#424, #481, #482), a paging or truncation signal of the list.
- Notifications about a comment (#525).
