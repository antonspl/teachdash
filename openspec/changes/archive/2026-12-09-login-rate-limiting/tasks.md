# Tasks

## 1. Failing tests

Backend tests, one per scenario, JUnit 5, Testcontainers, RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`. Follow `JoinLinkRateLimitTest`: limits through `@TestPropertySource`, the client IP through `X-Forwarded-For`, windows moved with `testClock`; create accounts directly in SQL. Limiter counters survive across test methods in a context, so each test method uses its own distinct `X-Forwarded-For` IP and its own distinct email, and every GIVEN "used up the limit" is on that fresh key. Add the four login properties (very high IP max, high email max) to `backend/src/test/resources/application-test.properties` in this pass, as for join and preview; the new tests override them with `@TestPropertySource`. Red rules of constitution section 2 apply: each test fails at its THEN step (a missing 429), not in setup.

- [x] 1.1 `accounts/R14-S1` to `R14-S6` in `LoginIpRateLimitTest` (package `com.teachdash.accounts.api`); S5 counts password hash checks the way `LoginTimingTest` does. Verify each fails at its THEN step.
- [x] 1.2 `accounts/R15-S1` to `R15-S9` in `LoginEmailRateLimitTest`, with a high IP limit set in the test properties (S3 needs a limit of 3 and S9 a store of one key, so they are in `LoginEmailResetTest` and `LoginEmailFullStoreTest`, each with its own context); S5 counts hash checks as in 1.1. Verify each fails at its THEN step.
- [x] 1.3 Add no stub unless a test cannot compile without one; run the backend tests and `scripts/check-scenario-coverage.sh`. Push and stop for test review.

## 2. Engineer approves tests in the PR

- [x] 2.1 Engineer approves tests in the PR (hard stop). Approved tests must not be changed.

## 3. Backend implementation

- [x] 3.1 Add the `/api/auth/login` path and the two IP properties to the filter (design 1, 6); verify R14-S1 to R14-S6 pass.
- [x] 3.2 Add `LoginEmailLimiter`, the `ApiException` rate-limited factory with the `Retry-After` header in `ApiExceptionHandler`, and the flow in `AccountService.authenticate` (design 2 to 5); verify R15-S1 to R15-S9 pass.
- [x] 3.3 Run the full backend suite: `LoginTest`, `LoginTimingTest` and other login-heavy tests stay green with the raised limits from `application-test.properties` (design 11); run `scripts/check-scenario-coverage.sh`; confirm no email, password or IP is logged.

## 4. Final-review fixes (D19-D27)

The change is archived with section 4 open on purpose: the code is implemented in this PR, and the PR is marked ready only after 4.1 and 4.2 are done and `scripts/check-scenario-coverage.sh` passes.

- [x] 4.1 Tests (pass 1): `accounts/R14-S7` (IPv6 /64) and `R14-S8` (full IP store fails open) in `LoginIpRateLimitTest`-style classes; `accounts/R15-S1` rewritten (pair lock, other IP 200), `R15-S9` rewritten (full store still counts), new `R15-S10` (email limit blocks every IP), `R15-S11` (parallel failures from distinct IPs, exactly `max` 401s and the rest 429), `R15-S12` (success resets the pair), `R15-S13` (longer Retry-After wins), `R15-S14` (a lock survives a flood), `R15-S15` (a pair rejection does not count for the email), `R15-S16` (parallel failures from one IP, exactly the pair `max` 401s), `R15-S17` (an email rejection does not count for the pair), `student-enrolment/R11-S5` (IPv6 /64 for join), `R14-S8` extended (IP 1 still 429); GIVEN limits of `R15-S2` to `S8` get a high pair limit; add `login-email-ip.max` to `application-test.properties` and `TEACHDASH_RATE_LIMIT_LOGIN_EMAIL_IP_MAX` to `infra/docker-compose.dev.yml`. A unit test that join and preview use the same IPv6 /64 key function (D19). Unit tests for the D26 WARN (once per minute while the login IP map is full, no IP and no email in the message) and for the same-window release (D27: a release after the window rolled over does not decrement the new window).
- [x] 4.2 Code (pass 2): one IP key function in `common/RateLimitFilter` for all limiters (D19); login map fails open when full, join and preview stay closed (D20); email stores evict the entry ending soonest (D21); atomic reserve and release in `LoginEmailLimiter` and `AccountService.authenticate` (D22); pair and email counters with the new properties and the longer `Retry-After` (D23); one lookup for `Retry-After` and the first-hit log flag (D24); eviction prefers below-limit entries (D25); WARN while the login IP map is full, at most once per minute (D26); zone id dropped and raw-string fallback for the IP key, release on unexpected error and only in the same window (D27); update the `LoginEmailLimiter` Javadoc (it still says a failure of a new email is not recorded). Run the full backend suite and `scripts/check-scenario-coverage.sh`.

## Workflow follow-up

- Run the code review gate.
- Archive the change in the same PR after code approval; sync the delta (accounts R14, R15 added) and verify scenario coverage. The PR closes #12.
- Mark the PR ready for the final code owner review.
