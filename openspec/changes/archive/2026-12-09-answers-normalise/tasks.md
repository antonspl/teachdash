# Tasks

## 1. Failing tests

Backend tests, one per scenario, JUnit 5, Testcontainers, RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`. Create data directly (repositories, fixed ids), not through the endpoints under test. Red rules of constitution section 2 apply: each test fails at its THEN step because the check is still exact.

- [x] 1.1 `answers/R4-S1` to `R4-S4` in `GapFillCheckTest`: rename the tests of the removed R3-S1 to R3-S4; R4-S3 and R4-S4 are reworded (the old R3-S3 and R3-S4 asserted the exact comparison).
- [x] 1.2 `answers/R4-S5` to `R4-S18` in a new `GapFillNormalisationTest` (package `com.teachdash.answers.api`) through the submit endpoint; S19 creates the item through the item endpoint and reads the results of the lesson; S20 inserts the stored `wrong` answer directly; S9 creates the item directly. Unicode characters are written as escapes in the test source. Each new scenario with "wrong" outcomes also has a "correct" outcome in the same test (a positive control), so it fails today at its THEN step; every scenario, including S9 (a fifth gap "cat" answered "Cat.") and R5-S6 (a second gap "Ada" answered "ada"), has a correct outcome that fails today; only the carried-over R4-S1 and R4-S2 pass today and are only renamed.
- [x] 1.3 `answers/R5-S1` to `R5-S3` as binding tests (`ApplicationContextRunner` or `Binder` over `AnswerNormalisationProperties`), no database; assert the messages through the cause chain; `R5-S4` to `R5-S7` through the submit endpoint in test classes with `@TestPropertySource` overrides (one class per configuration: S4 shipped; S5; S6 and S7 share `en.locale=tr` and `fr.rules=yo-fold`).
- [x] 1.4 Run the backend tests and `scripts/check-scenario-coverage.sh`; confirm each new or changed test fails at its THEN step, not in setup. R5-S1 to R5-S3 need the type `AnswerNormalisationProperties` to compile: it is the one declared stub (an empty record with the two nested records, no validation), listed in the PR description; no other stub, no migration. Push and stop for test review.

## 2. Engineer approves tests in the PR

- [ ] 2.1 Engineer approves tests in the PR (hard stop). Approved tests must not be changed.

## 3. Backend implementation

- [x] 3.1 Add the package `com.teachdash.items.domain.normalise`: `NormalisationRule`, the registry with `yo-fold` and `strip-stress`, `AnswerNormalisationProperties` (startup validation of rule names and locale tags in the outer record, design 2), `AnswerNormaliser` and `CourseNormalisation` (steps 1 to 8 of design 4, the linear decimal scan of design 6) and the `@EnableConfigurationProperties` config; add the defaults to `application.properties`.
- [x] 3.2 Unit tests of the normaliser: idempotence on a mix of the characters involved, the worst-case strings under a timeout (200 UTF-16 units of digits and commas, 200 NBSP, 199 digits then a comma, each answered within 5 seconds), the rule order fixed by the registry and not by the config order (a registry of two non-commuting test rules, design 3), the thousands-separator table of design 6 with the guard on and off and with a sign (`-0,5`, `+0,5`, `-1,000`), and the "a step never empties a non-empty string" cases (".", "?!", a lone NBSP).
- [x] 3.3 Add the field `normalisation` (a `CourseNormalisation`) to `AnswerContext`, `AnswerRepository.findCourseLanguages(courseId)`, and in `AnswerService.submit` load the languages after the assignment lock and build the context with `normaliser.forLanguages(...)` (design 7); `AnswerService` is the only place that builds an `AnswerContext`.
- [x] 3.4 `GapFillItemType.check` uses `context.normalisation()` (design 8); the constructor stays no-arg, so `AcceptedAnswersHookTest`, `GapFillItemTypeTest` and `GapFillSegmentTest` do not change; `acceptedAnswers` stays raw.
- [x] 3.5 Run the full backend test suite and `scripts/check-scenario-coverage.sh`; confirm no answer text is logged (constitution section 5).

## Workflow follow-up

- Run the code review gate.
- Archive the change in the same PR after code approval; sync the delta (answers R3 removed, R4 and R5 added) and verify scenario coverage. The PR closes #127.
- Mark the PR ready for the final code owner review.
