# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of `live-lesson` R4 (R4-S1 to R4-S7) in `LiveEventStreamApiTest`, R5 (R5-S1 to R5-S5) in `LiveEventAnswerApiTest` and R6 (R6-S1 to R6-S9) in `LiveEventClosingApiTest`, all in `com.teachdash.live.api`, JUnit 5 with Testcontainers; `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; the streams are read with `java.net.http` as the design's test approach says, with a helper in `com.teachdash.live.support` that reads on a separate thread with a timeout, sends `Accept: text/event-stream` and closes in `finally`; set data up directly (sessions, participants, assignments, lesson access, users through SQL or repositories), never through the new endpoints; R5 submits through the existing answer endpoint because that is the scenario's WHEN; R5-S4 and R6-S6 advance the `MutableClock`; R6-S9 sets `ended_at` directly in the database; the tests fail at their THEN step; stubs only for the two stream mappings (answering 501, marked `STUB`) and the two properties.
- [x] 1.2 Add the properties `teachdash.live.heartbeat` and `teachdash.live.max-streams-per-user` and a short heartbeat in `application-test.properties`; run `scripts/check-scenario-coverage.sh` and confirm each test fails at its THEN step, not in setup; list the stubs in `.agents/reports/live-events/stubs.md`.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 `LiveEventHub` and its in-process implementation, the hub scheduler, `LiveEventController` for both streams with the access checks, the cap and the first `state`, `SecurityConfig` ASYNC permit and the `ApiExceptionHandler` guard (design decisions 2 to 6 and 8). Done when the scenarios of R4 pass.
- [x] 3.2 `AnswerSaved` and `LiveSessionEnded` events, the AFTER_COMMIT listener, the participant-on-lesson query and the delivery to the teacher streams (design decision 7). Done when the scenarios of R5 pass.
- [x] 3.3 The tick checks, closing rules, the 429 cap and the reconnect (design decisions 5, 6 and 9). Done when the scenarios of R6 pass.
- [x] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run; no name, answer or event payload is in any log call of the new code.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the delta is merged into `openspec/specs/live-lesson/spec.md`).
- Mark the PR ready for the final code owner review.
