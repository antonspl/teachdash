# Copy a shared lesson into an own course

## Clarifications

Source: issue #373 (epic #95), the engineer's decisions and the run decisions, as given in `.agents/reports/share-copy-lesson/clarify.md`.

Engineer decisions (2026-12-11):

- E1 Issue decision: the media bytes are copied into new `media_files` rows owned by the copying teacher (not shared stored files), so `storage_key` stays unique and `media-cleanup` works unchanged. The copied bytes count against the copier's quota (`media-files` R2); over the quota the whole copy is refused with no partial result.
- E2 Confirmed at the run start: "Yes, copy bytes" - new rows and stored bytes owned by the copier, quota checked, all or nothing.
- E3 The engineer's answer on link access: "admin also should be able to read the courses". The reading, decided by the main agent on the engineer's delegation: the copy endpoint stays signed-in-teacher-only, admin and student get 403 as in `content-sharing` R1-R6 (an admin has no own course to copy into); the admin read of any teacher's courses is issue #375 (admin-content-read), a separate change.
- E4 Every bullet under "Decisions" in issue #373 applies: teacher scoping at every level (course, lesson, part, item, file, link) with another teacher's access tested at each level the change touches; no student data (answers, results, lesson access, assignments) through a share link (constitution section 8); `en` and `ru` content in the scenarios; only the reserved range `content-sharing` R7-R8; the Flyway version is assigned at merge (this change adds no migration).

Decisions D1-D23, decided by the main agent on the engineer's delegation (unattended run; option easiest to undo):

