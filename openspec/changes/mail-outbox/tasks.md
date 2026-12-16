# Tasks

## 1. Failing tests

- [x] 1.1 Add the two dependencies to `backend/build.gradle` (design D2) and verify `./gradlew compileTestJava` resolves them with no JUnit 4 on the test class path; add the stubs (marked `STUB`) so the tests compile and fail at their THEN step: `MailSender`, `MailMessage`, `MailService`, `MailSendHandler`, `MailLocale`, `MailThrottle`, `MailTemplates`, `MailFailureClassifier`, `MailProperties`, `MailConfig`, `SmtpMailSender`, `MailNotConfiguredException` and `MailRejectedException` (both extend `PermanentJobFailure`, design D1)
- [x] 1.2 Add `com.teachdash.support.RecordingMailSender` (`@Primary`, can be told to fail temporarily or permanently) and import it in `ApiTest`; set `spring.mail.host=localhost` and `teachdash.mail.from=noreply@teachdash.test` in `application-test.properties` (design D12); add the test templates `test-hello.en.txt`, `test-hello.ru.txt`, `test-en-only.en.txt` and `test-title.en.txt` (subject `{title}`) under `backend/src/test/resources/mail/`; verify the existing suite still compiles
- [x] 1.4 Write the tests for mail R1-S1 in `mail/domain/SmtpMailSenderTest` (GreenMail, real adapter by its concrete type, handler built by hand), R1-S2 in `mail/domain/MailNotConfiguredTest` and R1-S3 in `mail/domain/MailNoSenderTest` (own classes, blank host or from via `@TestPropertySource`), R1-S4 and R1-S5 in `mail/domain/MailConfigTest` (log capture for R1-S4); verify each fails at its THEN step
- [x] 1.5 Write the tests for mail R2-S1 to R2-S4 and R2-S6 in `mail/domain/MailQueueTest` (recording sender, `runDue()`, `MutableClock`), R2-S5 in `mail/domain/MailFailureClassifierTest` (constructed exceptions) and in `SmtpMailSenderTest` (closed port); verify each fails at its THEN step
- [ ] 1.6 Write the tests for mail R3-S1, R3-S2, R3-S3 and R3-S8 in `mail/domain/MailTemplatesTest`, R3-S7 in `mail/domain/MailEnqueueValidationTest`, R3-S4 and R3-S5 in `mail/domain/MailThrottleTest` (`MutableClock`), R3-S6 in `mail/domain/MailLoggingTest` (log capture, metric tags); verify each fails at its THEN step
- [ ] 1.7 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID (mail R1-S1 to R1-S5, R2-S1 to R2-S6, R3-S1 to R3-S8) has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Add `MailNotConfiguredException` and `MailRejectedException` in `com.teachdash.mail.domain`, each extending `PermanentJobFailure` with a fixed message; change no file under `com.teachdash.jobs` and no jobs test; verify the jobs tests are unchanged and pass (mail R1-S2 and R2-S4 prove the stored class names in 3.6)
- [ ] 3.2 Add `MailProperties`, `MailConfig` (auth switch, start-up WARN), the `application.properties` defaults and timeouts; verify mail R1-S4 and R1-S5 pass and the application context starts with and without `MAIL_*` set
- [ ] 3.3 Implement `MailTemplates` (one-pass replace, subject check) and `MailLocale` (D5, D6); verify mail R3-S1 to R3-S3 and R3-S8 pass
- [ ] 3.4 Implement `MailThrottle` (D7); verify mail R3-S4 and R3-S5 pass
- [ ] 3.5 Implement `MailFailureClassifier` and `SmtpMailSender` (D8); verify mail R2-S5 and R1-S1 pass
- [ ] 3.6 Implement `MailService.enqueue` and `MailSendHandler` with erasure, the not-configured outcome and the start-up WARN (D4, order of D15, recipient validation); verify mail R1-S2, R1-S3, R2-S1 to R2-S4, R2-S6 and R3-S7 pass
- [ ] 3.7 Check that no address, subject, body, link, parameter or exception message is logged, tagged or stored in `last_error` (constitution section 5); verify mail R3-S6 passes
- [ ] 3.8 Update `.env.example`, `infra/docker-compose.yml`, `infra/docker-compose.dev.yml` (Mailpit) and `docs/deployment.md` (Mail section, D10, D11); verify `docker compose -f infra/docker-compose.yml config` and the dev compose config still parse with the variables unset
- [ ] 3.9 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `mail` main spec.
- #417 mail-delivery stacks on this change; keep the public shape of `MailService.enqueue` and `MailLocale`.
- Mark the PR ready for the final review by a code owner other than the engineer.
