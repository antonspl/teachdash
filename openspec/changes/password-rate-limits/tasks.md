# Tasks

## 1. Failing tests

- [ ] 1.1 Add the six properties with defaults to `application.properties` only as far as the tests need to compile and start: the three `.max` and `.window` pairs of `password-change-ip`, `password-change-user` and `password-link-ip` (design 6), and raise the three `.max` values to 1000000 in `backend/src/test/resources/application-test.properties`; verify the existing suite still passes
- [ ] 1.2 Write one test per scenario in `specs/accounts/spec.md` for R31 (16 scenarios) and R32 (6 scenarios), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; use passwords of 8 or more code points (design 11); verify `scripts/check-scenario-coverage.sh` passes
- [ ] 1.3 Write the tests for R14-S9, R15-S18 and R15-S19 in the same style; verify `scripts/check-scenario-coverage.sh` passes
- [ ] 1.4 Run `./gradlew test`; verify every R31 and R32 test fails at its THEN step and all other tests pass. R14-S9, R15-S18 and R15-S19 guard rules that already exist and may pass already: report them to the reviewer. If one fails, fix the code to match the requirement text in pass 2

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Backend implementation

- [ ] 3.1 Add `/api/me/password` and `/api/password-links` with their IP properties to `common/RateLimitFilter` (design 1); verify the IP scenarios R31-S7 to R31-S13 and R32-S1 to R32-S6 pass
- [ ] 3.2 Add the per-user limiter in `accounts.domain` and use it in `AccountService.changePassword` (design 2 to 4); verify R31-S1 to R31-S6 and R31-S14 to R31-S16 pass
- [ ] 3.3 Add the six properties to `application.properties` and the three `TEACHDASH_RATE_LIMIT_PASSWORD_*_MAX` variables to `infra/docker-compose.dev.yml` (design 6); confirm no user id, IP or password is logged (design 9)
- [ ] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and approved tests are unchanged

## Workflow follow-up

- Code review gate: a reviewer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test; the PR closes #334 and #337.
- Mark the PR ready for the final code owner review.
