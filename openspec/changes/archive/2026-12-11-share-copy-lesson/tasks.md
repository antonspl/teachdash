# Tasks

## 1. Failing tests

Backend tests, one per scenario, JUnit 5, Testcontainers, RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`. Create data and sessions directly in SQL or through the session repository (not through the endpoints under test); use Cyrillic data and teacher B (and C) for the foreign cases.

- [x] 1.1 `content-sharing/R7-S1` to `R7-S9` in `ShareCopyTest` (package `com.teachdash.sharelinks.api`); verify each fails at its THEN step.
- [x] 1.2 `content-sharing/R8-S1` to `R8-S6`, `R8-S13` and `R8-S14` in `ShareCopyRefusalTest`; verify each fails at its THEN step (the 404 parts that a stub 501 does not give fail as well).
- [x] 1.3 `content-sharing/R8-S7` to `R8-S10` in `ShareCopyMediaTest` (recording and failing `FileStorage` in a test configuration, `support/Parallel` for R8-S10); verify each fails at its THEN step.
- [x] 1.4 `content-sharing/R8-S11` and `R8-S12` in `ShareCopySecurityTest` and `ShareCopyRateLimitTest` (limit properties overridden as in `SharePreviewRateLimitTest`); verify each fails at its THEN step (the 403/401/CSRF parts may already pass against the stub; keep them as guards and say so in the PR).
- [x] 1.5 Add only what the tests need to compile: the stub `ShareCopyController` returning 501 (marked `STUB`); run the backend tests and `scripts/check-scenario-coverage.sh`; list the stubs in the PR description (no migration). The push and the test review stop belong to the main agent.

## 2. Engineer approves tests in the PR

- [x] 2.1 Engineer approves tests in the PR (hard stop). (Approved by the main agent on the engineer's delegation, 2026-12-11.) Approved tests must not be changed.

## 3. Backend implementation

- [x] 3.1 Media copier in `com.teachdash.media`: the distinct owner library files of a lesson, new rows, streamed bytes, deletion of the new keys on rollback, the up-front check of every source file (owner library, bytes present) with the 404 before any write (design 5, 7); verify R7-S1, R7-S3, R8-S4, R8-S8, R8-S9 and R8-S14 pass at that level.
- [x] 3.2 Copier variant in `LessonCopier`: a media id map, the payload rewrite and the `item_media` rows with the new ids; the fail-closed rewrite and the #372 own copy unchanged (design 4); verify R7-S2, R7-S3 and the existing `content-copy` tests pass.
- [x] 3.3 `ShareCopyService` and `ShareCopyController`: the link inside the transaction, the lock order, the re-check of the lesson and owner after the locks, the checks and the quota before any write, replace the stub (design 1, 2, 3, 6); verify R7-S1 to R7-S9, R8-S1 to R8-S3, R8-S5 to R8-S7, R8-S10, R8-S11, R8-S13 and R8-S14 pass.
- [x] 3.4 Rate limit: the copy path joins the share-preview limiter and the `RateLimitFilter` comment is updated to name the copy path (design 8); verify R8-S12 passes and the existing preview rate-limit tests still pass.
- [x] 3.5 Run the full backend test suite and `scripts/check-scenario-coverage.sh`; confirm no log line or exception message carries a token, a hash, a link, a title or a text.

## Workflow follow-up

- Run the code review gate.
- Rebase on `main` first (no migration here, nothing to renumber).
- Archive the change in the same PR after code approval; sync the delta (content-sharing R7 and R8 added) and verify scenario coverage; extend the Purpose of `content-sharing` at the sync to say a teacher also copies a shared lesson, and change R6's "Both preview endpoints share one per-IP budget" to the three share paths (design 8). The PR closes #373.
- Mark the PR ready for the final code owner review.

## 4. Final-review fix

- [ ] 4.1 `content-sharing/R8-S15` in `ShareCopyRefusalTest` (a test added after pass 2; it passes against the unchanged code)
