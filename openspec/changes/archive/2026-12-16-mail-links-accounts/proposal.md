# Proposal: mail-links-accounts

## Clarifications

Issue #417. Backend only. Depends on #416 mail-outbox (PR #737, not merged): this branch is stacked on the `mail-outbox` branch and uses `MailService.enqueue` and `MailLocale` as #416 defines them. The run is unattended. Reserved range: `accounts` R16-R17 (new); R5, R6, R8 modified; no `mail` and no `jobs` requirement is touched.

Engineer's decision (his own answer, AskUserQuestion, 2026-12-16):

| # | Question | Decision |
|---|---|---|
| E1 | Milestone 12 has only 4 BE issues with no open dependency (#22, #334, #415, #556). Which two should complete the six? | "Stack #416 and #417": #417 is stacked on the #416 branch. |

Each decision below was decided by the main agent on the engineer's delegation (unattended run); the option easiest to undo.

| # | Question | Decision, reason, how to undo |
|---|---|---|
| D1 | What happens with an unknown or blank `teachdash.mail.delivery` value? | Start-up fails: the value is bound as an enum `smtp`, `response`, and a blank or null value is refused the same way (the dev compose maps a blank variable to `response` by `:-`). Reason: a typo must not silently turn into a mode that returns or mails links. Undo: bind it as a string with a fallback to `smtp`. |
| D2 | What do the three endpoints return in `response` mode? | Exactly what they return today: create 201 `{id, setPasswordLink}`, reactivate 200 `{setPasswordLink}` or 204, reset-link 201 `{link}`; no `mailedTo`, no mail. Reason: CI e2e, the UI and 18 backend test classes read them. Undo: none needed; the mode disappears when #489 and the last link readers move to `smtp`. |
| D3 | When does the guard refuse start-up? | `delivery=response` and `APP_BASE_URL`, trimmed, starts with `https://`, compared case-insensitively. The message names both settings. Reason: the issue's rule; a production URL must never run in a mode that returns links. Undo: remove the guard class. |
| D4 | Which templates and parameters? | `set-password` and `reset-password`, each in `en` and `ru`, one parameter `link`; the text says the link is single use and valid 7 days. Reason: fewest parameters; the link text and validity are unchanged. Undo: edit the files. |
| D5 | What does the throttle's 429 do to the call? | It rolls back the whole call (one transaction): create makes no account, reactivate leaves the teacher deactivated, reset stores and voids no link. Reason: the issue says a failed mail never leaves a visible link. Undo: not applicable, it is the issue's rule. |
| D6 | Which address and language? | `mailedTo` is the email as stored on the account; the language is `MailLocale.of(nativeLanguage)`; an admin target (no native language) gets `en`. Reason: the issue says "the address on the account"; #416 maps null to `en`. Undo: change the call. |
| D7 | Do the student callers change? | No: `StudentRegistrationService` and `StudentResetLinkService` keep returning the link in every mode until #521 mail-links-students. Reason: the issue. Undo: #521. |
| D8 | Where does the delivery property live? | In a new class of the accounts package, not in #416's `MailProperties`. Reason: #416 production code stays untouched while it is unmerged. Undo: move the field after #416 is merged. |

Spec-critic round 1 (F1-F7), each decided by the main agent on the engineer's delegation (unattended run):

| # | Finding | Decision, reason, how to undo |
|---|---|---|
| F1 | Failed or unconfigured mail leaves no way out | R16 states the recovery: a failed job leaves 201/200/202 with `mailedTo`; the admin recovers with a new reset link (R8, throttle 5 per hour) once mail works; a wrong address waits for #523 (design Risks); new scenario R16-S15. Reason: the admin cannot see the job. Undo: delete S15 and the sentence. |
| F2 | `createPasswordlessUser` listed as changed but design says it stays | It and the student path stay unchanged and keep returning the link; `TeacherAdminService` (teacher create and reactivate) and the admin reset path decide by mode: `smtp` enqueues the mail with the issued link and returns `mailedTo`, `response` as today. Impact and tasks 3.2 match. Reason: student registration (R17-S6) must not mail. Undo: none needed. |
| F3 | Blank mode and `http://` base URL uncovered | A blank value refuses start-up like an unknown one (R17-S5 gets a blank input); `response` with an `http://` production host is accepted, the guard is `https://`-only by the issue; logged under "Engineer must look". Reason: a blank must not silently become a mode. Undo: bind blank to `smtp`. |
| F4 | R16 title and R17 wording hide that reset serves any account | R16 is "Admin-issued links are mailed in smtp mode" (create, reactivate, admin reset of any account); R17 names the student-side endpoints (teacher registers a student, teacher's reset link for a student). Undo: reword. |
| F5 | Production `smtp` before #489 shows the admin no link | Accepted per the issue (the UI is #489); design Risks says so. Undo: none needed. |
| F6 | R16 log clause has no scenario | The clause is dropped from R16; design D6 says mail R3 and jobs R2-S5 keep logs free and this change adds no log line. Undo: add a log-capture scenario. |
| F7 | Throttle setup transaction ambiguous | Design D8 and tasks: the five setup mails are real committed calls before the sixth. Undo: none needed. |

Pass-1 test review (reviewer-1 F1, F2, both low), each decided by the main agent on the engineer's delegation (unattended run):

| # | Finding | Decision, reason, how to undo |
|---|---|---|
| T1 | R17-S3: the " HTTPS://" value was trimmed before the guard | The test passes it untrimmed through a `MapPropertySource`. Reason: the scenario names the leading space. Undo: none needed. |
| T2 | R17-S4 was red only through the stub's `String` type | The test asserts only the scenario's THEN (both starts succeed) and passes at pass 1; THEN unchanged. Reason: an extra assertion outside the THEN. Undo: add the mode assertion back. |
| T3 | `MailDeliveryGuard` stub is not a bean | The R17 tests register it themselves; task 3.1 makes it a `@Component` with the same constructor or updates the test configuration. Reason: a scanned guard without the properties bean broke every context. Undo: none needed. |

Pass 2, decided by the main agent on the engineer's delegation (unattended run):

| # | Question | Decision, reason, how to undo |
|---|---|---|
| C1 | Spec-critic F8: how does teacher create queue its mail in `smtp` mode? | As design D3 says: `TeacherAdminService.createTeacherMailed` calls `AccountService.createPasswordlessUser` unchanged (account row and link), then queues the mail with that link in the same transaction through one `PasswordLinkService` helper that `issueMailedLink` also uses (template by purpose, `MailLocale.of(nativeLanguage)`, parameter `link`). Reason: no change to the student path, one place chooses template and locale, a 429 rolls back the account. Undo: inline the enqueue call. |
| C2 | Where is a blank `teachdash.mail.delivery` refused? | In `MailDeliveryGuard`, from the raw `Environment` value: the binder turns a blank value into the `smtp` default before the record's constructor runs (design D1). Reason: R17-S5 requires the refusal; no test changed. Undo: drop the check, a blank then means `smtp`. |
| C4 | Code-gate F1: `@EmailAddress` accepts a quoted local part (`"a,b"@example.com`) that `MailService.enqueue` refuses, so in `smtp` mode create, reactivate and reset answer 500. | In `smtp` mode the mailed path checks the address against the mail queue's rule after the older checks, just before queueing (C7); a refused address answers 422 `EMAIL_NOT_DELIVERABLE` and the call stores nothing (no account, teacher stays deactivated, no link stored or voided, no mail job). `@EmailAddress` and the other endpoints stay unchanged (tightening the shared rule is a cross-cutting change for its own issue). New scenario R16-S16 and one sentence in R16. Reason: covers existing accounts, confined to this change, no 500. Undo: remove the check, S16 and the sentence. Engineer must look: a new API error code and status. |
| C5 | Code-gate F2: no test fails if `MailDeliveryGuard` loses `@Component`. | A new non-scenario test checks the guard bean is in the application context; the approved R17 tests stay unchanged. Reason: removal would go unnoticed. Undo: delete the test. |
| C6 | Code-gate F3: `.env.example` lacks `TEACHDASH_MAIL_DELIVERY`. | A commented entry: dev only, default `response`, production leaves it unset and runs `smtp`. Undo: remove the entry. |
| C7 | Order of the address check (C4) against the existing answers, and R16-S16 wording. | The address check runs after the existing checks (404, 409 `TARGET_ACCOUNT_DEACTIVATED`, a duplicate email), just before the mail is queued; the 422 rolls back what the call stored, so nothing is stored. R16-S16 gives each account its own undeliverable address (the email is unique). Reason: no existing answer changes. Undo: move the check first. Engineer must look: a new API error code and status (with C4). |
| C3 | Approved tests R16-S12 and R16-S15 (`AdminMailedLinksNoHostTest`) found their failed jobs with #416's `MailTest.jobsFor(to)`, which cannot match once mail erases the payload of a failed job; production is right (slice review reviewer-5 F3). | The two tests find the jobs created during the test without the address (in this change's own test file only), with the same assertions and THEN; #416's `MailTest` and every #415 and #416 file stay unchanged. A fresh `reviewer` checks the test diff and the tests gate is requested again. Reason: a test defect, the scenario is unchanged. Undo: revert the test commit. Engineer must look: a changed approved test. |

Size: 2 ADDED requirements (R16, R17) plus 3 MODIFIED (R5, R6, R8). The issue's Size section accepts this ("over the BE limit; accepted"): the modified requirements change one sentence each and every `smtp` scenario is in R16. R5 and R8 are also shortened below 500 characters by moving detail into their scenarios, with no behaviour change and every scenario ID kept.

Research angles: the mail, configuration and infra side (`MailService`, templates, throttle, compose files) and the accounts side (the three endpoints, `PasswordLinkService`, scenario inventory). Conclusions: no code of #415 or #416 needs to change; templates are plain files; the throttle's 429 is a `RuntimeException` that rolls the call back; the last used scenario numbers are R5-S6, R6-S8, R8-S6.

## Why

Today the admin gets every teacher's set-password and reset link in the HTTP response and passes it on by hand. Anyone who holds the response holds a way into the account. With the mail outbox from #416 the link can go straight to the account's address; the admin never holds it.

## What Changes

- New setting `teachdash.mail.delivery` = `smtp` or `response`: default `smtp` in `application.properties`; `response` in `application-test.properties` and in the backend `environment` of `infra/docker-compose.dev.yml` as `TEACHDASH_MAIL_DELIVERY: ${TEACHDASH_MAIL_DELIVERY:-response}`. The application refuses to start with `response` when `APP_BASE_URL` starts with `https://`, and with an unknown value.
- In `smtp` mode the three admin-issued link endpoints (reset-link serves any account) mail the link to the account's address and answer with `mailedTo` only: `POST /api/admin/teachers` 201 `{id, mailedTo}`; `POST /api/admin/teachers/{id}/reactivate` 200 `{mailedTo}` when the teacher has no password, otherwise 204; `POST /api/admin/users/{id}/reset-link` 202 `{mailedTo}`.
- The mail is queued in the same transaction as the link (`MailService.enqueue`). Texts: `set-password` and `reset-password` in `en` and `ru` by `MailLocale`. Over the per-recipient throttle the call answers 429 `RATE_LIMITED` and stores nothing. Mail not configured: the call succeeds and the job ends `failed`.
- In `response` mode nothing changes: no mail, the link is in the response.
- A failed mail job is recovered by a new reset link (R16-S15); a wrong address waits for #523; an address the mail queue cannot take answers 422 `EMAIL_NOT_DELIVERABLE` and stores nothing (R16-S16).
- Two guard scenarios on R8 (unknown id, deactivated teacher who never set a password); they pass at pass 1.
- This change adds no log line (mail R3 and jobs R2-S5 keep logs free of links and addresses); student callers are unchanged (D7).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `accounts`: ADDED R16 (admin-issued links mailed in `smtp` mode), R17 (delivery mode and the start-up guard); MODIFIED R5, R6, R8 (the sentence about the link in the response; R5 and R8 also shortened below 500 characters); R8 gains R8-S7, R8-S8.

## Out of scope

- The student side (#521), self-service reset (#522), correcting an address (#523), the UI (#489), a mail smoke e2e (#586), voiding links by `issued_by` (#93, nothing to void in `smtp` mode).
- Any change to the `mail` or `jobs` capability or code of #415 and #416.

## Impact

- Backend: `accounts/api/AdminController`, `accounts/domain/TeacherAdminService`, `PasswordLinkService` (new `issueMailedLink`; `AccountService.createPasswordlessUser` and the student path unchanged), `accounts/api/dto/*`, a new delivery properties class and start-up guard, templates `mail/set-password.{en,ru}.txt` and `mail/reset-password.{en,ru}.txt`, `application.properties`, `application-test.properties`, `infra/docker-compose.dev.yml`.
- No new dependency and no migration. `docs/deployment.md` already documents `TEACHDASH_MAIL_DELIVERY`.
