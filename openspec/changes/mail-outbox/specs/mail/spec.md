## ADDED Requirements

### Requirement: R1 An enqueued mail ends in one SMTP message with the configured sender, and a mail that is not configured is a defined outcome
`MailService.enqueue(to, template, locale, params)` SHALL lead, once the job runs, to exactly one SMTP message from `MAIL_FROM` to the recipient with the rendered subject and body. When `MAIL_HOST` or `MAIL_FROM` is blank, `enqueue` SHALL still succeed, the job SHALL end `failed` at once with `last_error` `MAIL_NOT_CONFIGURED` and no retry, and one WARN SHALL be logged at start-up.

#### Scenario: mail/R1-S1 A due mail job sends one message with the right sender, recipient, subject and body
- **GIVEN** mail configured against a test SMTP server (host, port, `MAIL_FROM` `noreply@teachdash.test`), a test template `test-hello` whose first line is the subject, and a `mail.send` job enqueued by `MailService.enqueue` for `anna@example.com` with a `{name}` parameter
- **WHEN** the worker runs due jobs
- **THEN** the server received exactly one message, from `noreply@teachdash.test`, to `anna@example.com`, with the template's subject and a plain-text body with the parameter filled in, and the job is `done`

#### Scenario: mail/R1-S2 Not configured: enqueue succeeds and the job fails at once without a retry
- **GIVEN** `MAIL_HOST` blank, and a caller that enqueues a mail inside its own transaction and then writes its own row in the same transaction
- **WHEN** the transaction commits, the worker runs due jobs, and runs again after a day
- **THEN** the commit succeeded and the caller's row is stored; the job is `failed` with `attempts` 1, `last_error` `MAIL_NOT_CONFIGURED` and `finished_at` set; no SMTP connection was opened and the handler did not run a second time

#### Scenario: mail/R1-S3 A blank sender counts as not configured, even with a host
- **GIVEN** `MAIL_HOST` set and `MAIL_FROM` blank
- **WHEN** a mail is enqueued and the worker runs due jobs
- **THEN** the job is `failed` with `last_error` `MAIL_NOT_CONFIGURED` and nothing was sent

#### Scenario: mail/R1-S4 Start-up logs one WARN when mail is not configured and none when it is
- **GIVEN** log output captured, and the application started once with `MAIL_HOST` blank and once with host and sender set
- **WHEN** the application context has started
- **THEN** the first start logged exactly one WARN about mail not being configured, without any address or credential, and the second logged none

### Requirement: R2 A mail is a queue job written in the caller's transaction, retried on a temporary failure and failed without retry on a permanent one
`enqueue` SHALL write one `mail.send` job in the caller's transaction (none on rollback) and refuse a call outside a transaction. A temporary SMTP failure (connection, timeout, 4xx) SHALL leave the job to the queue's retry; a permanent one (5xx, rejected recipient, authentication, malformed message) SHALL fail it at once with `last_error` `MAIL_REJECTED`. The payload SHALL be erased when the job ends.

#### Scenario: mail/R2-S1 A commit leaves one mail.send job and a rollback leaves none and sends nothing
- **GIVEN** the recording sender and a service method that enqueues a mail
- **WHEN** the method is called in a transaction that commits, and again in one that rolls back, and the worker runs due jobs
- **THEN** exactly one `mail.send` job exists, `queued` before the run and `done` after it; the rolled-back call left no job and the recording sender holds exactly one message

#### Scenario: mail/R2-S2 Enqueue outside a transaction is refused
- **GIVEN** no active transaction
- **WHEN** a mail is enqueued
- **THEN** an exception is thrown, no job exists and the throttle did not count the call

#### Scenario: mail/R2-S3 A temporary failure is retried by the queue and the mail is sent later
- **GIVEN** a sender that fails once with a temporary error and then succeeds
- **WHEN** the worker runs the job, then again once the clock reaches the job's `run_at`
- **THEN** after the first run the job is `queued` with `attempts` 1, `run_at` 30 seconds ahead and `last_error` holding no exception message; after the second it is `done` and the message was sent once

