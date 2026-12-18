# Tasks

## 1. Failing tests

- [ ] 1.1 Write one backend test per scenario of `live-lesson` R15 (R15-S1 to R15-S6) in `LiveStudentOwnTabsApiTest`, in `com.teachdash.live.api`, JUnit 5 with Testcontainers; `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; streams through `live/support/SseStream`; set data up directly, the WHEN calls the real `answers` endpoints; the rollback case uses `transactions.executeWithoutResult` with `setRollbackOnly`; the expiry case advances the `MutableClock` with `teachdash.live.heartbeat=1h`; Cyrillic data in R15-S3. Done when the tests compile and each fails at its THEN step, not in setup.
- [ ] 1.2 Update the two existing tests the MODIFIED scenarios change (expected test change, log it under "Engineer must look"): `LiveEventAnswerApiTest` R5-S1 and `LiveAnswerRestartApiTest` R11-S1, where Anna's stream becomes "receives one `answer-updated` with exactly `itemId`" and Boris's stays quiet. Grep the live tests for other assertions that a student's stream is quiet after a submit or restart and update them the same way.
- [ ] 1.3 Run `scripts/check-scenario-coverage.sh`: every R15 scenario has its test; no stub is needed.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [ ] 3.1 In `InProcessLiveEventHub.answerSaved`, after the teacher's `answer-saved` and before `dropDraft`, call `publishToUser(sessionId, studentId, "answer-updated", new LiveAnswerUpdated(itemId))`; a failing publish must not skip `dropDraft`. Done when R15-S1 to R15-S6 and the updated R5-S1 and R11-S1 pass.
- [ ] 3.2 Full backend test suite is green; `./gradlew spotlessApply` has been run; no name, answer or verdict is in any event or log call of the new code.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the delta is merged into `openspec/specs/live-lesson/spec.md`).
- Mark the PR ready for the final code owner review.
