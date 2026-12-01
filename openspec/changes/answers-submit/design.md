# Design

## Context

See proposal.md. The student already reads an open lesson (`student-content` R3, R4); item types are plug-ins of `ItemType`; `items.version` rises with each edit; `lesson_access` and `course_assignments` carry the cascades that student removal and teacher deactivation already use (`AssignmentEnding`: the `teacher_students` rows go, and `course_assignments` and `lesson_access` follow). This change adds the answer table, the submit endpoint and the first check.

## Goals / Non-Goals

**Goals:**
- Store one answer per student and item with the result and a snapshot of the item, and delete it with the data it depends on.
- A submit endpoint with one uniform 404 and no accepted answers in the response.
- An answer hook on `ItemType` with gap-fill as the first implementation.

**Non-Goals:**
- Reading answers, for the student and the teacher (#129), unassign cleanup rules for other cases (#128), answer normalisation (#127).
- The right answer after a wrong pick, blank-answer UX and the transcript (#135).
- Other answerable types and any scenario creating `unchecked` (#232, #237), attempt history.

## Decisions

**D1. Table.** `answers(student_id uuid, item_id uuid, course_id uuid, result text, answer jsonb, item_version bigint, item_snapshot jsonb, submitted_at timestamptz)`, primary key (student_id, item_id), `result` check in (`correct`, `wrong`, `unchecked`), FK (course_id, student_id) to `course_assignments` ON DELETE CASCADE and FK item_id to `items` ON DELETE CASCADE, so every deletion rule of R1 is a cascade and no cleanup code is written. An index on (course_id, student_id) serves the FK; the primary key serves the item side by (student_id, item_id), and an index on `item_id` is added for the item cascade.

**D2. Snapshot.** `item_snapshot` is the item payload as stored at submit time and `item_version` is `items.version` read in the same transaction. An edit changes neither the row nor the result. The snapshot holds the accepted answers, so it is never returned to the student (R2-S1) and never logged.

**D3. Answer hook.** `ItemType` gets an optional hook: the answer class and `check(payload, answer)` returning the result. The default is "not answerable". `GapFillItemType` implements it. A type without it gives the same 404 as an unknown item, so a student cannot tell a theory item from a missing one. The response is built from the result and the stored time only.

**D4. Submit.** One transaction: find the open lesson as `StudentContentRepository.findOpenLesson` does, with `FOR SHARE` on the `lesson_access` row so a concurrent close (a delete or update of that row) waits for the submit and an answer is never left on a closed lesson; find the item in that lesson; check the type is answerable; validate the body; check; upsert the row (`insert ... on conflict (student_id, item_id) do update`). Lookup comes before validation, so an unknown or non-answerable item never reveals the body rules. Role checks are `SecurityConfig` (`/api/student/**` is `hasRole("STUDENT")`, so a teacher or admin gets 403 and a visitor 401 before the lookup).

**D5. Validation.** The body is `{"answer": [string]}`. Count (`answer`, `TOO_SHORT` or `TOO_LONG` against the number of gaps in the stored payload), each entry non-null, a string, at most 200 characters (`answer[i]`). A blank string is accepted. The 200 limit is above the 100 characters of an accepted answer, so a longer string is wrong anyway; the limit only bounds the stored size.

**D6. Check.** Gaps are the `gap` segments of the stored payload in order; gap `i` is correct iff `answer[i]` is `String.equals` to one of its accepted answers. No trim, case folding or Unicode normalisation (#127 adds the per-language rules). Cyrillic is covered in R3-S4, including "ёлка" and "елка" as different strings.

**D7. Teacher scoping, languages, logging.** The endpoint is student-only and every lookup starts from the student's own assignment, so another teacher's ids give 404 (R2-S4). Text in `en` and `ru` is covered in R1 to R3. Logs carry ids, the result and sizes only (constitution section 5); no `rejectedValue` carries the answer (R2-S8).

## Risks / Trade-offs

- [Snapshot size: a full payload copy per answer] -> One row per (student, item) only, no history; a gap-fill payload is small.
- [Removing a student or deactivating a teacher now deletes answers, which is irreversible] -> The dialogs already warn (student-enrolment); take a database backup before deploying the migration and before the first removal after release, an operational step and not a requirement.
- [A close racing a submit] -> The `FOR SHARE` lock on the `lesson_access` row; not covered by a scenario because a race is not deterministic in a test, so the code review checks the lock.
- [Result stays after an edit] -> By decision: old answers keep their result; a re-submit recomputes it (R1-S3).

## Migrations

- `V23__answers.sql`: table `answers` with the primary key, the result check, the two FKs with ON DELETE CASCADE and the indexes on (course_id, student_id) and on item_id. Renumbered at merge if `main` has taken V23 (#98 catches duplicates).
