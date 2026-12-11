# Proposal

## Clarifications

Issue #372. The engineer's decisions, written in the issue:

1. Scope: a teacher copies one own lesson into one own course with the same language pair (constitution section 9), the same course included. A course with no target language matches only a course with the same instruction language and no target.
2. Deep copy: the lesson, its parts and items in order; the copy goes to the end of the target course.
3. Media of the copied items is reused (the same `media_files` rows, same teacher), as epic #55 decided.
4. The copy is independent: later edits or deletes of the original do not change the copy, and the other way round.
5. Nothing student-related is copied (lesson access, answers, assignments).
6. The deep-copy code is a separate first step; #373 reuses it for copies between teachers.
7. The copied lesson title is the original title (lesson titles are not unique, lessons R1-S7).
8. Teacher scoping at every level the change touches; tests of another teacher's access at each level (target course, source lesson).
9. Scenarios cover `en` and `ru` content.
10. No migration is expected; if one turns out to be needed, the Flyway version is assigned at merge.
11. Requirement IDs: only the reserved range `content-copy` R1-R2.

Decisions D1-D12 below were each decided by the main agent on the engineer's delegation (unattended run; the engineer's words: "сделай всё сам #370, #371, #372"); the option easiest to undo, none is a stop-list item. Full log: `.agents/reports/content-copy-own/clarify.md`.

12. (D1) Endpoint: `POST /api/teacher/courses/{targetCourseId}/lessons/copy` with `{"sourceLessonId": uuid}`, 201 with the same `LessonResponse` as lesson create. Alternative: `/courses/{src}/lessons/{id}/copy` with `{targetCourseId}`. Reason: the target course is what is locked and limited, same family as create. Undo: one controller mapping.
13. (D2) A language pair mismatch gives 409 with the new code `LANGUAGE_PAIR_MISMATCH`. Alternative: 400. Reason: valid input in a conflicting state, like the other 409 domain codes. Undo: change one code and status.
14. (D3) A foreign or unknown `sourceLessonId` gives 404 `NOT_FOUND` (no reveal); a missing one gives 400 `REQUIRED`, a malformed or non-canonical (uppercase, hyphenless) one 400 `INVALID_FORMAT` (body field `@NotBlank @CanonicalUuid String`, as `ImagePayload.mediaId`, api-errors R1). A foreign, unknown or malformed target course gives 404.
15. (D4) Check order: CSRF and role (403), deactivated (401), malformed course id (404), input (400), foreign or unknown target course (404), foreign or unknown source lesson (404), language pair (409), lesson limit (409 `LESSON_LIMIT_REACHED`).
16. (D5) Copied content: the title is kept; parts and items keep their order (positions 1..n), item type, title (null stays null) and payload as stored (no re-validation); part titles kept; item version 1; new ids; `created_at` and `updated_at` are now; the lesson is appended at the end. Each copied item gets its own `item_media` rows for the same media files, which keeps the media alive after the original is deleted and keeps the student media read working. No `lesson_access`, answers, assignments or share-link rows.
17. (D6) Reuse for #373: a `LessonCopier` service takes an already authorised source lesson with its teacher and a target course with its teacher; media files are reused. #373 extends the signature with media remapping and the payload rewrite (see D9 below). Access checks stay in the caller. Undo: one class.
18. (D7) Locks: user row, then the courses involved in a fixed order (by id; one lock when source and target course are the same), then the source lesson; all in one transaction.
19. (D8) Requirements: `content-copy` R1 (copy an own lesson) and R2 (refusals and checks). `en` and `ru` content in scenarios.
20. (D9) The spec-critic's F6 is decided as: no `MediaMapping` hook (it would be an identity-only interface that #373 cannot use as is). `LessonCopier` keeps the boundary: an authorised source lesson, the source teacher, the target course, the target teacher; media is reused. #373 extends the signature with media remapping and payload rewriting. Alternative: keep the hook. Undo: #373 adds what it needs. Decided by the main agent on the engineer's delegation.
21. (D10, tests phase) R2-S7 test: every refusal (403, 401, 403 without CSRF) passes against the 501 stub because the security filters answer first, so its THEN ends with the same copy by teacher A with the token returning 201. Alternative: leave R2-S7 green in pass 1. Reason: §2 needs every test red, and the step is not weaker than the scenario (pass-1 reviewer F3). Undo: drop the closing step.
22. (D11, tests phase) R1-S5 test runs its two cases on two copies of one original, the copy-side edits and delete first, then the original's rename and delete, since deleting the original ends the first case. Alternative: two originals. Reason: the cases stay independent (pass-1 reviewer F3). Undo: reorder the test.
23. (D12, tests phase) The pass-1 copy stub takes the body as `@RequestBody(required = false) String` without `@Valid`, so the R2-S2 input tests are red; pass 2 restores `@Valid @RequestBody CopyLessonRequest`. Undo: none needed, the stub is replaced in pass 2.
24. (D13, code phase) An approved test was changed under constitution §2, with the engineer's approval. The R1-S4 test (`CopyLessonIndependenceTest.mediaIsReusedAndKeptAfterTheOriginalIsDeleted`) read the copy's `item_media` count and the stored bytes of M only after it had deleted the copy and cleanup had removed M, so it could not pass. Both values are now taken before the deletions, next to `linksBeforeDeletion`, and asserted on; nothing else in the test changed, and the tests gate is requested again. Alternatives: delete the assertions (loses R1-S4 coverage) or leave the test red (blocks the code gate). Reason: the scenario asks for these values before the deletion. Undo: revert the one test commit. Engineer's answer to "May the run change this approved test (R1-S4, CopyLessonIndependenceTest.mediaIsReusedAndKeptAfterTheOriginalIsDeleted) so that it takes both values before the deletions and asserts on them, with nothing else changed?": "Yes, change the test (Recommended)".
25. (D14, code phase) Code-gate review findings (`.agents/reports/content-copy-own/code-gate-reviewer-1.md`), decided by the main agent on the engineer's delegation (unattended run). F2 (low): `LessonRepository.sameLanguagePair` read both courses with no `teacher_id` filter (§8). Options: fix here, or leave it for #373. Choice: fixed here; each course is scoped by its own teacher (two teacher parameters; `copyOwn` passes the same teacher), so #373 can reuse it. Reason: review follow-ups are fixed in the PR. Undo: revert the one fix commit. F3 (low): the R1-S6 test does not prove that answer media is not copied, because no answer media exists in its GIVEN. The test is approved (§2), so it went to issue #388. Undo: close #388.

