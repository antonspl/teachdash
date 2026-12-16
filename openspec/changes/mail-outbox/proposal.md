# Proposal

## Clarifications

Issue #416. The run is unattended. Stacked on `jobs-queue` (#415, PR #733); #417 builds on `MailService.enqueue` and `MailLocale`, so that shape stays as below. Reserved range: `mail` R1-R3 (new) and `jobs` R2 (modified).

Engineer's decisions (AskUserQuestion, 2026-12-16):

| # | Question | Decision |
|---|---|---|
| E1 | Milestone 12 has only 4 backend issues with no open dependency (#22, #334, #415, #556). Which two complete the six? | Stack #416 and #417; #416 is stacked on the #415 branch. |
| E2 | #416 adds `spring-boot-starter-mail` and GreenMail (test), a stop-list item; the issue names both. Confirm for the unattended run? | Yes, add both. Any other new dependency stays a stop-list item. |

Each decision below was decided by the main agent on the engineer's delegation (unattended run; the option easiest to undo):

| # | Question | Decision and reason |
|---|---|---|
| D1 | How does `MAIL_NOT_CONFIGURED` reach `last_error`, which holds only the exception class name? | `PermanentJobFailure` gets an optional code (`PermanentJobFailure(String code, String message)`); `last_error` = the code when given, else the class name. MODIFIED `jobs` R2 (+ scenario R2-S9). Reason: the issue names the error `MAIL_NOT_CONFIGURED`; a subclass name would deviate. Undo: drop the constructor, use a subclass. |
| D2 | `MailLocale` shape and the section 9 tension? | Public enum `EN`, `RU` with `code()`; `of(String nativeLanguage)`: `ru` gives `RU`, anything else (and none) `EN`. The issue fixes this rule (engineer's decision), so two languages are hard-coded in mail code, which constitution section 9 discourages; accepted, logged here for review. Undo: derive the list from the configured native languages. |
| D3 | Public signature? | `MailService.enqueue(String to, String template, MailLocale locale, Map<String,String> params)`, returns `void`, `@Transactional(MANDATORY)`. |
| D4 | When is the template rendered? | At enqueue. An unknown template (no `en` file) or a missing placeholder parameter throws `IllegalArgumentException` and writes nothing. The payload holds `to`, `subject`, `body` and the template name; erased when the job ends. |
| D5 | What is "not configured"? | `MAIL_HOST` or `MAIL_FROM` blank (`spring.mail.host=${MAIL_HOST:}`, `teachdash.mail.from=${MAIL_FROM:}`). The handler throws `PermanentJobFailure` with code `MAIL_NOT_CONFIGURED`; one WARN at start-up. |
| D6 | SMTP failure classification? | Temporary (retried): 4xx return code, connection, socket, timeout and any other `MessagingException`. Permanent (`failed`, code `MAIL_REJECTED`): 5xx, rejected recipient (`SendFailedException` with invalid addresses), authentication failure, parse or preparation errors. Logs and `last_error` never carry an exception message. |
| D7 | Throttle details? | `MailThrottle` in `mail/domain`: fixed window from the first hit, injected `Clock`, key = address lower-cased with `Locale.ROOT`; `teachdash.mail.throttle.max=5`, `window=PT1H`, bounded memory. Over the limit: `ApiException.rateLimited(seconds left, at least 1)`. A slot is counted at enqueue and never returned (issue decision). |
| D8 | Timeouts and auth? | `connectiontimeout` 5000 ms, `timeout` 10000 ms, `writetimeout` 10000 ms (the job pool has 2 threads). `mail.smtp.auth=true` only when `MAIL_USERNAME` is non-blank; no new variable. STARTTLS for port 587 is left to #520. |
| D9 | GreenMail artifact? | `com.icegreen:greenmail-junit5:2.1.18`, test only. Fallback if the BOM's JUnit 6 breaks the extension: plain `com.icegreen:greenmail:2.1.18` started by hand; exclude a transitive JUnit 4. |
| D10 | Which templates ship? | Only test templates in `backend/src/test/resources/mail/` (`en` and `ru`, plus an `en`-only one for the fallback); production ships none, each sending issue ships its own. |
| D11 | Local mail catcher? | Mailpit `axllent/mailpit:v1.35` in `infra/docker-compose.dev.yml`, ports `127.0.0.1:1025` and `127.0.0.1:8025`; new "Mail" section in `docs/deployment.md`. |
| D12 | Recording sender in tests? | A `@Primary` recording `MailSender` bean in `com.teachdash.support`, imported by `ApiTest`. |

## Research angles

- Codebase: the `jobs` API on this branch (`JobQueue.enqueue` is `MANDATORY`; a handler is a `JobHandler` bean; `last_error` stores the class name), the 429 path (`ApiException.rateLimited`, `Retry-After`), `LiveDraftRateLimiter` as the model of a fixed-window limiter with a `Clock`, the config-record pattern, test support. No migration is needed (latest V33).
- Spring Boot mail and GreenMail: Boot 4.1.2 manages `spring-boot-starter-mail`; GreenMail is not in the BOM; an empty `spring.mail.host` may still create a `JavaMailSender`, so "not configured" is a blank check of the property, not bean presence; GreenMail cannot easily reject recipients, so the classifier is unit-tested on constructed exceptions.

## Why

Account mails (set password, reset, student links) need a durable, throttled way to send email that survives a restart and an SMTP outage and never blocks the feature that asked. The queue (#415) exists; this change adds the mail layer on it, behind an own `MailSender` interface so the provider changes by configuration.

## What Changes

- New package `com.teachdash.mail.domain`: `MailSender` interface, an SMTP adapter on `JavaMailSender`, `MailService.enqueue`, the `mail.send` job handler, `MailLocale`, `MailThrottle`, template rendering, the failure classifier.
- `PermanentJobFailure` may carry a code, stored in `last_error` (MODIFIED `jobs` R2).
- "Not configured" is a defined outcome: job `failed` with `MAIL_NOT_CONFIGURED`, one WARN at start-up.
- Per-recipient throttle: 5 per hour, 429 `RATE_LIMITED`.
- Config `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` in `.env.example`, `infra/docker-compose.yml`, docs; Mailpit in the dev compose file.
- Tests: a recording sender for every backend test; one adapter test against GreenMail.

## Capabilities

### New Capabilities
- `mail`: R1 (one SMTP message with the right sender; not configured is a defined outcome), R2 (queue integration: caller's transaction, retry, permanent failure, payload erasure), R3 (templates by locale with `en` fallback, throttle, nothing sensitive in logs).

### Modified Capabilities
- `jobs`: R2 (`PermanentJobFailure` may carry a code that `last_error` holds; new scenario R2-S9).

## Impact

- Backend: new `com.teachdash.mail.domain`; `PermanentJobFailure` and the worker's `last_error` handling in `com.teachdash.jobs.domain`; `application.properties`; `build.gradle` (two dependencies, see design); `com.teachdash.support` recording sender and `ApiTest` import.
- Config and docs: `.env.example`, `infra/docker-compose.yml`, `infra/docker-compose.dev.yml`, `docs/deployment.md`.
- No migration, no HTTP endpoint, no frontend.

## Out of scope

- Template texts of real mails (#417, #521, #522, #523, #418, #463), the delivery mode `TEACHDASH_MAIL_DELIVERY` (#417), the provider account, domain and production secrets (#520), the end-to-end mail check in CI (#586).
- Returning a throttle slot when the caller rolls back; bounce handling; HTML mail; attachments.
