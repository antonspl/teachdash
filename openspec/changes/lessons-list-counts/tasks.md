# Tasks

## 1. Failing tests

- [ ] 1.1 Add a stub for the list response with the two counts so the tests compile: the new list-only DTO `LessonListItemResponse` marked `STUB`, returning 0 for both counts. It is not a schema migration (design: no migration). Verify the existing suite still passes
- [ ] 1.2 Change the `ListLessonsTest` test for lessons R2-S2 to the seven properties and the counts 0 and 0; verify it fails at its THEN step only
- [ ] 1.3 Write tests for lessons R2-S8 to R2-S11 in `ListLessonsTest`, with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; create lessons, parts and items directly in GIVEN, never through endpoints under test; R2-S10 seeds a second teacher's course with parts and items. The WHEN step only captures responses; the tests fail in THEN
- [ ] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new or changed test fails at its THEN step (not in setup), every other test passes, and the coverage script passes

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Add the read model, change `LessonRepository.findByCourse` to the one query with the two count subqueries, return the read model from `LessonService.list`, and map it in `LessonController.list` to `LessonListItemResponse` (design decisions 1 to 3); keep `LessonResponse` for create, copy, rename and move. Verify all lessons R2 tests pass and the create, rename, copy and move tests still pass unchanged
- [ ] 3.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## 4. Workflow follow-up

- Code review gate
- Archive in the same PR
- Mark the PR ready for the final code owner review
