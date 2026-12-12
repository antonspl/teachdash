# Design

## Context

See proposal.md, "Why". Every edited scenario already has its tagged test, and every edit is text or test code; nothing in `backend/src/main` or `frontend/` changes. The issue gives the exact old and new text of each item; tasks.md copies it verbatim.

## Goals / Non-Goals

**Goals:** each item's text or test edit as the issue quotes it, plus the four spec edits of D4; each item proven by the command named in tasks.md.

**Non-Goals:** rewording beyond the quoted text; the "12345" echo checks and the R41-S1 GIVEN (D6); any rule about requirement length (#574).

## Decisions

### Per item

- **Item 1, `accounts/R4-S11` THEN.** Add the THEN line of the archived `2026-11-01-accounts` delta after the WHEN line. The test `SessionFailureTest` `[accounts/R4-S11]` already asserts it (`assertInternalError`).
- **Item 2, `web-client/R41-S1`.** Two fragment replacements so the scenario no longer names a column count; `DataTable.test.tsx:99-100` asserts 4, which the new text ("equal the number of columns") covers.
- **Item 3, `design-code.md` "Data table".** One sentence replaced in the Semantics bullet and one clause added in the Narrow bullet. The source of truth for the course students rows is `openspec/specs/web-course-students/spec.md:163-164`.
- **Item 4, focus clauses.** One AND line appended as the last line of each of five scenarios; each states behaviour an existing test already asserts (proposal, Research summary).
- **Item 5, README.** The two lines under the title replaced by the issue's text verbatim (D5).
- **Item 6, flaky echo checks.** A hex-only fragment ("abc", "aaaa") can occur in a random UUID of the error body's `instance`. "not-a-uuid" and "zzzz" cannot ("n", "o", "t", "u", "i", "z" are not hex digits). "not-a-uuid" still fails UUID parsing, so the `INVALID_FORMAT` path is unchanged; 20001 and 301 "z" are as long as before, so `TOO_LONG` is unchanged. The four matching scenario lines change one token each (D4).
- **Item 7, `[accounts/R4-S11]` test.** 150 teachers with 200-character names make the page of 100 about 38 KB instead of about 18.5 KB, well over the 16 KB response buffer, so the response is committed before the session save fails unless the filter resets it. After the request, `jdbc` checks that `spring_session` does not exist and `spring_session_broken` does, which proves the save failure really happened. The existing `@AfterEach` renames the table back.

### Spec edits are content (D7)

`only_bookkeeping` in `scripts/flow/lib.sh` (:269-277) counts commits that touch only `openspec/specs/**` as the spec sync, which needs no review. This change's edits under `openspec/specs/` are content. So they are committed in the code phase, inside the code-gate review range, before the code gate request, never with the archive commit, and the code-gate-reviewer reviews them like the other files. Archive merges nothing into `openspec/specs/` (`skip_specs`).

### Proofs (tooling change)

No Red step and no tests gate. Each task names its proof; the proofs go to the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`):

- Whole change: `scripts/check-scenario-coverage.sh` passes; `npx -y @fission-ai/openspec@1.15.0 validate --specs --no-interactive` passes (non-strict; the 33 "very long" warnings exist on main and are not this change's); CI green.
- Item 1: the awk command (tasks.md 1.1) prints nothing; on main it prints the R4-S11 line.
- Item 2: the new text matches `frontend/src/ui/DataTable.test.tsx:99-100`.
- Item 3: `python3 -I scripts/check-design-index` passes. Limit: this proves only that the design index still resolves; the text itself is checked by the reviewer against `openspec/specs/web-course-students/spec.md:163-164`.
- Item 4: each new AND line names its asserting test.
- Item 6: the proof grep lists only `ApiErrorsTest`, `RenameCourseTest` and `CreateLessonTest`; the three test classes pass. Limit: the grep sees only literal `containsString` values, not the dynamic "12345" checks (D6).
- Item 7: the test passes; proved once, locally, that it fails when the flush in `LastResortErrorFilter` (line 39) is removed, with the production file restored and unchanged in the PR.

## Risks / Trade-offs

- [Items 6 and 7 change approved tests] → No assertion is weakened (item 6 changes only the values; item 7 adds data and two assertions); the owner approves them in code review (D2), and "Decisions to check" lists them.
- [A 200-character name does not fit the column] → `users.name` is varchar(200); `"T" + "x".repeat(199)` is exactly 200 characters, so it fits exactly.
- [The 16 KB buffer is measured, not configured] → It is the observed response buffer, not a setting this change controls; about 38 KB leaves more than twice the margin, and the one-off proof without the flush shows the test now catches the missing flush.
- [The spec edits slip into the archive commit and skip review] → D7: committed in the code phase inside the code-gate range; the code-gate-reviewer reviews them.
- [The README text "live lessons" conflicts with constitution §3] → Kept as the engineer wrote it (D5); the owner checks it at the final review, with alternative B "...exercises, homework and classes.".
- [Rebase conflict with PR #621] → It touches none of these files (D8); only `scripts/check-scenario-coverage.sh`, which this change runs and does not edit.

## Migration Plan

No migration, no production code. Revert the commits to restore the old text and tests.
