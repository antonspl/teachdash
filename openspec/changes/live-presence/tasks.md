# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of `live-lesson` R9 (R9-S1 to R9-S5) in a new `LivePresenceReadApiTest`, R10 (R10-S1 to R10-S10) in a new `LivePresenceEventApiTest`, and the test of the new R4-S9 in `LiveEventStreamApiTest`, all in `com.teachdash.live.api`, JUnit 5 with Testcontainers; `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; streams are read with the `SseStream` helper, closed explicitly by the client; set data up directly (sessions, participants, assignments, lesson access, users, removed participant rows through SQL or repositories), never through the new endpoints, except the WHEN under test; the grace scenarios wait until the hub has seen the close, then advance `MutableClock` and wait for a heartbeat tick; R10-S8 stops and starts the hub directly.
- [x] 1.2 Change the existing tests of D7: R4-S1 and R4-S8 in `LiveEventStreamApiTest` add `presence` to the exact field list (added assertions only); the other existing live tests that read "no other event" or "the next event" (`LiveEventAnswerApiTest`, `LiveStateApiTest.assertNoStateChanged`, `LiveStateReadApiTest`, `LiveEventClosingApiTest`, `LiveEventPublishedEndApiTest` and any other found) get a filter that ignores `presence-changed`, no assertion removed, and the engineer looks at them at the test review; add the property `teachdash.live.presence-grace` and a short value in `application-test.properties`; stubs only for the two presence endpoints (answering 501, marked `STUB`); run `./gradlew spotlessApply` before the commit, then `scripts/check-scenario-coverage.sh`, and confirm each test fails at its THEN step, not in setup; list the stubs in `.agents/reports/live-presence/stubs.md`.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 The presence hook in `InProcessLiveEventHub.release()` under its own lock, the per-user stream count, `offlineSince` and the tick check and the sweep of entries of sessions with no open streams against the injected `Clock`, entries dropped on session end, skipped at `HUB_STOPPED`, and the `STUDENTS` audience (design decisions 1, 4, 5 and 6). Done when the scenarios of R10 pass.
- [x] 3.2 The two presence reads with the participants from the database and the flags from the hub, and `presence` in the `state` first event (design decisions 2, 3, 7 and 8). Done when the scenarios of R9 and R4-S1 to R4-S9 pass.
- [ ] 3.3 Full backend test suite is green; `./gradlew spotlessApply` has been run; no name, answer or event payload is in any log call of the new code.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the delta is merged into `openspec/specs/live-lesson/spec.md`).
- Mark the PR ready for the final code owner review.
