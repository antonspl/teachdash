# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of `live-lesson` R13 (R13-S1 to R13-S8) in `LiveDraftSendApiTest` and of R14 (R14-S1 to R14-S10) in `LiveDraftReadApiTest` (S1 to S4) and `LiveDraftDropApiTest` (S5 to S10), all in `com.teachdash.live.api`, JUnit 5 with Testcontainers and RestAssured; `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; streams through `live/support/SseStream`, "receives nothing" as the design's test approach says; set data up directly (sessions, participants, assignments, lesson access, answers); the WHEN calls the real endpoints; R13-S2 captures the log with `LogCapture` and reads every table for the draft text; the clock scenarios (R13-S6, R13-S7, R14-S1, R14-S5, R14-S6, R14-S8, R14-S9) advance the `MutableClock` and call the hub's drain or tick, with `teachdash.live.heartbeat=1h`; Cyrillic data in R13-S1, R13-S2 and R14-S1. Done when the tests compile and each fails at its THEN step, not in setup.
- [x] 1.2 Run `scripts/check-scenario-coverage.sh` and confirm every R13 and R14 scenario has its test; list the stubs (the two controllers' routes and the drain and sweep entry points, if a test needs them to compile) in `.agents/reports/live-drafts/stubs.md`.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 `LiveDraftStore`, the properties `teachdash.live.max-draft-bytes` and `teachdash.live.draft-rate`, the rate limiter, `AnswerRequestBody.read` with a max-bytes overload, and `PUT /api/student/live-session/drafts/{itemId}` with the check order of the design (decisions 1 to 3 and 9). Done when R13-S1 to R13-S8 pass.
- [x] 3.2 `GET /api/teacher/live-sessions/{id}/drafts?studentId=` with `no-store`, the hub publish method for `draft-changed` (shaped as the design's decision 4 and 8), `LiveDraftChanged`, the throttle with the drain (decision 5). Done when R14-S1 to R14-S5 pass.
- [x] 3.3 Drop rules: `AnswerReset` published by `AnswerResetService.resetItem` and `resetLesson`, listener methods for `AnswerSaved`, `AnswerReset` and `LiveSessionEnded`, the sweep on the heartbeat tick (decisions 4 and 6), the cap of 50 (with a store unit test of the tie rule: oldest `updatedAt`, ties by the smallest `itemId`). `AnswerSaved`, `AnswerReset` and `LiveSessionEnded` drop silently or with `draft-changed` as design decisions 4 and 6 say. Done when R14-S6 to R14-S10 and R13-S7 pass.
- [x] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run; no draft text, answer or name is in any event, log call or metric of the new code.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the delta is merged into `openspec/specs/live-lesson/spec.md`).
- Mark the PR ready for the final code owner review.
