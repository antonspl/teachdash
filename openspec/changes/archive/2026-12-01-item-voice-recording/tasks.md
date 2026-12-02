# Tasks

## 1. Failing tests

- [x] 1.1 Add the migration `V24__answer_files.sql` (design D3) and stubs so the tests compile and fail at their THEN step: `VoiceRecordingPayload`, `VoiceRecordingStudentView` and `VoiceRecordingItemType` (code `voice-recording`, `studentView` placeholder marked STUB, `answerable` false), the `answerMediaIds` hook on `ItemType` returning empty, and the `POST /api/student/media` controller returning 501 (marked STUB); verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description
- [x] 1.2 Add the test helpers: `items/support/VoiceRecordingPayloads` (payload builders, the 20000-character strings), small valid WebM and MP4 builders (brands), a student answer-file upload helper, a direct `media_files` and `answer_media` reader and writer, and the test profile limits of design D7 (answer file 1000, student quota 3000)
- [x] 1.3 Write tests for item-voice-recording R1-S1 to R1-S6 in `items/api` (helpers of `ItemApiTest`), R1-S7 and R1-S8 in `items/domain/voice` (unit level, the application JSON mapper; the lesson read of R1-S7 in `items/api`), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.4 Write tests for item-voice-recording R2-S1 to R2-S10 in `answers/api` and `answers/persistence`; R2-S5 uses `support/Parallel`; verify each fails at its THEN step
- [x] 1.5 Write tests for media-files R4-S1 to R4-S10 in `media/api` and `media/persistence` (R4-S5 on the running server, R4-S7 with `support/Parallel`); verify each fails at its THEN step (R4-S9 may pass in Red once the migration is in: check that the cascade, not a stub, makes it pass)
- [x] 1.6 Write tests for media-files R3-S15 to R3-S18 next to the existing media read tests (the other R3 tests stay unchanged; check that R3-S1 to R3-S6 and R3-S10 to R3-S13 still pin 206/416, the `ETag` and the precondition order, as design D10 says); verify each fails at its THEN step
- [x] 1.7 Write tests for media-cleanup R1-S14 to R1-S16 next to the existing cleanup tests (R1-S15 as R1-S7: held lock and waiting connections); verify each fails at its THEN step
- [x] 1.8 Extend the student-content R3-S4 test to the 18th type `voice-recording` (the other R3 tests unchanged); verify it fails at its THEN step
- [x] 1.9 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test whose behaviour is missing fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 Migration V24 (design D3, `RESTRICT` on `media_id`); verify R2-S6 and R4-S9 pass
- [x] 3.2 `VoiceRecordingItemType`, payload with its constraints and the student view (design D1); verify item-voice-recording R1-S1 to R1-S8 and student-content R3-S4 pass
- [x] 3.3 Student upload: the answer sniff set (EBML parsing, the MP4 deny list), the multipart-too-large handler that reports the limit of the endpoint path (`ApiExceptionHandler` and `UploadLimit` get the request path; student 10 MB, teacher as before), `MediaService.HEAD_BYTES` raised to 64 and the answer sniff set used for student uploads, the limits and the quota under the student's user-row lock, the teacher lookup, the answer-file row (design D4); verify R4-S1 to R4-S7 and R4-S10 pass and the teacher upload tests are unchanged and green
- [x] 3.4 Answer hook of the type and the `answerMediaIds` hook, the `MediaLookup` answer-file lookup, `AnswerService` writing and replacing the `answer_media` row in the upsert's transaction, the locks of design D5, and the deletion of a replaced file (design D2); verify item-voice-recording R2-S1 to R2-S10 pass
- [x] 3.5 Read rule in `MediaFileRepository.findReadable` and the library-only filters in `MediaLookup` and the teacher `usedBytes` (design D6, D7); verify media-files R3-S15 to R3-S18 and R4-S8 pass and the other R3 tests are unchanged and green
- [x] 3.6 Cleanup candidates with `answer_media` (design D8); verify media-cleanup R1-S14 to R1-S16 pass and the other cleanup tests are unchanged and green
- [x] 3.7 Check that no prompt, text, file content or file name is logged and that no `rejectedValue` carries a media id (constitution section 5; a review task), and that every query is scoped by the student, the teacher or `teacher_students`; verify item-voice-recording R2-S7 passes
- [x] 3.8 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## 4. Review fixes

- [x] 4.1 Failing tests first: media-files R3-S19 and R4-S11 to R4-S15 (R4-S11 and R4-S13 as raw socket tests with a timeout), item-voice-recording R2-S11 (`pg_locks` or `pg_stat_activity`, no timing) and R2-S12; adjust the R4-S6 fixture (Борис is a student of teacher B), the R4-S7 THEN (nothing written for a rejected upload) and add the teacher cap 4000 and the allowance 100 to the test profile; verify each new test fails at its THEN step and the approved tests stay unchanged except R4-S6's fixture
- [x] 4.2 `MediaFileRepository.findReadable`: the answer-file branch adds `m.teacher_id = :user` (design D6); verify R3-S16 to R3-S19 pass
- [x] 4.3 Early size rejection on `POST /api/student/media`: the `Content-Length` check before the multipart is parsed, after authentication, role, CSRF and the teacher lookup (lazy multipart resolution), with the allowance property `teachdash.media.answer-upload-allowance-bytes` (production 65536, test 100) (design D4); verify R4-S11, R4-S13 and R4-S5 pass
- [x] 4.4 Student upload order: quota checks before the storage write, under the teacher row `FOR SHARE` and the student row `FOR UPDATE` (the sniff and the body read before the locks; student quota first, then the teacher cap); remove the "write, check, delete" step for the student upload only; add `teachdash.media.teacher-answer-quota-bytes` (production 5368709120, test 4000), the teacher answer-files sum query and the 409 without `limitBytes`; verify R4-S6, R4-S7, R4-S12, R4-S14, R4-S15 and item-voice-recording R2-S10 pass and the teacher upload tests are unchanged
- [x] 4.5 `ItemType.linksFiles()` (default false, true for `voice-recording`); `AnswerService.submit` reads the item's type unlocked and takes the teacher and student row locks only when it is true, then reads the item again under the item lock (design D5); verify R2-S5, R2-S10, R2-S11, R2-S12 and media-cleanup R1-S15 pass and the answers tests of other types are unchanged
- [x] 4.6 Fix the import order in `ApiExceptionHandler` (no spec change)
- [x] 4.7 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the suite is green

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `item-voice-recording` main spec; the MODIFIED requirements replace the main ones; update the `media-files` Purpose line to mention student answer files and the `media-cleanup` Purpose line to mention answer files.
- This PR is stacked on `answers-submit` and must merge after it; renumber V24 if needed. #237 reuses the answer files.
