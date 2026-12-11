# Login rate limiting

## Clarifications

Source: issue #12 "[BE] Login rate limiting": login errors reveal whether an email is registered (the owner's choice), so rate limiting must exist before real users join.

Engineer's decisions:

1. No new dependency and no external store: no Bucket4j, no Redis, no other new library. The limiter is our own small code on Spring and Java; counters live in memory or in a Postgres table (engineer's answer 2026-12-09: "No new dependency (Recommended)").
2. Context from the owner's earlier choice: login errors reveal whether an email is registered (accounts R2), so the rate limit is what protects the accounts; it must exist before real users join.

Decided by the main agent on the engineer's delegation (unattended run):

- D1 Scope: only `POST /api/auth/login`. `POST /api/me/password` and `POST /api/password-links` are follow-up issue #334.
- D2 Two keys. Per client IP: every login attempt counts, including attempts rejected by the limit (the same rule as the join-link limiter, student-enrolment R11). Per normalised email (stripped as today, then lower-cased): only failed logins with `INVALID_CREDENTIALS` count; a successful login resets the email counter (not the IP counter); attempts rejected by a limit do not add to the email counter, so a lock is not extended by retries. Reason: OWASP ties the failure counter to the account, an IP limit alone misses distributed guessing, and counting failures only limits lockout abuse.
- D3 Default limits as properties: per IP 30 attempts per 10 minutes (`teachdash.rate-limit.login-ip.max`, `teachdash.rate-limit.login-ip.window`); per normalised email 10 failures per 15 minutes, raised to 100 and joined by a pair limit in D23 (`teachdash.rate-limit.login-email.max`, `teachdash.rate-limit.login-email.window`). Fixed windows, like the join limiter. Far under NIST SP 800-63B's ceiling of 100 consecutive failures.
- D4 Both limits are checked before the password check, so a limited request does no bcrypt work. A limited request gets 429 `RATE_LIMITED` (same shape as student-enrolment R11) with `Retry-After` in whole seconds until its window ends. The response is identical whether or not the email is registered and whether or not the password is correct. The IP limit is checked first, in the filter; when it hits, its `Retry-After` is used and the email counter is not consulted. When only the email limit hits, its `Retry-After` is used.
- D5 Counters in memory, bounded by the existing `teachdash.rate-limit.max-keys` (one backend instance behind Caddy, docs/deployment.md); a restart resets them; no table and no migration. The store sits behind a small class so a Postgres store can replace it later.
- D6 Client IP: unchanged, `request.getRemoteAddr()` with the existing `server.forward-headers-strategy=native` behind Caddy, as the join limiter does.
- D7 Backend only: the login page keeps showing its generic error for 429; the frontend message is follow-up issue #335.
- D8 Login error codes are unchanged: accounts R2 already returns `INVALID_CREDENTIALS` for an unknown email and a wrong password, and `ACCOUNT_DEACTIVATED` (correct password only) is unchanged. A login of a deactivated account with its correct password is not a failure for the email counter and does not reset it.
- D9 (superseded by D21) Email store full: when the in-memory email store is at `max-keys` after the sweep, a failure of a new email is not recorded (fail open for new emails); the IP limit still applies, so an attacker cannot lock every new email by filling the store.
- D10 Order of checks: IP limit (filter, before CSRF and validation) -> CSRF -> request validation (400) -> email limit -> password check. A request rejected by CSRF or validation does not reach the email limit and is not counted for the email.
- D11 Email key: the stripped email lower-cased with `Locale.ROOT`. For non-ASCII emails whose Java and SQL lower-casing differ, the counter may split; accepted, as emails are effectively ASCII. No non-ASCII scenario.
- D12 Both 429s (IP from the filter, email from the exception handler) share status 429, code `RATE_LIMITED` and a `Retry-After` header; scenarios assert those, not the full body (the email 429 may include `instance`).
- D13 A locked email returns 429 even for a deactivated account with the correct password; this hides `ACCOUNT_DEACTIVATED` during the lock (accepted).
- D14 When both limits are hit by one request, the IP 429 and its `Retry-After` are returned (IP is checked first).
- D15 Pass-1 review F1: scenarios R14-S3, R14-S4 and R15-S3 state the extra steps their tests assert so the tests are red; decided by the main agent on the engineer's delegation.
- D16 The e2e suite signs in many times from one IP, so `infra/docker-compose.dev.yml` (dev and CI only, not production) raises `login-ip.max` and `login-email.max` to 1000000 through environment variables; the local dev stack therefore has no practical login limit. Options: raise them in the dev compose (chosen, easiest to undo), a separate e2e-only compose file, or changing the e2e specs. Undo: remove the two variables. Decided by the orchestrator in the unattended run on the engineer's delegation.
- D17 A limit hit is logged at INFO once per key per window (and a full IP store at most once per second; for the login IP map the full-store WARN is replaced by D26, join and preview keep the once-per-second rule), with the limit kind only (code review rounds 2-4, F3-F5). Decided by the orchestrator in the unattended run on the engineer's delegation.
- D18 (superseded by D20) Code-gate review F1 (the login IP limiter fails closed when its key map is full, as design decision 5 accepted) goes to issue #338 rather than this PR: every fix changes R14 or decision 5, and failing open weakens the brute-force protection, so the engineer chooses. Undo: fix it here instead. Decided by the orchestrator in the unattended run on the engineer's delegation.
- D19 Client IP key: an IPv6 client is keyed by its /64 prefix; IPv4 (and IPv4-mapped IPv6) by the full address. One key function serves every limiter in `common/RateLimitFilter` (login, join, preview) and the IP part of the D23 pair key. Review findings 1-2. Decided by the engineer, 2026-12-11.
- D20 When the login IP key map is full, a login from a new IP key is let through uncounted (fails open); the email limits still apply. Join and preview keep failing closed (#338 stays open for them). This closes #338 for login and replaces D18's fail-closed acceptance. Finding 1. Decided by the engineer, 2026-12-11; the scope (login only) decided by the main agent.
- D21 (refined by D25) When an email store is full, a new failure is still recorded: the entry whose window ends soonest is evicted first. This replaces D9. Finding 2. Decided by the engineer, 2026-12-11.
- D22 The email check reserves a slot atomically before the password check (count and reject at the limit in one step) and gives it back on success (which resets anyway) and on `ACCOUNT_DEACTIVATED`; the "concurrent attempts may exceed the limit" allowance is removed. Finding 3. Decided by the engineer, 2026-12-11.
- D23 Email failures are counted per (normalised email, IP key) pair and per email. Pair limit `teachdash.rate-limit.login-email-ip.max` = 10 per `.window` 15m: a pair at its limit gets 429 for that pair only. Email limit `teachdash.rate-limit.login-email.max` = 100 per `.window` 15m (raised from 10): at it every login for that email gets 429 from any IP. Only `INVALID_CREDENTIALS` counts for both; success resets the pair and the email counter; `ACCOUNT_DEACTIVATED` does neither. Same 429 status, code and `Retry-After` header for any email. `infra/docker-compose.dev.yml` raises `TEACHDASH_RATE_LIMIT_LOGIN_EMAIL_IP_MAX` like the others (D16). Finding 4. Decided by the engineer, 2026-12-11; the numbers (10, 100, 15m) and the longer-Retry-After rule when both limits apply decided by the main agent.
- D24 The limited check returns the `Retry-After` and the "first hit in window" log flag from one lookup, so the INFO line cannot be missed. No spec change. Finding 5. Decided by the engineer, 2026-12-11.
- D25 Eviction when an email store is full: the entry with the soonest window end among entries still below their limit goes first; only if every entry is at its limit is the soonest-ending locked one evicted. A locked email therefore stays locked after a flood of new keys while any below-limit entry exists. Replaces the plain "soonest window end" rule of D21. Finding F10. Decided by the engineer, 2026-12-11.
- D26 Keep fail-open for the login IP map (D20). The gap (a filled map leaves new IP keys uncounted; per-email and pair limits still cap guesses per account) is named in design Risks, and a WARN log is written while the login IP map is full and a new key is let through, at most once per minute. Finding F11. Decided by the engineer, 2026-12-11.
- D27 Details added by the main agent: an IPv6 zone id is dropped and an unparsable address is keyed by its raw string (F18); a slot is released on an unexpected error and only in the window it was reserved in (F17); student-enrolment R11 gets a MODIFIED delta for the IPv6 key (F14). Decided by the main agent on the engineer's delegation.

## Research

- **Code (researcher).** Pattern to reuse: `common/JoinLinkRateLimitFilter` (`OncePerRequestFilter`, order `HIGHEST_PRECEDENCE + 20`, before security and CSRF; `ConcurrentHashMap` fixed windows; `max-keys` cap with a lazy sweep; `Clock` bean; `@Value` properties in `application.properties`; `Retry-After` clamped to 1..window; `ProblemJson` 429 `RATE_LIMITED`). The IP limit fits as a third path there. The email limit needs the parsed body, so it runs in the login flow before the password check (`AuthController`, `AccountService.authenticate`). Tests use `ApiTest` (Testcontainers), `TestClient.login`, `X-Forwarded-For` for the IP, `MutableClock testClock` to move windows and `@TestPropertySource` for limits (see `JoinLinkRateLimitTest`). `LoginTest`, `LoginTimingTest` and other login-heavy tests share the loopback IP and one cached Spring context, so the test properties raise the login limits (as for join and preview).
- **Web.** OWASP Authentication Cheat Sheet (throttle per account, not only per IP; generic responses), NIST SP 800-63B 5.2.2 (rate limiting, at most 100 consecutive failures), RFC 6585 section 4 (429 and `Retry-After`).

## Why

Login says whether an email is registered (accounts R2), and nothing limits the number of password guesses. Before real users join, guessing must be throttled per client and per account.

## What Changes

- `POST /api/auth/login` is limited per client IP: every attempt counts; over the limit gets 429 `RATE_LIMITED` with `Retry-After` (accounts R14).
- `POST /api/auth/login` is limited per (normalised email, IP key) pair and per normalised email: failed logins count, a success resets, a limited attempt gets 429 before any password check, with the same response for registered and unregistered emails (accounts R15).
- Two new limits as properties with defaults; no migration, no new dependency, no frontend.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `student-enrolment`: R11 (limit keyed by the IP key of accounts R14).
- `accounts`: R14 login limit per IP, R15 login failure limit per email; R2 (a rate-limited login gets 429) and R10 (no hash check for a rate-limited request) modified. `api-errors` lists no per-status codes, so it gets no delta.

## Impact

- Backend: `common/JoinLinkRateLimitFilter` (third path), a small email-failure limiter in `accounts`, `AuthController`/`AccountService` and the 429 header in the error handler; `application.properties` (four properties).
- Specs modified: accounts R2 (cross-reference to 429) and R10 (exception for rate-limited requests).
- Specs modified: student-enrolment R11 (the IP key rule of accounts R14 applies to join and preview; one IPv6 scenario).

## Out of scope

- Rate limiting `POST /api/me/password` and `POST /api/password-links` (issue #334).
- The login page's 429 message (issue #335).
- A shared store for several backend instances; CAPTCHA; account lockout notifications.
- Changing login error codes, response timing (accounts R10) or sessions.
