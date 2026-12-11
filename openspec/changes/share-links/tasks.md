# Tasks

## 1. Failing tests

Backend tests, one per scenario, JUnit 5, Testcontainers, RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`. Create data and sessions directly in SQL (not through the endpoints under test); use Cyrillic data and teacher B for the foreign cases. The lookup tests (R3) call the lookup service method directly in an integration test, since it has no HTTP endpoint. Red rules of constitution section 2 apply: each test fails at its THEN step.

- [x] 1.1 `content-sharing/R1-S1` to `R1-S6` in `CourseShareLinkTest` (package `com.teachdash.sharelinks.api`); verify each fails at its THEN step.
- [x] 1.2 `content-sharing/R2-S1` to `R2-S6` in `LessonShareLinkTest`; verify each fails at its THEN step.
- [x] 1.3 `content-sharing/R3-S1` to `R3-S8` in `ShareLinkLifetimeTest` and `ShareLinkLookupTest`; verify each fails at its THEN step.
- [x] 1.4 Add only what the tests need to compile: the stub controller returning 501 and the stub lookup (each marked `STUB`), and the `V26__share_links.sql` migration (design 4); run the backend tests and `scripts/check-scenario-coverage.sh`; list the stubs and the migration in the PR description. The push and the test review stop belong to the main agent.

## 2. Engineer approves tests in the PR

- [x] 2.1 Engineer approves tests in the PR (hard stop). Approved tests must not be changed.

## 3. Backend implementation

- [x] 3.1 Add `common` `TokenHash.sha256Hex` and `ShareLinkRepository` (upserts by target with the partial index predicate, scoped reads and deletes, the lookup query joining the active owner, delete by teacher; design 4, 5, 7); verify R3-S1, R3-S2, R3-S7 and R3-S8 pass.
- [x] 3.2 Add `ShareLinkService` (lock user, course, lesson; create, read, disable; the public lookup; design 6, 7) and `ShareLinkResponse`, and replace the stub controller with the six mappings (design 1, 2, 3); verify R1-S1 to R1-S6 and R2-S1 to R2-S6 pass.
- [ ] 3.3 Add `ShareLinkDeactivationListener` (design 8); verify R3-S3 to R3-S6 pass.
- [ ] 3.4 Run the full backend test suite and `scripts/check-scenario-coverage.sh`; confirm no log line or exception message carries a token or a link.

## Workflow follow-up

- Run the code review gate.
- Rebase on `main` and renumber the migration if another change took V26.
- Archive the change in the same PR after code approval; sync the delta (content-sharing R1-R3 added) and verify scenario coverage. The PR closes #370.
- Mark the PR ready for the final code owner review.
