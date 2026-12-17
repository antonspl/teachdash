# Proposal: jobs-error-codes

## Clarifications

Issue #738. Backend only. The run is unattended; research angles: one (the code and the specs around `last_error`), concluded below.

Engineer's decisions:

| # | Decision |
|---|---|
| E1 | Scope as issue #738 says. |
| E2 | Handing the issue to this run means the engineer wants the literal codes `MAIL_NOT_CONFIGURED` and `MAIL_REJECTED` in `jobs.last_error`. |

Research conclusion: `PermanentJobFailure(String message)` has no code; `JobWorker.handleFailure` stores `failure.getClass().getSimpleName()` for every failure and logs it. `last_error` is `text` with no limit (V33); no production code reads its value (retention is by `finished_at`, metric tags are `type` and `outcome`), so old rows need no migration. Other error codes in the code base are `String` constants (`ApiException`, `FieldErrorCodes`, `UNKNOWN_TYPE` and `LEASE_EXPIRED` in `JobRepository`). `last_error` never holds an exception message (jobs R2).

Each decision below was decided by the main agent on the engineer's delegation (unattended run); the option easiest to undo.

| # | Question | Decision, reason |
|---|---|---|
| D1 | How does a permanent failure carry a code? | New constructor `PermanentJobFailure(String message, String errorCode)` and accessor `errorCode()` (null when absent); the old constructor stays. The worker stores the code when present, else the simple class name, in the failed row and in the log line. Reason: matches the String-constant style, smallest change. |
| D2 | What may a code look like? | It must match `[A-Z][A-Z0-9_]*`, else the constructor throws `IllegalArgumentException`, so a message-like string never reaches `last_error`. Reason: enforces "never content" mechanically. |
| D3 | Do the mail exceptions stay? | Yes; `MailNotConfiguredException` passes `MAIL_NOT_CONFIGURED` and `MailRejectedException` passes `MAIL_REJECTED`. Reason: throw sites unchanged. |
| D4 | Migrate rows that hold the old class names? | No: nothing reads them, no real users before M2. |
| D5 | Which specs and docs change? | Also `accounts` R16 (S12 names the class) and `docs/deployment.md:37`, so specs and docs agree. Still 0 ADDED requirements. |
| D6 | The existing tests that assert the class names? | They change to the codes: approved tests of merged changes, the THEN changes in value only and is not weakened. Logged as a run decision. |
| D7 | Null or empty code? | Refused with `IllegalArgumentException`, like any code off the pattern; a failure without a code uses the one-argument constructor. The "message does not hold the refused code" clause applies only to non-empty refused codes. Reason: one way to say "no code". |
| D8 | Is the log line claim tested? | R2-S9 gets a THEN that the worker's finish log line holds the code (and not the message). |
| D9 | Does the `MailQueueTest` `@DisplayName` change? | No: it keeps the mail/R2-S4 title (the title is the scenario key; validate refuses a rename); the comment at `AdminMailedLinksNoHostTest:43` is edited to the code; tasks and design agree. |
| D10 | Length cap on a code? | No: codes are compile-time constants in code; stated in design. |
| D11 | A `PermanentJobFailure` wrapped in another exception? | Not unwrapped (unchanged: the worker checks the thrown exception only); stated in design. |

## Why

A mail job that fails permanently stores its exception class name in `last_error`. The class name is an implementation detail, and a handler cannot choose a stable value. A fixed code, set by the handler, is readable and stable, and cannot carry content.

## What Changes

- `PermanentJobFailure` may carry an error code; `last_error` and the worker's log line hold the code when given, else the class name (D1, D2).
- `MailNotConfiguredException` and `MailRejectedException` carry `MAIL_NOT_CONFIGURED` and `MAIL_REJECTED` (D3), so those jobs end with the codes in `last_error`.
- `docs/deployment.md` names the code.
- Existing tests that assert the class names assert the codes (D6).

Out of scope: a data migration (D4), changing the retry path (a failure that is not permanent still stores the class name), new mail failure kinds, any change to log content beyond the stored value.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `jobs`: R2 states that a permanent failure may carry a code stored in `last_error`; scenarios R2-S9 and R2-S10.
- `mail`: R1 and R2 name `MAIL_NOT_CONFIGURED` and `MAIL_REJECTED` as the `last_error` values (R1-S2, R1-S3 and R2-S4 change the THEN value; R2-S3 names the code in its THEN; the title of R2-S4 keeps naming the exception class, as the title is the scenario's key).
- `accounts`: R16-S12 names `MAIL_NOT_CONFIGURED`.

## Impact

Backend: `PermanentJobFailure`, `JobWorker`, the two mail exception classes, `docs/deployment.md`; tests of jobs, mail and accounts. No migration, no API change, no new dependency, no frontend.
