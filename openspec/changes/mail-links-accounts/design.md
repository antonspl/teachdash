# Design

## Context

See proposal.md (Clarifications E1, D1-D8). #416 provides `MailService.enqueue(to, template, MailLocale, params)` (`@Transactional(MANDATORY)`), `MailLocale.of(nativeLanguage)`, the per-recipient throttle (a 429 `ApiException`, a `RuntimeException`) and the `mail.send` job; this change only calls them and changes no #415 or #416 code, test or requirement. Constitution sections read: 2, 3, 5, 7, 8, 9, 10. Section 8: the three endpoints stay admin-only. Section 9: the two templates exist in `en` and `ru` by the existing `MailLocale` rule; no new hard-coded language. Section 10: no external service is added; the SMTP provider is #520.

## Goals / Non-Goals

**Goals:** in `smtp` mode the admin never holds a link; the mail is queued with the link in one transaction; `response` mode keeps CI e2e and today's UI working; the production default cannot return links.

**Non-Goals:** student callers (#521), self-service reset (#522), address correction (#523), UI (#489), voiding links by `issued_by` (#93).

## Decisions

**D1. Delivery property (proposal D1, D8).** A new record `MailDeliveryProperties` in `com.teachdash.accounts.domain` (`@ConfigurationProperties("teachdash.mail")`, a field `delivery` of the enum `MailDelivery { SMTP, RESPONSE }`, `@DefaultValue("smtp")`). It is separate from #416's `MailProperties`, which binds the same prefix but ignores an unknown field. `application.properties` sets `teachdash.mail.delivery=smtp`; `application-test.properties` sets `response`; `infra/docker-compose.dev.yml` sets `TEACHDASH_MAIL_DELIVERY: ${TEACHDASH_MAIL_DELIVERY:-response}` in the backend `environment`, next to the e2e rate-limit overrides. `infra/docker-compose.yml` sets nothing, so production gets `smtp`. An unknown value fails binding, so start-up fails (proposal D1); a blank value is refused explicitly: Spring's binder treats a blank value as absent and would apply the default, so the guard reads the raw `teachdash.mail.delivery` from the `Environment` and throws when it is blank (the record's compact constructor still refuses null). `docs/deployment.md` already documents `TEACHDASH_MAIL_DELIVERY` (#416) and needs no change.

**D2. Guard (proposal D3).** A `MailDeliveryGuard` bean in `accounts.domain` checks, at start-up, `delivery == RESPONSE` and `APP_BASE_URL` (trimmed, lower-cased with `Locale.ROOT`) starting with `https://`, and throws `IllegalStateException` naming `teachdash.mail.delivery` and `APP_BASE_URL`; precedent: `AdminBootstrap`. The guard checks only `https://`: `response` with a plain `http://` production host starts; accepted, the issue's rule. The check is a pure method on the two values so a unit test needs no context; a context-start test (`ApplicationContextRunner` with the properties and the guard) proves the start-up failure (R17-S3 to R17-S5).

**D3. Where the mail is queued.** `PasswordLinkService.issueSetPasswordLink` and `issueResetLink` keep returning the link for the student callers (proposal D7). A new method on the same service, `issueMailedLink(userId, issuerId, purpose)`, runs in the caller's transaction: it stores the link as today, then calls `MailService.enqueue(user.email, template, MailLocale.of(user.nativeLanguage), Map.of("link", link))` with template `set-password` or `reset-password`, and returns nothing the controller could leak. `TeacherAdminService` chooses the path by `MailDeliveryProperties`: `RESPONSE` returns what it returns today (proposal D2); `SMTP` calls the mailed path and returns `mailedTo` (the email as stored, proposal D6). `AccountService.createPasswordlessUser` stays unchanged (it still issues the link and returns `CreatedAccount(id, link)`, used by student registration, proposal D7, and by teacher creation in `response` mode); in `smtp` mode `TeacherAdminService.createTeacherMailed` reuses it for the account row and link and, instead of returning the link, calls `MailService.enqueue` with it in the same call, so no mail is queued from `createPasswordlessUser` itself. Reactivate and the admin reset path call `issueMailedLink` in `smtp` mode. The create path (account row, link, mail) stays in one transaction; a 429 from `enqueue` rolls all of it back (proposal D5). In `smtp` mode every mailed path checks the account's address against a copy of the mail queue's address rule kept in the accounts package (#416's regex is private), after the older checks and just before the mail is queued, and answers 422 `EMAIL_NOT_DELIVERABLE`; the 422 rolls back what the call stored (C7); a test keeps the copy equal to the mail rule's samples. The `mail.send` job payload holds the rendered body with the link until the job ends; mail D6 erases it on `done` and `failed`.

