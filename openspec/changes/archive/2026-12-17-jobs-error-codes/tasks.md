# Tasks

## 1. Failing tests

- [x] 1.1 Add the stub for the new constructor and accessor in `PermanentJobFailure` so the tests compile (`STUB`: the constructor stores nothing and the worker ignores the code); verify the existing tests still pass
- [x] 1.2 In `JobWorkerRetryTest` add one test per scenario R2-S9 and R2-S10 (R2-S10 covers null and empty codes) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.3 Change the THEN value from the class names to `MAIL_NOT_CONFIGURED` and `MAIL_REJECTED` in `MailNotConfiguredTest`, `MailNoSenderTest`, `AdminMailedLinksNoHostTest`, `MailQueueTest` (its `assertNotEquals` too); edit the comment at `AdminMailedLinksNoHostTest:43` to the code; the `@DisplayName` of `MailQueueTest` at :134 stays, it equals the mail/R2-S4 title; no other line changes; verify they fail at their THEN step
- [x] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify only the tests of 1.2 and 1.3 fail

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval (approved by the main agent on the engineer's delegation)

## 3. Implementation

- [x] 3.1 `PermanentJobFailure`: the two-argument constructor with the pattern check (design D1, D2) and `errorCode()`; `JobWorker.handleFailure` stores and logs the code when present; verify R2-S4, R2-S5, R2-S9 and R2-S10 pass
- [x] 3.2 `MailNotConfiguredException` and `MailRejectedException` pass `MAIL_NOT_CONFIGURED` and `MAIL_REJECTED`; the Javadocs of both mail exceptions no longer say `last_error` holds the class name (they say it holds the code); `docs/deployment.md:37` names the code; verify mail R1-S2, R1-S3, R2-S4 and accounts R16-S12 pass
- [x] 3.3 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green, approved tests are unchanged except for the values of 1.3, and no `STUB` comment is left

## Workflow follow-up

- Code review gate: a reviewer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test.
- Mark the PR ready for the owner's review.
