# Design

## Context

See proposal.md. The student already reads an open lesson (`student-content` R3, R4); item types are plug-ins of `ItemType`; `items.version` rises with each edit; `lesson_access` and `course_assignments` carry the cascades that student removal and teacher deactivation already use (`AssignmentEnding`: the `teacher_students` rows go, and `course_assignments` and `lesson_access` follow). This change adds the answer table, the submit endpoint and the first check.

## Goals

- Store one answer per student and item with the result and a snapshot of the item, and delete it with the data it depends on, through the existing cascades: student-enrolment R4 and R7 (student removal, teacher deactivation), lesson-access (lesson and assignment data), course-assignment (unassign). No MODIFIED delta; the Purpose line of the `answers` main spec, written at archive, notes this.
- A submit endpoint with one uniform 404 and no accepted answers in the response.
- An answer hook on `ItemType` with gap-fill as the first implementation. What is not in this change is in the proposal's Out of scope.

## Decisions

**D1. Table.** `answers(student_id uuid, item_id uuid, course_id uuid, item_type text, result text, answer jsonb, item_version bigint, item_snapshot jsonb, submitted_at timestamptz)`, primary key (student_id, item_id), `result` check in (`correct`, `wrong`, `unchecked`), FK (course_id, student_id) to `course_assignments` ON DELETE CASCADE and FK item_id to `items` ON DELETE CASCADE, so every deletion rule of R1 is a cascade and no cleanup code is written. An index on (course_id, student_id) serves the FK; the primary key serves the item side by (student_id, item_id), and an index on `item_id` is added for the item cascade.

**D2. Snapshot.** `item_snapshot` is the item's type, title and payload as stored at submit time and `item_version` is `items.version` read in the same transaction. An edit changes neither the row nor the result. The snapshot holds the accepted answers, so it is never returned to the student (R2-S1) and never logged.

**D3. Answer hook.** `ItemType` gets an optional hook: `validateAnswer(payload, json, context)` parses and validates the raw JSON body against the stored payload, with a context (student id, course id), and returns the answer value to store; the service stores what the type returns; `check(payload, answer, context)` returns the result and may return `unchecked` (a type checked by the teacher). The types report errors unsorted; the service sorts them by field with list indexes as numbers, then code (api-errors R1, modified here). The resubmit rule after a teacher verdict is left to #232 and #237. The default is "not answerable". `GapFillItemType` implements it. A type without it gives the same 404 as an unknown item, so a student cannot tell a theory item from a missing one. The response is built from the result and the stored time only.

**D4. Submit.** One transaction: find the open lesson as `StudentContentRepository.findOpenLesson` does, with `FOR SHARE` on the `lesson_access` row so a concurrent close (a delete or update of that row) waits for the submit: no answer is written after the close commits, answers submitted before stay; find the item in that lesson, reading the item row `FOR KEY SHARE` so a concurrent item or part delete cannot turn into a 500 (a race, so no scenario; the code review checks it); refuse a body over 64 KiB with 413 `FILE_TOO_LARGE` before this lookup; check the type is answerable; read the body as a String (any content type, ignored) and parse it as JSON only now, then let the type's hook validate it (broken JSON is 400 `MALFORMED_REQUEST` as in api-errors R1-S8, where `ApiExceptionHandler` maps an unreadable body); all errors are reported together, sorted by field with list indexes as numbers; trailing tokens after the JSON value are broken JSON; check; upsert the row (`insert ... on conflict (student_id, item_id) do update`). The service writes a row only for an item of a lesson of `course_id` open to the student; no trigger enforces it, and a direct insert tests the FKs, the key and the check constraint only (R1-S10, R2-S4). Lookup comes before validation, so an unknown or non-answerable item never reveals the body rules. Role checks are `SecurityConfig` (`/api/student/**` is `hasRole("STUDENT")`, so a teacher or admin gets 403 and a visitor 401 before the lookup).

**D4a. Body cap.** `FormContentFilter` is disabled app-wide (`spring.mvc.formcontent.filter.enabled=false`), so a form-urlencoded body is not read by the framework before the controller and stays under the 64 KiB cap. Multipart parts are resolved lazily (`spring.servlet.multipart.resolve-lazily=true`), so a multipart body to this endpoint is not parsed either. R2-S13 has form-urlencoded and multipart cases.

**D5. Validation.** The body is `{"answer": [string]}`; an empty body and JSON `null` are `REQUIRED` at `answer`. Count (`answer`, `TOO_SHORT` or `TOO_LONG` against the number of gaps in the stored payload), each entry non-null, a string, no NUL or lone surrogate (`INVALID_FORMAT`), at most 200 UTF-16 code units (`answer[i]`, as the gap-fill 100 rule counts). A blank string is accepted. The 200 limit is above the 100 characters of an accepted answer, so a longer string is wrong anyway; the limit only bounds the stored size.

**D6. Check.** Gaps are the `gap` segments of the stored payload in order; gap `i` is correct iff `answer[i]` is `String.equals` to one of its accepted answers. No trim, case folding or Unicode normalisation (#127 adds the per-language rules). Cyrillic is covered in R3-S4, including "ёлка" and "елка" as different strings.

**D7. Teacher scoping, languages, logging.** The endpoint is student-only and every lookup starts from the student's own assignment, so another teacher's ids give 404 (R2-S4). Text in `en` and `ru` is covered in R1 to R3. Logs carry ids, the result and sizes only (constitution section 5); no `rejectedValue` carries the answer (R2-S8).

## Risks / Trade-offs

- [Snapshot size: a full payload copy per answer] -> One row per (student, item) only, no history; a gap-fill payload is small.
- [Removing a student or deactivating a teacher now deletes answers, which is irreversible] -> The dialogs already warn (student-enrolment); take a database backup before deploying the migration and before the first removal after release, an operational step and not a requirement.
- [A close racing a submit] -> The `FOR SHARE` lock on the `lesson_access` row guarantees that no answer is written after the close commits; answers submitted before a close stay. R2-S12 proves it with test-held database transactions and a `pg_locks` wait query; there is no production test hook.
- [A snapshot may hold media ids of files deleted later] -> Not handled here; reading answers is #129.
- [Result stays after an edit] -> By decision: old answers keep their result; a re-submit recomputes it (R1-S3).

## Migrations

- `V23__answers.sql`: table `answers` with the primary key, the result check, the `item_type` column, the two FKs with ON DELETE CASCADE and the indexes on (course_id, student_id) and on item_id. Renumbered at merge if `main` has taken V23 (#98 catches duplicates).
