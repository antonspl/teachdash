# Tasks

## 1. Failing tests

- [ ] 1.1 Write one backend test per scenario of `live-lesson` R11 (R11-S1 to R11-S6) in `LiveAnswerRestartApiTest` and R12 (R12-S1 to R12-S9) in `LiveAnswerUpdatedApiTest`; tests read events of one call or of a lesson reset as a set, not in order, both in `com.teachdash.live.api`, JUnit 5 with Testcontainers; `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; streams through `live/support/SseStream`, "receives nothing" as the design's test approach says; set data up directly (sessions, participants, assignments, lesson access, answers), the WHEN calls the real `answers` endpoints; the rollback scenarios use `transactions.executeWithoutResult` with `setRollbackOnly`; R11-S5 and R12-S6 advance the `MutableClock` and run the expired-session part with `teachdash.live.heartbeat=1h`; Cyrillic data in R11-S2, R12-S2 and R12-S3. Done when the tests compile and each fails at its THEN step, not in setup.
- [ ] 1.2 Run `scripts/check-scenario-coverage.sh` and confirm every R11 and R12 scenario has its test; no stub is needed (design, test approach); record that in `.agents/reports/live-answer-changes/stubs.md`.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [ ] 3.1 `AnswerUpdated` event, `LiveAnswerUpdated` payload, the hub methods `publishToUser` and `answerUpdated` (mirroring `answerSaved`) and the `AnswerUpdated` listener method in `LiveEventListener` (design decisions 2, 4 and 5); `stateChanged`, `sendFirstState`, `open`, `removeEntry` and `publish` untouched. Done when R12-S1, R12-S2, R12-S3 and R12-S6 pass.
- [ ] 3.2 Publish from the writers (design decision 3): row counts on `deleteByStudentAndItem` and `deleteByStudentAndLesson`, `AnswerSaved` per deleted answer in `AnswerRestartService`, `AnswerUpdated` in `AnswerVerdictService`, `AnswerCommentService` and `AnswerResetService` (the lesson reset reads the answered ids first). Done when the scenarios of R11 and R12 pass.
- [ ] 3.3 Full backend test suite is green; `./gradlew spotlessApply` has been run; no name, answer, comment or verdict is in any event or log call of the new code.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the delta is merged into `openspec/specs/live-lesson/spec.md`).
- Mark the PR ready for the final code owner review.
