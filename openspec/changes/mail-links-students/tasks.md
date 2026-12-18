# Tasks

## 1. Failing tests

- [x] 1.1 Add one test per scenario R1-S19 to R1-S28 and R12-S10 to R12-S18, extending the `smtp` mode base class `accounts/support/SmtpModeTest`, with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; unique addresses; throttle setup by committed `enqueue` calls; add a stub only if a test needs a class to compile (it returns 501 and is marked `STUB`); verify each fails at its THEN step, except R1-S28 and R12-S18 (the 401 of a deactivated teacher exists already: guards, report them)
- [x] 1.2 Change `accounts/api/TeacherStudentLinksSmtpModeTest` for the rewritten accounts R17-S6 (`id` and `mailedTo`, `mailedTo`, no link, two mails); extend accounts R17-S1 with teacher A's student registration and reset link in `response` mode (link in the response, no `mailedTo`, no mail, no `mail.send` job); verify R17-S6 fails at its THEN step (R17-S1 passes at pass 1: report it as a guard)
- [x] 1.3 Write the test for accounts R7-S8 (a link of the issuing teacher is 410 after removal); it passes at pass 1: report it as a guard to the reviewer, like R4-S17
- [x] 1.4 Write the test for R4-S17 with a database trigger that fails the delete of the assignment of this student's id only, dropped in an after hook so parallel forks are not affected (design D6; precedent `FailedResponseWriteTest`; drop the trigger in an after hook). R4-S17 guards existing behaviour and passes at pass 1: it is a guard; report it to the reviewer next to the failing tests (precedent `openspec/changes/archive/2026-11-04-enrolment-views/tasks.md` 1.4)
- [x] 1.5 Run `scripts/check-scenario-coverage.sh` and `./gradlew test`; verify every new test except the guards R4-S17, R7-S8, R17-S1, R1-S28 and R12-S18 fails at its THEN step and all other tests pass

## 2. Test review

- [ ] 2.1 Engineer approves the tests in the PR. HARD STOP: no production code before approval

## 3. Implementation

- [ ] 3.1 `StudentRegistrationService.register` and `assignExisting`: in `smtp` mode queue the `set-password` mail with the new link in the same transaction and return the student's id and stored email; `response` mode unchanged (design D1, D3); verify R1-S19 to R1-S28 pass
- [ ] 3.2 `StudentResetLinkService.issueResetLink`: in `smtp` mode `issueMailedLink` with the `reset-password` template; `response` mode unchanged; verify R12-S10 to R12-S18 pass
- [ ] 3.3 `TeacherStudentController` and the DTOs: 201 `{id, mailedTo}` and 202 `{mailedTo}` in `smtp` mode, today's shapes in `response` mode (design D2); verify accounts R17-S6 passes (R7-S8 and R17-S1 passed already and must stay green)
- [ ] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green, the approved tests are unchanged, no `STUB` comment is left and this change adds no log line

## 4. Checks

- [ ] 4.1 `openspec validate mail-links-students --strict` passes (every MODIFIED body below 500 characters)
- [ ] 4.2 `scripts/check-scenario-coverage.sh` passes; every scenario ID has a test

## Workflow follow-up

- Code review gate: a reviewer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test.
- Mark the PR ready for the owner's review.