- D1 Endpoint: `POST /api/teacher/share/copy` with `{token, lessonId, targetCourseId}` returns 201 `LessonResponse` (the same shape as the #372 copy). `token` is `@NotBlank @Size(max=64)`, `lessonId` and `targetCourseId` are not null UUIDs. `lessonId` is required for both link kinds: a course link needs a lesson of the linked course, a lesson link needs the linked lesson (the preview rule). A new path only; the #372 endpoint and the `content-copy` spec are unchanged. Undo: delete the endpoint. Rejected: a token on the #372 endpoint (changes a specified contract); an optional `lessonId` (relaxing later is compatible, tightening is not).
- D2 Errors: auth as R6 (anonymous 401 `UNAUTHENTICATED`, student and admin 403 `FORBIDDEN`, missing CSRF 403 `CSRF_INVALID`); 400 `VALIDATION_FAILED` for a bad body; the uniform 404 `NOT_FOUND` of R6 for an unknown, regenerated or disabled link, an inactive owner, or a lesson not in the link; 404 `NOT_FOUND` for a target course that is missing or not own (as `content-copy` R2); 409 `LANGUAGE_PAIR_MISMATCH`; 409 `LESSON_LIMIT_REACHED`; 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes` (the `media-files` R2 body). Every refusal writes nothing (no lesson, part, item, `item_media` or `media_files` row, no stored file).
- D3 Rate limit: the copy path joins the share-preview per-IP limiter (one budget for the three share paths; 429 `RATE_LIMITED` with `Retry-After` as R6). No new properties. Undo: drop the path from the limiter map.
- D4 Roles: teacher only; admin and student 403 (E3).
- D5 Same teacher (the copier owns the shared lesson): allowed; the share copy follows one rule and copies the bytes into new rows too (quota counted). Undo: special-case later.
- D6 Media copy: each distinct library file (`student_id` null, `teacher_id` = the source owner) linked through `item_media` of the source lesson's items is copied once into a new `media_files` row of the copier (new id, new `storage_key`, same kind, content type, size and SHA-256, `created_at` now, `student_id` null); the item payload media ids and the `item_media` rows of the copy point to the new rows. Size limits per kind are not checked again. Answer files are never copied.
- D7 Quota: under the copier's user-row lock, before any write: `usedBytes(copier)` plus the sum of the distinct source file sizes above the quota gives 409 `MEDIA_QUOTA_EXCEEDED` and nothing is written. A lesson with no media needs no quota room.
- D8 All or nothing: one transaction under the copier's user-row lock (lock order: copier user row, both courses in id order, source lesson), bytes streamed inside it; on rollback the new stored files are deleted; leftovers after a crash or a failed commit are removed by `media-cleanup` R2 (unchanged).
- D9 A source file whose stored bytes are missing refuses the whole copy with 404 `NOT_FOUND` (as the media read, `MediaService.requireBytes`); nothing is written.
- D10 The link is resolved inside the copy transaction; a link disabled or regenerated while a copy is running is an accepted race (the copy that started with a valid link completes). Later copies are refused.
- D11 Independence: after the copy, editing or deleting the original lesson, its media or the link does not change the copy and its files, and the other way round; the copy is readable by the copier (and their students as usual), and `media-cleanup` of the owner never removes the copier's files.
- D12 Layout: `content-sharing` R7 "A signed-in teacher copies a shared lesson into an own course" (success, media bytes copied, independence, en and ru content, same teacher), R8 "A share copy is refused as a whole" (link, lesson not in the link, target, language pair, lesson limit, quota, missing bytes, roles, rate limit, scoping at each level). No migration expected.
- D13 The copy carries the full teacher item content (payloads including answer keys and hidden scripts), not the student projection of the preview: a copy without them would not be a working lesson, and the issue (reuse of the #372 deep copy) implies it. Only through a valid link, teachers only. Undo: strip the fields.
- D14 Check order: auth, 400, then the identical 404 for the link, the lesson in the link and the target course, then language pair 409, lesson limit 409, the 404 for a reference to a file that is not an owner library file (`R8-S15` proves it before the quota), quota 409, then the 404 for missing bytes found before any write (`R8-S13` proves the quota before this 404). No observable order exists between the 404 cases. The rate limiter (429) runs first, as a filter.
- D15 A storage write failure during the copy is 500 `INTERNAL_ERROR` (the existing 500 convention) and leaves nothing: no row, no new stored file (`R8-S9`).
- D16 Fail closed: if any media id referenced by an item of the source lesson (a payload media ref or an `item_media` row) is not a library file of the source owner (`student_id` null, `teacher_id` the owner), the whole copy is refused with 404 `NOT_FOUND` and nothing is written; the copy never holds a payload id or an `item_media` row of a file it did not copy (`R8-S14`). Undo: skip such references later.
- D17 After the locks the copy re-checks that the source lesson still exists in the linked scope and its owner is active (as `copyOwn` re-checks the lesson); otherwise 404 `NOT_FOUND`, nothing written. Design only, no scenario (the race cannot be tested without sleeps).
- D18 The order sentence of R8 states only observable steps: 429 first, then auth, 400, the 404 cases, language pair, lesson limit, non-library 404, quota, missing bytes; `R8-S13` proves pair before limit, limit before quota and quota before the missing-bytes 404, `R8-S15` the non-library 404 before the quota.
- D19 (tests phase, decided by the main agent on the engineer's delegation) `R7-S5` regenerates then disables the link before the lesson is deleted: the link is deleted with the lesson, so the earlier order exercised no link change (reviewer-1 F1). Undo: restore the old WHEN order.
- D20 (code phase, engineer decision via the main agent) The approved test `R8-S1` made the valid C1 copy before asserting that the target course gained no lesson, so the correct copy made the count 1. The engineer chose to move that copy to just after the count assertion, nothing else changed (commit 2694e471); the tests gate is re-requested and re-approved by the engineer. Undo: move the line back.
- D21 (final review, #402; decided by the main agent on the engineer's delegation, the engineer asked for the fix in this PR) The R8 order sentence is: ..., 409 `LANGUAGE_PAIR_MISMATCH`, 409 `LESSON_LIMIT_REACHED`, 404 for a reference to a file that is not an owner library file, 409 `MEDIA_QUOTA_EXCEEDED`, then 404 for a source file with missing bytes. The code (`ShareCopyService.copy`) is unchanged; the spec was wrong. New scenario `R8-S15` proves the non-library 404 before the quota 409. Undo: restore the old sentence and drop `R8-S15` and its test.
- D22 (final review, found by the #374 run; decided by the main agent on the engineer's delegation, fixed in this PR) (1) `ShareCopyService.copy` writes one info log line per lesson copy (copier, source lesson, target course, new lesson, file count, bytes), the same form as the course copy log of #374. (2) The `openspec/specs/content-sharing/spec.md` sync missed two hand edits: the Purpose now names previewing a shared course or lesson and copying a shared lesson, and R6 says the two previews and the lesson copy share one per-IP budget (the course copy joins it in #374). No scenario or approved test changes. Undo: drop the log line and restore the two spec sentences.
- D23 (final review; engineer decision, the engineer's own commit 55f38918 included in this PR) The copy refuses an unreadable item (corrupt payload, unknown type) with the uniform 404 (fails closed, like D16) and a size-mismatched source file with 404 like missing bytes (D9), rolled back. The media-copy delete-failure log names the new and source file ids, not storage keys. Scenarios R8-S16 and R8-S17 and their tests are new; no approved test changed. Undo: revert 55f38918, 80b8dc72, e5bc0d5b and the R8-S16/R8-S17 scenario text of 629325fc and drop R8-S16, R8-S17 and the R8 sentence.

## Research

Two angles, agreed by the main agent under the delegation; the evidence is in design.md "Context" and "Decisions".

- **Copy reuse and endpoint (researcher-1).** `LessonCopier.copy` already takes a source and a target teacher id; `LessonService.copyOwn` fixes the check and lock order; `ShareLinkService.findByToken` and the preview rules give the link resolution and the uniform 404; `RateLimitFilter` matches exact paths.
- **Media bytes, quota, all-or-nothing (researcher-2).** `media_files.storage_key` is unique, `item_media.media_id` is `on delete restrict`, payloads hold bare media ids, `FileStorage` has no server-side copy, the quota check runs under the user-row lock.

## Why

A teacher who gets a share link (#370) and previews it (#371) should be able to take the lesson into their own course and work with it. Constitution section 8 allows this ("may copy it") and requires the copy to be independent and owned by the copier. The #372 deep copy only works inside one teacher's data; media must be copied for the copy to survive the owner's edits.

## What Changes

- A signed-in teacher with a valid link copies the shared lesson (a lesson link, or one lesson of a course link) into an own course with the same language pair (`content-sharing` R7).
- The media bytes are copied into new files owned by the copier and counted against their quota; the copy is all or nothing (R7).
- Every refusal is one whole refusal that writes nothing, with the uniform 404 for link problems, the roles allowed and a shared rate limit (R8).
- No Flyway migration, no frontend, no new dependency.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `content-sharing`: adds R7 (copy a shared lesson) and R8 (refusals, roles, rate limit). No change to `content-copy` or `media-files`.

## Impact

- Backend: a copy controller and service in `com.teachdash.sharelinks`; a media-copying step next to `LessonCopier` (new rows and stored bytes, payload rewrite); a `RateLimitFilter` map entry; a quota read for the copier in `com.teachdash.media`.
- Specs referenced, not changed: content-copy R1-R2, media-files R2 and R3, media-cleanup R1-R2, content-sharing R3-R6, api-errors, accounts R14.

## Out of scope

- Copying a whole course, any frontend or share page, the admin read of courses (#375).
- Sharing one stored file between several rows; a server-side copy in the storage layer; link expiry; a Flyway migration.
