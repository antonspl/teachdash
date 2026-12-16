# Proposal: password-link-check

## Clarifications

Issue #556. The run is unattended; every decision below was decided by the main agent on the engineer's delegation, taking the option easiest to undo (the engineer's words are in the state block of issue #556).

1. **D1.** `accounts` R4 becomes a rule with no list of today's public endpoints: "An endpoint SHALL require a session unless its own requirement says it is public; `/actuator/health` is public", plus the admin, CSRF 403 and session-start CSRF replacement sentences. Reason: the issue's goal is that #418 and #522 add public endpoints without editing R4. Deviation from the issue's parenthetical list of endpoints: **Engineer must look.** Undo: put the list back into the R4 text.
2. **D2.** The check's limiter fails closed when its key store is full, like the join preview. Undo: one constructor flag.
3. **D3.** A caller with any session (teacher, admin, student) gets the same 204 or 410 as a visitor; the endpoint ignores the session. Reason: it reads only the link row and returns no account data. Undo: add a role check.
4. **D4.** Unknown tokens cost one query and known tokens two; the timing difference is accepted (tokens are random, only their hash is stored, no slow hash). Routine.
5. **D5.** `accounts` R7 is unchanged: using a deactivated-account link still answers 401 `ACCOUNT_DEACTIVATED`; R29 says the check answers 410 for it (no state leak).
6. **D6.** Properties `teachdash.rate-limit.password-link-check.max` (120), `.window` (10m) and `.max-keys`, like the preview; tests lift `.max` in `application-test.properties`.
7. **D7.** A new request record with only `token` (`@NotBlank @Size(max = 64)`, `toString` hides it), a new endpoint on `PasswordLinkController`, the path in the permitAll POST matcher, a new read-only `PasswordLinkService` method; no lock, no write.

Research angle (one, done): code and specs of the join preview, its rate limit, CSRF, the password-link validity logic and the sibling changes #727 and #731. Conclusions are in `design.md` "Context".

## Why

Links now arrive by email, so a mailed link can be opened after it has expired or been used. The set-password page needs to tell the visitor that before asking for a password, without using the link and without letting anyone guess tokens or learn about an account.

## What changes

- New public endpoint `POST /api/password-links/check` (R29): 204 for a usable link, one identical 410 `LINK_INVALID` for every unusable one.
- It is rate limited per client IP key (R30), 120 requests per 10 minutes by default.
- R4 (modified) states public endpoints as a rule.

## Out of scope

- Any frontend page that calls the check (a separate frontend issue).
- Changing R7: using a link still answers as today.
- Limits for the set-password endpoint itself (#731).
- A role check on the endpoint (D3).

## Capabilities

- `accounts`: ADDED R29, R30; MODIFIED R4. Backend only, one layer. Two new requirements (the limit is 3).

## Impact

- Backend: `PasswordLinkController`, `PasswordLinkService`, `SecurityConfig`, `RateLimitFilter`, `application.properties`, `application-test.properties`, a new request record. No Flyway migration, no new dependency.
