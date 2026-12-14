# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of `live-lesson` R1 (R1-S1 to R1-S10) in `LiveSessionStartApiTest`, R2 (R2-S1 to R2-S6) in `LiveSessionTeacherReadApiTest`, and R3 (R3-S1 to R3-S6) in `LiveSessionStudentApiTest`, all in `com.teachdash.live.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set data up directly (sessions, participants, `lesson_access` and assignments through SQL or repositories, never through the new endpoints except where the scenario WHEN is the endpoint); R1-S8 uses the `HeldLock` helper pattern of `AnswerAssignmentRaceTest` or two threads; R2-S4 and R2-S6 advance the `MutableClock`; helpers in `com.teachdash.live.support`; the tests fail at their THEN step; stubs only for the new controllers, service and response records, each marked `STUB` and answering 501.
- [x] 1.2 Add the Flyway migration `V31__live_sessions.sql` (design decision 1) as a pass-1 schema migration so the tests can create rows, and the two properties; run `scripts/check-scenario-coverage.sh` and confirm each test fails at its THEN step, not in setup; list the stubs and the migration in `.agents/reports/live-session/stubs.md`.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 `LiveSessionRepository`, `LiveSessionProperties` and the start of `LiveSessionService` with `POST /api/teacher/live-sessions`: body validation, the scoped 404 read, the lock order, expiry write, the `LIVE_SESSION_ACTIVE` and `LESSON_NOT_OPEN` checks and the inserts (design decisions 2 and 3). Done when the scenarios of R1 pass.
- [x] 3.2 `GET /current`, `GET /{id}`, `POST /{id}/end` and the computed expiry with `no-store` (design decisions 4 and 5). Done when the scenarios of R2 pass.
- [ ] 3.3 `GET /api/student/live-session` and the cascade scenarios (design decision 5). Done when the scenarios of R3 pass.
- [ ] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run; no name, answer or text of a student is in any log call of the new package.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (a new `openspec/specs/live-lesson/spec.md` from the delta, with a Purpose line).
- Mark the PR ready for the final code owner review.
