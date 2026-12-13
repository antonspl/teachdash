# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of item-dropdown R3 (6 scenarios, R3-S1 to R3-S6) in `com.teachdash.answers.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set data up directly (items, snapshots, access rows), never through the new behaviour; the tests fail at their THEN step; stubs only for the new `ItemType` methods, marked `STUB`.
- [x] 1.2 Same for item-test R4 (8 scenarios, R4-S1 to R4-S8).
- [x] 1.3 Same for item-true-false R3 (6 scenarios, R3-S1 to R3-S6).
- [x] 1.4 Change the existing tests of the MODIFIED scenarios and add the new one: `SubmitAnswerTest` (answers R2-S3: an embed item and a link item replace the word-box item and the test item), `AcceptedAnswersHookTest` (R8-S6: the hook with `(payload, answer)`, `marks`, `autoChecked()` true for gap-fill, dropdown, test and true-false and false for voice-recording, photo-answer and the type with no overrides), `StudentAnswersTest` (R8-S1, R8-S5, R8-S7, R8-S9, R8-S13 with `marks`, new R8-S14), `TeacherAnswersTest` (R9-S1 with `acceptedAnswers` and `marks`, R9-S9), and any other test that asserts the exact properties of an entry. Run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step.

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 `ItemType`: add `autoChecked()` (default false), `marks(payload, answer, context)` (default null) and change `acceptedAnswers(payload)` to `acceptedAnswers(payload, answer)`; gap-fill returns `autoChecked()` true, extracts its per-gap match from `check` into a per-gap method used by `check` and `marks`, and keeps its `acceptedAnswers`. Done when the gap-fill tests (answers R4, R8-S6, R8-S14) pass.
- [x] 3.2 Shared answer-body helper in `items/domain` and the three types: `answerable()` and `autoChecked()` true, `validateAnswer`, `check`, `marks` and `acceptedAnswers` per unit (design decisions 3, 4, 8). Done when the scenarios of item-dropdown R3, item-test R4 and item-true-false R3 pass at the submit endpoint.
- [x] 3.3 Read path: `AnswerReadService` builds each answer's `AnswerContext` with the course normalisation, computes `marks` and (for the teacher) `acceptedAnswers` from the snapshot, and the two DTOs get `marks` (and `acceptedAnswers` in `TeacherAnswerResponse`), fields on separate lines. Done when answers R8 and R9 scenarios and the read scenarios of the three types pass.
- [x] 3.4 Full backend test suite is green (`scripts/check-scenario-coverage.sh` could not run locally: frontend dep katex missing); `./gradlew spotlessApply` has been run.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the Purposes of item-dropdown, item-test and item-true-false get a line on the answer, and the Purpose of answers no longer says it checks only gap-fill answers: "checks the answers of the auto-checked types automatically").
- Mark the PR ready for the final code owner review.