**D4. Responses.** DTOs in `accounts/api/dto`: in `smtp` mode `CreatedTeacherMailed {id, mailedTo}`, `MailedTo {mailedTo}`; in `response` mode today's records. The controller returns the right one by mode: create 201, reactivate 200 `{mailedTo}` or 204, reset-link 202 `{mailedTo}` in `smtp` and 201 `{link}` in `response`. `@JsonInclude(NON_NULL)` is not relied on: each shape is its own record, so no `smtp` response can carry a link. Every DTO with an address or link keeps a `toString` that hides it (as today).

**D5. Templates (proposal D4).** `backend/src/main/resources/mail/set-password.en.txt`, `set-password.ru.txt`, `reset-password.en.txt`, `reset-password.ru.txt`: first line the subject, then the body with one `{link}` placeholder, saying the link is single use and valid 7 days. The link text is unchanged: `APP_BASE_URL/set-password#token=...`.

**D6. Observability (constitution section 5).** Nothing new is logged. #416 logs only job id and template name; the controllers and services of this change log no link, token or address, and the DTOs' `toString` hide them. The mail module's R3 and jobs R2-S5 already keep logs free of links and addresses; this change adds no log line, so it has no log scenario.

**D7. Database.** No migration and no new dependency; the existing `one_time_tokens` table and `issued_by` stay as they are. `issued_by` voids nothing extra: in `smtp` mode nobody who issues a link holds it (#93 absorbed).

**D8. Tests.** `smtp` scenarios (R16) run in a test base class that sets `teachdash.mail.delivery=smtp` through `@TestPropertySource`, extends `MailTest` and uses `RecordingMailSender`, `JobRows` and `JobWorker.runDue()` without changing them; every test uses a unique address because the throttle is in memory and shared by all tests. A throttled address is prepared by five real, committed `MailService.enqueue` calls (each in its own committed transaction) before the sixth; a rolled-back setup would leave the in-memory slots used and make the scenario pass for the wrong reason. R16-S15 uses the same blank `MAIL_HOST` class as R16-S12. R16-S12 uses a class with a blank `MAIL_HOST`. R17-S1 and the existing scenarios run in the test profile's `response` mode. R8-S7 and R8-S8 are two tests in `PasswordLinkTest`; they guard existing behaviour and pass at pass 1.

## Risks / Trade-offs

- The throttle slot is not returned on rollback (#416); a repeated failing call can use an address's 5 mails: accepted.
- In `smtp` mode the admin cannot see a failed delivery (a rejected address, unconfigured mail); the call still answers 201/200/202 with `mailedTo`. Recovery is a new reset link (R8 works for any active account, with or without a password; the throttle allows 5 mails per hour per address). A wrong address cannot be corrected until #523. The UI says the letter is queued (#489).
- Production defaults to `smtp` before #489: the admin UI and `web-admin-teachers` still read `setPasswordLink` and `link` and get none. Accepted per the issue; production has no teachers before M2, and compose dev uses `response`, so e2e is safe.
- Two modes live side by side until the last link reader moves to `smtp`; the guard keeps `response` out of production.

## Migrations

None.