Open: none.

## Research angles

Agreed by the orchestrator on the engineer's delegation:

1. Backend data model and existing behaviour (lesson, part, item and `item_media` storage, ordering, media cleanup, teacher scoping, title uniqueness, language pair, student rows, endpoint and error conventions). Conclusion: items hold a jsonb payload and a version; `item_media` rows are derived from the payload and media cleanup deletes a file only with no `item_media` and no `answer_media` rows, so the copy must write its own `item_media` rows; positions are appended under the course lock; no compare of language pairs and no error code for a mismatch exist yet; titles are not unique; limits are 100 lessons per course, 20 parts per lesson, 50 items per part.
2. Reuse for #373 and API shape. Conclusion: a `LessonCopier` domain service over an already authorised source lesson; the endpoint on the target course; share links (#370, not on main) have no column on content tables, so a new lesson id has no link row and no migration is needed.

## Why

A teacher who builds a course has to retype a lesson they want in another course or want to vary in the same course. A deep copy removes that work. The deep-copy code is built here so #373 can reuse it for copies between teachers.

## What Changes

- New endpoint `POST /api/teacher/courses/{courseId}/lessons/copy`.
- New `LessonCopier` service in the `lessons` feature that deep-copies a lesson, its parts, items and `item_media` rows.
- New error code `LANGUAGE_PAIR_MISMATCH` (409).

## Capabilities

### New Capabilities
- `content-copy`: copy of an own lesson into an own course (R1 the copy, R2 refusals and checks).

### Modified Capabilities
None. `api-errors` does not list domain codes centrally, so `LANGUAGE_PAIR_MISMATCH` stays in `content-copy`.

## Impact

Backend only: `lessons` feature (controller mapping, request record, `LessonCopier`, lesson repository query) and the copy queries in the `parts` and `items` repositories. No migration. No frontend.

## Out of scope

- Copies between teachers and share links (#373, #370); the copy creates no share-link rows.
- Copying a whole course.
- A UI for the copy.
- Rewriting media ids when media is not shared (#373).
- Copying students' data: lesson access, answers, assignments.
