# Tasks

## 1. Failing tests

- [x] 1.1 Change `PasswordLinkCheckFullStoreTest` to the new R30-S3 (two checks from IP 1 before IP 2; IP 2 and IP 1 both 429 with `Retry-After`); it passes on `main` too (IP 1 is at its limit of 2, so its third check is 429 and nothing can be dropped for IP 2): it pins kept behaviour and is reported to the reviewer (D8)
- [x] 1.2 Write one test per scenario R30-S4, R30-S5, R11-S6 to R11-S9 and R6-S6 to R6-S8, with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`, each with its own small `max-keys` and limit as the scenario says; verify `scripts/check-scenario-coverage.sh` passes
- [x] 1.3 Run `./gradlew test`; verify every new test fails at its THEN step and all other tests pass. A guard that already passes on `main` (R11-S9 and R6-S8 may: a full store of at-limit keys is 429 today; R11-S8 may too: `sweepIfFull` already drops the expired window before the admission) is reported to the reviewer

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Backend implementation

- [ ] 3.1 In `common/RateLimitFilter`, add the eviction pass to the admission path of the fail-closed Limiter (design 1 and 2: expired first, then below-limit by lowest count and oldest start, headroom of `max(1, maxKeys / 100)`, one pass at a time with later requests waiting for it and re-checking the size, conditional removal `windows.remove(key, snapshotWindow)` outside `compute`, one warn log line per pass that dropped below-limit windows, suppression of one sweep interval after a pass that freed nothing); fail-open Limiters keep their behaviour; verify R30-S3 to R30-S5, R11-S6 to R11-S9 and R6-S6 to R6-S8 pass, and that a key whose count reached `max` after the snapshot is not removed
- [ ] 3.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: a reviewer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test; the PR closes #735.
- Mark the PR ready for the final code owner review.
