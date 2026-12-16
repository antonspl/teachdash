# Proposal

## Clarifications

Issue #416. The run is unattended. Stacked on `jobs-queue` (#415, PR #733); #417 builds on `MailService.enqueue` and `MailLocale`, so that shape stays as below. Reserved range: `mail` R1-R3 (new); no `jobs` requirement is touched.

Engineer's decisions (AskUserQuestion, 2026-12-16):

| # | Question | Decision |
|---|---|---|
| E1 | Milestone 12 has only 4 backend issues with no open dependency (#22, #334, #415, #556). Which two complete the six? | Stack #416 and #417; #416 is stacked on the #415 branch. |
| E2 | #416 adds `spring-boot-starter-mail` and GreenMail (test), a stop-list item; the issue names both. Confirm for the unattended run? | Yes, add both. Any other new dependency stays a stop-list item. |

Each decision below was decided by the main agent on the engineer's delegation (unattended run; the option easiest to undo):

| # | Question | Decision and reason |
|---|---|---|
| D1 | How does the not-configured outcome reach `last_error`, which holds only the exception class name (`JobWorker` stores `getClass().getSimpleName()`)? **D1 revised** (decided by the main agent on the engineer's delegation (unattended run)); the first D1, an optional code on `PermanentJobFailure` with a MODIFIED `jobs` R2 and a scenario R2-S9, is superseded. | Mail-owned subclasses of `PermanentJobFailure` in `com.teachdash.mail.domain`: `MailNotConfiguredException` (not configured) and `MailRejectedException` (permanent SMTP failure), so `last_error` is the class name `MailNotConfiguredException` or `MailRejectedException`. #416 changes no `jobs` code, test or spec. Reason: `jobs` R2 belongs to #415, which is not merged; `openspec/workflow.md` starts changes of the same requirement only after the earlier one is merged and stacking does not lift that; a MODIFIED delta would overwrite final-review changes of PR #733 and make the restack fragile. Undo: after #415 is merged, #738 lets a permanent failure carry an error code. |
| D2 | `MailLocale` shape and the section 9 tension? | Public enum `EN`, `RU` with `code()`; `of(String nativeLanguage)`: the value trimmed and compared case-insensitively to exactly `ru` gives `RU`; anything else (`ru-RU`, blank, none) `EN` (see D16). The issue fixes this rule (engineer's decision), so two languages are hard-coded in mail code, which constitution section 9 discourages; accepted, logged here for review. Undo: derive the list from the configured native languages. |
| D3 | Public signature? | `MailService.enqueue(String to, String template, MailLocale locale, Map<String,String> params)`, returns `void`, `@Transactional(MANDATORY)`. |
| D4 | When is the template rendered? | At enqueue. An unknown template (no `en` file), a missing placeholder parameter, an invalid recipient or a subject with CR or LF throws `IllegalArgumentException` and writes nothing (see D13, D15). The payload holds `to`, `subject`, `body` and the template name; erased when the job ends. |
| D5 | What is "not configured"? | `MAIL_HOST` or `MAIL_FROM` blank (`spring.mail.host=${MAIL_HOST:}`, `teachdash.mail.from=${MAIL_FROM:}`). The handler throws `MailNotConfiguredException` (a `PermanentJobFailure`, D1); one WARN at start-up. |
| D6 | SMTP failure classification? | Temporary (retried): 4xx return code, connection, socket, timeout and any other `MessagingException`. Permanent (`failed` at once, the handler throws `MailRejectedException`, a `PermanentJobFailure`): 5xx, rejected recipient (`SendFailedException` with invalid addresses), authentication failure, parse or preparation errors. Logs and `last_error` never carry an exception message. |
| D7 | Throttle details? | `MailThrottle` in `mail/domain`: fixed window from the first hit, injected `Clock`, key = address lower-cased with `Locale.ROOT`; `teachdash.mail.throttle.max=5`, `window=PT1H`; expired windows are purged on each call. Over the limit: `ApiException.rateLimited(seconds left, at least 1)`. A slot is counted at enqueue and never returned (issue decision). |
| D8 | Timeouts and auth? | `connectiontimeout` 5000 ms, `timeout` 10000 ms, `writetimeout` 10000 ms (the job pool has 2 threads). `mail.smtp.auth=true` only when `MAIL_USERNAME` is non-blank; no new variable. STARTTLS for port 587 is left to #520. |
| D9 | GreenMail artifact? | `com.icegreen:greenmail-junit5:2.1.18`, test only. Fallback if the BOM's JUnit 6 breaks the extension: plain `com.icegreen:greenmail:2.1.18` started by hand; exclude a transitive JUnit 4. |
| D10 | Which templates ship? | Only test templates in `backend/src/test/resources/mail/` (`en` and `ru`, plus an `en`-only one for the fallback); production ships none, each sending issue ships its own. |
| D11 | Local mail catcher? | Mailpit `axllent/mailpit:v1.35` in `infra/docker-compose.dev.yml`, ports `127.0.0.1:1025` and `127.0.0.1:8025`; new "Mail" section in `docs/deployment.md`. |
| D12 | Recording sender in tests? | A `@Primary` recording `MailSender` bean in `com.teachdash.support`, imported by `ApiTest`. |
| D13 | Injection safety of values put into a mail (critique F1)? | Placeholders are replaced in one pass: substituted values are never scanned again, and an unknown `{x}` inside a value stays literal. A rendered subject with CR or LF is refused with `IllegalArgumentException` at enqueue; the body may hold newlines. The recipient is validated at enqueue as exactly one address (jakarta.mail `InternetAddress` strict parse plus a non-empty local part and domain around one `@`, no CR/LF, no list; strict parse alone accepts a bare local name such as `not-an-address`), else `IllegalArgumentException`. A refused enqueue writes no job and uses no throttle slot. Reason: injection safety, fail fast at the caller. |
| D14 | Test profile and adapter wiring (F2)? | `application-test.properties` configures mail (host `localhost`, `teachdash.mail.from=noreply@teachdash.test`), so queue scenarios run against the `@Primary` recording `MailSender`. The not-configured scenarios run in their own test classes with blank host or from through `@TestPropertySource`. The GreenMail test (R1-S1) injects the real `SmtpMailSender` bean by its concrete type (the `@Primary` applies to the `MailSender` interface only), points the context's `JavaMailSender` at GreenMail with `@DynamicPropertySource`, and runs a `MailSendHandler` built by hand with that adapter. Reason: the simplest wiring that needs no second context per scenario. |
| D15 | One order in `enqueue` (F3)? | Transaction required (`MANDATORY`, refused before anything), then validate the recipient and render the template, then the throttle, then write the job. A refusal at any step leaves no job; only the throttle step uses a slot. |
| D16 | `MailLocale.of` closed rule (F6)? | The value trimmed and compared case-insensitively to exactly `ru` gives `RU`; anything else, including `ru-RU`, blank and none, gives `EN` (`native_language` holds ISO 639-1 codes). The throttle-map cap and the `MailProperties` start-up validation claims are removed (the throttle purges expired windows only); the auth switch (`mail.smtp.auth` true only when `MAIL_USERNAME` is non-blank) has a scenario (R1-S5). |
| D17 | F4 and F7 wording? | Mail R1 says a successful send hands one SMTP message to the server and delivery is at least once. Mail R2 says a temporary failure on the last attempt ends `failed` with the exception class name as `last_error`, not `MailRejectedException`. |

Engineer must look: the issue names the stored error `MAIL_NOT_CONFIGURED` (and D6 decided `MAIL_REJECTED`); with D1 revised `last_error` is `MailNotConfiguredException` and `MailRejectedException`, a deviation from the issue's literal text. Follow-up issue #738 (https://github.com/teachdash-org/teachdash/issues/738): a permanent job failure can carry an error code, after #415 is merged.

Critique follow-up (F5, no spec change): the per-recipient throttle counts any caller and a slot is never returned, so an anonymous reset request (#417, #522) could exhaust a victim's 5 slots, and a 429 only for existing addresses could reveal that an account exists. Filed as a comment on issue #522 (https://github.com/teachdash-org/teachdash/issues/522#issuecomment-7760681356): the sending issue must answer uniformly. `LoginEmailLimiter` has the same shape.

Pass 1 decision by the orchestrator on the engineer's unattended delegation (routine): `spring-boot-starter-mail` registers Spring's mail health indicator, which probes SMTP and turned the existing `SmokeTest` ("health is UP") red with no mail server. `application.properties` sets `management.health.mail.enabled=false`: mail is sent by retrying jobs, so an unreachable SMTP server must not mark the app DOWN for the deploy health check. Options were the property in production config or only in the test profile (production health then DOWN whenever SMTP is unreachable). Undo: delete the property.

Pass 2 decisions by the orchestrator on the engineer's unattended delegation:

- Engineer must look (changed approved test): five approved tests (R1-S2, R1-S3, R2-S3, R2-S4, R3-S6) found the finished job through `MailTest.jobsFor(to)`, which matched on `payload.to`; R2-S6 requires the payload of a `done` or `failed` job to be erased, so no implementation could pass both. `MailTest` now records the ids of the jobs an enqueue writes and `jobsFor(to)` matches by id or by `payload.to`; no assertion, THEN or tag changed. A fresh `reviewer` checked the test diff and the tests gate is requested again. Undo: revert the test commit (then the five tests cannot pass).
- Routine: `MailFailureClassifier` reads the SMTP return code of `SMTPSendFailedException` and `SMTPAddressFailedException` by reflection, because `org.eclipse.angus.mail` is a runtime-only jar and a compile dependency on `angus-mail` would be a new dependency (stop list). Reflection failures fall back to the typed checks. Undo: add `implementation("org.eclipse.angus:angus-mail")` (BOM-managed) and use the classes directly, with the engineer's approval.
- Routine: every `MailSendHandler` log line carries the job id and the template name (R3-S6), read from the payload before the worker erases it; nothing else from the payload is logged.
- Routine (slice review F8): the recipient check at enqueue is a regex that stands in for the D13 strict parse (design D4a); an address it lets through and SMTP refuses ends as a permanent failure, not an injection. Undo: switch to `InternetAddress` strict parse.
- Routine (slice review F7): compose passes `MAIL_PORT` as `${MAIL_PORT:-587}`, because an empty variable would bypass the `application.properties` default.
- Routine (code-gate review F1-F3): a template with no `en` file is refused also for locale `ru` (D5), with a new test; `MailConfig.applyAuth` is static and a context test proves the real sender gets `mail.smtp.auth=true` (R1-S5); the Mailpit image is `v1.35` as D11 says. The new tests are added in new test classes after the code fix, so they are not red-proven; they are reviewed in the last tests link.
- Routine (process): the test-lookup commit came before later code fixes, so the tests gate is requested as two links: the test change and this bookkeeping commit; the code in between is production only.

## Research angles

- Codebase: the `jobs` API on this branch (`JobQueue.enqueue` is `MANDATORY`; a handler is a `JobHandler` bean; `last_error` stores the class name), the 429 path (`ApiException.rateLimited`, `Retry-After`), `LiveDraftRateLimiter` as the model of a fixed-window limiter with a `Clock`, the config-record pattern, test support. No migration is needed (latest V33).
- Spring Boot mail and GreenMail: Boot 4.1.2 manages `spring-boot-starter-mail`; GreenMail is not in the BOM; an empty `spring.mail.host` may still create a `JavaMailSender`, so "not configured" is a blank check of the property, not bean presence; GreenMail cannot easily reject recipients, so the classifier is unit-tested on constructed exceptions.

## Why

Account mails (set password, reset, student links) need a durable, throttled way to send email that survives a restart and an SMTP outage and never blocks the feature that asked. The queue (#415) exists; this change adds the mail layer on it, behind an own `MailSender` interface so the provider changes by configuration.

## What Changes

- New package `com.teachdash.mail.domain`: `MailSender` interface, an SMTP adapter on `JavaMailSender`, `MailService.enqueue`, the `mail.send` job handler, `MailLocale`, `MailThrottle`, template rendering, the failure classifier.
- Two mail-owned subclasses of `PermanentJobFailure` (`MailNotConfiguredException`, `MailRejectedException`) make the failure observable in `last_error`; no `jobs` change.
- "Not configured" is a defined outcome: job `failed` with `last_error` `MailNotConfiguredException`, one WARN at start-up.
- Per-recipient throttle: 5 per hour, 429 `RATE_LIMITED`.
- Config `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` in `.env.example`, `infra/docker-compose.yml`, docs; Mailpit in the dev compose file.
- Tests: a recording sender for every backend test; one adapter test against GreenMail.

## Capabilities

### New Capabilities
- `mail`: R1 (one SMTP message per successful send with the right sender, at-least-once delivery; not configured is a defined outcome), R2 (queue integration: caller's transaction, retry, permanent failure, payload erasure), R3 (templates by locale with `en` fallback, input validation, throttle, nothing sensitive in logs).

### Modified Capabilities
None. `jobs` is not changed (D1).

## Impact

- Backend: new `com.teachdash.mail.domain`; `application.properties`; `build.gradle` (two dependencies, see design); `com.teachdash.support` recording sender and `ApiTest` import.
- Config and docs: `.env.example`, `infra/docker-compose.yml`, `infra/docker-compose.dev.yml`, `docs/deployment.md`.
- No migration, no HTTP endpoint, no frontend.

## Out of scope

- Template texts of real mails (#417, #521, #522, #523, #418, #463), the delivery mode `TEACHDASH_MAIL_DELIVERY` (#417), the provider account, domain and production secrets (#520), the end-to-end mail check in CI (#586).
- Returning a throttle slot when the caller rolls back; bounce handling; HTML mail; attachments.
