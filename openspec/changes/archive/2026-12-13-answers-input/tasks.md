# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of item-numeric R3 (8 scenarios, R3-S1 to R3-S8) in the new class `NumericAnswerTest` in `com.teachdash.answers.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set data up directly (items, snapshots, access rows), never through the new behaviour; the tests fail at their THEN step; stubs only for the new type methods, marked `STUB`.
- [x] 1.2 Same for item-free-text R3 (8 scenarios, R3-S1 to R3-S8) in the new class `FreeTextAnswerTest`.
- [x] 1.3 Same for item-gap-fill-word-box R3 (7 scenarios, R3-S1 to R3-S7) in the new class `WordBoxAnswerTest`.
- [x] 1.4 Assert `autoChecked()` inside the new classes (true for numeric in `NumericAnswerTest` R3-S1, true for word-box in `WordBoxAnswerTest` R3-S1, false for free-text in `FreeTextAnswerTest` R3-S1); `AcceptedAnswersHookTest` and no other existing test changes. Run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step.

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 Numeric: `answerable()` and `autoChecked()` true, `validateAnswer` through `ChoiceAnswerBody` with the element rule, exact-decimal `check`, `marks` and `acceptedAnswers` (design decisions 3, 4, 7). Done when the scenarios of item-numeric R3 pass at the submit, student and teacher endpoints.
- [x] 3.2 Free-text: `answerable()` true, its own `validateAnswer`, `check` always `UNCHECKED` (design decisions 2, 5). Done when the scenarios of item-free-text R3 pass.
- [x] 3.3 Word-box: `answerable()`, `autoChecked()` and `comparesText()` true, `validateAnswer` through `ChoiceAnswerBody`, per-gap normalised `check`, `marks` and `acceptedAnswers` (design decisions 3, 6, 7); update the Javadoc of `ChoiceAnswerBody`. Done when the scenarios of item-gap-fill-word-box R3 pass and the gap-fill scenarios (answers R4) are unchanged.
- [x] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the Purposes of item-numeric, item-free-text and item-gap-fill-word-box get a line on the answer).
- Mark the PR ready for the final code owner review.
