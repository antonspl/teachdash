# Proposal

## Clarifications

Issue #426 (`progress-overview`). Questions asked and the answers, in the order given. Answers 1 and 2 are the engineer's, from issue #426 and the run brief; the others are marked as the brief gave them.

1. Q: What is the scope, counting rule, error rules and reserved R range? A: The text of issue #426 (Scope, Decisions, Size) is the agreed scope: `answers` R17 (a teacher reads one own assigned student's progress of a course) and R18 (a student reads own progress of an assigned course), ADDED only, backend only, no migration. The counting rule: an item counts when its type is answerable (by the registry's codes); `correct`, `wrong` and `unchecked` are the stored results of the student's answer rows, not re-checked after an item edit (R4-S20); `unanswered` is `answerable` minus answered. Response `{lessons: [{lessonId, title, position, open, answerable, correct, wrong, unchecked, unanswered}], total: {answerable, correct, wrong, unchecked, unanswered}}`, lessons in position order. `Cache-Control: no-store`. One identical 404 for a foreign or unknown course or student or an unassigned student (as R9), 403 for a wrong role, 401 and the role checks first. Points and scores as in edvibe are out of scope. [engineer]
2. Q: Which requirements may change? A: Only R17 and R18 are ADDED (at most 3 are allowed); `answers` R1, R2, R8 and R9 are not modified (another change modifies them next), and no other requirement is modified. No migration and no test that only proves a migration ran. [engineer]
3. Q: How is teacher scoping and the content language tested? A: Teacher scoping at every level the change touches, with another teacher's access tested (constitution section 8): another teacher's course, another teacher's student, a student not assigned to the course; one identical 404 for all of them and for unknown or malformed ids. On the student side an unknown, foreign or unassigned course gives the same 404. Student data is never reachable through a share link. Scenarios cover an `en` and a `ru` course, the Russian lesson titles returned unchanged. [engineer]
4. Q: Is the response cached? A: `Cache-Control: no-store` on both responses, set explicitly. Undo: n/a. [decided by the main agent on the engineer's delegation (unattended run), D5]
5. Q: What does the student get for a closed lesson? A: The lesson is listed with `lessonId`, `title`, `position` and `open: false`; the count properties are absent (not null, not zeros) and the lesson adds nothing to `total`. A lesson the student answered and that was then closed is treated the same. Undo: change the DTO and the scenario text. [decided by the main agent on the engineer's delegation (unattended run), D1]
6. Q: Do the teacher's totals include closed lessons? A: Yes: `total` sums every lesson of the course, since the teacher sees every lesson with counts. Undo: filter the sum. [decided by the main agent on the engineer's delegation (unattended run), D2]
7. Q: What does an assigned course with no lessons give? A: 200 with `lessons` [] and a `total` of zeros, not 404, as student-content R2. Undo: a spec change and one branch. [decided by the main agent on the engineer's delegation (unattended run), D3]
8. Q: Which answer rows are counted? A: Only the rows of items that are in the lesson now and whose current type is answerable; `correct`, `wrong` and `unchecked` are the stored result values, so a teacher verdict counts as `correct` or `wrong` and `unchecked` means waiting for the teacher; `unanswered` is `answerable` minus the answered items and is never negative. Undo: n/a. [decided by the main agent on the engineer's delegation (unattended run), D4]
9. Q: Admin and malformed ids? A: An admin gets 403 on both endpoints (the role matchers); a malformed course or student id gives the same 404 as R9. Undo: n/a. [decided by the main agent on the engineer's delegation (unattended run), D6]
10. Q: The issue says types become answerable with #541 to #544; is a rule needed? A: No: those types are already answerable on main. The count is by the registry's answerable codes, so a type counts as soon as it is answerable and no extra rule is written. Undo: n/a. [decided by the main agent on the engineer's delegation (unattended run), D7]

Research: one `researcher` angle, done before the proposal (`.agents/reports/progress-overview/clarify.md`). Findings: `answers.result` is never null (correct, wrong or unchecked); a teacher verdict overwrites it and taking the verdict back resets it to unchecked; answers cascade with items and with the assignment; `ItemTypeRegistry` has only `find(code)`, so a list of answerable codes is needed; an open lesson is a `lesson_access` row per student; `AnswerReadRepository.teacherSeesStudent` gives the 404 check of the teacher side; no count query exists.

## Why

A teacher and a student cannot see how far a student is in a course: the answers are read lesson by lesson. This change adds one read per course that gives the counts of correct, wrong, waiting and unanswered items for every lesson and in total, for the teacher of an assigned student and for the student. Screens build on it.

## What Changes

- New `GET /api/teacher/courses/{courseId}/students/{studentId}/progress` (`answers` R17): every lesson of the course, open or closed, with counts, and totals.
- New `GET /api/student/courses/{courseId}/progress` (`answers` R18): the same for the logged-in student; a closed lesson is listed with `open: false` and no counts and is not in the totals.
- The counts come from the stored results of the answer rows; only items of answerable types are counted.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `answers`: ADDED R17 and R18 only; no existing requirement is modified.

## Impact

- Backend only: `com.teachdash.answers` (controller, service and a count query next to `AnswerReadController`, `AnswerReadService` and `AnswerReadRepository`) and `ItemTypeRegistry` (a list of answerable codes). No migration, no frontend, no dependency.

## Out of scope

- Points and scores as in edvibe; screens; progress across courses or students; a history of progress; a share-link view.
