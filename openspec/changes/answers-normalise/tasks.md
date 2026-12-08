# Tasks

## 1. Failing tests

Backend tests, one per scenario, JUnit 5, Testcontainers, RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`. Create data directly (repositories, fixed ids), not through the endpoints under test. Red rules of constitution section 2 apply: each test fails at its THEN step because the check is still exact.

- [ ] 1.1 `answers/R4-S1` to `R4-S4` in `GapFillCheckTest`: rename the tests of the removed R3-S1 to R3-S4; R4-S3 and R4-S4 are reworded (the old R3-S3 and R3-S4 asserted the exact comparison).
- [ ] 1.2 `answers/R4-S5` to `R4-S18` in a new `GapFillNormalisationTest` (package `com.teachdash.answers.api`): S5 to S15 and S18 through the submit endpoint; S16 creates the item through the item endpoint and reads the results of the lesson; S17 inserts the stored `wrong` answer directly. Unicode characters are written as escapes in the test source.
- [ ] 1.3 `answers/R5-S1` to `R5-S3` as binding tests (`ApplicationContextRunner` or `Binder` over `AnswerNormalisationProperties`), no database; `R5-S4` to `R5-S6` through the submit endpoint in a test class with `@TestPropertySource` overrides (one class per configuration).
- [ ] 1.4 Run the backend tests and `scripts/check-scenario-coverage.sh`; confirm each new or changed test fails at its THEN step, not in setup. List any stub (`AnswerNormalisationProperties` is a stub only if a test needs the type to compile; return 501 stubs are not needed) in the PR description; no migration. Push and stop for test review.

## 2. Engineer approves tests in the PR

- [ ] 2.1 Engineer approves tests in the PR (hard stop). Approved tests must not be changed.

## 3. Backend implementation

- [ ] 3.1 Add the package `com.teachdash.items.domain.normalise`: `NormalisationRule`, the registry with `yo-fold` and `strip-stress`, `AnswerNormalisationProperties` (startup validation of rule names and locale tags, design 2), `AnswerNormaliser` (steps 1 to 9 of design 4, the linear decimal scan of design 6) and the `@EnableConfigurationProperties` config; add the defaults to `application.properties`.
- [ ] 3.2 Unit tests of the normaliser: idempotence on a mix of the characters involved, the worst-case strings of R4-S18 under a timeout, the rule order independent of the config order, the thousands-separator table of design 6.
- [ ] 3.3 Add `instructionLanguage` and `targetLanguage` to `AnswerContext`, `AnswerRepository.findCourseLanguages(courseId)`, and load them in `AnswerService.submit` after the assignment lock (design 7); update every place that builds an `AnswerContext`.
- [ ] 3.4 `GapFillItemType.check` uses the normaliser (design 8); `acceptedAnswers` stays raw.
- [ ] 3.5 Run the full backend test suite and `scripts/check-scenario-coverage.sh`; confirm no answer text is logged (constitution section 5).

## Workflow follow-up

- Run the code review gate.
- Archive the change in the same PR after code approval; sync the delta (answers R3 removed, R4 and R5 added) and verify scenario coverage. The PR closes #127.
- Mark the PR ready for the final code owner review.
