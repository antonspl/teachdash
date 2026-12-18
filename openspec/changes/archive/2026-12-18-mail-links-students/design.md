# Design

## Context

See proposal.md (Clarifications E1, D1-D12). #417 provides `PasswordLinkService.issueMailedLink(userId, issuerId, purpose)`, `queueLinkMail(email, nativeLanguage, purpose, link)`, `requireDeliverable(email)`, `MailDeliveryProperties` and the DTO `MailedTo`; #416 provides `MailService.enqueue` (`@Transactional(MANDATORY)`), `MailLocale` and the per-recipient throttle (a 429 `ApiException`, a `RuntimeException`). This change calls them and adds no mail or jobs behaviour. Constitution sections read: 2, 3, 5, 7, 8, 9, 10. Section 8: the student endpoints stay teacher-only and scoped to the caller's students. Section 9: templates exist in `en` and `ru`; the language comes from the student's native language (R13). Section 10: no external service is added.

## Goals / Non-Goals

**Goals:** in `smtp` mode a teacher never holds a student's link; the mail is queued in the transaction of the link and the assignment; `response` mode keeps CI e2e and today's UI working.

**Non-Goals:** the frontend (#526), self-service reset (#522), address correction (#523).

## Decisions

**D1. Mode switch.** `StudentRegistrationService.register` and `StudentResetLinkService.issueResetLink` keep their checks and order (teacher lock, then the student lookup, `EMAIL_TAKEN`, `ALREADY_ENROLLED`, `STUDENT_EXISTS`, 404 for a student not assigned to the caller). They decide by `MailDeliveryProperties`: in `RESPONSE` mode they return the link as today; in `SMTP` mode they store the link and queue the mail in the same call and return the student's id and stored email. For a new email, `AccountService.createPasswordlessUser` keeps creating the row and the link as in the admin path (`TeacherAdminService.createTeacherMailed`) and the mail is queued with that link through `queueLinkMail`; for `assignExisting` and the reset link, `issueMailedLink` is used. Template by purpose (`set-password`, `reset-password`), language `MailLocale.of(nativeLanguage)`, parameter `link`.

**D2. Responses.** The controller returns, by mode, today's `RegisteredStudent {id, setPasswordLink}` and `LinkResponse {link}` in `response` mode, and in `smtp` mode a record with exactly `{id, mailedTo}` for register (201) and `MailedTo {mailedTo}` for reset-link (202). Each shape is its own record, so no `smtp` response can carry a link. `mailedTo` is the email as stored (proposal D3). The `toString` of every record hides the address and link.

**D3. Throttle, refused address, rollback (proposal D4, D5, D9).** Both paths run in one `@Transactional` call. `queueLinkMail` calls `requireDeliverable` before queueing, so a refused address answers 422 `EMAIL_NOT_DELIVERABLE` after the 404 and 409 checks; the throttle's 429 comes from `MailService.enqueue`. Either exception rolls back the student row, the assignment and the new link (and the voiding of the older link), so nothing is stored or assigned and the older link stays valid; a failure after the mail is queued rolls the queued job back with the rest, so no mail is sent. The throttle slot is not returned on rollback (#416): accepted, as in #417.

**D4. Voiding (proposal D10).** The link service voids what it voided before: a new link of this teacher voids this teacher's older unused links for the student; an admin's link stays usable until one is used (accounts R7). The assignment and the voiding on removal (student-enrolment R4) are unchanged; R4-S17 is a guard for them.

**D5. Deviation from the issue's reserved range (proposal D1).** The issue reserves `student-enrolment` R1, R12 (and R4) and one sentence of `accounts` R7, and says the student endpoints return the link in every mode "until this issue merges". accounts R17 states that rule in its body and in R17-S6, so leaving it would make the specs contradict each other the moment this change is archived. R17 is therefore MODIFIED here too (S6 keeps its ID); #522 adds accounts R18-R19, which this change does not touch.

**D6. Guard scenario R4-S17 (proposal D7).** A test creates a database trigger that raises only on the update that voids this student's unused links (`one_time_tokens`), the second write of the removal after the assignment delete, (precedent: `accounts/api/FailedResponseWriteTest`, which installs and drops a trigger; R1-S12 uses a Mockito spy) and drops it in an after hook, so tests in parallel forks (`maxParallelForks = 2`) that delete other assignments are not affected. Removal is already one transaction, so the scenario passes at pass 1; it is a guard, not a failing test. It fails the second write so that it would fail without `@Transactional` on `StudentRemovalService.removeStudent`. accounts R7-S8 is the same kind of guard.

**D7. Observability (constitution section 5).** Nothing new is logged: no link, token or address in a log line (mail R3 and jobs R2-S5 keep logs free of them); this change adds no log line, so it has no log scenario.

**D8. Database.** No migration and no new dependency; the `one_time_tokens` table, `issued_by` and the assignment table stay as they are.

**D9. Tests.** The `smtp` scenarios extend `accounts/support/SmtpModeTest`; every test uses a unique address because the throttle is in memory and shared. A throttled address is prepared by five real, committed `MailService.enqueue` calls before the sixth. `accounts/api/TeacherStudentLinksSmtpModeTest` changes with R17-S6 (it asserted the link in the response in `smtp` mode; it now asserts `mailedTo` and the two mails). The failure after the mail is queued is injected as in R1-S12 and R1-S17.

## Risks / Trade-offs

- Production defaults to `smtp` before #526: the web UI still reads `setPasswordLink` and `link` and shows no link for a student. Accepted by the issue; production has no teachers before M2, and compose dev uses `response`, so e2e is safe.
- A teacher cannot see a failed delivery; the call answers 201 or 202 with `mailedTo`. Recovery is a new reset link (R12, throttle 5 per hour per address); a wrong address waits for #523.
- A repeated failing call can use an address's 5 mails (throttle slot not returned): accepted.

## Migrations

None.
