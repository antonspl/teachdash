## Context

See proposal.md (Clarifications D1-D8). `POST /api/auth/login` (`AuthController.login` -> `AccountService.authenticate`) has no limit. The join endpoints are limited by `common/JoinLinkRateLimitFilter`: a `OncePerRequestFilter` before the security chain, with one `Limiter` per path (fixed window per IP, `max-keys` cap, lazy sweep, `Retry-After` clamped to 1..window, `ProblemJson` 429).

## Goals / Non-Goals

- Goals: throttle login per client IP and per email; limited requests do no bcrypt work; no new dependency.
- Non-goals: other endpoints (#334), frontend (#335), a shared store, CAPTCHA, any change to error codes or login timing.

## Decisions

1. **IP limit: a third path in `JoinLinkRateLimitFilter`.** Add `/api/auth/login` to its limiter map, with `teachdash.rate-limit.login-ip.max` (30) and `.window` (10m). Every POST counts, including limited ones (the existing `Limiter.acquire` already counts rejected requests). The filter runs before CSRF and validation, so a limited request gets 429 even without a CSRF token or with an invalid body. Order of checks (D10): IP limit -> CSRF (403) -> request validation (400) -> email limit -> password check; a request rejected by CSRF or validation counts for the IP only. The implementer may rename the class to a general name, keeping the order. Client IP is `request.getRemoteAddr()` (D6).
2. **Email limit: a small class `LoginEmailLimiter` in `accounts.domain`** (a `@Component` with the `Clock` bean): `long retryAfterSeconds(String key)` (0 when allowed, does not count), `void recordFailure(String key)`, `void reset(String key)`. The key is the `Normalize.strip` result lower-cased with `Locale.ROOT` (D11). The account lookup is SQL `findByEmailIgnoreCase`; for non-ASCII emails whose Java and SQL lower-casing differ, the counter may split. Accepted: emails are effectively ASCII. Fixed window per key starting at the first failure; `max` and `window` from `teachdash.rate-limit.login-email.max` (10) and `.window` (15m). It is the only place that knows the store, so a Postgres store can replace it later (D5).
3. **Flow in `AccountService.authenticate` (before bcrypt).** (a) `retryAfterSeconds(key) > 0` -> throw the 429 with that `Retry-After`, no hash check and no counter change (also for an email with no account). (b) Run the existing check. (c) `INVALID_CREDENTIALS` -> `recordFailure`. (d) Success -> `reset`. (e) `ACCOUNT_DEACTIVATED` -> neither (D8). The counter is checked and recorded in separate steps, so a few parallel attempts may pass the limit by the number of concurrent requests; accepted, and the IP limit still applies.
4. **429 from the service.** `ApiException` gets an optional `retryAfterSeconds` (a new factory `rateLimited(long)`), and `ApiExceptionHandler` sets the `Retry-After` header and the `RATE_LIMITED` ProblemJson as the filter does. The status, code and `Retry-After` header are the same for every email (accounts R15). The IP 429 is written by `ProblemJson` and the email 429 by `ApiExceptionHandler`; their bodies may differ in shape (the latter may include `instance`), so scenarios assert status, code and header only (D12). A locked email returns 429 even for a deactivated account (D13). When both limits hit, the IP 429 wins (D14).
5. **Memory bound.** The email store holds at most `teachdash.rate-limit.max-keys`; at the cap it first drops expired windows (at most once per second, as the filter does). If it is still full, a failure of a new email is not recorded (the IP limit still covers the client), so a flood of random emails cannot lock real accounts or grow memory. This fails open for new emails (D9), while the IP limiter fails closed (the existing `Limiter` rejects a new IP key at the cap): locking out users by filling the store would be worse than letting guesses through, and the IP limit still bounds each client.
6. **Properties** in `application.properties`: `teachdash.rate-limit.login-ip.max=30`, `.window=10m`, `teachdash.rate-limit.login-email.max=10`, `.window=15m`.
7. **No new dependency (constitution section 7).** The engineer chose own code over Bucket4j or Redis (Clarification 1).
8. **Flyway migrations added: none.** Counters are in memory (D5); a restart resets them.
9. **Observability (constitution section 5).** Log a limit hit as an outcome only (limit kind only, once per key per window (D17), no email, password or IP-to-email link). The email key is never logged.
10. **Multiple teachers (section 8).** Limits are per client and per email, not per teacher; no teacher data is read. **Languages (section 9).** No content or language involved. **Access from Russia and the EU (section 10).** Same origin, no third-party service.
11. **Existing tests.** The suite has many `.login(` calls from the loopback IP in one cached Spring context, and the limiter singletons keep their counters (the test clock is frozen), so the defaults would break the suite in an order-dependent way. `backend/src/test/resources/application-test.properties` therefore raises `teachdash.rate-limit.login-ip.max` (very high) and `teachdash.rate-limit.login-email.max` (high), as it does for join and preview. This is test config and is part of the pass 1 tests. The new tests override the limits with `@TestPropertySource`, and each test method uses its own `X-Forwarded-For` IP and its own email, so counters from other methods do not interfere.

## Risks / Trade-offs

- [An attacker can lock a known email for 15 minutes with 10 failures] -> Failures only, from any IP; the lock expires on its own, and a legitimate login after the window works. Acceptable for the current stage; the alternative of locking per IP and email pair would let distributed guessing through.
- [Counters reset on restart and are not shared between instances] -> One instance (docs/deployment.md); revisit with the store behind `LoginEmailLimiter`.
- [Behind a proxy that does not forward the client IP, all users share one IP key] -> Same assumption as the join limiter: Caddy with `forward-headers-strategy=native`.

## Migration Plan

None. Rollback is removing the limits.
