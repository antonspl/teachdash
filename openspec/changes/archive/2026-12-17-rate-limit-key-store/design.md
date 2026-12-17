# Design

## Context

See proposal.md (Clarifications D1-D6). `common/RateLimitFilter` holds a private `Limiter` per limit (one `ConcurrentHashMap` of fixed windows per Limiter, `max-keys` shared); four Limiters are fail-closed and serve 7 POST paths. Today a new key finding the map full gets 429 and only the once-a-second sweep (expired windows) makes room.

## Goals / Non-Goals

- Goals: a new visitor is admitted when the store holds windows that are expired or below their limit; a key at or over its limit is never reset by the flood of other keys.
- Non-goals: fail-open limiters, a global cap, new config, a shared store.

## Decisions

1. **Rule (D1).** In the admission path of a fail-closed Limiter, a new key that finds `windows.size() >= maxKeys` triggers one eviction pass: drop expired windows; if the map is still at or above the target size, drop windows with count below `max` in order of lowest count, then oldest window start; never a window with count at `max` or more. If the map is still full after the pass, the new key gets 429 with the full-window `Retry-After` and the existing log line. The rule is written once in R30, R11 and R6 with the same wording.
2. **One pass at a time, with headroom (D5).** The pass runs under a lock; a request that finds a pass running waits for the lock and then re-checks `windows.size() < maxKeys` (admits if so, else runs its own pass unless a pass that freed nothing set the suppression), so no new key gets a false 429 while a pass runs. The pass runs outside `ConcurrentHashMap.compute` (a map update from inside `compute` is unsafe), and drops down to a target of `maxKeys - max(1, maxKeys / 100)`, so one pass makes room for many new keys and the scan is not repeated per request. A pass that frees nothing (a store full of windows at their limit) sets a suppression time of one sweep interval; until then new keys get 429 without a scan, so a full store of at-limit keys cannot burn CPU with a scan per request. With `max-keys` of 100 or less the target is `maxKeys - 1`, which makes the scenarios exact.
3. **Why not (a) and (b).** (a) Evicting the oldest key lets an attacker flood keys to evict their own blocked counter: a cheaper reset than waiting for the window (decision 2). (b) A global cap per limiter lets one attacker spend the whole budget and deny everyone with no key flood, needs new config and is harder to undo. Option (c) keeps today's reset cost: to evict a counter that is below its limit the attacker must first fill the store with windows of a higher count.
4. **Properties.** Defaults are unchanged (R30: `teachdash.rate-limit.password-link-check`, 120 per 10 minutes); `max-keys` stays one shared value; no new config. R30 states its default (120 per 10 minutes) in the requirement text; the value lives in `application.properties`.
5. **No new dependency (constitution section 7).** Plain `java.util` and the existing map; the pass sorts a snapshot copy of the below-limit entries and removes each chosen key with `windows.remove(key, snapshotWindow)`, which removes only if the window is unchanged; a key that reached `max` after the snapshot (the `Window` record is replaced on each request) is kept, so a key at its limit is never reset. Flyway migrations added: none.
6. **Shortening R30, R11 and R6 below 500 characters.** The sentences "other keys and endpoints are unaffected" (R30-S2, R11-S2), the exact 400, 401, 403 and CSRF answers (R6-S1 to R6-S3, which R6 points at) and the 429 `Retry-After` unit (R30-S1) are carried by the existing scenarios; behaviour is unchanged.
7. **Observability (section 5).** The existing "key store is full" warning keeps its rate limit and now fires only when a pass freed nothing. A pass that dropped below-limit windows logs one warn line with the limiter name and the count dropped (no scenario). No IP, key or token is logged.
8. **Tests.** Each scenario is one test with a small `max-keys` and a small limit; the clock is moved with `MutableClock testClock` and the IP is set with `X-Forwarded-For`, as the existing limiter tests do. `PasswordLinkCheckFullStoreTest` (R30-S3) changes: IP 1 makes two checks (limit 2) before IP 2 checks, and the check from IP 1 is 429 (D6). R30-S4, R30-S5 and the new scenarios go in classes of their own because each needs its own `max-keys` context.
9. **Multiple teachers (section 8), languages (section 9), access from Russia and the EU (section 10).** The change is per client key, with no teacher-specific data or language content, and no third-party service.

## Risks / Trade-offs

- [A below-limit key is dropped and its counter starts again] -> The key restarts at 1, so it gains only the requests it had made below the limit; lowest count first makes it the cheapest loss. An attacker cannot do this to a blocked key.
- [An attacker with many addresses can still fill the store with windows at their limit and lock new keys out] -> Same as today and unavoidable without fail-open (decision 1); each such key costs the attacker `max` requests, more than before the change.
- [The pass scans up to `max-keys` entries] -> Bounded by one pass at a time and the suppression of 1 s after a pass that freed nothing.
- [Up to 1 percent of the windows are dropped by one pass] -> Only expired or below-limit windows, lowest count first.

## Migration Plan

None. Rollback is reverting the one method in `RateLimitFilter`.
