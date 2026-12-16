# Design

## Context

See proposal.md (Clarifications D1-D17). The `jobs` queue (#415) provides durable jobs with retry, permanent failure and payload erasure; this change is a job type on it. One backend instance runs today (constitution section 6). #417 builds on `MailService.enqueue` and `MailLocale`; keep their public shape.

## Goals / Non-Goals

**Goals:** mail as a `mail.send` job written in the caller's transaction; the provider changes by configuration only; "not configured" never breaks the calling feature; a per-recipient throttle; nothing sensitive logged.

**Non-Goals:** real template texts, delivery modes, provider setup, bounce handling, HTML mail, a second outbox table.

## Decisions

**D1. Package and public shape.** `com.teachdash.mail.domain`: `MailSender` (`void send(MailMessage message)`, `MailMessage` is a record of `from`, `to`, `subject`, `body`; throws a temporary or permanent send exception), `SmtpMailSender` (adapter on `JavaMailSender`), `MailService.enqueue(String to, String template, MailLocale locale, Map<String,String> params)` (`void`, `@Transactional(MANDATORY)`), `MailSendHandler` (the `JobHandler` of type `mail.send`, `erasePayload()` true), `MailLocale` (enum `EN`, `RU`, `code()`, `of(String)`), `MailThrottle`, `MailTemplates` (loads and renders), `MailFailureClassifier`, `MailNotConfiguredException` and `MailRejectedException` (public, extend `PermanentJobFailure(String message)`; the message is a fixed text with no address or body), `MailProperties` (`@ConfigurationProperties("teachdash.mail")`, a record `(from, host, throttle)`: `from`, `host` (a mirror of `spring.mail.host`, see D3), `throttle.max`, `throttle.window`), `MailConfig` (applies the auth switch to the `JavaMailSenderImpl`, logs the start-up WARN when not configured). Recording sender: `com.teachdash.support.RecordingMailSender`, `@Primary`, imported by `ApiTest`. No `api` package, no endpoint.

**D2. Dependencies (constitution section 7).** `spring-boot-starter-mail`: its `JavaMailSender` and the `spring.mail.*` properties let the provider change by configuration, with no provider SDK; the version comes from the Spring Boot BOM. `com.icegreen:greenmail-junit5:2.1.18`, test only: a real in-process SMTP server for the one adapter test (subject, sender, recipient, body, Cyrillic, connection failure); it is not in the BOM, so the version is pinned. It was built for JUnit 5.13 and the BOM forces JUnit 6.0.3; if the extension fails, fall back to plain `com.icegreen:greenmail:2.1.18` started and stopped by hand in the test, and exclude a transitive JUnit 4 either way. No other new dependency.

**D3. Configuration.** `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` map to `spring.mail.host`, `port`, `username`, `password` (`${MAIL_HOST:}` and so on); `MAIL_FROM` maps to `teachdash.mail.from`. `spring.mail.properties.mail.smtp.connectiontimeout=5000`, `timeout=10000`, `writetimeout=10000`; `mail.smtp.auth=true` set by `MailConfig` only when `MAIL_USERNAME` is non-blank (mail R1-S5); connection test off. "Configured" means host and from both non-blank, read from the properties, not from the presence of the `JavaMailSender` bean (Boot may create it with an empty host). `MailProperties` carries the host as `teachdash.mail.host=${spring.mail.host:}` in `application.properties`, so one object answers "configured" and tests build it with constructed values (R1-S4) without a Spring context. `application.properties` holds the defaults and a comment.

**D4. Enqueue and handler.** One order in `enqueue` (proposal D15): (1) it is `MANDATORY`, so a call outside a transaction is refused before anything else; (2) the recipient is validated as exactly one address and the template is rendered; (3) the throttle counts the call; (4) `JobQueue.enqueue("mail.send", payload, now)` writes the job. A refusal at (1) or (2) (`IllegalArgumentException`) uses no throttle slot and writes nothing; a refusal at (3) (429) writes nothing. The payload is `{to, subject, body, template}`. The handler reads the payload; when not configured it throws `MailNotConfiguredException` before opening any connection; otherwise it calls `MailSender.send` and maps a permanent send failure to `MailRejectedException`; both are `PermanentJobFailure` subclasses owned by mail (proposal D1 revised), so the worker fails the job at once and stores the class name in `last_error`; a temporary one propagates as an ordinary exception, so the queue retries it (30 s doubling, 5 attempts). The sender runs when the job runs, after the caller's commit, because the job row is visible only then. Delivery is at least once: a crash after the SMTP accept and before the job is marked `done` sends the mail twice.

**D4a. Recipient check (proposal D13).** `MailService` checks the recipient with a regex, not the `InternetAddress` strict parse named in proposal D13; the regex stands in for it. It refuses CR/LF, lists, display names, angle brackets, quotes, whitespace and anything over 320 characters, and wants one non-empty local part and domain around one `@`. An address the regex lets through but SMTP refuses ends as a permanent failure (`MailRejectedException`), not as an injection.

**D5. Templates.** `mail/<template>.<lang>.txt` on the class path: first line the subject, the rest the body, `{name}` placeholders replaced from `params` in one pass (a substituted value is never scanned again, so a value holding `{other}` stays literal; proposal D13). A rendered subject holding CR or LF is an `IllegalArgumentException`; the body may hold newlines. The `en` file must exist; the language file is used when present, else `en`. A placeholder with no parameter, or an unknown template, is an `IllegalArgumentException`; unused parameters are ignored. Production ships none (proposal D10); tests ship `test-hello` in `en` and `ru` and `test-en-only`. Templates are read once and cached.

**D6. Locale and section 9.** `MailLocale.of` trims the value and compares it case-insensitively to exactly `ru` for `RU`; every other value, including `ru-RU`, blank or none, is `EN` (proposal D16). This hard-codes two languages in code, against constitution section 9 ("code must not hard-code specific languages"); the issue fixes the rule, so it is kept and recorded as decision D2 of the proposal. A third language means a new enum value and a template set.

**D7. Throttle.** `MailThrottle` keeps a map from lower-cased address (`Locale.ROOT`) to window start and count; the window starts at the first hit and the count resets when the window has passed (`now >= start + window`); the 6th hit within it throws `ApiException.rateLimited(ceil seconds until start + window, min 1)`. Expired entries are dropped on each call; there is no size cap. State is per process: with several instances the limit would be per instance; one instance runs today. A slot is not returned on rollback (issue decision).

**D8. Failure classification.** `MailFailureClassifier` walks the cause chain and `MessagingException.getNextException()`. The first `SMTPSendFailedException` or `SMTPAddressFailedException` decides by return code (4xx temporary, 5xx permanent); a `SendFailedException` with invalid addresses is permanent; `AuthenticationFailedException`, `MailParseException`, `MailPreparationException` and `MailAuthenticationException` are permanent; any other `MessagingException` or `MailSendException` (connect, socket, timeout) is temporary; the unknown is temporary (retry is bounded). The classifier is unit-tested on constructed exceptions because GreenMail cannot easily reject a recipient; GreenMail covers success, and a closed port covers a connection failure.

**D9. Logging and metrics.** Logs carry job id and template name only, plus the outcome; never address, subject, body, link or parameters, and no exception message (the exception class name may be logged). `last_error` is an exception class name (jobs R2), `MailNotConfiguredException` or `MailRejectedException` for the two permanent outcomes. No new metric: `jobs.finished` counts outcomes per type `mail.send`.

**D10. Files touched.** `backend/build.gradle` (two dependencies); `application.properties` and `src/test/resources/application-test.properties` (`spring.mail.host=localhost`, `teachdash.mail.from=noreply@teachdash.test`; proposal D14); `.env.example` (`MAIL_*`, optional, empty); `infra/docker-compose.yml` (backend `environment`: `MAIL_HOST: ${MAIL_HOST:-}`, and so on for the five variables, empty meaning not configured); `infra/docker-compose.dev.yml` (Mailpit service); `docs/deployment.md` (new "Mail" section: the variables, that production sends through Resend over SMTP set up by #520, the local flow below, that `TEACHDASH_MAIL_DELIVERY` is #417's); no change to `scripts/flow/`.

**D11. Local flow, as written in the docs.** Dev runs in `response` mode (#417), so no mail is queued by default. To see mail in Mailpit (SMTP 1025, web 8025), export in the shell that runs `docker compose up`: `TEACHDASH_MAIL_DELIVERY=smtp`, `MAIL_HOST=mailpit`, `MAIL_PORT=1025`, `MAIL_FROM=dev@localhost`. A root `.env` does not work: `compose.yaml` interpolates the included files from `infra/dev.env` and the shell only, and #417 writes the dev value as `${TEACHDASH_MAIL_DELIVERY:-response}`, so a shell value wins.

**D12. Tests (proposal D14).** The recording sender is the default `MailSender` in every backend test (`@Primary`); it stores messages and can be told to fail temporarily or permanently. The test profile has mail configured (host `localhost`, from `noreply@teachdash.test`), so queue scenarios (R2, R3) run with the recording sender and the worker's `runDue()` with `MutableClock`. Not-configured scenarios (R1-S2, R1-S3) run in their own test classes with blank host or from through `@TestPropertySource`. The adapter test (`SmtpMailSenderTest`, R1-S1 and the closed-port part of R2-S5) injects the real `SmtpMailSender` bean by its concrete type, points the `JavaMailSender` at GreenMail with `@DynamicPropertySource`, and runs a `MailSendHandler` built by hand with that adapter. R1-S4 and R1-S5 test `MailConfig` with constructed property values. Test templates live in `src/test/resources/mail/`. Per constitution section 2 a throttle or classifier test needs no database beyond what `ApiTest` gives.

## Risks / Trade-offs

- At-least-once delivery can send a mail twice after a crash between SMTP accept and `done`; accepted.
- The throttle is per process and lost on restart; accepted (one instance, 5 per hour).
- A rollback after `enqueue` still used a throttle slot; accepted by the issue.
- Rendering at enqueue puts the body, with any link, in `jobs.payload` until the job ends; the handler erases it on `done` and `failed`; a still-queued job keeps it, and retention deletes finished rows after 14 days.
- The unknown SMTP error is retried, up to 5 attempts, then `failed` with the temporary exception's class name, not `MailRejectedException`.
- Hard-coded `ru` and `en` (D6) is a known tension.

## Migrations

None. The latest migration is V33 (`jobs`).

## Open Questions

None.
