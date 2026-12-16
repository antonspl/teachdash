# Design

## Context

Research (code and specs, 2026-12-16):

- The join preview is `student-enrolment` R9 and its limit R11 (S1 style: limit 2 per 10 minutes via `@TestPropertySource`, 3 requests, third 429 with `Retry-After` between 1 and 600). The IP key rule is in `accounts` R14 (full IPv4, /64 for IPv6); the limit runs before CSRF and validation.
- `RateLimitFilter` (order HIGHEST+20) picks its limiter by POST and exact servlet path, counts rejected requests, and the preview limiter fails closed when its key map is full. Properties `teachdash.rate-limit.preview.max` and `.window` and one shared `teachdash.rate-limit.max-keys` (100000, for every limiter) are in `application.properties`; `application-test.properties` lifts every limit to 1000000.
- `SecurityConfig` permitAll POST list: login, `/api/password-links`, join preview, join. CSRF applies to all.
- `PasswordLinkService.use()` finds the row by SHA-256 hash, then the user; a deactivated account answers 401 before the used or expired check answers 410. `store()` marks a replaced link used, so a link is usable when its row exists, `used_at` is null, `expires_at` is after now and the user is active. The 410 body (`type`, `title`, `status` 410, `code` `LINK_INVALID`) holds no link data. There is no reusable read-only method.
- R4 on main has 428 characters; no other spec cites it. `/api/languages` is already public through its own spec.
- #727 and #731 touch neither R4 nor the permitAll matcher. #731 adds R31, R32 and limiters for `/api/password-links` and password change.

## Goals / Non-Goals

Goals: a read-only check with one unusable answer, rate limited per IP. Non-goals: frontend, changes to R7, a role check.

## Decisions

### D1. R4 names today's public endpoints
The body is "An endpoint SHALL require a session, except login (R2), set-password-by-link (R7), link check (R29), join preview and join (student-enrolment R9), `/actuator/health` and any endpoint its own requirement makes public", plus the admin sentence, the CSRF 403 sentence and the session-start sentence, kept as they are. Reason: R2, R7 and student-enrolment R9 never say "public", so a bare "unless its own requirement says it is public" would not hold for them; naming them keeps those requirements unedited, and #418 and #522 still add public endpoints without editing R4. This is the issue's own form, so it is routine. Undo: reword R4. R4-S1 to S11 keep their text and IDs.

### D2. Fail closed
When the key map is full, a request from a new key gets 429, like the preview (the issue says "like the join preview"). Reason: a flood of new keys cannot turn the endpoint into a free token oracle. Undo: one constructor flag of the limiter.

### D3. Sessions are ignored
A caller with any session gets the same answer as a visitor. Reason: the endpoint reads only the link row and returns no account data, so nothing more is exposed. Undo: add a role check.

### D4. Timing
An unknown token costs one query, a known one two. Accepted: tokens are random and only their hash is stored; no bcrypt. Routine.

### D5. R7 unchanged
Using a deactivated-account link still answers 401 `ACCOUNT_DEACTIVATED`. The check answers 410 for it so a stranger holding a token cannot learn that an account is deactivated. Covered by R29-S4.

### D6. Properties
`teachdash.rate-limit.password-link-check.max` (120) and `.window` (10m) in `application.properties`, as the preview. The check uses the shared `teachdash.rate-limit.max-keys`, with no own max-keys property. `application-test.properties` lifts `.max` to 1000000; scenarios that test the limit set their own values with `@TestPropertySource`, R30-S3 also sets the shared max-keys to 1. `RateLimitFilter` keeps `Map.of`: it has 7 entries now, 8 with this change and 10 after #731 as well, which still fits (the limit of `Map.of` is 10).

### D7. Implementation sketch
- A request record `PasswordLinkCheckRequest(@NotBlank @Size(max = 64) String token)` with `toString` that hides the token (constitution section 5).
- `PasswordLinkController` gets `@PostMapping("/check")` returning 204 or throwing the existing `LINK_INVALID` exception; the handler logs nothing about the token.
- `PasswordLinkService` gets a read-only method (for example `isUsable(token)`): row by hash, `used_at` null, `expires_at` after now, user active, the same conditions as `use()` but a deactivated account is also "not usable". It takes no lock and writes nothing; the same private helper serves both methods where it fits.
- `SecurityConfig` adds `/api/password-links/check` to the permitAll POST matcher; CSRF stays on.
- `RateLimitFilter` gets a new limiter entry keyed by the exact servlet path `/api/password-links/check` (so a percent-encoded path is limited too, as in student-enrolment R11-S4), before CSRF and validation as in R14 (R30), fail closed, with its own `.max` and `.window` properties.

## Flyway migrations

None.

## Dependencies

None.

## Risks / Trade-offs

- Merge conflicts with #727 and #731 are expected in `RateLimitFilter` (limiter map), `application.properties`, `application-test.properties` and the tail of the `accounts` spec (R29 and R30 against R31 and R32); the second change to merge resolves them by keeping both sides.
- The 429 and the 410 answers differ, so a rate limited caller learns nothing about a token; the limit makes guessing a 43-character random token (32 bytes, base64url; the request accepts up to 64) impractical.
- A flood of new IP keys can fill the key store and, with fail closed (D2), block every new visitor's check for the window, so the frontend cannot show the link state. This is the same exposure as the join preview and is tracked as #735.
