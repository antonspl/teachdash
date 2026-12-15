# Proposal

## Clarifications

Issue #22 (error filter, filter order and password length from the PR #17 review; #23 is closed into it). The run is unattended and backend only. Decisions, each decided by the main agent on the engineer's delegation, unattended run:

1. **D1.** R26 THEN reuses the wording of accounts R4-S8: "the response is 500 with code `INTERNAL_ERROR` and no internal details in the body".
2. **D2.** R26-S1 is provoked in the test by a test-only controller plus a test-only exception handler that throws; there is no production hook.
3. **D3.** `LastResortErrorFilter` treats a `ServletException` like a `RuntimeException`; with a committed response it rethrows, as today.
4. **D4.** "Every 500" means status 500 only; other 5xx (for example 503) keep their status-name code.
5. **D5.** R28: a custom constraint that counts code points replaces `@Size(min = 8)` in `BcryptPassword`; the field error code stays `TOO_SHORT`; `@MaxUtf8Bytes(72)` stays.
6. **D6.** R27 consequence, accepted: a revoked or deactivated session that POSTs without a valid CSRF token gets 403 `CSRF_INVALID` instead of 401. The session is still rejected on its next request that carries a token (design D4).
7. **D7.** The frontend rule (`frontend/src/passwordRules.ts`, web-auth R5, counts UTF-16 units) is out of scope; follow-up issue #726.
8. **D8.** Pass-1 rule from the issue: each finding is first proven with a failing test. If a test is green before the fix, its scenario and the matching part of the requirement are dropped from this change and the drop is logged, not forced red.

Research angles: none agreed beyond the code reading in the design.

## Why

The review of PR #17 found three gaps: a failure wrapped in a `ServletException` or a failed response write ends in Tomcat's page or a wrong error code; `SessionRevocationFilter` runs before `CsrfFilter`, so its 500 lacks security headers and a cross-site POST costs a user lookup; and `@Size(min = 8)` counts UTF-16 units, so 4 emoji pass as a password.

## What Changes

- `LastResortErrorFilter` also catches `ServletException` and answers the coded 500.
- `ApiExceptionHandler.handleExceptionInternal` answers every status-500 response with code `INTERNAL_ERROR` and no `detail`.
- `SecurityConfig` places `SessionRevocationFilter` after `CsrfFilter`.
- `BcryptPassword` requires at least 8 code points; the 72-byte limit stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `accounts`: ADDED R26, R27, R28. No existing requirement is modified.

## Out of scope

- The frontend password rule (#726).
- The `AdminBootstrap` start with two instances, the Colima socket override, `sendError` bodies without a `code`, and the four "not checked" cleanups of the review (issue #22, "Decisions").
- The reset-link-after-deactivation point of "Before production" (#555; it does not exist on main).
- Changes to the filter order beyond `SessionRevocationFilter` after `CsrfFilter` (#334 and #556 touch it later).

## Impact

`backend`: `common/LastResortErrorFilter`, `common/ApiExceptionHandler`, `common/SecurityConfig`, `common/validation/BcryptPassword` and a new constraint validator. No migration, no new dependency, no API shape change besides the codes above.
