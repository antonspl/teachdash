# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario: `live-lesson` R4-S8 in `LiveEventStreamApiTest`, R7-S1 to R7-S13 in a new `LiveStateApiTest` and R8-S1 to R8-S7 in a new `LiveStateReadApiTest`, all in `com.teachdash.live.api`, JUnit 5 with Testcontainers; `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; streams are read with the `SseStream` helper (waits bounded by timeouts, "no event" is read until the second keepalive after the response); R7-S13 for the body checks; R8-S7 for the removed participant; set data up directly (sessions, state columns including `state_updated_at`, parts, items, users through SQL or repositories), never through the new endpoints, except the WHEN under test; a hub unit test in `com.teachdash.live.domain` proves the first `state` before any `state-changed` and a stale publish (D15, D16); R7-S10 to R7-S12 delete through the existing item and part delete endpoints; R7-S7 runs the PUT and the end from two threads many times; the tests fail at their THEN step; stubs only for the two new state endpoints (answering 501, marked `STUB`).
- [x] 1.2 Change the existing tests of D9: `STATE_KEYS` in `LiveEventStreamApiTest` and R4-S1, R4-S2 assert `partId` and `itemId` null; `LiveEventClosingApiTest` R6-S8 asserts the two fields. Add the V32 migration and the columns; run `scripts/check-scenario-coverage.sh` and confirm each test fails at its THEN step, not in setup; list the stubs in `.agents/reports/live-follow/stubs.md`.

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR

## 3. Backend

- [ ] 3.1 The PUT: `LIVE_SESSION_ENDED`, the locked session read, the checks in the order of D1, the part and item queries, the write and `updatedAt` rule, `LiveStateChanged` and the AFTER_COMMIT publish to every stream (design decisions 2 to 4). Done when the scenarios of R7-S1 to R7-S9 and R7-S13 pass.
- [ ] 3.2 The delete path: the events from `PartService.delete` and `ItemService.delete`, the listener, the hub's last-sent state (design decision 5). Done when R7-S10 to R7-S12 pass.
- [ ] 3.3 The two GET endpoints and the `state` first event with `partId` and `itemId` read after registration (design decisions 6 and 7). Done when R4-S1 to R4-S8 and R8-S1 to R8-S7 pass.
- [ ] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run; no name, title, answer or event payload is in any log call of the new code.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the delta is merged into `openspec/specs/live-lesson/spec.md`).
- Mark the PR ready for the final code owner review.
