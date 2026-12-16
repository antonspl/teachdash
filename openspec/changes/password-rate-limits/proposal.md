# Password rate limits

## Clarifications

Source: issue #334 "[BE] Rate-limit password change and password links" (#337 is closed into it). Unattended run: every decision below was made by the main agent on the engineer's delegation; each is the option easiest to undo.

Decided by the main agent on the engineer's delegation (unattended run):

- D1 The IP limits of R31 and R32 go into `common/RateLimitFilter` (the filter that already limits login, join and preview, before the security chain), one bucket per path with its own properties as the issue says; a full key store lets a new key through uncounted, as login (accounts R14).
- D2 An over-limit request to `/api/me/password` or `/api/password-links` gets 429 even when it has no session, no CSRF token or an invalid body, as login does under R14.
- D3 The per-user limit lives in `AccountService.changePassword`, keyed by user id, before the bcrypt check. A slot is reserved atomically before the check, kept on 400 `WRONG_PASSWORD`, all counters reset on success, and the slot is released on any other outcome (including 401 for a stale session version after a correct password). The store is bounded by `teachdash.rate-limit.max-keys` with the eviction rule of R15 (the soonest-ending entry below its limit first). Over the limit: 429 `RATE_LIMITED` with `Retry-After`, nothing changes.
- D4 Size: only ADDED requirements count (workflow); R31 and R32 are 2, within the backend limit of 3. The issue's size note (one over, accepted) is answered by this rule; R14 and R15 are MODIFIED and do not count.
- D5 Shortening R14 and R15 below 500 characters changes no behaviour. Detail moves into the existing scenarios or into design.md (the normalisation of the email key, the atomic reserve and the release rules); the rules no scenario states stay as short sentences in the requirement (R14: the zone id and raw-string keying; R15: the eviction order). Every scenario ID and number is kept.
- D6 Test passwords in the new tests have 8 or more code points; main already has `@Size(min = 8)` on `@BcryptPassword`, and 8 code points stays the minimum.

Spec-critic round 1 decisions (main agent, unattended delegation):

- D7 (F1) The release rule of D3 stays; R31-S4 becomes a service-level scenario (`AccountService.changePassword` with the correct password and an older session version: 401, slot released, user counter unchanged), because the session filter makes it unreachable over HTTP.
- D8 (F2) R14 text keeps "also IPv4-mapped IPv6" as a key rule.
- D9 (F3) R31-S17 added: the user counter resets after the window.
- D10 (F4) `Locale.ROOT` normalisation and the `ACCOUNT_DEACTIVATED` give-back do not fit R15 under 500 characters; they stay in R15-S6 and R15-S7 and in design 5; behaviour is unchanged.
- D11 (F5) The filter's full-store warning names the path, not "Login" (task 3.1, design 9).
- D12 (F6) R31-S2 is reworded (which password and which session in each step).
- D13 (F7) D6 rationale corrected.

Pass-1 decisions (main agent, unattended delegation):

- D14 R31-S3 passes before implementation and is kept as a guard (it fails if rejected requests are counted); the pass-1 reviewer found it not vacuous (`reviewer-1.md`).
- D15 R14-S9 is a new test method in the existing `LoginIpRateLimitTest`; no existing test changed.
- D16 Reviewer-1 F1 (low, many Spring contexts) is filed as #732, not fixed in the PR.

Pass-2 decisions (main agent, unattended delegation):

- D17 Approved test R31-S13 fixed in pass 2: its `used_at` query threw on a null value before `assertNull` ran; it now asserts `used_at is null` on the single token row. Same check, no assertion removed.
- D18 Approved test R32-S3 fixed in pass 2: the 401 login and 401 `/api/me` checks ran after the second link use had set the password; they now run right after the limited attempt, as the THEN says. No assertion removed or changed.
- D19 The per-user limiter logs "Rate limit hit: password-change-user" once per window, without user id, IP or password (design 9).

## Research

- **Code (researcher-1).** `common/RateLimitFilter` is a servlet filter before the security chain with a map from path to `Limiter` (fixed window per key, `max-keys` cap, `Retry-After` clamped to 1..window, 429 through `ProblemJson`); a new path is a constant, two `@Value` properties and a map entry; login uses `failOpenWhenFull`. `LoginEmailLimiter` holds per-email and pair counters (reserve, release, reset) and is called from `AccountService.authenticate`. `AccountService.changePassword` throws 400 `WRONG_PASSWORD` (field `currentPassword`) before it hashes the new password; the other exits are 401 for an unknown user and 401 for a stale session version after the check. `/api/me/password` needs a session and CSRF and validates `ChangePasswordRequest`; `/api/password-links` is `permitAll`, needs CSRF and validates `SetPasswordRequest`. The filter runs before the security chain, so an over-limit request gets 429 even without a session or CSRF token.
- **Specs.** R14 is 1075 and R15 is 1364 characters on main; PR #727 touches `SecurityConfig` and the password minimum and appends R26-R28, not `RateLimitFilter`. The check endpoint of #556 does not exist on main.

## Why

Anyone logged in with a stolen session (or a bot with a session cookie) can guess the current password through `POST /api/me/password`, and anyone can guess or flood password links. Login is limited (R14, R15); these two endpoints must be limited the same way before real users join.

## What Changes

- `POST /api/me/password`: failed current-password checks are limited per user and every attempt per client IP key (accounts R31).
- `POST /api/password-links`: every attempt is limited per client IP key (accounts R32).
- Three property pairs with defaults, lifted in `application-test.properties` and `infra/docker-compose.dev.yml`: `teachdash.rate-limit.password-change-ip`, `password-change-user` and `password-link-ip` (`.max` and `.window`). No migration, no new dependency, no frontend.
- R14 and R15 are rewritten shorter (no behaviour change) and gain the guard scenarios R14-S9, R15-S18 and R15-S19 (from #337).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `accounts`: R31 (password change limits) and R32 (set-password-by-link limit) added; R14 and R15 modified (shorter text, three guard scenarios).

## Impact

- Backend: `common/RateLimitFilter` (two paths), a per-user failure limiter in `accounts.domain` and its use in `AccountService.changePassword`, `application.properties` (six properties), `application-test.properties`, `infra/docker-compose.dev.yml`.
- Specs: accounts R31, R32 added; R14, R15 modified.

## Size

2 ADDED requirements (R31, R32), within the backend limit of 3; the MODIFIED R14 and R15 do not count. The issue noted "one over the limit"; under the workflow rule only ADDED requirements count, so no split is needed. R14-S9, R15-S18 and R15-S19 guard existing behaviour and may pass at pass 1.

## Out of scope

- The password-link check endpoint of #556: it has its own limit and is not counted here (it does not exist on main yet).
- The frontend messages for 429 on these two forms.
- Login limits other than the three guard scenarios; R26 onward (PR #727).
- A shared store for several backend instances; CAPTCHA; lockout notifications.
