# Tasks

## 1. Failing tests

- [x] 1.1 Add the delivery switch for tests: `teachdash.mail.delivery=response` in `application-test.properties`, and a test base class for `smtp` scenarios (property override, based on `MailTest`, `RecordingMailSender`, `JobRows`, `JobWorker.runDue()`, unique addresses); add a stub only if a test needs a class to compile (it returns 501 and is marked `STUB`); verify compilation and that existing tests still pass
- [x] 1.2 Write one test per scenario R16-S1 to R16-S15 with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; R16-S12 and R16-S15 in their own class with a blank `MAIL_HOST`; throttle setup by committed `enqueue` calls; verify `scripts/check-scenario-coverage.sh` passes and each test fails at its THEN step
- [x] 1.3 Write one test per scenario R17-S1 to R17-S6; the guard and mode scenarios (R17-S2 to R17-S5, including the blank value) are context-start or binder tests, R17-S6 runs in `smtp` mode; verify each fails at its THEN step (R17-S6 guards existing behaviour and may pass: report it to the reviewer)
- [x] 1.4 Write the tests for R8-S7 and R8-S8 in `PasswordLinkTest`; verify the coverage script passes. R8-S7 and R8-S8 guard behaviour that already exists and pass at pass 1: report them to the reviewer (precedent `openspec/changes/archive/2026-11-04-enrolment-views/tasks.md` 1.4)
- [x] 1.5 Run `./gradlew test`; verify every new test except those named in 1.3 and 1.4 fails at its THEN step and all other tests pass

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation

- [x] 3.1 Add `MailDelivery`, `MailDeliveryProperties` and `MailDeliveryGuard` (design D1, D2; a blank value is refused); `teachdash.mail.delivery=smtp` in `application.properties`; verify R17-S2 to R17-S5 pass
- [x] 3.2 Add the four templates `set-password.{en,ru}.txt`, `reset-password.{en,ru}.txt` (design D5) and the mailed path: `issueMailedLink` in `PasswordLinkService`, and `TeacherAdminService` choosing by mode (`createPasswordlessUser` and the student path stay unchanged; design D3); verify R16-S1 to R16-S8 and R16-S15 pass
- [x] 3.3 Add the `smtp` response records and switch the three endpoints by mode (design D4); verify R16-S9 to R16-S14 and R17-S1 and R17-S6 pass
- [x] 3.4 Add `TEACHDASH_MAIL_DELIVERY: ${TEACHDASH_MAIL_DELIVERY:-response}` to the backend `environment` of `infra/docker-compose.dev.yml` (design D1); check that `docs/deployment.md` still matches
- [x] 3.5 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green, approved tests are unchanged, no `STUB` comment is left and this change adds no log line

## 4. Code-gate fixes

- [x] 4.1 Spec fix (code-gate F1 to F3): R16 sentence, scenario R16-S16, design D3, decisions C4 to C6
- [ ] 4.2 Production pre-check of the address in the `smtp` mailed path (422 `EMAIL_NOT_DELIVERABLE`, nothing stored) and the `TEACHDASH_MAIL_DELIVERY` entry in `.env.example`
- [ ] 4.3 Tests: R16-S16 and a non-scenario test that the `MailDeliveryGuard` bean is in the application context
- [ ] 4.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify green

## Workflow follow-up

- Code review gate: a reviewer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test.
- Mark the PR ready for the owner's review.
