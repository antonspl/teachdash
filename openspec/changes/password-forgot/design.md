# Design

## Context

Research (code and specs, 2026-12-18):

- `PasswordLinkService` has `issueMailedLink(userId, issuerId, purpose)`, `issueResetLink` and `store()`. A non-admin issuer voids only its own unused links, so a self-request leaves admin-issued unused links usable. Template `reset-password` and `MailLocale.of(nativeLanguage)` exist (#417); an account with no native language (admin) gets `en`.
- `MailService.enqueue` is a DB insert (mandatory transaction). The mail throttle (R16) throws 429 inside that transaction, so catching it inside gives `UnexpectedRollbackException`; `requireDeliverable` may throw 422 `EMAIL_NOT_DELIVERABLE`.
- A known and an unknown address differ by several DB writes, with no bcrypt to equalise them. So the answer must not wait for them (D1).
- `RateLimitFilter` picks its limiter by POST and exact servlet path; its `Map.of` is full (10 pairs). `LoginEmailLimiter` is the model for the per-address limiter.
- Public POSTs need the CSRF token like login. R4 already allows any endpoint its own requirement makes public; R7, R8, R16, R17 forbid nothing here and agree with PR #783's R7/R17 text. No other open PR touches R18, R19, `RateLimitFilter` or `SecurityConfig`.
- No log line holds an address, link or token today; request DTOs hide fields in `toString`.

## Goals / Non-Goals

Goals: a self-service reset that tells a stranger nothing about accounts, in both delivery modes, with limits. Non-goals: frontend, editing R4/R7/R8/R16/R17, new template, CAPTCHA.

## Decisions

The decisions D1-D8 are in the proposal's Clarifications; the technical form follows.

### D1. Background work in `smtp` mode
- A `PasswordResetController` (`POST /api/password-resets`) validates the request, and the two limiters have already run (D7). In `smtp` mode it submits the work to a dedicated in-process executor bean (for example `passwordResetExecutor`, a small pool) and returns 202 with no body. The task calls the service: find the active account by normalised address, then issue and mail the link (D3, D4). Failures other than D4 are logged by outcome only (no address) and dropped.
- In `response` mode the same service call runs in the request and the body is `{link}` or empty (D5).
- The per-IP and per-address limits (D3) bound the load, so the executor is a small pool with an ordinary queue.
- Test form of the timing scenario (R18-S11): the test config replaces the executor bean with one the test can hold and release (a latch around the task). While it is held, the 202 for the known and the unknown address arrive with identical headers and empty bodies, and the database has no new link and no `mail.send` job; after the release the known account has the link and the job and the unknown address has nothing. Other scenarios use a same-thread executor so the work has run when the response arrives.

### D2. The swallow runs outside the transaction
The service method is not `@Transactional`. It runs the issue and the enqueue in one `TransactionTemplate` callback, as `PasswordLinkService.use` does, and catches the throttle 429 and `EMAIL_NOT_DELIVERABLE` outside it: the callback's rollback leaves no link and no job. Catching inside would give `UnexpectedRollbackException`.

### D3. Request and limiters
- A request record `PasswordResetRequest(@NotBlank @EmailAddress String email)` (the R11 rule, nothing new), `toString` hides the address (constitution section 5).
- `RateLimitFilter` gets an entry for the exact path `/api/password-resets` with `teachdash.rate-limit.password-reset-ip.max` (10) and `.window` (10m), before CSRF and validation, a full store lets a new key through uncounted. The map now has 11 pairs, so it uses `Map.ofEntries` (`Map.of` stops at 10).
- A new `PasswordResetEmailLimiter` like `LoginEmailLimiter`: one counter per normalised address (trim, lower case), `teachdash.rate-limit.password-reset-email.max` (3) and `.window` (1h), counts every request that passed CSRF and validation before the lookup, so unknown addresses count too. A full store evicts below-limit keys first, then the soonest-ending entry. A request over the limit is a coded 429 with `Retry-After` in whole seconds; the controller calls the limiter after validation and before submitting the work.
- All four properties are in `application.properties`; `application-test.properties` lifts the two `.max` values to 1000000; limit scenarios set their own values with `@TestPropertySource`.

### D4. Security
`SecurityConfig` adds POST `/api/password-resets` to the permitAll matcher; CSRF stays on.

### D5. Logs
Nothing logs the address, the link, the token or an IP key; the swallow and drop paths log an outcome code only. R18-S16 reads the captured log output.

## Flyway migrations

None.

## Dependencies

None.

## Risks / Trade-offs

- A reset mail can be delayed or lost if the process stops between the 202 and the background task; the user asks again, bounded by R19. Accepted in `smtp` mode to keep the answer time equal.
- `response` mode makes the timing differ; it is refused on https (R17), so it is dev and tests only.
- A flood of distinct addresses can fill the address store; below-limit keys are evicted first, so an address already at its limit stays limited.
- Merge conflicts in `RateLimitFilter` and the properties files are possible with other open changes; keep both sides.