#### Scenario: mail/R2-S4 A permanent failure fails the job at once with MAIL_REJECTED
- **GIVEN** a sender that fails with a permanent error
- **WHEN** the worker runs the job, then again after a day
- **THEN** the job is `failed` with `attempts` 1, `last_error` `MAIL_REJECTED` and `finished_at` set, and the sender was called once

#### Scenario: mail/R2-S5 SMTP failures are classified as temporary or permanent
- **GIVEN** constructed SMTP exceptions: return code 421 and 450, a connect failure, a timeout, return code 550 and 553, an invalid recipient address, an authentication failure and a malformed message, each also wrapped in another exception; and a real SMTP adapter pointed at a closed port
- **WHEN** each is classified, and the adapter sends to the closed port
- **THEN** 4xx, connect failures and timeouts are temporary; 5xx, an invalid recipient, an authentication failure and a malformed message are permanent; wrapping does not change the result, and the closed port is temporary

#### Scenario: mail/R2-S6 The payload is erased when the job ends, done or failed, and kept while it is retried
- **GIVEN** three mail jobs, one that sends, one that fails permanently and one that fails temporarily with attempts left, each with a payload holding the recipient, subject and body
- **WHEN** the worker runs them
- **THEN** the `done` and the `failed` job have payload `{}`; the queued job still has its payload

### Requirement: R3 Templates follow the recipient's language with an en fallback, a recipient gets at most 5 mails an hour, and nothing sensitive is logged
`MailLocale.of(nativeLanguage)` SHALL give `ru` for `ru` and `en` otherwise; a template missing for the language SHALL fall back to `en`, and one missing for `en` or a missing parameter SHALL be refused with nothing written. The 6th `enqueue` to one address (case-insensitive) within an hour SHALL fail with 429 `RATE_LIMITED` and `Retry-After`, no job. Logs and `last_error` SHALL carry no address, subject, body, link or parameter.

#### Scenario: mail/R3-S1 The locale picks the template language and a missing language falls back to en
- **GIVEN** a template present in `en` and `ru`, and another present in `en` only
- **WHEN** each is enqueued with locale `ru` and with locale `en`
- **THEN** the first template renders in Russian for `ru` and in English for `en`; the second renders in English for both; Cyrillic text in subject and body arrives intact

#### Scenario: mail/R3-S2 MailLocale maps the native language to ru or en
- **GIVEN** native languages `ru`, `en`, `de`, an empty string and none
- **WHEN** `MailLocale.of` is called for each
- **THEN** `ru` gives `ru`, and every other value, empty and none, gives `en`

#### Scenario: mail/R3-S3 An unknown template or a missing parameter is refused and nothing is written
- **GIVEN** a template that needs `{name}` and another name with no file
- **WHEN** a mail is enqueued for the unknown template, and for the known one without the `name` parameter
- **THEN** each call throws `IllegalArgumentException`, no job exists and the throttle did not count it

#### Scenario: mail/R3-S4 The sixth mail to one address within an hour is refused with 429 and writes no job
- **GIVEN** five mails enqueued to `anna@example.com`, then a mail to `ANNA@Example.com`, and a mail to `ben@example.com`
- **WHEN** each is enqueued, the clock being 10 minutes after the first
- **THEN** the mail to `ANNA@Example.com` throws 429 `RATE_LIMITED` with `Retry-After` 3000 seconds and wrote no job; five jobs exist for `anna@example.com` and the mail to `ben@example.com` was accepted

#### Scenario: mail/R3-S5 The throttle window ends after an hour
- **GIVEN** five mails enqueued to one address at the start of the window and a sixth refused
- **WHEN** the clock is moved to one hour minus one second after the first mail and the address is tried again, then to exactly one hour
- **THEN** the first try is refused with `Retry-After` 1 second and the second is accepted and starts a new window

#### Scenario: mail/R3-S6 No log line, metric tag or last_error carries the address, subject, body, link or parameters
- **GIVEN** log output captured, a template with a link parameter `https://teachdash.test/set-password?t=secret-token-123`, recipient `anna.secret@example.com`, and jobs that send, fail temporarily, fail permanently and are throttled, the failures raised with an exception message holding that text
- **WHEN** the worker runs them
- **THEN** no log line, no `last_error` and no metric tag contains the address, the subject, the body, the link or the token; the mail log lines carry the job id and the template name
