# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 10). The answer row is stored by answers R1 and R2 (`AnswerService`, `AnswerRepository`) and read by R8 and R9 (`AnswerReadService`, `AnswerReadRepository`, `StudentAnswerResponse`, `TeacherAnswerResponse`). `ItemType.autoChecked()` is false for every type whose check always stores `unchecked`. Closed lists: `submittedAt` forms (D9) and body refusals (decision 2). Constitution: section 3 (package by feature), section 5 (no answer or comment content in logs), section 8 (teacher scoping, another teacher's access tested at each level), section 9 (`en` and `ru` content), section 2 (a test per scenario).

## Goals / Non-Goals

Goals: the teacher sets, changes and takes back one verdict on one answer of a type that is not auto-checked; both reads show `checkedAt`; a race never gives a 500.

Non-goals: points, a comment, history, notifications, a verdict on auto-checked answers.

## Decisions

1. Migration `V27__answers_checked_at.sql`: `alter table answers add column checked_at timestamptz;` nullable, no default, no constraint (proposal D8). The number is assigned at merge. The upsert of `AnswerRepository` adds `checked_at = null` to its `do update set`, so a new submit clears the verdict (R10-S12); the insert leaves it null. This is the answers R1 overwrite: main R1 does not name `checked_at` and is left unmodified, and R10 says that the overwrite clears the column.
2. Endpoint: a new `AnswerVerdictController` in `com.teachdash.answers.api` with `PUT` and `DELETE` on `/api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/items/{itemId}/answer/verdict`, 204; the role check stays in `SecurityConfig` under the existing teacher rules (403 before the lookup, 401 for no or a deactivated session). The body is read as text, at most 64 KiB, like `AnswerController`, and handled in the service after the lookup (D3), in the input step: over 64 KiB is 413 `FILE_TOO_LARGE` with `limitBytes` 65536, a malformed body or one with trailing tokens is 400 `MALFORMED_REQUEST`, and an empty body or any JSON that is not an object (`null`, `[]`, `"x"`, `5`) has no properties, so it is `REQUIRED` at `result` and at `submittedAt`; `AnswerService.parse` is reused or extracted for this (R10-S16). `result` is a string `correct` or `wrong` (missing or null `REQUIRED`, else `INVALID_FORMAT`); `submittedAt` is a string parsed with `DateTimeFormatter.ISO_OFFSET_DATE_TIME` (D9: `Z` or `±hh:mm`, 0 to 9 fraction digits; a missing or null value is `REQUIRED`, anything else `INVALID_FORMAT`, a number too), converted to an instant and truncated to milliseconds (R10-S17). Both fields are checked and all errors come together, sorted by field (`result` before `submittedAt`), as answers R2-S9; each error is one `{field, code}` entry carrying no sent value.
3. Order inside the service: lookup of the answer under the teacher's course, student, lesson and item (one uniform `ApiException.notFound()` for every miss, also an unassigned student, D6) and no row; then the body (400, or 413 for too large); then the type: `registry.find(item_type)` on the stored `item_type`, `autoChecked()` true is `ANSWER_AUTO_CHECKED` (D1, D4; unknown type: the corrupt-row 500, D5); then the compare of `submittedAt`. `DELETE` runs the same steps without the input and the compare (D2).
4. One conditional statement (D7): `update answers set result = :result, checked_at = :now where student_id = :s and item_id = :i and submitted_at = :submittedAt`; zero rows after a found row is `ANSWER_CHANGED`. `now` is `Instant.now(clock)` truncated to milliseconds. A repeated `PUT`, with the same result or another, sets `checked_at` to now again (D10). `DELETE` is `update ... set result = 'unchecked', checked_at = null` with no `submitted_at` condition. The answer, snapshot and `submitted_at` columns are never touched.
5. Locks in the order of the submit and of `LessonAccessService.lockAndCheck`: the teacher row, the course, the assignment `FOR KEY SHARE`, then the answer row `FOR UPDATE`, so a submit, an unassign, a removal and a deactivation queue behind the verdict and the other way round without a deadlock; a lock that finds the assignment or teacher gone is the uniform 404 or the 401, not a 500 (D7). No race gives a 500. The verdict waits on the answer row after taking the earlier locks and is served first: a submit, an unassign, a removal or a deactivation that arrives meanwhile queues behind it, so the outcome of R10-S13 and R10-S14 is one: the verdict 204, then the ending's own result.
6. Reads: `StudentAnswerResponse` and `TeacherAnswerResponse` get a `checkedAt` component (`Instant`, serialised as the other instants, ISO-8601 UTC with milliseconds, null kept in the JSON); `AnswerReadRepository` selects `checked_at`. `acceptedAnswers` and `marks` are unchanged (null for these types).
7. Tests: `STUDENT_ENTRY` and `TEACHER_ENTRY` in `backend/src/test/java/com/teachdash/answers/support/AnswersReadApiTest.java` and the copies of the exact-property sets in `ChoiceAnswersApiTest.java` gain `checkedAt`; this is the change of R8-S1 and R9-S1 (the other tests that use the constants pass because they use the same sets). New classes: `AnswerVerdictApiTest` (R10) and `AnswerCheckedAtReadApiTest` (R11), each test `@DisplayName` starting with the scenario ID.
8. Observability: the verdict logs nothing of the answer, the title or the sent values (constitution section 5); a validation error carries the field and the code only. A metric or a log line of the change holds ids and the outcome at most.

## Risks / Trade-offs

- A verdict and a submit in the same millisecond share `submitted_at`: the verdict then applies to the new answer. Accepted; the clock of two requests of one student and one teacher on one item makes it negligible, and the teacher read shows the new answer anyway.
- The pair `result` and `checked_at` has no constraint (D8): only the code keeps it, and the tests assert both columns in every scenario.
- `DELETE` without `submittedAt` can clear a verdict the teacher did not read (another tab); accepted (D2), a resubmit has cleared it already.

## Migration Plan

Run V27 on deploy (adds a nullable column, no lock beyond the catalog change). Rollback: drop the column after reverting the code; old rows read as `checkedAt` null.
