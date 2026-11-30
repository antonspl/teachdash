# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step: `ImagePayload`, `ImageStudentView` and `ImageItemType` (code `image`; `studentView` returns a placeholder marked STUB; the `mediaIds` hook on `ItemType` returns empty), the migration V22 `item_media` table, the public media lookup returning nothing (STUB), and the student read rule in `MediaController` denying every student (not needed: `MediaController` already denies every student, so no code was added); verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description
- [x] 1.2 Add the test helper `items/support/ImagePayloads` (payload builders, the 1000-character caption and 300-character alt, uploaded image and audio helpers using the media upload)
- [x] 1.3 Write tests for item-image R1-S1 to R1-S6 and R1-S8 in `items/api/ImageItemTest` (helpers of `ItemApiTest`, as in `VideoItemTest`), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; R1-S6 touches the database directly; verify each fails at its THEN step
- [x] 1.4 Write tests for item-image R1-S7 in `items/domain/image/ImageItemTypeTest` (unit level; the application JSON mapper for R1-S7); verify each fails at its THEN step
- [x] 1.5 Write tests for item-image R2-S1 to R2-S6 in `items/api/ImagePayloadTest` (as `VideoPayloadTest`); verify each fails at its THEN step
- [x] 1.6 Write tests for media-files R3-S7, R3-S13 and R3-S14 next to the existing media read tests (the other R3 tests stay unchanged), and extend the student-content R3-S4 test to the 15th type `image`; verify each fails at its THEN step
- [x] 1.7 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test whose behaviour is missing fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 Migration V22: `item_media` with the keys, the cascade, `ON DELETE RESTRICT` on `media_id` and the index on `media_id` (design D4); verify R1-S6 pass
- [x] 3.2 Public media lookup (own teacher, kind image) in the media package; `ItemType.mediaIds` default hook; `ImagePayload` with its constraints, `ImageItemType` and `ImageStudentView` (design D1, D2, D5); verify R2-S1, R2-S2, R2-S4 to R2-S6 and R1-S7 pass
- [x] 3.3 `ItemService.create` and `edit`: check each referenced id, write and replace the `item_media` rows in the same transaction, one error response for unknown, foreign and audio files (design D3); verify R1-S1 to R1-S5, R1-S8 and R2-S3 pass and the existing item tests stay green
- [x] 3.4 Student read rule in `MediaController` and the media service: owner or student of an open lesson that uses the file, the file also belonging to the course's teacher, access check before every precondition (design D6); verify R3-S7, R3-S13, R3-S14 and student-content R3-S4 pass and the other media-files R3 tests are unchanged and green
- [x] 3.5 Check that no caption, alt or file id is logged (constitution section 5; a review task), that no `rejectedValue` carries them, and that every query is scoped by teacher or by `lesson_access` (the existing missing-bytes log of the media file id is accepted: an id is not user content)
- [x] 3.6 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `item-image` main spec; the MODIFIED `media-files` R3 (renamed) replaces the main one, and update the `media-files` Purpose line to mention students entitled through an open lesson.
- This PR is stacked on #269 (`student-lesson-view`) and must merge after it; renumber the migration if needed.
- Mark the PR ready for the final review by a code owner other than the engineer.
