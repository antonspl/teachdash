# Design

## Context

Backend only, package `com.teachdash.common`. No migration, no new dependency (the constraint validator is plain Jakarta Validation, already in use).

R26 extends accounts R4-S8..S11 (a failed session check, a failed session save, a large response with a failed save), which already answer the coded 500. R26-S2 is not R4-S11: there the session save fails and stays failed; in R26-S2 the save is retried and succeeds, the response write fails, and only `handleExceptionInternal` can set the code. Keep them apart.

## Decisions

**D1. `LastResortErrorFilter` catches `ServletException`.** `FrameworkServlet` wraps a `DispatcherServlet` failure (for example an `@ExceptionHandler` that throws) in a `ServletException`, which `catch (RuntimeException)` misses. The filter catches `RuntimeException | ServletException` with the same body: log, `reset()`, write the coded 500, `flushBuffer()`. The headers already on the response (the security headers, cookies) are kept across `reset()`, except `Content-Length`, `Content-Type` and `Content-Encoding`, which describe the failed body (final-review fix). A committed response rethrows, as today (proposal D3). `IOException` stays as it is.

**D2. Every 500 the handler builds is `INTERNAL_ERROR`.** R26 covers the 500s produced by `ApiExceptionHandler` and `LastResortErrorFilter` while the response is not committed; `sendError` and `/error` 500s without a code stay out of scope (proposal D9, D12). `ApiExceptionHandler.handleExceptionInternal` checks `status.value() == 500` first: it replaces the body with a problem that has code `INTERNAL_ERROR` and no `detail` (`HttpMessageNotWritableException` carries "Failed to write request"). Other statuses keep `HttpStatus.name()` and Spring's detail (proposal D4). The #23 case: the session save runs inside Jackson's write, the retry succeeds, so `LastResortErrorFilter` never runs and the handler is the only place that can fix the code. For status 500 it also logs at error level (`log.error`, the exception and no user-supplied text), as `handleUnexpected` does; without it the failed write would leave no trace (constitution section 5, proposal D10).

**D3. Filter order.** `SecurityConfig.addFilterAfter(new SessionRevocationFilter(users), CsrfFilter.class)` replaces `SecurityContextHolderFilter.class`. `CsrfFilter` runs after `SecurityContextHolderFilter` and after `HeaderWriterFilter`, so the security headers are already set when the revocation filter's 500 is written, and a request without a token is refused before the user lookup. Only this anchor changes; #334 and #556 change the order later.

**D4. Accepted consequence (proposal D6).** A revoked or deactivated session that POSTs, PUTs, PATCHes or DELETEs without a valid CSRF token now gets 403 `CSRF_INVALID` and not 401. The session is not revived: the next request that carries a token is rejected as before (accounts R6-S4, R8-S3). A GET is unaffected.

**D5. Password length in code points.** `@Size(min = 8)` counts UTF-16 units. A new constraint `@MinCodePoints(8)` (in `common.validation`, validator uses `String.codePointCount`) replaces it in `BcryptPassword`; `FieldErrorCodes.codeOf` maps it to `TOO_SHORT` (it dispatches on the constraint type). `@NotBlank` and `@MaxUtf8Bytes(72)` stay. `BcryptPassword` is the one place all new-password paths use (link, profile, join, `AdminBootstrap`), so no caller changes. `AdminBootstrap` reuses the constraint through `requireValidVariables`: a short environment admin password fails startup with an `IllegalStateException`, not a 400, and has no scenario (proposal D11). The frontend rule is #726.

**D6. Test-only hooks (proposal D2).** R26-S1 uses a controller and an `@ExceptionHandler` in the test sources that throws, like `BodyIntegerTestController`; nothing is added to production. R26-S2 uses a database trigger that fails only the first session update (as reproduced in #23) and asserts the logged error carries the exception class and no request text. R27-S1 reuses the spy-bean approach of `SessionRevocationFilterTest` with a GET, so the CSRF check passes and the lookup is reached; R27-S2 asserts no user lookup through the spy's interaction count.

**D7. Pass-1 rule (proposal D8).** Each scenario's test is run before any production change. A test that is green before the fix proves the finding false: its scenario and the matching part of the requirement are removed from the delta and the drop is logged in the PR, the test is not forced red. Likely candidates: none known; #23 and the emoji case were reproduced.

## Risks

- A `ServletException` caught by the filter may hide a wrapped client error that Tomcat answered with 4xx. Only exceptions that reach the filter are caught, and `sendError` paths do not throw, so this is accepted.
- D4 changes the status for an already-revoked session sending a tokenless write; no frontend flow does this, as the SPA always sends the token.
