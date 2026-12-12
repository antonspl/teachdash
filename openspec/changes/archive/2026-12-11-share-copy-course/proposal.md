# Copy a shared course as a new own course

Stacked on #390 (share-copy-lesson); the engineer rebases onto main after #390 is merged.

## Clarifications

Source: issue #374 (epic #95), the engineer's decisions and the run decisions, as given in `.agents/reports/share-copy-course/clarify.md`.

Stacked on #390 (share-copy-lesson); the engineer rebases onto main after #390 is merged.

Engineer decisions:

- E1 Issue decisions: the title comes from the copy dialog, prefilled with the original title, no automatic suffix; a title the copier already uses gives the same conflict error as creating a course (`courses` R1: 409 `TITLE_TAKEN`); all or nothing (a quota or title error leaves no partial course); assignments, students and lesson access are never copied; media copied as in #373 (bytes into new `media_files` rows owned by the copier, quota checked).
- E2 2026-12-11, engineer at the run start: "Yes, copy bytes (Recommended)" for #373 and #374.
- E3 Admin, as in #373 (the main agent's reading of "admin also should be able to read the courses"): the copy endpoint is signed-in-teacher-only, admin and student get 403; the admin read of courses is #375.
- E4 All the issue's "Decisions" bullets apply: teacher scoping at every level (course, lesson, part, item, file, link) with another teacher's access tested at each level the change touches; no student data (constitution section 8); `en` and `ru` content in the scenarios; only `content-sharing` R9-R10; the Flyway version is assigned at merge (no migration expected).

Run decisions D1-D15, each decided by the main agent on the engineer's delegation (unattended run; option easiest to undo):

