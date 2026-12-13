# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of item-label-pictures R4 (8 scenarios, R4-S1 to R4-S8) in the new class `LabelPicturesAnswerTest` in `com.teachdash.answers.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set data up directly (items with `LabelPicturesPayloads.uploadImages`, snapshots, access rows), never through the new behaviour; reuse the helpers of `ChoiceAnswersApiTest` and `assertAccess`, and in the access scenario add teacher B's read of Anna's answers asserting the same 404 body; the tests fail at their THEN step; stubs only for the new type methods, marked `STUB`.
- [x] 1.2 Add plain unit tests without scenario IDs for the corrupt-snapshot guards (a payload that does not parse, a picture count outside 2 to 12, a stored answer that is not a list), asserting the exception message holds no stored value (as `ChoiceCorruptGuardTest`, #541 D6).
- [x] 1.3 Assert `autoChecked()` true inside R4-S1; no existing test changes. Run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step.

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 Label-pictures: `answerable()`, `autoChecked()` and `comparesText()` true, `validateAnswer` through `ChoiceAnswerBody` with the element rule, normalised per-picture `check`, `marks` and `acceptedAnswers` from the snapshot (design decisions 2 to 6); update the Javadoc of `ChoiceAnswerBody`. Done when the scenarios of item-label-pictures R4 pass at the submit, student and teacher endpoints.
- [x] 3.2 Full backend test suite is green; `./gradlew spotlessApply` has been run.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the Purpose of item-label-pictures gets a line on the answer).
- Mark the PR ready for the final code owner review.
