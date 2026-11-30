# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step: `LabelPicturesPayload`, `LabelPicture`, the student view records and `LabelPicturesItemType` (code `label-pictures`; `studentView` returns a placeholder marked STUB); `ItemType.mediaRefs` and the changes to `ItemService` are not needed by the tests to compile: pass 2 adds them; verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description. No migration
- [x] 1.2 Add the test helper `items/support/LabelPicturesPayloads` (payload builders, uploaded images using the media upload, the limit strings)
- [x] 1.3 Write tests for item-label-pictures R1-S1 to R1-S5 and R1-S10 in `items/api/LabelPicturesItemTest` (helpers of `ItemApiTest`, as in `ImageItemTest`), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step (R1-S5 passes in Red: not needed to fail, the delete cascade of item-image already removes the links)
- [x] 1.4 Write tests for item-label-pictures R1-S6 to R1-S9 in `items/domain/labelpictures/LabelPicturesItemTypeTest` (unit level; the application JSON mapper); verify each fails at its THEN step
- [x] 1.5 Write tests for item-label-pictures R2-S1 to R2-S8 in `items/api/LabelPicturesPayloadTest` (as `MatchingPayloadTest`); verify each fails at its THEN step (R2-S1 and R2-S7 pass in Red: the stub payload accepts every limit value and Jackson already rejects the wrong types, unknown properties, NUL and lone surrogates)
- [x] 1.6 Write tests for item-label-pictures R3-S1 and R3-S2 in `items/api/LabelPicturesMediaTest`; verify each fails at its THEN step
- [x] 1.7 Extend the student-content R3-S4 test to the 17th type `label-pictures`; verify it fails at its THEN step
- [x] 1.8 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test whose behaviour is missing fails at its THEN step, not in setup, every scenario ID has a test, and the item-image and item-audio tests are unchanged

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Replace `ItemType.mediaIds` with `mediaRefs` (new record `MediaRef(path, id)`), adapt `ImageItemType`, `AudioItemType`, `ItemPayloadValidator.Validated` (`mediaIds` becomes `mediaRefs`), `ItemController` (create passes the references), `ItemService.create` (signature) and `edit`, `ItemRepository.replaceMedia` (distinct ids), and make `requireOwnMedia` report one `INVALID_FORMAT` per failing reference at `payload.<path>` (design D3); verify the item-image and item-audio tests stay green unchanged
- [ ] 3.2 `LabelPicturesPayload` and `LabelPicture` with their constraints, `LabelPicturesItemType.extraChecks` and `mediaRefs` (design D1, D2, D3); verify R2-S1 to R2-S8 pass
- [ ] 3.3 `LabelPicturesItemType.studentView` and the student records (design D4); verify R1-S6 to R1-S9 pass
- [ ] 3.4 Links and file check for `label-pictures` through the existing `ItemService` path; verify R1-S1 to R1-S5, R1-S10, R3-S1, R3-S2 and student-content R3-S4 pass
- [ ] 3.5 Check that no label, alt or file id is logged (constitution section 5; a review task), that no `rejectedValue` carries them, and that every query is scoped by teacher or by `lesson_access`
- [ ] 3.6 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `item-label-pictures` main spec.
- This PR is stacked on #272 (`media-cleanup`), #271 (`item-audio`), #270 (`item-image`) and #269 (`student-lesson-view`) and must merge after them.
- Mark the PR ready for the final review by a code owner other than the engineer.
