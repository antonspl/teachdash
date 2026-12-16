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

Fix round 1 (spec critic), each decided by the main agent on the engineer's delegation:

9. **D9 (F1).** R26 is narrowed to status-500 responses produced by `ApiExceptionHandler` and by `LastResortErrorFilter`. `sendError` and `/error` 500s without a code stay out of scope (issue #22 out-of-scope list).
10. **D10 (F2).** The 500 that `handleExceptionInternal` now answers is logged at error level with the exception and no user-supplied text (constitution section 5).
11. **D11 (F3).** R28 names the paths it proves: set-password link, profile, join link. The environment admin password is dropped from the requirement text; `AdminBootstrap` reuses the constraint (startup fails, not a 400) and has no scenario. R28-S4 covers the join link.
12. **D12 (F4).** R26 holds only while the response is not committed.
13. **D13 (F5).** R27-S1 uses a GET with a session, so the CSRF check passes and the user lookup is reached.
14. **D14 (F6).** The design cross-references accounts R4-S8..S11 and says how R26-S2 differs.
15. **D15 (F7).** Issue, already handled by #726; no artifact change.

Pass 1 (tests), each decided by the orchestrator on the engineer's delegation, unattended run:

16. **D16.** R28-S3 (8 Cyrillic letters accepted) was green before the fix, and its THEN said 200 where `/api/me/password` answers 204. Under D8 and the pass-1 rule (every scenario test fails at its THEN) the scenario is dropped from the delta; its test stays in `PasswordCodePointsTest` as an untagged regression guard (no scenario ID), so the new constraint cannot reject a valid multi-byte password unnoticed. Undo: re-add the scenario with "204" and tag the test. The R28 requirement text is unchanged (S1, S2, S4 prove it).
17. **D17.** R26-S2 is kept: its first test passed only because the test's trigger rolled back its own "first update done" flag, so every session save failed and `LastResortErrorFilter` answered. The trigger is fixed to use a sequence, which survives the rollback, so only the first save fails, as in #23.
18. **D18** (decided by the main agent on the engineer's delegation; F1). `handleExceptionInternal` passes a committed response to Spring's default handling before the status-500 branch, as R26 and D2 already say ("while the response is not committed"). No new test: a committed-response abort is not reproducible in the test stack without new test-only machinery; the code-gate re-review checks it.
19. **D19** (decided by the main agent on the engineer's delegation; F2). The R26 clause about other 5xx statuses is dropped: it had no scenario and stated Spring's default behaviour. Undo by restoring the clause with a scenario.
20. **D20** (decided by the main agent on the engineer's delegation; F3). The vacuous `size=100` log assertion in `FailedResponseWriteTest` (R26-S2) is replaced by an assertion on text that could actually leak (a teacher email from the listed response or the request), so the scenario keeps the same number of assertions and a stronger one. Approved-test change, reviewed by a fresh reviewer and re-requested at the tests gate.

Research angles: none agreed beyond the code reading in the design.

## Why

The review of PR #17 found three gaps: a failure wrapped in a `ServletException` or a failed response write ends in Tomcat's page or a wrong error code; `SessionRevocationFilter` runs before `CsrfFilter`, so its 500 lacks security headers and a cross-site POST costs a user lookup; and `@Size(min = 8)` counts UTF-16 units, so 4 emoji pass as a password.

## What Changes

- `LastResortErrorFilter` also catches `ServletException` and answers the coded 500.
- `ApiExceptionHandler.handleExceptionInternal` answers every status-500 response it builds with code `INTERNAL_ERROR` and no `detail`, and logs it at error level.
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
