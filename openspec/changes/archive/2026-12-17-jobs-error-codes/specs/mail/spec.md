# Spec Delta

## MODIFIED Requirements

### Requirement: R1 An enqueued mail ends in one SMTP message per successful send with the configured sender, and a mail that is not configured is a defined outcome
A `mail.send` job that succeeds SHALL hand one SMTP message from `MAIL_FROM` to the recipient, with the rendered subject and body, to the server; delivery is at least once (a crash before the job is marked done can resend). `mail.smtp.auth` SHALL be true only when `MAIL_USERNAME` is non-blank. When `MAIL_HOST` or `MAIL_FROM` is blank, `enqueue` SHALL still succeed, the job SHALL end `failed` at once, `last_error` `MAIL_NOT_CONFIGURED`, no retry; one WARN SHALL be logged at start-up.

#### Scenario: mail/R1-S1 A successful send hands one message with the right sender, recipient, subject and body to the server
- **GIVEN** the real `SmtpMailSender` bean (injected by its concrete type) with the `JavaMailSender` pointed at a GreenMail server, `MAIL_FROM` `noreply@teachdash.test`, a `MailSendHandler` built by hand with that adapter, a test template `test-hello` whose first line is the subject, and a `mail.send` payload from `MailService.enqueue` for `anna@example.com` with a `{name}` parameter
- **WHEN** the handler runs the job once
- **THEN** the server received exactly one message, from `noreply@teachdash.test`, to `anna@example.com`, with the template's subject and a plain-text body with the parameter filled in

#### Scenario: mail/R1-S2 Not configured: enqueue succeeds and the job fails at once without a retry
- **GIVEN** a test class with `MAIL_HOST` blank (`@TestPropertySource`), the recording sender, and a caller that enqueues a mail inside its own transaction and then writes its own row in the same transaction
- **WHEN** the transaction commits, the worker runs due jobs, and runs again after a day
- **THEN** the commit succeeded and the caller's row is stored; the job is `failed` with `attempts` 1, `last_error` `MAIL_NOT_CONFIGURED` and `finished_at` set; no SMTP connection was opened and the handler did not run a second time

#### Scenario: mail/R1-S3 A blank sender counts as not configured, even with a host
- **GIVEN** a test class with `MAIL_HOST` set and `MAIL_FROM` blank (`@TestPropertySource`) and the recording sender
- **WHEN** a mail is enqueued and the worker runs due jobs
- **THEN** the job is `failed` with `last_error` `MAIL_NOT_CONFIGURED` and nothing was sent

#### Scenario: mail/R1-S4 Start-up logs one WARN when mail is not configured and none when it is
- **GIVEN** log output captured and `MailConfig` built once with `MAIL_HOST` blank and once with host and sender set
- **WHEN** its start-up check runs for each
- **THEN** the first logged exactly one WARN about mail not being configured, without any address or credential, and the second logged none

#### Scenario: mail/R1-S5 SMTP authentication is switched on only when a username is set
- **GIVEN** `MailConfig` applied to a `JavaMailSenderImpl` once with `MAIL_USERNAME` non-blank and once with it blank or unset
- **WHEN** the mail properties of each sender are read
- **THEN** `mail.smtp.auth` is `true` for the non-blank username and not `true` for the blank or unset one

### Requirement: R2 A mail is a queue job written in the caller's transaction, retried on a temporary failure and failed without retry on a permanent one
`enqueue` SHALL write one `mail.send` job in the caller's transaction (none on rollback) and refuse a call outside a transaction. A temporary SMTP failure (connection, timeout, 4xx) SHALL leave the job to the queue's retry, ending `failed` on the last attempt with the exception class name as `last_error`; a permanent one (5xx, rejected recipient, authentication, malformed message) SHALL fail it at once with `last_error` `MAIL_REJECTED`. The payload SHALL be erased when the job ends.

#### Scenario: mail/R2-S1 A commit leaves one mail.send job and a rollback leaves none and sends nothing
- **GIVEN** the test profile (mail configured), the recording sender and a service method that enqueues a mail
- **WHEN** the method is called in a transaction that commits, and again in one that rolls back, and the worker runs due jobs
- **THEN** exactly one `mail.send` job exists, `queued` before the run and `done` after it; the rolled-back call left no job and the recording sender holds exactly one message

#### Scenario: mail/R2-S2 Enqueue outside a transaction is refused
- **GIVEN** no active transaction and the recording sender
- **WHEN** a mail is enqueued, then five more mails to the same address are enqueued in a transaction
- **THEN** the first call throws an exception and no job exists for it; the five others are accepted, so the refused call used no throttle slot

#### Scenario: mail/R2-S3 A temporary failure is retried by the queue and the mail is sent later
- **GIVEN** the recording sender set to fail once with a temporary error and then succeed, and a second job whose sender always fails temporarily
- **WHEN** the first job runs, then again once the clock reaches its `run_at`; the second job runs until its 5 attempts are used
- **THEN** after the first run the first job is `queued` with `attempts` 1, `run_at` 30 seconds ahead and `last_error` holding no exception message; after the second it is `done` and the message was sent once; the second job ends `failed` with `last_error` the exception class name, not `MAIL_REJECTED`

#### Scenario: mail/R2-S4 A permanent failure fails the job at once with MailRejectedException
- **GIVEN** the recording sender set to fail with a permanent error
- **WHEN** the worker runs the job, then again after a day
- **THEN** the job is `failed` with `attempts` 1, `last_error` `MAIL_REJECTED` and `finished_at` set, and the sender was called once

#### Scenario: mail/R2-S5 SMTP failures are classified as temporary or permanent
- **GIVEN** constructed SMTP exceptions: return code 421 and 450, a connect failure, a timeout, return code 550 and 553, an invalid recipient address, an authentication failure and a malformed message, each also wrapped in another exception; and a real SMTP adapter pointed at a closed port
- **WHEN** each is classified, and the adapter sends to the closed port
- **THEN** 4xx, connect failures and timeouts are temporary; 5xx, an invalid recipient, an authentication failure and a malformed message are permanent; wrapping does not change the result, and the closed port is temporary

#### Scenario: mail/R2-S6 The payload is erased when the job ends, done or failed, and kept while it is retried
- **GIVEN** the recording sender and three mail jobs, one that sends, one that fails permanently and one that fails temporarily with attempts left, each with a payload holding the recipient, subject and body
- **WHEN** the worker runs them
- **THEN** the `done` and the `failed` job have payload `{}`; the queued job still has its payload
