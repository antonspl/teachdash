# Proposal: mail-links-students

## Clarifications

Issue #521 (closes #52 into this change). Backend, plus a minimal tolerance in the frontend client (D17). Depends on #417 mail-links-accounts and #416 mail-outbox, both merged. The run is unattended. Reserved range: `student-enrolment` R1, R4, R12 and `accounts` R7, R17, all modified; one requirement is added after the final review (`student-enrolment` R16, D18); the accounts range R18-R19 belongs to #522 and is not touched.

Engineer's own answer (AskUserQuestion, unattended-run start):

| # | Question | Decision |
|---|---|---|
| E1 | Stop list "weakening authentication or access": #521 changes the answers of the student endpoints (link mailed, not in the response). Do it as in the issue? | "Да, делать как в issue" (yes, as in the issue). |

Each decision below was decided by the main agent on the engineer's delegation (unattended run).

| # | Question | Decision, reason, how to undo |
|---|---|---|
| D1 | The issue says the student endpoints keep returning the link in every mode "until this issue merges". How does accounts R17 change? | MODIFIED as well: R17 loses its sentence that the teacher's student endpoints return the link in every mode; R17-S6 (ID and title kept) now says that in `smtp` mode they mail the links and answer 201 `{id, mailedTo}` and 202 `{mailedTo}`. R17 is also shortened below 500 characters. Accounts deltas stay R7 and R17 only. Reason: the issue's own condition ends with this change; design.md "Deviation". Undo: keep R17 as it is and let R1 and R12 contradict it (not advisable). |
| D2 | What do the endpoints return? | `response` mode unchanged: 201 `{id, setPasswordLink}` and 201 `{link}`. `smtp` mode: register 201 with exactly `id` and `mailedTo`; reset-link 202 with exactly `mailedTo`. Reason: #417 D2, CI e2e and the UI read today's shapes. Undo: none needed. |
| D3 | Which address is in `mailedTo`? | The email as stored (#417 D6), also for an assigned existing account whose submitted email differs in case (R1-S20). Reason: the mail goes to the address on the account. Undo: echo the submitted address. |
| D4 | What does the throttle (mail R3, 6th mail per address per hour) do? | 429 `RATE_LIMITED` with `Retry-After`; nothing is stored or assigned (no student, no assignment, no new link), the older link stays valid, no mail (R1-S24, R12-S13). Reason: the issue; #417 D5. Undo: not applicable. |
| D5 | An address the queue refuses? | 422 `EMAIL_NOT_DELIVERABLE` (the existing `requireDeliverable` of #417 C4), one scenario per endpoint (R1-S25, R12-S14), nothing stored. Reason: `@EmailAddress` accepts a quoted local part the queue refuses; without this the call answers 500. Undo: drop the check. Engineer must look: the status and code are new for these two endpoints (they exist for the admin endpoints). |
| D6 | Role and ownership in `smtp` mode? | Reset-link as teacher B for teacher A's student, and for ids that are not own students: 404, no mail (R12-S15); both endpoints as admin and as student: 403, no mail (R1-S27, R12-S16). The deactivated teacher's 401 in `smtp` mode: R1-S28, R12-S18 (no store, no mail). Undo: none needed. |
| D7 | How is the #52 guard written? | R4-S17: a database trigger that fails the update voiding this student's unused links (the second write of the removal, after the assignment delete) leaves the links unused and the assignment in place, so the test proves the removal is one transaction (precedent for a trigger: `accounts/api/FailedResponseWriteTest`; R1-S12 uses a Mockito spy). The trigger fails only the voiding update for this student's id and is dropped in an after hook, so parallel test forks are not affected. R4-S17, accounts R7-S8 and R17-S1, R1-S28 and R12-S18 are guards that pass at pass 1; tasks.md reports them to the reviewer next to the failing tests. Undo: drop R4-S17. |
| D8 | Where do the 409 codes and their order go once R1's body is shortened? | R1-S23 fixes them in `smtp` mode as the code checks them (`StudentRegistrationService`): a teacher or admin account `EMAIL_TAKEN`; then a student assigned to this teacher `ALREADY_ENROLLED`; then a student with a teacher or with a password `STUDENT_EXISTS`. R1-S2 to S5, S14 and S16 keep them in `response` mode. Undo: restore the sentence in R1. |
| D9 | Same transaction? | R1-S26 and R12-S17: a failure after the mail is queued rolls everything back and no mail is sent. Undo: none needed. |
| D10 | Language and voiding? | Language by `MailLocale` of the student's native language (R13): R1-S22 and R12-S11 for `ru` and `en`. A teacher voids only their own older link in `smtp` mode too (R12-S12; R1-S21 for the admin's link on assigning). Undo: none needed. |
| D11 | accounts R7? | One sentence: removal of the student by the issuing teacher (student-enrolment R4) is a reason a link is rejected; new R7-S8, a guard that passes at pass 1 (like R4-S17; the same set-up as R4-S3, plus the no-session check). R7 is shortened below 500 characters. Undo: delete S8 and the sentence. |
| D12 | The R17-S6 title? | It keeps its exact current title ("... return the link in every mode") because `openspec validate --strict` matches the scenario header text of a MODIFIED block; its body now describes `smtp` mode. The wording is stale only in the title; the rename is filed as issue #784. Undo: rename the scenario in a later change that archives with a RENAMED header. |
| D13 | Run decision (pass 1): the existing tests `accounts/api/TeacherStudentLinksSmtpModeTest` (R17-S6) and `ResponseModeLinksTest` (R17-S1) change. | R17-S6 drops only the asserts the rewritten scenario contradicts (link in the body, no mail) and gains the new ones (status, `id`/`mailedTo`, no `token=`, two mails with the templates); R17-S1 only gains lines. A fresh `reviewer` checks the diff against the scenarios (pass-1 report). Decided by the main agent on the engineer's delegation. Engineer must look: changed existing tests. Undo: revert the test hunks. |
| D14 | Four more scenarios pass at pass 1: R1-S23 (409 codes and order), R1-S27 (403 for admin and student), R12-S15 (404s), R12-S16 (403s). | They fix behaviour that already holds in `smtp` mode, like the guards of D7; they are reported to the pass-1 reviewer as guards, with no contrived assertion added to make them fail. Decided by the main agent on the engineer's delegation (the option easiest to undo). Undo: none needed; pass 2 keeps them green. |
| D15 | Run decision (pass 2): two approved tests had defects. R1-S24 and R12-S13 used `ApiTest.assertRateLimitedWithRetryAfter`, which caps `Retry-After` at 600, but the mail throttle (#416) is hourly and answers up to 3600; R1-S19 called `hasItem(registered.path("id"))`, which resolves to the `Matcher` overload and throws `ClassCastException`. | A helper in `SmtpModeTest` asserts 429, `RATE_LIMITED` and a `Retry-After` between 1 and 3600 (the THEN names no bound; the shared helper stays at 600 for its callers); R1-S19 types the id as a `String`. No assertion is removed and no THEN changes. A fresh `reviewer` checks the test diff; the tests gate is requested again. Decided by the main agent on the engineer's delegation. Engineer must look: changed approved tests. Undo: revert the test hunks. |
| D16 | Run decision (code gate): code-gate-reviewer F1 — R4-S17 failed the first write of the removal, so it did not prove one transaction. | The trigger now fails the voiding update of this student's links (the second write); the GIVEN changed, the THEN is unchanged, so the scenario is stronger, not weaker. The test changes in the same fix round and the tests gate is requested again. Decided by the main agent on the engineer's delegation. Engineer must look: changed approved spec GIVEN and approved test. Undo: revert the GIVEN and the test hunk. |
| D17 | Final review (the engineer's own answer, AskUserQuestion 2026-12-18: "Минимальная правка клиента в #783"). In `smtp` mode (the production default) `frontend/src/api/teacherStudents.ts` requires `setPasswordLink` and `link`, so the UI showed a failure although the student was added and the mail sent; a retry gave 409 `ALREADY_ENROLLED`, and repeated reset clicks used the per-address throttle. | A minimal client fix in this PR: the client accepts both answers (a link, or `{mailedTo}` without a link). With no link the UI shows no error and no link block: the student is added and the list reloads; the reset action ends without an error. A body with neither a link nor `mailedTo` still fails. No new UI or strings: the "link sent" notice, "Send again" and "Close" stay with #526. It is an invisible frontend adaptation: Vitest tests, no spec scenario (the engineer's standing rule). Reason: without it the merged backend breaks the teacher's page. Engineer must look: this backend change now touches `frontend/src`. Undo: revert the client hunk (the page then fails in `smtp` mode until #526). |
| D18 | Final review nit: teacher-triggered mail has no per-teacher limit. Research: neither `POST /api/teacher/students` nor `POST /api/teacher/students/{id}/reset-link` has a per-caller limit; `RateLimitFilter` (per IP) does not cover them; only the shared per-address mail throttle of #416 (5 per address per hour, mail R3) applies, so a teacher could mail any number of new addresses. (The engineer's own answer: "Проверить и добавить в #783".) | ADD `student-enrolment` R16 "Teacher-triggered mail is limited per teacher": one budget per teacher, shared by both endpoints, default 30 calls per hour (`teachdash.rate-limit.teacher-mail.max`, `teachdash.rate-limit.teacher-mail.window`); over it 429 `RATE_LIMITED` with `Retry-After`, nothing stored, assigned or mailed; refused calls (404, 409) spend no slot; `response` mode is not limited; scenarios R16-S1 to S9. Limit values and the design are decided by the main agent on the engineer's delegation (design D10). Engineer must look: the limit values (30 per hour): a teacher enrolling a large class at once may hit it. Undo: raise the property, or delete the limiter and R16. |
| D19 | Should teacher-triggered mail get its own per-address budget, separate from admin mails? Options: (1) keep the shared 5 per address (mail R3) and document the risk; (2) key the mail throttle by recipient and origin, which raises the total per address and loosens mail R3 (a stop-list item, not taken); (3) a teacher sub-limit inside the shared 5 (no loosening, but changes `MailService.enqueue` and `MailThrottle` for every caller). | (1), the option easiest to undo; the risk is in design.md "Risks". Decided by the main agent on the engineer's delegation. Engineer must look: a teacher's resets can still use an address's 5 slots and make an admin's mail to that student answer 429 for up to an hour. Undo: option 3 in a follow-up, filed as #789 (it also covers the public requests of #522). |
| D20 | Frontend researcher and screenshots for the client fix? | None: the fix is invisible (no new UI or string); the `visual-reviewer` is skipped: "no screenshots: invisible client adaptation, no UI change". Decided by the main agent (routine). Undo: none needed. |
| D21 | Final review (spec-critic F6): log a teacher's limit hit? | No log line: design D7 stays (this change adds no log line; R16-S7 keeps addresses and links out of the logs); the 429 is visible in access metrics and responses. Decided by the main agent on the engineer's delegation (Routine). Undo: add one log line with the teacher id per window. |

Size: the issue accepts it: MODIFIED only; after the final review one requirement is ADDED, R16 (D18), within the 3-requirement limit, body 478 characters. Every MODIFIED body is below 500 characters: detail moved into scenarios with no behaviour change and every scenario ID kept (R1 481, R4 481, R12 470, R7 491, R17 428; R17-S1 gains teacher A's calls in `response` mode). New scenarios continue after the last number on main: R1-S19 to S28 (10), R4-S17 (1), R12-S10 to S18 (9), accounts R7-S8 (1); R17-S6 is rewritten. R4-S2 and R4-S12 are unused numbers on main and stay unused. R16 has S1 to S9 (limit, shared budget, other callers, refused calls, `response` mode, no log data, refusals before the budget check, a refused address spends its slot).

Research: `TeacherStudentController`, `StudentRegistrationService.register` and `assignExisting`, `StudentResetLinkService`; reused `PasswordLinkService.issueMailedLink`, `queueLinkMail`, `requireDeliverable`, `MailDeliveryProperties`, DTO `MailedTo`; test base `accounts/support/SmtpModeTest`.

## Why

Today a teacher gets the set-password and reset link of every student in the HTTP response and passes it on by hand. Anyone who holds the response holds a way into the student's account. With the mail outbox (#416) and the delivery mode (#417) the link can go straight to the student's address; the teacher never holds it.

## What Changes

- In `smtp` mode (`teachdash.mail.delivery`, accounts R17) `POST /api/teacher/students` mails the set-password link (template `set-password`) and answers 201 `{id, mailedTo}`, for a new student and for an existing student with no teacher and no password (a new link, which voids this teacher's older links, not an admin's). `POST /api/teacher/students/{id}/reset-link` mails the link (template `reset-password`) and answers 202 `{mailedTo}`.
- The mail is queued in the same transaction as the link and the assignment; language by `MailLocale` of the student's native language; templates of #417 reused (`en` and `ru`). Over the per-recipient throttle: 429, nothing stored or assigned. A refused address: 422 `EMAIL_NOT_DELIVERABLE`, nothing stored.
- `response` mode: nothing changes (201 `{id, setPasswordLink}`, 201 `{link}`, no mail).
- 409 codes and order, the 404 for a student not assigned to the caller, the 401 of a deactivated teacher stay as they are.
- accounts R17 drops the sentence that the student endpoints return the link in every mode (D1); accounts R7 names removal of the student as a reason a link is rejected (D11).
- student-enrolment R4 gets the guard scenario R4-S17 from #52 (removal is atomic).
- R1, R4, R12 and accounts R7, R17 are shortened below 500 characters.
- student-enrolment R16 (new, D18): a per-teacher budget (30 mailed calls per hour) over both endpoints in `smtp` mode.
- The frontend client `teacherStudents.ts` accepts `{mailedTo}` without a link (D17).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `student-enrolment`: MODIFIED R1, R4, R12 (R1 gains S19-S28, R4 gains S17, R12 gains S10-S18); ADDED R16 (S1-S9).
- `accounts`: MODIFIED R7 (gains S8), R17 (S6 rewritten).

## Out of scope

- The frontend UI (#526): the "link sent" notice, "Send again", "Close" and any new string. Only the client tolerance of `{mailedTo}` is here (D17); until #526 the teacher sees no error, no link and no notice that a mail was sent, so a teacher may click again: each click mails again and spends the teacher budget and the address's 5 slots, and the sixth click on an address shows the page's generic error for the 429.
- Self-service reset (#522), correcting an address (#523), the LLM client (#419).
- Any change to the `mail` or `jobs` capability or code.

## Impact

- Backend: `enrolment/api/TeacherStudentController` (response by mode), `enrolment/domain/StudentRegistrationService`, `StudentResetLinkService` (mailed path through `PasswordLinkService.issueMailedLink` and `queueLinkMail`), `enrolment/api/dto`; the DTO `MailedTo` of #417 is reused.
- Frontend: `frontend/src/api/teacherStudents.ts` and the page that reads it accept `{mailedTo}` without a link, with Vitest tests (D17).
- Backend, limit: a limiter in `enrolment/domain` called by `StudentRegistrationService` and `StudentResetLinkService`; properties `teachdash.rate-limit.teacher-mail.max` and `.window` in `application.properties` and `application-test.properties` (D18).
- Tests: new tests per scenario; `accounts/api/TeacherStudentLinksSmtpModeTest` changes with R17-S6.
- No new dependency, no new external service, no migration (mail goes through the outbox of #416).
