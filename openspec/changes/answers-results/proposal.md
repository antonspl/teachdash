# Proposal

## Clarifications

Issue #129. Questions asked and answers, in the order given. Answers 1 and 3 to 8 are marked "main agent" because the engineer delegated the spec questions of this issue to the main agent; answer 2 is the engineer's own.

1. Q: Which lessons may a student read results of, and where? A: `GET /api/student/courses/{courseId}/lessons/{lessonId}/answers`, only for a lesson open to the student, with the same 404 as the lesson read (student-content R4: closed, unassigned, foreign, other course's lesson, unknown or malformed id, removed student, deactivated teacher). A teacher or admin gets 403, no session 401. [decided by the main agent, on the engineer's delegation]
2. Q: Does the student see the accepted answers in their results? A: Yes. Engineer's words: "С правильными ответами" ("После отправки ученик видит принятые варианты и может отправить ответ заново уже с ними"). The design code (#171) had deferred this; the engineer knew that. A student entry has exactly `itemId`, `result`, `answer`, `submittedAt`, `itemChanged`, `acceptedAnswers`. [decided by the ENGINEER on 2026-12-04, in the session; not a delegated answer]
   Limits on this decision, set by the main agent on the delegation:
   a. Only for an item this student has submitted an answer to, in a lesson open to them. Never for an unanswered item, and in no other student response: the lesson read and the submit response stay as they are.
   b. From the snapshot of that answer, not the current item: after a teacher's edit the student does not get the new key through an old answer.
   c. For both `correct` and `wrong`. Types without accepted answers (voice, photo) have none.
   d. An explicit projection per item type, as `studentView` does, never the raw payload or snapshot. A new item type shows nothing until its projection says so.
   e. No per-gap marks from the server.
3. Q: Which endpoint does a teacher use, and for which lessons? A: `GET /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/answers`: own course, student assigned to it, lesson of that course, open or closed for the student; otherwise one identical 404 `NOT_FOUND` (as lesson-access R2). A student or admin gets 403 (constitution section 8: the admin does not read answers), no session or a deactivated teacher 401. [decided by the main agent, on the engineer's delegation]
4. Q: What does a teacher entry hold? A: `itemId`, `result`, `answer`, `submittedAt`, `itemChanged` plus `item: {type, title, payload}`, the item as answered, from the snapshot, including the accepted answers. [decided by the main agent, on the engineer's delegation]
5. Q: Which items are listed, and in which shape? A: Both reads return a flat array of answered items only, in part position and then item position, `[]` when there are none. Unanswered items are not listed, so the result of an item has three states: no entry, `correct` or `wrong`, `unchecked`. [decided by the main agent, on the engineer's delegation]
6. Q: Is research needed? A: No; the code and the specs answer the questions. [decided by the main agent, on the engineer's delegation]
7. Q: What does `answer` hold in both reads? A: `answer` stays the stored value, the student's own answer as sent; a new type's `validateAnswer` must store only that (critic-1 F7). [decided by the main agent, on the engineer's delegation]
8. Q: What is the type rule for the snapshot in the teacher read? A: `type` is a string, `title` is a string or null (an item title is optional), `payload` is an object; a missing `title` property is corrupt (the submit always writes it), so it is a 500, like `{}`. No value the submit can legally store gives a 500 in either read (design 7). [decided by the main agent, on the engineer's delegation]

Research angles: none agreed (answer 6).

Checks done before writing: no rule in the constitution or in a main spec forbids the student seeing accepted answers here. item-gap-fill R1 is about `studentView`, student-content R3 about the lesson read, answers R2 about the submit response; all three stay true, so there is no MODIFIED requirement.

## Why

Answers are stored (answers R1 to R3, item-voice-recording, item-photo-answer) but nothing reads them back. A student cannot see how they did, and a teacher cannot see what a student answered. This change adds the two reads (#129). Later UI work (#135, #138) builds on them.

## What Changes

- New `GET /api/student/courses/{courseId}/lessons/{lessonId}/answers`: the student's own answers in an open lesson, with the result and the accepted answers of the answered gap-fill items (answers R8).
- New `GET /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/answers`: one own student's answers in one lesson, with the item as answered (answers R9).
- A new default hook on `ItemType` for the accepted answers shown to the student; only gap-fill overrides it.
- No migration, no change to the lesson read or the submit response.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `answers`: ADDED R8 (student reads own results) and R9 (teacher reads one own student's results of a lesson).

## Impact

- Backend only: `com.teachdash.answers` (controller, DTOs, service, repository) and a default method on `ItemType`, overridden in `GapFillItemType`. No frontend, no dependency, no Flyway migration.
- At archive, the Purpose of `answers` ("Reading answers is #129") and of `item-voice-recording` ("Listing answers is #129") is updated.

## Out of scope

- A teacher verdict on `unchecked` answers (voice, photo); the main agent takes it to the engineer.
- Totals or progress across lessons, attempt history, answer normalisation (#127), UI (#135, #138).
- #292 (student-courses) and #293 (answers-lifecycle, R6 in the same spec file) are open; this change does not build on them.
