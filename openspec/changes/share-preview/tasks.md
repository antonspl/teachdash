# Tasks

## 1. Failing tests

Backend tests, one per scenario, JUnit 5, Testcontainers, RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`. Create data and sessions directly in SQL or through the session repository (not through the endpoints under test); use Cyrillic data and teacher B for the foreign cases. The media tests set the share grant directly (design 7), except R3-S22 teacher D, R3-S24 and R3-S25 first session, which use the real preview endpoint (red in pass 1 against the stub).

- [ ] 1.1 `content-sharing/R4-S1` to `R4-S5` in `CourseSharePreviewTest` (package `com.teachdash.sharelinks.api`); verify each fails at its THEN step.
- [ ] 1.2 `content-sharing/R5-S1` to `R5-S3` in `LessonSharePreviewTest`; verify each fails at its THEN step.
- [ ] 1.3 `content-sharing/R6-S1` to `R6-S3` in `SharePreviewErrorTest`; verify each fails at its THEN step (the 403/401/CSRF parts may already pass, as in share-links D14; keep them as guards and say so in the PR).
- [ ] 1.4 `content-sharing/R6-S4` and `R6-S5` in `SharePreviewRateLimitTest` (as `JoinLinkRateLimitTest`); verify each fails at its THEN step.
- [ ] 1.5 `media-files/R3-S20` to `R3-S25` in `SharedMediaReadTest` (package `com.teachdash.media.api`); the existing R3-S7 test is unchanged (only its GIVEN text gained "no share grant"); verify each fails at its THEN step.
- [ ] 1.6 Add only what the tests need to compile: the stub `ShareController` returning 501 and the `shareGrants` session attribute constant (each marked `STUB`); run the backend tests and `scripts/check-scenario-coverage.sh`; list the stubs in the PR description (no migration). The push and the test review stop belong to the main agent.

## 2. Engineer approves tests in the PR

- [ ] 2.1 Engineer approves tests in the PR (hard stop). Approved tests must not be changed.

## 3. Backend implementation

- [ ] 3.1 Projection split: add `findLesson(courseId, lessonId)` without `lesson_access`, extract the rows-to-student-lesson mapping and the response mapping into a shared mapper, keep the student path unchanged (design 3); verify the existing student-content tests still pass.
- [ ] 3.2 Preview endpoints: `SharePreviewService`, DTOs, the course lesson list, the uniform 404, `no-store`, replace the stub controller (design 1, 2, 4); verify R4-S1 to R4-S5, R5-S1 to R5-S3, R6-S1 to R6-S3 pass.
- [ ] 3.3 Rate limit: two `RateLimitFilter` entries sharing one limiter, the properties and the test profile (design 5); verify R6-S4 and R6-S5 pass.
- [ ] 3.4 Media grant: store the token hash in the session on a successful preview, the grant check in the media read before the conditional headers (design 6); verify R3-S20 to R3-S25 and the existing media R3 tests pass.
- [ ] 3.5 Run the full backend test suite and `scripts/check-scenario-coverage.sh`; confirm no log line or exception message carries a token, a hash or a link.

## Workflow follow-up

- Run the code review gate.
- Rebase on `main` first (no migration here, nothing to renumber).
- Archive the change in the same PR after code approval; sync the deltas (content-sharing R4-R6 added, media-files R3 modified) and verify scenario coverage; extend the Purpose of `content-sharing` at the sync to say a teacher also previews a link of another teacher (main R3 "no endpoint here" stays as is, D10). The PR closes #371.
- Mark the PR ready for the final code owner review.
