# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario in `specs/items/spec.md` for R10 (12 scenarios) and R11 (8 scenarios; R11-S9 added in task 3.6) and `specs/homework/spec.md` R2-S11 and R2-S12, with the scenario ID in `@DisplayName` (style of `MoveItemTest`, items R6) and `// given`, `// when`, `// then`; cover `en` and `ru` content; stubs only for the new endpoint, no migration (design 8); verify `scripts/check-scenario-coverage.sh` passes
- [x] 1.2 Write the race tests R10-S12 and R11-S7 with `support.Parallel.run`; R11-S7 repeats the pair for 10 fresh items
- [x] 1.3 Run `./gradlew test`; verify every new test fails at its THEN step (not in setup) and all other tests pass; R10-S7 and the 403 and 401 parts of R10-S8 may pass already if the stub is secured as a teacher route: report them to the reviewer

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Backend implementation

- [x] 3.1 Add the request DTO and the endpoint `POST .../items/{itemId}/move` with the input rules (design 1), the lookups, the same-part (`INVALID_FORMAT` at `targetPartId`), language pair and limit refusals in the order of design 2, and the position handling of design 3; verify R10-S1 to R10-S11 pass; the same-part error is asserted exactly
- [x] 3.2 Add the lock order and the cross-lesson cleanup (design 4, with the student id order of D14): answer media links, answer rows and `homework_items` deleted by item id, files deleted after commit; verify R11-S1 to R11-S4, R11-S8 and `homework/R2-S11` and `homework/R2-S12` pass
- [x] 3.3 Clear the live focus, publish `LessonContentDeleted(source lesson)` after commit on every move so `state-changed` is sent (design 5, D13); verify R11-S5 and R11-S6 pass
- [x] 3.4 Log the move without ids of students or content (design 10); keep code comments minimal, record fields on separate lines, one validation rule per field; verify the race tests R10-S12 and R11-S7 pass
- [x] 3.5 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and approved tests are unchanged
- [x] 3.6 Fix round: R11-S9 deterministic lock test (D16), R11-S5 event order in the test (D17), drop the Javadoc on Place (code-gate-reviewer-1 F1); verify the R11-S9 test fails without the item lock; re-request the spec and tests gates

## Workflow follow-up

- Code review gate: a reviewer approves the code in the PR.
- Archive in the same PR: update the Purpose lines of `answers` (answers also deleted when the item moves to another lesson) and `homework` (answers are deleted by a move to another lesson, not by homework).
- Archive in the same PR, after confirming every scenario ID has a matching test; the PR closes #432.
- Mark the PR ready for the final code owner review.