- D1 Endpoint: `POST /api/teacher/share/copy-course` with `{token, title}` returns 201 with the `courses` R1 create body (the same properties as creating a course). `token` as R7/D1 of #373 (`@NotBlank @Size(max=64)`); `title` follows `courses` R1 (normalised, the same 400 codes). A new path; `/api/teacher/share/copy` and R7-R8 are unchanged. Undo: delete the endpoint.
- D2 A lesson link given to copy-course gets the uniform 404 `NOT_FOUND` of R6 (as an unknown, regenerated or disabled link or an inactive owner). Undo: accept lesson links later.
- D3 The new course takes the source course's instruction and target language as stored (the target may be null); no re-check of the languages list, no `LANGUAGE_PAIR_MISMATCH`. Undo: add the check.
- D4 The copy counts as course creation: a copier with 20 courses gets 409 `COURSE_LIMIT_REACHED` (no `errors`); a title the copier already has (case-insensitive after normalisation, as `courses` R1) gets 409 `TITLE_TAKEN` with `errors` exactly `[{field: "title", code: "TITLE_TAKEN"}]`; an invalid title gets the `courses` R1 400. Implementation: reuse the create rules of `CourseService` (limit, insert, duplicate translation) inside the copy transaction. Undo: a separate create path with its own checks.
- D5 Observable order: 429 (rate limiter filter) first; then CSRF and role 403; deactivated 401; 400; the identical 404 for the link cases; 409 `COURSE_LIMIT_REACHED`; 409 `TITLE_TAKEN`; 404 `NOT_FOUND` for a reference that is not an owner library file (D16); 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes` (the `media-files` R2 body); 404 `NOT_FOUND` for a source file whose bytes are missing; a storage write failure is 500 `INTERNAL_ERROR`. Every refusal writes nothing: no course, lesson, part, item, `item_media` or `media_files` row, no stored file. One scenario proves limit before title before quota before missing bytes. Undo: reorder the checks.
- D6 Content: the new course is owned by the copier with the requested title, `createdAt` = `updatedAt` = now; it has every source lesson in source order at positions 1..n with the same titles, every part and item in order with new ids, and the full teacher item content (payloads including answer keys and hidden scripts, as #373 D13). The response is the courses create body. Undo: strip the fields.
- D7 Media: each distinct library file of the source owner (`student_id` null) referenced by any item of the course is copied exactly once into a new `media_files` row of the copier (new id, new `storage_key`, same kind, content type, size, SHA-256), even when several lessons use it; payload media ids and `item_media` rows point to the new rows. Quota: the copier's used bytes plus the sum of the distinct source file sizes above the quota gives 409 `MEDIA_QUOTA_EXCEEDED`, checked under the copier's user-row lock before any write. Fail closed as #373 D16: an item that references a file that is not the owner's library file refuses the whole copy with 404. Answer files are never copied. Undo: copy per lesson.
- D8 Never copied: course assignments, lesson access, answers, answer files, results, students, share links (the new course and its lessons have no share link). Undo: none needed; copying more is a new decision.
- D9 The same teacher copying their own shared course is allowed (with a title they do not use yet); the bytes are copied into new rows too. Undo: special-case later.
- D10 A source course with no lessons is copied as a course with no lessons (no quota room needed).
- D11 One transaction: lock the copier's user row, resolve the link, lock the source course; after the lock re-check that the course still exists in the link and the owner is active (404; design only, no scenario). New stored files are deleted on rollback; crash leftovers are removed by `media-cleanup` R2 (unchanged). ~~A link disabled while a copy runs is an accepted race (#373 D10).~~ Superseded by D26. ~~Risk (design.md): a large course holds the source course lock while the bytes are copied, accepted as #373 D8.~~ Superseded by D27.
- D12 Rate limit: copy-course joins the shared share per-IP budget (one budget for all share paths; 429 `RATE_LIMITED` with `Retry-After` as R6). No new properties. Undo: drop the path from the limiter map.
- D13 Independence: after the copy, editing or deleting the source course, its lessons, its media or its link does not change the copy and its files, and the other way round; media cleanup of the owner never removes the copier's files.
- D14 Layout: R9 "A signed-in teacher copies a shared course as a new own course" (success with `en` and `ru` content, order and positions, full content, media copied once per distinct file, nothing of the course level copied, independence, same teacher, empty course, scoping: the copy is readable by the copier and not by the source owner or a third teacher at course, lesson, part, item and file level); R10 "A course share copy is refused as a whole, teachers only, with the shared rate limit" (link cases including a lesson link, roles and auth, 400 title and token, course limit, title taken including case-insensitive, parallel copies with one new title give one 201 and the rest 409 `TITLE_TAKEN`, quota, missing bytes, storage failure 500, order). 25 scenarios in total (D19 split the independence scenario into three and the scoping scenario into a read and a write one).
- D15 PR note: "Stacked on #390; the engineer rebases onto main after #390 is merged." Gate ranges start after `2c7da5bd`.

Fix round decisions D16-D20 (spec-critic-1), each decided by the main agent on the engineer's delegation (unattended run; option easiest to undo):

- D16 (F1) The fail-closed 404 for a reference that is not an owner library file comes before the quota 409 (the source list that the quota sum needs is built first and throws it); the 404 for missing bytes stays after the quota 409. R10 and design 2 and 4 say so, and R10-S11 has a pair case (a foreign reference plus a quota overflow gives 404). Main R8 has the same wording; that is follow-up issue #402, not changed here. Undo: reword.
- D17 (F2) R9-S4 and the scoping scenarios name the real read endpoints; R9-S8 (reads) and R9-S9 (writes) add reads and writes that use the foreign teacher's own course id with the copy's lesson, part and item ids, so each level is proven. Undo: merge the scenarios.
- D18 (F3) No MODIFIED R6 in this delta (the approved R6 text stays out of this change). At archive the sync result is diffed and main R6's shared-budget sentence and the Purpose are updated by hand to the four share paths (tasks, "Workflow follow-up"), as #373 did. Undo: add a MODIFIED R6 later.
- D19 (F4) Independence is split by concern: R9-S5 (original renamed, edited, unlinked), R9-S6 (original deleted, cleanup, student read), R9-S7 (a second copy changed or deleted). Each "unchanged" THEN compares a named snapshot taken in the GIVEN. No clock jump: the file age for the cleanup is set in the database, and Mila logs in before. No scenario reads state after the test deleted it, and none asserts "nothing written" after a valid write the test made. Undo: merge the scenarios.
- D20 (F5) D3 is kept and written into R9: the copy keeps the source languages as stored, with no languages-list re-check (the course stays editable). Undo: add the check later (a new error and scenario).

Pass-1 decisions D21-D22, each decided by the main agent on the engineer's delegation (unattended run; option easiest to undo):

- D21 R9-S5 to R9-S9 make "teacher B's copy" through the copy-course endpoint in the WHEN, not in SQL (a copy built in SQL would pass against the stub), as #373 R7-S5 did; the THEN starts with the 201 check. Undo: build the copy in SQL in pass 2's tests of a later change.
- D22 reviewer-1 F2 (low, issue): R9-S7's "P and P' still stored" stays as the scenario says, although course deletion never removes bytes; the real risk is covered by R9-S6 (cleanup) and R9-S1 (new storage keys). Undo: add a cleanup step to R9-S7 in a spec change.

Pass-2 test fixes D23-D24, each decided by the orchestrator on the engineer's delegation (unattended run; the engineer allowed minimal fixes to approved tests; the tests gate is re-approved by hand):
- D23 R9-S1 and R9-S2 compared the copy's item versions with the source fixtures (versions 3 and 2), while the scenarios say the copy is at version 1; `assertCopiedLessons` now expects the original's shape with every item at version 1, so the reset to 1 is still proven. Option rejected: set the fixtures to version 1 (would no longer prove the reset). Undo: revert commit 8f660be0's helper change.
- D24 R10-S1 made the valid C1 copy before asserting that teacher B still has two courses (the scenario's order is: refusals, nothing written, then the valid copy); the valid copy now runs after that assertion, as #373 R8-S1 was fixed. Undo: revert the line move.
- D25 R9-S1 and R9-S2 put the text item of the first part at position 11, after the image at position 2, while the scenarios list the text item first and the assertions read the image as the second item; the text item is now at position 1 (592a5ad0). Option rejected: read the image at index 0 (diverges from the scenario order). Undo: revert 592a5ad0.

Fix round decisions D26-D29 (final review; the engineer: "decisions must be changed"):

- D26 A link disabled or regenerated while a copy waits or runs is no longer an accepted race. After the source course lock is taken (link create, disable and regenerate take the same course lock), the copy resolves the token again; if the link is gone, or now points to another target (other course, other lesson, other kind), the copy is refused with the uniform invalid-link 404 and writes nothing. It applies to the lesson copy (R7/R8, `ShareCopyService.copy`) and the course copy (R9/R10, `ShareCopyService.copyCourse`). Supersedes D11's "A link disabled while a copy runs is an accepted race (#373 D10)" and `share-copy-lesson` D10 (the archived lesson change is not edited). Scenarios R8-S18, R10-S14.
- D27 The owner's course (and lesson) row locks and the copier's user-row lock are not held while file bytes are streamed. In the same transaction, before any row lock is taken and only after the checks that need no lock pass (the list of D29), the bytes of the source files are copied to new storage keys (pre-copy). Then the locks are taken in the documented order and every check runs again in the documented order (R8-S13 and R10-S12 orders unchanged). Under the locks the source file list is read again: a pre-copied file (same source id, storage key and size) is reused and only its row is inserted; a source file that was not pre-copied (new since, or its pre-copy found missing or size-mismatched source bytes) is copied under the locks as before (missing bytes: 404, size mismatch: refusal); pre-copied keys no longer needed are deleted; on rollback every new key is deleted; crash leftovers stay with `media-cleanup` R2. A pre-copy failure never decides the response by itself: only a storage write (put) failure during the pre-copy is kept, not retried, and raised (500, rollback) when the copy reaches that file after all checks under the locks passed, as a write failure under the locks would (keeps R8-S9 and R10-S10); a read failure of a source file in the pre-copy (the storage open or the read of the source bytes fails) is not kept: the file is only not pre-copied and is streamed again under the locks, where a read failure still fails the copy as before (R8-S24, R10-S20). The transaction still stays open while bytes are streamed (accepted, as before), but no row lock is held during the pre-copy. Supersedes the D8 lock-window risk of `share-copy-lesson` and the course D11 risk about holding the source course lock while bytes stream, for both copy paths. Refined by D28 (the pre-check never throws and never goes through a rollback-only proxy) and D29 (when the pre-copy runs). Scenarios R8-S19, R10-S15; R8-S20, R10-S16 (the owner removes the item of a pre-copied file or adds an item with a new file while the pre-copy runs); R8-S21, R10-S17 (D28); R8-S22, R8-S23, R10-S18, R10-S19 (D29).
- D28 The pre-check never goes through a transactional proxy that can mark the transaction rollback-only (the `MANDATORY` `MediaCopier.sourceFiles` and `sourceFilesOfCourse` proxies set rollback-only when an `ApiException` passes through them, even if it is caught, so a copy whose checks under the locks all pass could end in a 500 `UnexpectedRollbackException` with nothing saved), and it never throws to decide anything: it returns a result, the pre-copy or none. Any failure in it (a reference to a file that is not the owner's library file, an unknown id, an unreadable item, missing storage bytes, a storage error) only means "no pre-copy" for the affected files; the response is decided under the locks as before (R8-S13, R10-S12). Only a storage write failure stays as D27 says (kept, raised only when the copy reaches that file after all checks under the locks passed); a read failure of a source file in the pre-copy is not kept and not raised, the file is streamed again under the locks (D27). Scenarios R8-S24, R10-S20 (the first open of a source file's bytes, or its stream in the middle, fails once during the pre-copy; the copy is 201 and complete). Scenarios R8-S21, R10-S17 (an item of the source refers to a file that is not the owner's library file, or to an unknown id; while the copy waits for the owner's course lock, the owner fixes the item inside the transaction that holds the lock and commits; the copy is 201 and complete).
- D29 The pre-copy runs only when every check that can run without locks passes: caller active, link valid, owner active, and for the lesson copy the target course own, the lesson limit and the same language pair, for the course copy the course limit and the title free, and the quota roughly fits. It also runs for at most one copy of a copier at a time: it runs only if a non-blocking transaction-scoped advisory lock keyed on the copier (`pg_try_advisory_xact_lock`) is acquired; otherwise the copy skips the pre-copy and streams under the locks as before D27. The checks under the locks still decide every response in the documented order (R8-S13, R10-S12 unchanged); a pre-copy that was skipped or rejected only costs time. A copy refused by the lesson limit or the language pair (R8) or by the course limit or the title (R10) writes no stored bytes at any time, and parallel copies of one teacher cannot copy bytes several times the quota at once. Scenarios R8-S22, R10-S18 (a refused copy: the storage sees no put at any time); R8-S23, R10-S19 (while a copy of teacher B is blocked in its pre-copy a second copy by B does not pre-copy; both end 201 and B's stored bytes are exactly the two copies' files).

Scenario rules recorded with D14: a scenario never reads state after its own deletion and never asserts "nothing written" after a valid write the scenario made itself (the counts are asserted before that write, as #373 D20); every "nothing written" names what is counted.

## Research

Two angles, agreed by the main agent under the delegation; the evidence is in design.md "Context" and "Decisions".

- **Course creation contract (researcher-1).** `POST /api/teacher/courses` normalises and validates the title (1-200 characters, a letter or digit), returns 409 `TITLE_TAKEN` from the unique index on `(teacher_id, lower(title))`, 409 `COURSE_LIMIT_REACHED` at 20 courses under the user-row lock, and checks the languages list; assignments, lesson access, answers, answer files and share links are the course-level rows a copy must not carry.
- **Reuse of #373 (researcher-2).** `MediaCopier.copy` takes a list of files, so a course-level distinct list copies a file used in several lessons once; `LessonCopier` appends at the end, so the course copy needs lesson positions 1..n; `CourseService.create` holds the limit and title rules to reuse inside the transaction; `RateLimitFilter` matches exact paths, so the new path is one map entry.

## Why

A teacher who gets a course share link (#370) and previews it (#371) should be able to take the whole course as a new course of their own, not lesson by lesson (#373). Constitution section 8 allows the copy and requires it to be independent and owned by the copier.

## What Changes

- A signed-in teacher with a valid course link copies the shared course, with all lessons, parts and items, as a new course with a title they choose (`content-sharing` R9).
- The media bytes are copied once per distinct file into new files owned by the copier and counted against their quota; the copy is all or nothing (R9).
- Every refusal is one whole refusal that writes nothing, with the uniform 404 for link problems, the course limit and title rules of `courses` R1, the roles allowed and the shared rate limit (R10).
- No Flyway migration, no frontend, no new dependency.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `content-sharing`: adds R9 (copy a shared course) and R10 (refusals, roles, rate limit). No change to `courses`, `content-copy` or `media-files`.

## Impact

- Backend: a course copy method and endpoint in `com.teachdash.sharelinks` next to the lesson copy; a course-level source file list for the `MediaCopier` of #373; a course-copy variant in the lesson copier; a create-within method in `CourseService`; a `RateLimitFilter` map entry.
- Specs referenced, not changed: courses R1, content-copy R1-R2, media-files R2 and R3, media-cleanup R1-R2, content-sharing R3-R8, api-errors, accounts R14.

## Out of scope

- Copying a lesson (R7-R8), any frontend or copy dialog, the admin read of courses (#375), accepting a lesson link on the course copy.
- Sharing one stored file between several rows; link expiry; a Flyway migration.
