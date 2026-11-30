# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step: `FileStorage.list()` (a closeable `Stream`) with the record `StoredObject(key, sizeBytes, lastModified)` (the `DiskFileStorage` implementation throws `UnsupportedOperationException`, marked STUB), `MediaCleanupService.run()` (STUB, does nothing); the cleanup properties with their defaults are not needed as stubs (not needed: nothing reads them until pass 2); verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description. No migration
- [x] 1.2 Add `list()` to the in-test `RecordingFileStorage` and an in-memory `FileStorage` for R2-S6, a failing-delete wrapper for R1-S8, an own media directory for the cleanup test classes (emptied before each test, only that directory; not through `@DynamicPropertySource`, because the superclass `ApiTest` registers the same property and wins, so a `@Primary` switchable `FileStorage` on its own `DiskFileStorage` is used instead, which also lets a test swap the storage), a `BlockingListFileStorage` that keeps a run inside `list()` (R1-S9), a `ListFailingFileStorage` whose `list()` throws (for R1-S9), and test helpers (stored file with a row and a given age, and stored bytes without a row whose `lastModified` is set relative to the test clock, the test clock advance, captured log output); verify `./gradlew compileTestJava`
- [x] 1.3 Write the tests for media-cleanup R1-S1 to R1-S9, R1-S11 and R1-S13 in `media/domain/MediaCleanupTest` (service level, the test clock, the helpers of `MediaApiTest`; R1-S7 with a second connection holding the teacher lock and `pg_stat_activity` with `wait_event_type = 'Lock'`, told apart by `application_name` or query text, to wait for one waiter and then two; R1-S7 on the full server is in `MediaCleanupRaceTest`; R1-S11 starts its own application contexts), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.4 Write the tests for media-cleanup R1-S10 and R1-S12 in `media/domain/MediaCleanupScheduleTest` (application contexts with other properties, the registered tasks read through `ScheduledTaskHolder`); verify it fails at its THEN step
- [x] 1.5 Write the tests for R2-S1 to R2-S6 in `media/domain/MediaCleanupTest` and R2-S7 in `FileStorageContract` (run for every implementation); verify each fails at its THEN step
- [x] 1.6 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 Implement `DiskFileStorage.list()` (a closeable stream; walk the root, keys relative with `/`, size and last-modified, temp files included, vanished files skipped); verify R2-S7 passes
- [x] 3.2 Add the repository queries (distinct teachers with candidates, candidates of a teacher under the lock, delete rows, row by key) and the advisory lock (design D2); verify the repository paths through R1-S1 to R1-S6
- [x] 3.3 Implement `MediaCleanupService.run()` (R1 order D2, R2 sweep D5, log line D7) and `MediaCleanupJob` with `@EnableScheduling` the properties (D1) and the grace floor check (D7b); verify R1-S1 to R1-S13 and R2-S1 to R2-S6 pass
- [x] 3.4 Set `teachdash.media.cleanup.enabled=false` in the test profile and document the properties in the main `application.properties`; verify the full suite starts without the job
- [x] 3.5 Check that no key, file name, file id or teacher id is logged (constitution section 5), that the teacher lock is the one the item path takes, and that no `java.nio` file call is made outside `DiskFileStorage` (review task)
- [x] 3.6 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `media-cleanup` main spec.
- This PR is stacked on #271 (`item-audio`), #270 (`item-image`) and #269 (`student-lesson-view`) and must merge after them.
- Mark the PR ready for the final review by a code owner other than the engineer.
