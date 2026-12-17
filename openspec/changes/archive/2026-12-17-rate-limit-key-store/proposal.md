# Rate limit key store

## Clarifications

Source: issue #735. Unattended run: the engineer's three decisions were given by AskUserQuestion; every other decision was made by the main agent on the engineer's delegation.

Engineer's decisions (given 2026-12-16 by AskUserQuestion):

1. Fail-open (for any endpoint) is excluded: it weakens access protection. The run picks between evicting the oldest keys and a separate global cap (or a combination), after a researcher compares them against the limiter code and the endpoints that use it; it takes the option easiest to undo, and the choice goes under "Engineer must look".
2. Whatever is chosen must not let an attacker reset or bypass their own per-key limit more cheaply than today (for example by flooding keys to evict their own counter); the spec has a scenario for it.
3. No new dependency.

Decided by the main agent on the engineer's delegation:

- D1 Option (c): when a new key finds the store full, expired windows are dropped first; if it is still full, windows below their limit are dropped, lowest count first, ties oldest window start; a window at or over its limit is never dropped; if nothing can be dropped, the new key gets 429 as today. It applies to the 4 fail-closed Limiters (7 POST paths: join preview, join, password-link check, and the share Limiter of preview, preview/lesson, copy, copy-course), wider than the issue's list because the share paths have the same exposure and the same code. Why lowest count first: to evict an under-limit counter near its limit the attacker must first fill the store with windows of a higher count, which costs far more requests than using another IP, so no reset is cheaper than today. Undo: revert one method in `RateLimitFilter`.
- D2 The fail-open limiters (accounts R14 login, R31, R32) and the limiters outside the filter (`LoginEmailLimiter`, `PasswordChangeLimiter`, `LiveDraftRateLimiter`) are unchanged. Undo: not applicable, nothing changes.
- D3 `teachdash.rate-limit.max-keys` stays one shared value; no new config. Undo: not applicable.
- D4 Spec shape: no ADDED requirement; accounts R30, student-enrolment R11 and content-sharing R6 are MODIFIED, each copied in full from `main`. R8 and R10 of content-sharing refer to "the budget of R6" and define no limit of their own, so the share rule belongs in R6 only. To stay under 500 characters R30, R11 and R6 are shortened: their detail already lives in scenarios (R30-S2 and R11-S2 for other IPs and endpoints, R6-S1 to S3 for the 404, 400, 401 and 403 answers; R30 keeps its default 120 per 10 minutes in the text, R6 points at R6-S3 for the exact 401 and 403 answers); no behaviour changes and every scenario ID is kept. R30-S3 extends its THEN: its GIVEN makes IP 1 reach its limit first, and the THEN asserts 429 for IP 2 and also for IP 1 (it was counted and answered 204 when a key was never dropped). Undo: revert the three deltas.
- D5 Eviction runs in the admission path, one pass at a time, down to a headroom below `max-keys`; a request that finds a pass running waits for it and re-checks the size; a pass that frees nothing suppresses further passes until the next sweep interval (design 2). Each chosen key is removed only if its window is unchanged since the snapshot, so a key that reached its limit meanwhile is kept (design 2). Undo: revert one method.
- D6 The test of R30-S3 (`PasswordLinkCheckFullStoreTest`) changes with the spec. Undo: restore the old test and the old R30-S3.
- D8 (tests phase) R30-S3 as specified passes on `main` as well as after the change: IP 1 is at its limit of 2 after two checks, so its third check is 429 and IP 2 finds only an at-limit window, which is never dropped. The test matches the scenario text, so the scenario stays as a guard of kept behaviour; only task 1.1's "verify it fails on `main`" was wrong and now says it passes. D4's "counted and answered 204" described the old test (limit above the checks made). Undo: restore task 1.1's wording.
- D7 A pass that drops below-limit windows logs one warn line (limiter name, count dropped), so the operator sees a flood (fixed in this PR per the engineer's standing preference to fix review follow-ups in the same PR).
- D9 (code phase, decided by the orchestrator on the engineer's delegation) The scenario tests cannot see the eviction order (the sweep drops expired windows first; reviewer-1 F1), so three unit tests in the existing `RateLimitFilterIpKeyTest` pin it: lowest count first, oldest start on ties, expired first. In the tie test the keys are swapped so that map order cannot hide a missing tie-break (code-gate-reviewer-1 F1). No approved test changed. Undo: delete the three test methods.
- D10 (code phase) A pass suppresses later passes for one sweep interval only when it removed no window, counted by successful conditional removals (code-gate-reviewer-1 F2). Undo: revert `dropExpired`.

spec-critic round 1 (F1-F6), decided by the main agent on the engineer's delegation: F1 the request that finds a pass running waits for the lock, then re-checks `size() < maxKeys`, so no false 429 while a pass runs; F2 the pass runs outside `compute` and removes each key conditionally (`windows.remove(key, snapshotWindow)`); F3 R30 states its default again and R6 points at R6-S3; F4 task 1.3 lists R11-S8; F5 D4 wording; F6 the warn log line (D7).

Rejected options (research):

- (a) Evict the oldest keys: an attacker floods keys to evict their own blocked counter, a cheaper reset; breaks decision 2.
- (b) A global cap per limiter: one attacker spends the whole budget and denies everyone with no key flood, which is worse than today, adds config and is harder to undo.

## Research

Researcher (2026-12-17), one angle (limiter code, endpoints, specs): `Limiter` in `backend/src/main/java/com/teachdash/common/RateLimitFilter.java` keeps one `ConcurrentHashMap` per Limiter and shares only `max-keys` (default 100000); a full store gives a new key 429 with a full-window `Retry-After` (fail-closed) or lets it through uncounted (fail-open); the sweep once a second removes only expired windows; counts go up past the limit. Specs: accounts R30 says a full store gives a new key 429 "as for the join preview"; student-enrolment R11 and content-sharing R6 say nothing about a full store. No open PR touches these specs (#752, #755 checked).

## Why

Once the key store of a fail-closed limiter is full, every new visitor gets 429 until the sweep finds an expired window, so one attacker with many addresses (or an IPv6 range) can lock out the join link, the share preview and the password-link check for everyone. Failing open is not allowed (decision 1), so the store must make room without letting an attacker reset a blocked key.

## What Changes

- A new key finding a fail-closed store full makes room by dropping expired windows, then below-limit windows (lowest count first, ties oldest start); a window at or over its limit is never dropped; when nothing can be dropped the new key gets 429 as today.
- Applies to the join preview and join (student-enrolment R11), the share previews and copies (content-sharing R6) and the password-link check (accounts R30).
- No new dependency, no config, no migration, no frontend.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `accounts`: R30 (full-store rule for the link check; R30-S3 changed, R30-S4 and R30-S5 added).
- `student-enrolment`: R11 (full-store rule for the join preview and join; R11-S6 to R11-S9 added).
- `content-sharing`: R6 (full-store rule for the share Limiter; R6-S6 to R6-S8 added).

## Impact

- Backend: `common/RateLimitFilter` (the Limiter's admission path); test `PasswordLinkCheckFullStoreTest` changes, new tests per scenario.
- Specs: three MODIFIED requirements, no ADDED one (the limit of 3 backend requirements counts only ADDED ones).

## Out of scope

- Fail-open limiters (login, password change, password-link create) and the limiters outside the filter.
- A global cap, a shared store for several backend instances, CAPTCHA, new config.
- The frontend messages for 429.
