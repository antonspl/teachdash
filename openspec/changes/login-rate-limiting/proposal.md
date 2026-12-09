# Login rate limiting

## Clarifications

Source: issue #12 "[BE] Login rate limiting": login errors reveal whether an email is registered (the owner's choice), so rate limiting must exist before real users join.

Engineer's decisions:

1. No new dependency and no external store: no Bucket4j, no Redis, no other new library. The limiter is our own small code on Spring and Java; counters live in memory or in a Postgres table (engineer's answer 2026-12-09: "No new dependency (Recommended)").
2. Context from the owner's earlier choice: login errors reveal whether an email is registered (accounts R2), so the rate limit is what protects the accounts; it must exist before real users join.

Decided by the main agent on the engineer's delegation (unattended run):

- D1 Scope: only `POST /api/auth/login`. `POST /api/me/password` and `POST /api/password-links` are follow-up issue #334.
- D2 Two keys. Per client IP: every login attempt counts, including attempts rejected by the limit (the same rule as the join-link limiter, student-enrolment R11). Per normalised email (stripped as today, then lower-cased): only failed logins with `INVALID_CREDENTIALS` count; a successful login resets the email counter (not the IP counter); attempts rejected by a limit do not add to the email counter, so a lock is not extended by retries. Reason: OWASP ties the failure counter to the account, an IP limit alone misses distributed guessing, and counting failures only limits lockout abuse.
- D3 Default limits as properties: per IP 30 attempts per 10 minutes (`teachdash.rate-limit.login-ip.max`, `teachdash.rate-limit.login-ip.window`); per email 10 failures per 15 minutes (`teachdash.rate-limit.login-email.max`, `teachdash.rate-limit.login-email.window`). Fixed windows, like the join limiter. Far under NIST SP 800-63B's ceiling of 100 consecutive failures.
- D4 Both limits are checked before the password check, so a limited request does no bcrypt work. A limited request gets 429 `RATE_LIMITED` (same shape as student-enrolment R11) with `Retry-After` in whole seconds until its window ends. The response is identical whether or not the email is registered and whether or not the password is correct. The IP limit is checked first, in the filter; when it hits, its `Retry-After` is used and the email counter is not consulted. When only the email limit hits, its `Retry-After` is used.
- D5 Counters in memory, bounded by the existing `teachdash.rate-limit.max-keys` (one backend instance behind Caddy, docs/deployment.md); a restart resets them; no table and no migration. The store sits behind a small class so a Postgres store can replace it later.
- D6 Client IP: unchanged, `request.getRemoteAddr()` with the existing `server.forward-headers-strategy=native` behind Caddy, as the join limiter does.
- D7 Backend only: the login page keeps showing its generic error for 429; the frontend message is follow-up issue #335.
- D8 Login error codes are unchanged: accounts R2 already returns `INVALID_CREDENTIALS` for an unknown email and a wrong password, and `ACCOUNT_DEACTIVATED` (correct password only) is unchanged. A login of a deactivated account with its correct password is not a failure for the email counter and does not reset it.

## Research

- **Code (researcher).** Pattern to reuse: `common/JoinLinkRateLimitFilter` (`OncePerRequestFilter`, order `HIGHEST_PRECEDENCE + 20`, before security and CSRF; `ConcurrentHashMap` fixed windows; `max-keys` cap with a lazy sweep; `Clock` bean; `@Value` properties in `application.properties`; `Retry-After` clamped to 1..window; `ProblemJson` 429 `RATE_LIMITED`). The IP limit fits as a third path there. The email limit needs the parsed body, so it runs in the login flow before the password check (`AuthController`, `AccountService.authenticate`). Tests use `ApiTest` (Testcontainers), `TestClient.login`, `X-Forwarded-For` for the IP, `MutableClock testClock` to move windows and `@TestPropertySource` for limits (see `JoinLinkRateLimitTest`). `LoginTest` and `LoginTimingTest` share the loopback IP, so the defaults must keep them green.
- **Web.** OWASP Authentication Cheat Sheet (throttle per account, not only per IP; generic responses), NIST SP 800-63B 5.2.2 (rate limiting, at most 100 consecutive failures), RFC 6585 section 4 (429 and `Retry-After`).

## Why

Login says whether an email is registered (accounts R2), and nothing limits the number of password guesses. Before real users join, guessing must be throttled per client and per account.

## What Changes

- `POST /api/auth/login` is limited per client IP: every attempt counts; over the limit gets 429 `RATE_LIMITED` with `Retry-After` (accounts R14).
- `POST /api/auth/login` is limited per normalised email: failed logins count, a success resets, a limited attempt gets 429 before any password check, with the same response for registered and unregistered emails (accounts R15).
- Two new limits as properties with defaults; no migration, no new dependency, no frontend.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `accounts`: R14 login limit per IP, R15 login failure limit per email. `api-errors` lists no per-status codes, so it gets no delta.

## Impact

- Backend: `common/JoinLinkRateLimitFilter` (third path), a small email-failure limiter in `accounts`, `AuthController`/`AccountService` and the 429 header in the error handler; `application.properties` (four properties).
- Specs referenced, not changed: accounts R2 and R10, student-enrolment R11.

## Out of scope

- Rate limiting `POST /api/me/password` and `POST /api/password-links` (issue #334).
- The login page's 429 message (issue #335).
- A shared store for several backend instances; CAPTCHA; account lockout notifications.
- Changing login error codes, response timing (accounts R10) or sessions.
