# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step: `AudioPayload`, `AudioStudentView` and `AudioItemType` (code `audio`; `studentView` returns a placeholder marked STUB); the default `ItemType.mediaKind()` and the kind parameter of the media lookup are not needed: no test calls them, pass 2 adds them; verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description. No migration
- [x] 1.2 Add the test helper `items/support/AudioPayloads` (payload builders, the 20000-character script, an uploaded MP3 and M4A helper using the media upload)
- [x] 1.3 Write tests for item-audio R1-S1 to R1-S6 and R1-S8 in `items/api/AudioItemTest` (helpers of `ItemApiTest`, as in `ImageItemTest`), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.4 Write tests for item-audio R1-S7 in `items/domain/audio/AudioItemTypeTest` (unit level; the application JSON mapper); verify each fails at its THEN step
- [x] 1.5 Write tests for item-audio R2-S1 to R2-S6 in `items/api/AudioPayloadTest` (as `ImagePayloadTest`); verify each fails at its THEN step
- [x] 1.6 Extend the student-content R3-S4 test to the 16th type `audio`; verify it fails at its THEN step
- [x] 1.7 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test whose behaviour is missing fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Generalise the media lookup to a kind, add `ItemType.mediaKind()` (image: "image") and rename `ItemService.requireOwnImages` to a kind-aware check, kind from the registry in create and from the locked item's type in edit (design D3); verify the item-image tests stay green
- [ ] 3.2 `AudioPayload` with its constraints, `AudioItemType` and `AudioStudentView` (design D1, D2, D4); verify R1-S7 and R2-S1, R2-S2, R2-S4 to R2-S6 pass
- [ ] 3.3 Link and file check for `audio` through the existing `ItemService` path (design D3); verify R1-S1 to R1-S6, R1-S8, R2-S3 and student-content R3-S4 pass
- [ ] 3.4 Check that no script or file id is logged (constitution section 5; a review task), that no `rejectedValue` carries them, and that every query is scoped by teacher or by `lesson_access`
- [ ] 3.5 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `item-audio` main spec.
- This PR is stacked on #270 (`item-image`) and #269 (`student-lesson-view`) and must merge after them.
- Mark the PR ready for the final review by a code owner other than the engineer.
