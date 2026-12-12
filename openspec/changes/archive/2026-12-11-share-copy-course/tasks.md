# Tasks

Stacked on #390 (share-copy-lesson): rebase onto `main` after #390 is merged. Gate ranges start after `2c7da5bd`.

## 1. Failing tests

Backend tests, one per scenario, JUnit 5, Testcontainers, RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`. Create data and sessions directly in SQL or through the session repository (not through the endpoints under test); use Cyrillic data and teacher B (and C, E) for the foreign cases; assert "nothing written" counts before any valid write the test makes.

- [x] 1.1 `content-sharing/R9-S1` to `R9-S7` in `ShareCopyCourseTest` (package `com.teachdash.sharelinks.api`); verify each fails at its THEN step.
- [x] 1.2 `content-sharing/R9-S8` to `R9-S12` in `ShareCopyCourseScopeTest`; verify each fails at its THEN step.
- [x] 1.3 `content-sharing/R10-S1`, `R10-S2`, `R10-S4`, `R10-S5`, `R10-S6` and `R10-S11` in `ShareCopyCourseRefusalTest`; verify each fails at its THEN step (the 404 parts that a stub 501 does not give fail as well).
- [x] 1.4 `content-sharing/R10-S7` to `R10-S10` in `ShareCopyCourseMediaTest` (recording and failing `FileStorage` in a test configuration, `support/Parallel` for R10-S7 and R10-S8); verify each fails at its THEN step.
- [x] 1.5 `content-sharing/R10-S3`, `R10-S12` and `R10-S13` in `ShareCopyCourseSecurityTest`, `ShareCopyCourseOrderTest` and `ShareCopyCourseRateLimitTest` (limit properties overridden as in `ShareCopyRateLimitTest`); verify each fails at its THEN step (the 403/401/CSRF parts may already pass against the stub; keep them as guards and say so in the PR).
- [x] 1.6 Add only what the tests need to compile: the stub `copyCourse` endpoint returning 501 (marked `STUB`); run the backend tests and `scripts/check-scenario-coverage.sh`; list the stubs in the PR description (no migration). The push and the test review stop belong to the main agent.

## 2. Engineer approves tests in the PR

- [ ] 2.1 Engineer approves tests in the PR (hard stop). Approved tests must not be changed.

## 3. Backend implementation

- [x] 3.1 Course-level file list in `MediaCopier`: the distinct owner library files of all lessons of a course, the same fail-closed check, one `copy` call for the list (design 4); verify R9-S3, R9-S11, R9-S12, R10-S8, R10-S9, R10-S10 and R10-S11 pass at that level.
- [x] 3.2 Course-copy path in `LessonCopier`: lessons in source order with the source positions, parts and items with the media id map, the #373 lesson copy and the #372 own copy unchanged (design 5); verify R9-S1, R9-S2 and the existing `content-copy` and R7 tests pass.
- [x] 3.3 Create-within method in `CourseService` (limit, insert, `TITLE_TAKEN` translation without a second lock) used by `create` and by the copy (design 2); verify the existing `courses` R1 tests pass.
- [x] 3.4 `ShareCopyService.copyCourse` and the `copyCourse` endpoint: the link inside the transaction (course link only), the lock order, the re-check after the lock, the limit, title and quota checks before any file write, replace the stub (design 1, 2, 3, 6, 7); verify R9-S1 to R9-S12 and R10-S1 to R10-S11 pass.
- [x] 3.5 Rate limit: the copy-course path joins the share limiter and the `RateLimitFilter` comment names it (design 8); verify R10-S13 passes and the existing share rate-limit tests still pass.
- [x] 3.6 Run the full backend test suite and `scripts/check-scenario-coverage.sh`; confirm no log line or exception message carries a token, a hash, a link, a title or a text.

## Workflow follow-up

- Run the code review gate.
- Rebase on `main` after #390 is merged (no migration here, nothing to renumber).
- Archive the change in the same PR after code approval; sync the delta (content-sharing R9 and R10 added) and verify scenario coverage; the delta has a MODIFIED R8 (the D26 to D29 wording, R8-S18 to R8-S24; R10-S20 is the last R10 scenario) and no MODIFIED R6 (D18), so by hand extend the Purpose of `content-sharing` to say a teacher also copies a shared course and change main R6's "one per-IP budget" sentence to the four share paths (design 8), then diff the sync result to check both edits are there (as #373 did). The PR closes #374.
- Mark the PR ready for the final code owner review.
