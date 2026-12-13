# Tasks

## 1. Failing tests

- [ ] 1.1 Write one backend test per scenario of item-matching R3 (7 scenarios, R3-S1 to R3-S7) in the new class `MatchingAnswerTest` in `com.teachdash.answers.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set data up directly (items, snapshots, access rows), never through the new behaviour; reuse the helpers of `ChoiceAnswersApiTest` and `assertAccess`, and in the access scenario add teacher B's read of Anna's answers asserting the same 404 body; the tests fail at their THEN step; stubs only for the new type methods, marked `STUB`.
- [ ] 1.2 Same for item-reorder R4 (8 scenarios, R4-S1 to R4-S8) in the new class `ReorderAnswerTest`.
- [ ] 1.3 Same for item-sort R3 (8 scenarios, R3-S1 to R3-S8) in the new class `SortAnswerTest`.
- [ ] 1.4 Add plain unit tests without scenario IDs for the corrupt-snapshot guards of the three types (a payload that does not parse, a count outside the limits, a stored answer that is not a list), asserting the exception message holds no stored value (as `ChoiceCorruptGuardTest`, #541 D6).
- [ ] 1.5 Assert `autoChecked()` true inside the first scenario of each new class; no existing test changes. Run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [ ] 3.1 Matching: `answerable()` and `autoChecked()` true, `validateAnswer` through `ChoiceAnswerBody` with the element rule and the repeat rule, exact `check`, `marks` and `acceptedAnswers` (design decisions 3 to 5, 8). Done when the scenarios of item-matching R3 pass at the submit, student and teacher endpoints.
- [ ] 3.2 Reorder: the same with the inner-list rules and the multiset check (design decisions 3, 4, 6, 8). Done when the scenarios of item-reorder R4 pass.
- [ ] 3.3 Sort: the same with the placed-word projection in sent order and its own `check` (design decisions 3, 4, 7, 8); update the Javadoc of `ChoiceAnswerBody`. Done when the scenarios of item-sort R3 pass.
- [ ] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the Purposes of item-matching, item-reorder and item-sort get a line on the answer).
- Mark the PR ready for the final code owner review.
