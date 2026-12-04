# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of answers R8 (13 scenarios, R8-S1 to R8-S13) and R9 (9 scenarios, R9-S1 to R9-S9), JUnit 5 with Testcontainers and RestAssured in `com.teachdash.answers.api`, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set data up directly (answers, snapshots, files, access rows), never through the new endpoints; R8-S6 is a unit test of the hook; no test that proves only a migration. Add only the stubs the tests need to compile: both endpoints returning 501 marked `STUB`, and the `ItemType` hook as a method marked `STUB` that returns a fixed wrong value (an empty list for every type), not an exception, so that R8-S6 fails at its THEN step for both the null and the gap-fill case. Verify: `./gradlew test` for the new classes fails at the THEN step of every test and `scripts/check-scenario-coverage.sh` passes.

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR

## 3. Backend

- [x] 3.1 Read side: replace the stubs. Add the two statements (student, teacher) with the access join and `itemChanged`, `AnswerReadService`, the DTO records and the controller methods (`no-store` needs no code, Spring Security adds it); make the `ItemType` hook return null by default and override it in `GapFillItemType` with the explicit per-gap projection; any failure while reading or projecting a snapshot rethrown with ids only and no cause, as `StudentLessonService.project`, so the 500 has no stored value in the body or the log. Comments only where non-obvious; record fields on separate lines. Verify: `./gradlew test` is green for the whole backend and `scripts/check-scenario-coverage.sh` passes.

## Workflow follow-up

- Code review gate.
- Archive in the same PR: update the Purpose of `answers` ("Reading answers is #129") and of `item-voice-recording` ("Listing answers is #129").
- Mark the PR ready for the final code owner review.
