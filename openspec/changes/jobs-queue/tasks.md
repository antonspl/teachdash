# Tasks

## 1. Failing tests

- [x] 1.1 Add the migration `V33__jobs.sql` (design D2) and the stubs so the tests compile and fail at their THEN step: `JobQueue`, `JobHandler`, `JobContext` (with `attempt()` and `maxAttempts()`), `PermanentJobFailure`, `JobWorker` (`runDue()`, `housekeeping()`) and `JobRepository` as in design D1, the stubs throwing `UnsupportedOperationException` and marked `STUB`; list the stubs (temporary) in the PR description; verify `./gradlew compileTestJava` and that Flyway applies V33
- [x] 1.2 `jobs` needs no entry in the `ApiTest` truncate list (not needed: it truncates every table by itself); add `teachdash.jobs.worker.enabled=false` to `application-test.properties`; add the test helpers in `com.teachdash.jobs.support` (test handlers that record calls, block until released, throw, store progress or ask for erasure; direct row insert and read of `jobs` through `JdbcClient`; captured log output; a `jobs.finished` counter reader); verify `./gradlew compileTestJava`
- [x] 1.3 Write the tests for jobs R1-S1 to R1-S8 and R1-S10 in `jobs/domain/JobQueueTest` and `JobWorkerClaimTest` (service level, `MutableClock`, jobs inserted directly except where `enqueue` is the thing tested), scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; R1-S5, R1-S7 and R1-S8 call `runDue()` from several test threads (a latch where claims must coincide, design D5) on two `JobWorker` instances on one database; R1-S3 uses a clock with nanoseconds, R1-S10 a context with two handlers of one type; verify each fails at its THEN step
- [x] 1.4 Write the test for R1-S9 in `jobs/domain/JobWorkerPollingTest` (its own application context with the worker enabled, 2 threads and a short poll interval); verify it fails at its THEN step
- [x] 1.5 Write the tests for jobs R2-S1 to R2-S8 in `jobs/domain/JobWorkerRetryTest` (log capture for R2-S5, the meter registry for R2-S7, `housekeeping()` for R2-S8); verify each fails at its THEN step
- [x] 1.6 Write the tests for jobs R3-S1 to R3-S7 in `jobs/domain/JobWorkerRecoveryTest` (blocking handlers and two workers, each called from its own test thread, for R3-S4 and R3-S7); verify each fails at its THEN step
- [x] 1.7 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 Add `JobProperties` (design D4, D5) with the defaults and document the properties in `application.properties`; add `common/SchedulingConfig` with `@EnableScheduling` and remove it from `MediaCleanupConfig` (D10); verify the media cleanup schedule tests still pass
- [ ] 3.2 Implement `JobRepository` (insert, the unknown-type failure statement, claim with the advisory lock, limits, `SKIP LOCKED` and `RETURNING locked_until` per D4, times truncated to microseconds per D3, guarded finish, extend, progress, progress read by id, housekeeping delete); verify R1-S1 to R1-S8 pass
- [ ] 3.3 Implement `JobQueue` (D1, `MANDATORY`), `JobContext` and the duplicate-type check at startup; verify R1-S1, R1-S2, R1-S10, R3-S4 and R3-S5 pass
- [ ] 3.4 Implement `JobWorker.runDue()`, retry and failure handling (D7), erasure, unknown type, the stale-result guard (D6) and the counter and logs (D8); verify R1-S3, R1-S6, R2-S1 to R2-S7 and R3-S1 to R3-S7 pass
- [ ] 3.5 Implement the polling loop with the bounded executor and the once-a-minute `housekeeping()` call and the graceful shutdown (D5, D9); verify R1-S9 and R2-S8 pass; the once-a-minute call and the shutdown have no scenario (design D5), check them in review
- [ ] 3.6 Check that no payload, progress or exception message is logged or tagged (constitution section 5) and that no time comes from Postgres `now()` (review task)
- [ ] 3.7 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `jobs` main spec.
- Renumber `V33__jobs.sql` on rebase if `main` has moved.
- #416 mail-outbox stacks on this change; keep the public shape.
- Mark the PR ready for the final review by a code owner other than the engineer.
