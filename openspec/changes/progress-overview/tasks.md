# Tasks

## 1. Failing tests

- [ ] 1.1 Write one backend test per scenario of `answers` R17 (R17-S1 to R17-S10) in the new class `ProgressApiTest`, in `com.teachdash.answers.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set courses, lessons, items, access rows and answers up directly through the repository, SQL or the existing test helpers, never through the new endpoints; the R17-S5 verdict and R17-S6 edit steps are the existing endpoints; stub only `ProgressController` with the two endpoints returning 501, marked `STUB`.
- [ ] 1.2 Write one backend test per scenario of `answers` R18 (R18-S1 to R18-S8) in `ProgressApiTest`, with the same rules as 1.1. Run `scripts/check-scenario-coverage.sh` and confirm each new test fails at its THEN step (R17-S10 and R18-S7 are expected green at Red, since the role rules are in `SecurityConfig` and the stub returns 501 only after them; R18-S8 is red against the stub; so the red count is the new tests minus these two).

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR

## 3. Backend

- [ ] 3.1 `ItemTypeRegistry.answerableCodes()` and the count method of `AnswerReadRepository` (one query per course and student, design decisions 2 and 3). Done when R17-S1, R17-S3 and R17-S6 pass.
- [ ] 3.2 Teacher read: replace the stub with the service and the response records, the `teacherSeesStudent` check and `no-store` (design decisions 1 and 4). Done when the scenarios of R17 pass.
- [ ] 3.3 Student read: the assignment check, the open flag from `lesson_access`, the closed lessons with no count properties and the totals of open lessons (design decisions 1 and 5). Done when the scenarios of R18 pass.
- [ ] 3.4 Full backend test suite is green; `./gradlew spotlessApply` has been run and `./gradlew spotlessCheck` is clean.

## Workflow follow-up

- Code review gate.
- Archive in the same PR (the Purpose of `answers` gets a line on the progress read).
- Mark the PR ready for the final code owner review.
