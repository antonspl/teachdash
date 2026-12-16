## Context

See proposal.md (Clarifications D1-D6). `common/RateLimitFilter` already limits login, join and preview per IP key before the security chain; `LoginEmailLimiter` counts failed logins inside `AccountService.authenticate`. `POST /api/me/password` and `POST /api/password-links` have no limit.

## Goals / Non-Goals

- Goals: throttle current-password guessing per user and per IP, and set-password-by-link attempts per IP; a limited request does no bcrypt work and changes nothing; no new dependency.
- Non-goals: the check endpoint of #556, frontend messages, a shared store, changes to login behaviour.

## Decisions

1. **IP limits in `RateLimitFilter` (D1, D2).** Two new paths, `/api/me/password` (`teachdash.rate-limit.password-change-ip.max=30`, `.window=10m`) and `/api/password-links` (`teachdash.rate-limit.password-link-ip.max=30`, `.window=10m`), each with its own `Limiter`, using the one IP key function (IPv4 full address, also IPv4-mapped IPv6, IPv6 /64) and failing open when the key store is full, as login. Every POST counts, including limited ones. The filter runs before CSRF, authentication and validation, so a request without a session, a CSRF token or a valid body gets 429 over the limit. The filter keys by path only for POST (GET and other methods are untouched). The 429 is the filter's `ProblemJson` with `Retry-After` clamped to 1..window.
2. **Per-user limiter (D3).** A class in `accounts.domain` (a `@Component` with the `Clock` bean, shaped like `LoginEmailLimiter` with one key, the user id) with `teachdash.rate-limit.password-change-user.max=10` and `.window=15m`. `AccountService.changePassword` reserves a slot before the check: at the limit it throws `ApiException.rateLimited(retryAfter)` (the 429 path of `ApiExceptionHandler` from the login change) with no hash check and no count. A wrong current password keeps the slot (400 `WRONG_PASSWORD`); a correct one resets the counter; any other exit (401 unknown user, 401 stale session version after the check, an unexpected error) releases the slot, only in the window it was reserved in. The stale-version case cannot be reached over HTTP (`SessionRevocationFilter` rejects it first), so R31-S4 calls `AccountService.changePassword` directly. Parallel failures cannot exceed the limit because the reserve is atomic.
3. **Order of checks.** IP limit (filter) -> CSRF -> authentication -> request validation (a rejected request is not counted for the user) -> user limit -> password check.
4. **Memory bound (D3).** The user store holds at most `teachdash.rate-limit.max-keys`; when full, expired windows are dropped from the head, then the entry whose window ends soonest among entries below their limit is evicted, and only when all are at the limit the soonest-ending one (the rule of R15 and `LoginEmailLimiter`). A new failure is still counted.
5. **Shortening R14 and R15 (D5).** The wording drops detail that scenarios or this design carry: R15 text no longer states two details, and their behaviour is unchanged: the email key is the stripped email lower-cased with `Locale.ROOT` (R15-S6, ASCII cases), and the slot is given back on `ACCOUNT_DEACTIVATED` (R15-S7); the reserve is atomic before the check and is reset on success (R15-S3, R15-S12) and race-free (R15-S11, R15-S16); a pair at its limit blocks only that pair and an email at its limit blocks every IP (R15-S1, R15-S10); a stored key is still counted when the IP store is full (R14-S8). No code changes for R14, R15 and the three guard scenarios; if one fails at pass 1, the code is fixed to match the requirement.
6. **Properties.** Six new ones in `application.properties` (defaults above). `backend/src/test/resources/application-test.properties` raises `password-change-ip.max`, `password-change-user.max` and `password-link-ip.max` to 1000000 (`.max` only, as login) so the many password calls of the existing suite from the loopback IP do not trip them; scenarios that need a small limit set it with `@TestPropertySource`. `infra/docker-compose.dev.yml` raises the same three through `TEACHDASH_RATE_LIMIT_PASSWORD_CHANGE_IP_MAX`, `TEACHDASH_RATE_LIMIT_PASSWORD_CHANGE_USER_MAX` and `TEACHDASH_RATE_LIMIT_PASSWORD_LINK_IP_MAX` for the e2e suite.
7. **No new dependency (constitution section 7).** Own small code, as the login limits.
8. **Flyway migrations added: none.** Counters are in memory; a restart resets them.
9. **Observability (constitution section 5).** A limit hit is logged at INFO once per key per window with the limit kind only for the user limit and the servlet path for the IP limits (as the existing `Rate limit hit` line); no user id, IP, password or token is logged. The filter's warning that its key store is full names the path, not "Login", because three more paths now use it.
10. **Multiple teachers (section 8), languages (section 9), access from Russia and the EU (section 10).** Limits are per user and per client; no teacher-specific data or language content; same origin, no third-party service.
11. **Tests.** New tests use passwords of 8 or more code points (D6); R31-S4 is a service-level test. Tests of R31 and R32 move windows with `MutableClock testClock` and set the client IP with `X-Forwarded-For`, as the login tests do.

## Risks / Trade-offs

- [A thief with a session can lock the owner out of password change for 15 minutes] -> Only the password change is blocked, not login or the session; the lock expires on its own.
- [Behind a proxy that does not forward the client IP, all users share one IP key] -> Same assumption as the login limiter: Caddy with `forward-headers-strategy=native`.
- [A filled IP store lets new keys through uncounted] -> The per-user limit still caps guesses per account; same trade-off as login (R14).
- [Counters reset on restart and are not shared between instances] -> One backend instance (docs/deployment.md).

## Migration Plan

None. Rollback is removing the limits.
