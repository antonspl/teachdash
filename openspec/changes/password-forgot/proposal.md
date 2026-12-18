# Proposal: password-forgot

## Clarifications

Issue #522. The run is unattended; every gate and question is delegated to the main agent. Items 1-4 are the engineer's decisions; D1-D8 were decided by the main agent on the engineer's delegation (unattended run), taking the option easiest to undo.

Engineer's decisions:

1. The stop-list item "weakening access" is confirmed: a public `POST /api/password-resets` in `permitAll`, always 202 with the same body, per-IP and per-address limits, `{link}` only in `response` mode, an empty body in `smtp` mode. Do exactly as the issue says ("Да, делать как в issue"); anything beyond the issue text is a stop-list item.
2. `accounts` gets ADDED R18 and R19 only. R7 and R17 are not modified (PR #783 modifies them).
3. Reuse the `reset-password` template of #417, the language is the account's `MailLocale`, scenarios in `en` and `ru`; no new dependency or external service; mail goes through the outbox of #416.
4. The answer time must not depend on whether the account exists.

Decided by the main agent on the engineer's delegation (unattended run):

- **D1 Timing.** In `smtp` mode the request does only validation and the two limiters, then hands the lookup, link store and mail enqueue to an in-process background task and answers 202 at once. In `response` mode (dev and tests only, refused on https) the work runs in the request so the body can carry `{link}`; timing is not claimed there. No job row holds the address. Undo: run the work inline.
- **D2 Email field.** The existing `@EmailAddress` rule (R11, one rule per field); a malformed or blank address gets 400 `VALIDATION_FAILED` and a missing body 400 `MALFORMED_REQUEST` (the codes of R11), which reveal only the syntax the caller sent.
- **D3 Voiding.** A self-request stores a new link through the existing `store()`: a non-admin account voids only its own earlier unused self-requested links, so admin- or teacher-issued unused links stay valid; an admin account's self-request voids all that admin's unused links (the admin issuer rule of `store()`). No R7 edit.
- **D4 Swallowed failures.** The mail throttle 429 (#416) and `EMAIL_NOT_DELIVERABLE` 422 at enqueue are swallowed: link and mail are rolled back (no link stored), the answer is the same 202. The swallow happens outside the transaction.
- **D5 Body.** `response` mode: `{link}` only for an active account, an empty body otherwise. `smtp` mode: always an empty body.
- **D6 Who gets a link.** Any active account of any role (admin included, in `en`), with or without a password. Deactivated or unknown: nothing stored or mailed, same 202. A student removed by a teacher whose account is still active is an active account.
- **D7 Limits.** A per-address limiter like `LoginEmailLimiter`: one counter per normalised address, counts every well-formed request before the account lookup (unknown addresses too), defaults 3 per 1h, a full store evicts below-limit keys first. A per-IP `RateLimitFilter` entry, 10 per 10m, before CSRF and validation, a full store lets a new key through uncounted (R14/R32 pattern). Both answer 429 `RATE_LIMITED` with `Retry-After`; both lifted in `application-test.properties`.
- **D8 Logs.** No address, link, token or IP key in logs, exception messages or metrics; the request DTO hides the address in `toString`.

- **D9 Queue (spec critique F3).** The background executor has a bounded queue. A task it rejects is dropped (nothing stored, nothing mailed, outcome code logged) and the answer is the same 202. On shutdown queued tasks are lost and the user asks again.
- **D10 Response mode (spec critique F5, Q1).** `{link}` in `response` mode stays as the issue and decision 1 say (dev and tests only, guarded by R17). Tightening the guard would modify R17, which open PR #783 modifies, so it is out of this change; follow-up issue #786. Engineer must look.
- **D11 Test handles (pass 1).** The background executor is its own interface `PasswordResetExecutor` (bean `passwordResetExecutor`), not `java.util.concurrent.Executor`, so Spring Boot keeps its `applicationTaskExecutor`; tests replace it with `@TestBean`: a same-thread executor by default, a holdable one (latch, no sleeps) for R18-S11 and one that rejects every task for R18-S18. "Same answer" compares every response header except `Date`. R18-S13 uses `"c,d"@example.com`, which passes `@EmailAddress` and is undeliverable (as `AdminMailedLinksUndeliverableTest`). Undo: change the bean type and the test configs.
- **D12 R19-S10 validation half (pass-1 review F2).** A malformed address is a different limiter key, so that half of the test cannot fail; the body has one field, so no invalid body can carry the account's address. Kept as specified; follow-up issue #787.
- **D13 Approved test changed (pass 2, decided by the orchestrator on the engineer's unattended delegation).** `PasswordResetHeldTest` (R18-S11) lost the line `worker.runDue()` after the release: the THEN asks for one mail job, not a sent mail, and the worker erases the job payload, so `jobsFor` could not find the job by address. No assertion changed; the code-gate review found it does not weaken the scenario. The two lifted password-reset `.max` values in `application-test.properties` moved from the slice 1 commit into the same test-only commit (b794181c, 512a555b), so the tests re-request covers one test-only range. Undo: restore the line and run the worker after the job assertions. Engineer must look.
- **D14 `RateLimitFilter` constructor overload (pass 2).** A package-private overload of the old constructor, used only by the approved `RateLimitFilterIpKeyTest`, keeps that test unedited (password-reset IP limit 10 per 10 minutes, as in `application.properties`). Undo: update the test's constructor call and delete the overload.
- **D15 Swallow kept with direct tests (code-gate review F1, F2).** The `TransactionTemplate` and the catch of design D2 stay; new unit tests `PasswordResetServiceTest` (a throttled address returns normally with no link or job; another `ApiException` propagates) and `BoundedPasswordResetExecutorTest` (the task beyond pool and queue is rejected; work runs on a `password-reset-` thread) prove them. Undo: delete the two test files.

Research (two angles, done): A, the backend issuance path, mail outbox, limiters, security config and logging; B, the interaction of the spec with R7, R8, R16, R17 and PR #783. Conclusions are in `design.md` "Context".

## Why

A teacher or student who forgot the password has no way back except asking an admin or teacher. Links now arrive by email, so the account owner can ask for one themselves, without telling a stranger whether an address has an account.

## What changes

- New public endpoint `POST /api/password-resets` (R18): same 202 for every well-formed address; an active account gets a reset-password mail with a new link (R7); `{link}` in the body only in `response` mode (a further link-returning endpoint beside R17's list, nothing mailed there).
- In `smtp` mode the answer is sent before the account work, so its time does not show whether the account exists.
- Rate limits per client IP (10 per 10 minutes) and per normalised address (3 per hour) (R19).

## Out of scope

- The frontend page that asks for a reset (a separate frontend issue).
- Editing R4, R7, R8, R16, R17 (they are only referenced); a role or session check on the endpoint.
- Changing the reset-password mail template or the outbox.
- A confirmation or CAPTCHA step.

## Capabilities

- `accounts`: ADDED R18, R19. Backend only, one layer. Two new requirements (the limit is 3). No modified requirement.

## Impact

- Backend: a new controller or endpoint with a request record, a new service, the per-address limiter, `PasswordLinkService`, `SecurityConfig`, `RateLimitFilter`, `application.properties`, `application-test.properties`. No Flyway migration, no new dependency.
