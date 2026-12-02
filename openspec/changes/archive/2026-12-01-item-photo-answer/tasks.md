# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step: `PhotoAnswerPayload`, `PhotoAnswerStudentView` and `PhotoAnswerItemType` (code `photo-answer`, `studentView` placeholder marked STUB, `answerable` false); no migration; verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description
- [x] 1.2 Add the test helpers: `items/support/PhotoAnswerPayloads` (payload builders, the 20000-character strings), small valid JPEG (with an EXIF block), PNG and WebP builders, and a helper that uploads image answer files as a student, next to the voice helpers
- [x] 1.3 Write tests for item-photo-answer R1-S1 to R1-S6 in `items/api` (helpers of `ItemApiTest`), R1-S7 and R1-S8 in `items/domain/photo` (unit level, the application JSON mapper; the lesson read of R1-S7 in `items/api`), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.4 Write tests for item-photo-answer R2-S1 to R2-S13 in `answers/api` and `answers/persistence`; R2-S8 uses `support/Parallel`; R2-S6 on the media read endpoint; verify each fails at its THEN step
- [x] 1.5 Write tests for media-files R4-S16 and R4-S17 in `media/api`, change the media-files R4-S2 test to the new file list (GIF and SVG instead of JPEG and PNG); verify each fails at its THEN step
- [x] 1.6 Write the test for item-voice-recording R2-S13 next to the voice answer tests; verify it fails at its THEN step
- [x] 1.7 Extend the student-content R3-S4 test to the 19th type `photo-answer` (the other R3 tests unchanged); verify it fails at its THEN step
- [x] 1.8 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test whose behaviour is missing fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 `PhotoAnswerItemType`, payload with its constraints and the student view (design D1); verify item-photo-answer R1-S1 to R1-S8 and student-content R3-S4 pass
- [x] 3.2 The kind in `AnswerFileLookup` and `MediaFileRepository.isFreeAnswerFile`, the voice hook passing `audio` (design D3); verify item-voice-recording R2-S13 passes and R2-S1 to R2-S10 stay green
- [x] 3.3 Image formats in `AnswerFileSniffer` (design D5); verify media-files R4-S16 and R4-S17 pass, R4-S1 to R4-S15 stay green and the library upload tests are unchanged
- [x] 3.4 The answer hook of the photo type (design D2, D4); verify item-photo-answer R2-S1 to R2-S13 pass
- [x] 3.5 Check that no prompt or file content is logged and that no `rejectedValue` carries a media id (constitution section 5; a review task), and that every query is scoped by the student, the teacher or `teacher_students`
- [x] 3.6 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## 4. Review fixes

- [x] 4.1 Tests first. Add tests for media-files R1-S14 to R1-S16 (library) and R4-S18 to R4-S21 (student path), and item-photo-answer R2-S14. R1-S14: the 3-byte JPEG magic, the truncated PNG (also cut inside the CRC), PNG width 0 and 2^31, a VP8 WebP with width 0 and a GIF with a zero logical screen are 415, nothing stored, no quota used; R4-S18: the same for the student endpoint. R1-S15: progressive (SOF2) and arithmetic (SOF9) JPEGs accepted, a DHT and a DAC before SOFn skipped, fill bytes, RSTn and TEM skipped, an EXIF thumbnail with its own SOFn skipped as a whole segment, a SOFn after 800 bytes of APP segments accepted; a second SOI, SOS, EOI before SOFn, a segment length 1 and a length past the end of the file refused. R1-S16: a VP8, a VP8L and a VP8X WebP accepted, also with a RIFF size that does not match. R4-S19: a bad GIF and a bad JPEG have the 415 body of the unknown type. R4-S20: the progressive, DHT/DAC and EXIF-thumbnail JPEGs and the three WebP kinds are 201. R4-S21: over the limit with a bad header is 415, a valid one 413, the early Content-Length 413 first. R2-S14: a free photo of a previous teacher is `INVALID_FORMAT` at its index. Fixtures: every valid image fixture has a parsable header and is padded to its size after the header, so the tiny fake images become minimal valid headers that keep each scenario's meaning: `PhotoFixtures.jpeg(int)` and `jpegWithExif(int)` (add a SOF0 with width and height above zero after the APP block; the EXIF comes before the SOFn; the 100- and 600-byte JPEGs of R4-S17 have a SOFn), `MediaFixtures.webp()` and `PhotoFixtures.webp(int)` (a VP8 chunk with its header, or a VP8L chunk with the `2F` byte and the packed sizes; R4-S16's WebP too), `PhotoFixtures.png(int)` already has a 1x1 IHDR (R4-S5 and R4-S17 PNGs are padded after it); `MediaFixtures.jpeg()`, `png()` and `gif()` are real images from `ImageIO`; check every test that builds its own magic bytes (grep `0xD8`, `RIFF`, `WEBP`, `GIF89a`), also in the library tests of item-image, item-audio, item-label-pictures and media-cleanup. Verify each new test fails at its THEN step
- [x] 4.2 Code: one shared header parser in the media domain used by `MediaSniffer` and `AnswerFileSniffer`, walking the whole file up to the first SOFn (design D5a); the photo hook already requires the file's `teacher_id` to be the current teacher (voice D2), so R2-S14 needs no new rule; verify R1-S1 to R1-S16, R4-S1 to R4-S21 and R2-S1 to R2-S14 pass
- [x] 4.3 Code nits: shorten the very long line in `VoiceRecordingItemType` (the lookup call in `validateAnswer`) and remove the unrelated blank lines added to `AnswerFileSniffer`
- [x] 4.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green

## 5. Code-gate fixes

- [ ] 5.1 Tests first. media-files R1-S15: a SOF0 declaring length 17 with the file ending after its 5 size bytes, and a SOF0 declaring length 7, are 415; R1-S16: a VP8 chunk with a wrong start code (not `9D 01 2A` at data offset 3) and a VP8L chunk with a wrong signature byte (not `2F`) are 415, nothing stored; the same refusals on the student path (R4-S19). The R4-S18 test also asserts nothing in storage and no temp files; the R2-S14 test compares whole error bodies. Verify each new test fails at its THEN step
- [ ] 5.2 Code: the shared header parser refuses a SOFn with a declared length under 8 or running past the end of the file, and a VP8 chunk without the start code or a VP8L chunk without the `2F` byte (design D5a); verify R1-S14 to R1-S16 and R4-S18 to R4-S21 pass
- [ ] 5.3 Code nit: `MediaSniffer` field and constructor order, constants first
- [ ] 5.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `item-photo-answer` main spec; the MODIFIED requirements replace the main ones; update the `media-files` Purpose line to mention image answer files (its "recordings" wording), and check the `media-cleanup` Purpose line, which says answer files, still fits.
- Mark the PR ready for the final code owner review. This PR is stacked on `item-voice-recording` and must merge after it.
