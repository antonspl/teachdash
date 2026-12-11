# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step (no migration): the `copy` mapping in `LessonController` returning 501 (STUB), the request record `CopyLessonRequest` (`@NotBlank @CanonicalUuid String sourceLessonId`), and an empty `LessonCopier` (STUB). Verify with `./gradlew compileTestJava`. List the stubs in the PR description
- [x] 1.2 Add test helpers: direct setup of courses with a language pair, lessons with parts, items (titled and untitled) and `item_media` rows, media files, assigned students, lesson access rows and answers (through repositories or SQL, not the endpoints under test), and a `TestClient` call for the copy endpoint (with and without CSRF)
- [x] 1.3 Write tests for content-copy R1-S1 to R1-S3 (English copy into another course with order, ids, item titles (also none) and version; Russian copy into the same course; empty lesson and empty part) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.4 Write tests for content-copy R1-S4 to R1-S6 (the copy's `item_media` row, the student media read and the cleanup past the grace after deleting the original, independence both ways, no access or answers copied); verify each fails at its THEN step
- [x] 1.5 Write tests for content-copy R2-S1 and R2-S2 (another teacher's target course and source lesson, with nothing written; input errors including an uppercase id); verify each fails at its THEN step
- [x] 1.6 Write tests for content-copy R2-S3 to R2-S5 (language pair mismatch cases, matching pair without a target language, the lesson limit); verify each fails at its THEN step
- [x] 1.7 Write tests for content-copy R2-S6 to R2-S8 (check order, roles, CSRF and a deactivated teacher, two parallel copies into a course one below the limit); verify each fails at its THEN step
- [x] 1.8 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 `LessonCopier` in `lessons` (lesson insert, orchestration in one transaction), a parts repository method copying a lesson's parts and an items repository method copying items and their `item_media` rows, each in its own feature with its part of the column list of design D5 (design D3, D5, D6); verify R1-S1 to R1-S6 pass at the domain level
- [ ] 3.2 `LessonService.copyOwn` with the lock order, the scoped lookups, the re-read of the source lesson after the locks (404 when gone), the language pair compare and the limit check (design D2, D4), the `LANGUAGE_PAIR_MISMATCH` code, and the `copy` mapping in `LessonController` with `CopyLessonRequest`; verify R1-S1 to R2-S8 pass
- [ ] 3.3 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `content-copy` main spec.
- Mark the PR ready for the final code owner review.
