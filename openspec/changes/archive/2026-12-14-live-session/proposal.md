# Proposal

## Clarifications

Issue #444 (`live-session`). Questions asked and the answers, in the order given. Answer 1 is the issue's own text; answer 2 is also the issue's; answers 3 to 15 (D1 to D14, D numbering is not one to one with the answers) are marked "decided by the main agent on the engineer's delegation" (unattended run, the option easiest to undo).

1. Q: What is the scope and the reserved R range? A: Backend only, one layer. A teacher starts a live session on one lesson of one own course with 1 to 30 own students who have the lesson open (`POST /api/teacher/live-sessions`), reads the current one or one by id, and ends it (`GET /current`, `GET /{id}`, `POST /{id}/end`); a student reads the active session they take part in (`GET /api/student/live-session`). New capability `live-lesson`, ADDED R1 (start), R2 (read current or by id, end, the 12 h expiry) and R3 (student read, participant removal by cascades, deleting the lesson of an active session). One active session per teacher, enforced in the database; a session older than `teachdash.live.max-duration` (12 h) counts as ended, computed on read. The lesson is never copied; students read it through the existing student endpoints. Flyway number: assigned at merge (#98). [engineer, via the issue]
2. Q: What is out of scope? A: Events and the event stream (#445), follow (#446), presence (#447), answer changes (#588), drafts (#589), the teacher start dialog (#504), the student polling app (#505), lesson-access by lesson (#550), groups (#454). No video: a class keeps a meeting link. A class does not start a session and a session does not create a class. No frontend, no new dependency. [engineer, via the issue]
3. Q: Where is the race between a parallel close of a lesson and the start closed (D1)? A: The start locks the teacher's `users` row `FOR UPDATE`, then each named `lesson_access` row `FOR SHARE`, before it checks and inserts, so the check and the participant insert see the same rows and a parallel close cannot fail the insert with a 500. Internal; design.md only, no scenario. Undo: take no row locks and map the foreign-key failure to 409 `LESSON_NOT_OPEN`. [decided by the main agent on the engineer's delegation, D1]
4. Q: How is the body validated? A: A missing or null `courseId` or `lessonId` is 400 `VALIDATION_FAILED` with `errors` code `REQUIRED` at that field. `studentIds` missing, null or empty is `REQUIRED`; more than 30 is `TOO_LONG`; a duplicate or a null element is `INVALID_FORMAT`; all at field `studentIds`. A `studentIds` that is not an array (a string, an object) is `INVALID_TYPE` at `studentIds`, and an element that is an object or an array is `INVALID_TYPE` at `studentIds[i]`, as the shipped handler and `api-errors` R2 do (D10); a number or a boolean element is coerced by Jackson to a string and is a malformed id, 404. A malformed uuid string (in `courseId`, `lessonId`, a `studentIds` element or a path id) is the identical 404 `NOT_FOUND` of the issue, not the 400 `INVALID_FORMAT` of homework R1. Undo: use 400 `INVALID_FORMAT` for malformed ids. [decided by the main agent on the engineer's delegation, D2, D6]
5. Q: In which order are the checks? A: Role, session and CSRF (403, 401), body validation (400), ownership and assignment (404), 409 `LIVE_SESSION_ACTIVE`, 409 `LESSON_NOT_OPEN`. Undo: change the order. [decided by the main agent on the engineer's delegation, D3]
6. Q: Does the start's 409 `LESSON_NOT_OPEN` carry `errors`? A: No; `api-errors` R2 lists the codes that carry `errors` and is not changed, so there is no MODIFIED delta. Undo: add the code to `api-errors` R2. [decided by the main agent on the engineer's delegation, D4]
7. Q: In which order are `participants` listed? A: By name as student-enrolment R2 (case-insensitive, Cyrillic in order), then `studentId`. Undo: order by joining time. [decided by the main agent on the engineer's delegation, D5]
8. Q: What does `GET /{id}` return for an ended or expired session of the caller? A: 200 with `endedAt` set (the end time, or `startedAt` + max-duration for an expired one); `participants` are the current rows, so removed ones are gone and the list may be empty. Another teacher's, unknown and malformed ids are 404. Undo: 404 for an ended session. [decided by the main agent on the engineer's delegation, D7]
9. Q: Which responses carry `Cache-Control: no-store`? A: The 200 and 204 of `GET /api/teacher/live-sessions/current`, the 200 of `GET /api/teacher/live-sessions/{id}`, and the 200 and 204 of `GET /api/student/live-session` (the student GET also on 204, as the homework teacher reads); the 404 and the 4xx are not asserted (D14). Undo: drop the header from the teacher reads. [decided by the main agent on the engineer's delegation, D8, D14]
10. Q: Which Flyway number? A: V31, the next free number on `main`; renumbered at merge (#98). Undo: n/a. [decided by the main agent on the engineer's delegation, D9]
11. Q: Which codes do a wrongly typed `studentIds` and element get? A: The existing handler's: `INVALID_TYPE` at `studentIds` for a value that is not an array and at `studentIds[i]` for an element Jackson cannot read as a string (an object or an array); the scenario uses a string `studentIds` and an object element, because a number or a boolean element is coerced to a string (no coercion setting is in the repo) and so is a malformed id, 404. Reason: no custom code, `api-errors` R2 says "a wrong type `INVALID_TYPE`". Undo: a custom mapping to `REQUIRED` and `INVALID_FORMAT` at `studentIds`. [decided by the main agent on the engineer's delegation, D10]
12. Q: What happens to the session when its teacher is deactivated? A: Nothing; it goes on until the teacher ends it or it expires, as the issue's Scope says (its participants are removed by the cascade, R3-S5). After a reactivation the teacher reads it with `GET /current` and ends it, or waits for the expiry; a start meanwhile is 409 `LIVE_SESSION_ACTIVE`. Known consequence, in design. Undo: end the sessions on `TeacherDeactivated`. [decided by the main agent on the engineer's delegation, D11]
13. Q: What does deleting a lesson, a course or a teacher do to the session? A: Deleting the lesson or the course deletes the session by foreign-key cascade; both are scenarios (R3-S6). Main has no user delete, so the teacher delete is only a design note. Undo: n/a. [decided by the main agent on the engineer's delegation, D12]
14. Q: Does `live_sessions` get its own foreign key to `users`? A: No; the `(course_id, teacher_id)` key to `courses` already cascades from the teacher. Undo: add `foreign key (teacher_id) references users (id) on delete cascade`. [decided by the main agent on the engineer's delegation, D13]
15. Q: Which responses carry `no-store`, exactly? A: See answer 9 (D14); the scenarios that read those responses assert the header. Undo: n/a. [decided by the main agent on the engineer's delegation, D14]
16. Q: (pass 2) CI `spotlessCheck` fails on one line of the approved `LiveSessionTeacherReadApiTest.java`; change the test? A: Yes, the formatter's line wrap only (whitespace, no assertion or THEN changed), as the last commit of pass 2 so the tests re-approval range holds only that file (an early copy, ded4a605, was reverted in e9574db6); a fresh `reviewer` checks it and the tests gate is requested again. Undo: revert the wrap commit and exclude the file from spotless. [decided by the orchestrator on the engineer's delegation, D15]
17. Q: (pass 2) `scripts/check-scenario-coverage.sh` aborted locally in its frontend step (vitest cannot resolve `katex`); file an issue? A: No; `katex` is in `frontend/package.json` and is missing only from the local `node_modules` (stale install), not a repo defect, and CI installs it. Undo: file an issue if CI shows it. [decided by the orchestrator on the engineer's delegation, D16]
18. Q: (code gate) The code-gate review marked F2 (no index leading on `student_id`) and F3 (sub-second `max-duration` dropped in SQL) `issue`; file them or fix them? A: Fix them in this PR with F1: V31 is unmerged, so its participants index is reordered to `(student_id, course_id, lesson_id)` (design decision 1), and the SQL interval takes milliseconds. Because these commits follow the D15 test wrap, the wrap is reverted and applied again as the last commit, so the tests re-approval range holds only the test file. Undo: restore the old index order and `toSeconds()`. [decided by the orchestrator on the engineer's delegation, D17]

Research: two `researcher` angles, done before the proposal (`.agents/reports/live-session/clarify.md`).

- API conventions: a participant `name` and `teacherName` are `users.name`; people lists are ordered by name with `collate "und-x-icu"` (student-enrolment R2), then id; the body-array precedent is homework R1 `itemIds`, whose malformed ids are 400, which the issue overrides with the identical 404; `api-errors` has no code registry but R2 lists the codes that carry `errors`, and R3 makes a malformed path id a 404; the no-store phrasing is "`Cache-Control` SHALL contain `no-store`" and an empty answer is "204 with an empty body"; properties are `teachdash.*` in `application.properties`, tests override them with `@TestPropertySource`.
- DB schema, cascades, concurrency: `lessons` has unique `(id, course_id)`, `courses` unique `(id, teacher_id)`, `lesson_access` primary key `(course_id, student_id, lesson_id)`, all usable foreign-key targets; closing a lesson deletes the `lesson_access` row, unassigning deletes the `course_assignments` row, removing a student and deactivating a teacher delete `teacher_students` rows, and these cascade to `lesson_access`, so the participant cascade of the issue holds; deleting the lesson, course or teacher cascades by foreign key; the teacher's `users` row is locked first (`UserRepository.findActiveByIdForUpdate`, empty for a deactivated teacher, so 401); a partial unique index pattern exists (V1, V8, V26); parallel tests use the `HeldLock` helper of `AnswerAssignmentRaceTest`; ids are application-generated uuids, times are `timestamptz` from the injected `Clock`, truncated to milliseconds.

## Why

Teaching a lesson live needs a shared place to stand: one session on one lesson with the students who are in the lesson, which the teacher starts and ends and the students can find. The events, follow, presence and live answer changes (#445 to #447, #588, #589) all build on this session; without it none of them has an owner.

## What Changes

- New tables `live_sessions` and `live_session_participants` (V31); one active session per teacher, enforced by a partial unique index and a row lock; participants hang on `lesson_access` with cascade.
- New teacher endpoints under `/api/teacher/live-sessions`: `POST`, `GET /current`, `GET /{id}`, `POST /{id}/end` (`live-lesson` R1, R2).
- New student endpoint `GET /api/student/live-session` (`live-lesson` R3).
- New properties `teachdash.live.max-participants` (30) and `teachdash.live.max-duration` (12h).
- New 409 codes `LIVE_SESSION_ACTIVE` and, for the start, the existing `LESSON_NOT_OPEN`.

## Capabilities

### New Capabilities

- `live-lesson`: R1 (a teacher starts a session), R2 (a teacher reads the current session and ends it, also the 12 h expiry), R3 (a student reads the session they take part in; participants end with the cascades).

### Modified Capabilities

None.

## Impact

- Backend only: a new package `com.teachdash.live` (api, domain, persistence), Flyway V31, two properties. No frontend, no dependency, no change to an existing spec.

## Out of scope

- Events and the stream (#445), follow (#446), presence (#447), answer changes (#588), drafts (#589).
- The teacher start dialog (#504), the student polling app (#505), lesson-access by lesson (#550), groups (#454: the client sends the member ids).
- Video, a class starting a session, a job that closes expired sessions, a "join" call, a list of past sessions.
