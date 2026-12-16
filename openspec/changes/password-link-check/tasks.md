# Tasks

## 1. Failing tests

- [x] 1.1 Add a stub returning 501, marked `STUB`, for `POST /api/password-links/check` on `PasswordLinkController`, with the request record `PasswordLinkCheckRequest` (design D7) and the path in the permitAll POST matcher, so the tests fail at their THEN step and not on a 401 or 404
- [x] 1.2 Write tests for accounts R29-S1 to R29-S8, with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; create links with the `ApiTest` helper directly in GIVEN. R29-S8 reads the application log (as the other no-token-in-log tests do)
- [x] 1.3 Write tests for accounts R30-S1 to R30-S3 with `@TestPropertySource` limits (2 per 10 minutes; the shared `teachdash.rate-limit.max-keys` set to 1 for S3) and a different client IP per request as the R14 tests do
- [x] 1.4 Keep the R4-S1 to R4-S11 tests unchanged; verify they still pass
- [x] 1.5 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, and the coverage script passes. Report any new test that passes anyway

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation

- [x] 3.1 Add the read-only method to `PasswordLinkService` and implement the endpoint; keep the stub marker out of the final code (design D7); verify R29-S1 to S7 pass
- [x] 3.2 Hide the token in `PasswordLinkCheckRequest.toString` and check that nothing logs it (constitution section 5); verify R29-S8 passes
- [x] 3.3 Add the limiter entry to `RateLimitFilter` keyed by the exact servlet path, fail closed, with the properties `teachdash.rate-limit.password-link-check.max` and `.window` (the shared `teachdash.rate-limit.max-keys` applies) in `application.properties` and the lifted `.max` in `application-test.properties` (design D2, D6); verify R30-S1 to S3 pass
- [x] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
