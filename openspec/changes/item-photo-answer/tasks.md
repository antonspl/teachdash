# Tasks

## 1. Failing tests

- [ ] 1.1 Add stubs so the tests compile and fail at their THEN step: `PhotoAnswerPayload`, `PhotoAnswerStudentView` and `PhotoAnswerItemType` (code `photo-answer`, `studentView` placeholder marked STUB, `answerable` false); no migration; verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description
- [ ] 1.2 Add the test helpers: `items/support/PhotoAnswerPayloads` (payload builders, the 20000-character strings), small valid JPEG (with an EXIF block), PNG and WebP builders, and a helper that uploads image answer files as a student, next to the voice helpers
- [ ] 1.3 Write tests for item-photo-answer R1-S1 to R1-S6 in `items/api` (helpers of `ItemApiTest`), R1-S7 and R1-S8 in `items/domain/photo` (unit level, the application JSON mapper; the lesson read of R1-S7 in `items/api`), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [ ] 1.4 Write tests for item-photo-answer R2-S1 to R2-S13 in `answers/api` and `answers/persistence`; R2-S8 uses `support/Parallel`; R2-S6 on the media read endpoint; verify each fails at its THEN step
- [ ] 1.5 Write tests for media-files R4-S11 and R4-S12 in `media/api`, change the media-files R4-S2 test to the new file list (GIF and SVG instead of JPEG and PNG); verify each fails at its THEN step
- [ ] 1.6 Write the test for item-voice-recording R2-S11 next to the voice answer tests; verify it fails at its THEN step
- [ ] 1.7 Extend the student-content R3-S4 test to the 19th type `photo-answer` (the other R3 tests unchanged); verify it fails at its THEN step
- [ ] 1.8 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test whose behaviour is missing fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 `PhotoAnswerItemType`, payload with its constraints and the student view (design D1); verify item-photo-answer R1-S1 to R1-S8 and student-content R3-S4 pass
- [ ] 3.2 The kind in `AnswerFileLookup` and `MediaFileRepository.isFreeAnswerFile`, the voice hook passing `audio` (design D3); verify item-voice-recording R2-S11 passes and R2-S1 to R2-S10 stay green
- [ ] 3.3 Image formats in `AnswerFileSniffer` (design D5); verify media-files R4-S11 and R4-S12 pass, R4-S1 to R4-S10 stay green and the library upload tests are unchanged
- [ ] 3.4 The answer hook of the photo type (design D2, D4); verify item-photo-answer R2-S1 to R2-S13 pass
- [ ] 3.5 Check that no prompt or file content is logged and that no `rejectedValue` carries a media id (constitution section 5; a review task), and that every query is scoped by the student, the teacher or `teacher_students`
- [ ] 3.6 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `item-photo-answer` main spec; the MODIFIED requirements replace the main ones; update the `media-files` Purpose line to mention image answer files (its "recordings" wording), and check the `media-cleanup` Purpose line, which says answer files, still fits.
- Mark the PR ready for the final code owner review. This PR is stacked on `item-voice-recording` and must merge after it.
