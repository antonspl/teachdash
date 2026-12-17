# Design: jobs-error-codes

## Context

See proposal.md. `JobWorker.handleFailure` derives `error` from the throwable's simple class name; the same value goes to the row and to the INFO log line in `finish`. Jobs R2: `last_error` never holds content.

## Decisions

D1 to D6 are in the proposal's Clarifications; the technical shape:

- `PermanentJobFailure` gets `PermanentJobFailure(String message, String errorCode)` and `errorCode()`. The pattern check `[A-Z][A-Z0-9_]*` runs in the constructor; a null or empty code is refused too (D7), and the exception message does not hold a refused non-empty code (R2-S10). A failure without a code uses the one-argument constructor.
- No length cap (D10): codes are compile-time constants in code, never input, so the pattern is enough.
- A `PermanentJobFailure` wrapped in another exception is not unwrapped (D11): the worker checks the thrown exception only, as today; not changed here.
- `handleFailure` sets `error` to `errorCode()` when the failure is a `PermanentJobFailure` with a code, else the simple class name. Row and log use the same `error`, so R2-S5 keeps holding; R2-S9 asserts the finish log line holds the code.
- `MailNotConfiguredException` and `MailRejectedException` call the two-argument constructor with a constant each; their throw sites do not change.
- Alternative not taken: dropping the exception classes for a generic `PermanentJobFailure` with a code at each throw site (more edits, harder to undo).

## Existing tests this change edits (D6)

The THEN value changes from the class name to the code; nothing else in them changes: `MailNotConfiguredTest:45`, `MailNoSenderTest:32`, `AdminMailedLinksNoHostTest:47` (and the comment at `:43`, edited to the code), `MailQueueTest:152` (its `@DisplayName` at `:134` keeps the scenario title, which still names the class), and `MailQueueTest:128` (`assertNotEquals` against the code). `JobWorkerRetryTest` gets two new tests: R2-S9 and R2-S10. R2-S4 stays as it is (a failure with no code stores the class name).

## Risks / Trade-offs

- Old rows keep the class names (D4): nothing reads them and they are deleted 14 days after they finish.
- A code constant is public API of the handler's failure: renaming one later changes stored values; no reader exists today.

No Flyway migration. No new dependency.
