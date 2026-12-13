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
- **Item 3, `design-code.md` "Data table".** One sentence replaced in the Semantics bullet and one clause added in the Narrow bullet. The source of truth for the course students rows is `openspec/specs/web-course-students/spec.md:163-164`. `Edit(/.agents/design/**)` is under `ask`, so the edit raises a permission prompt: it is the last edit task of the code phase, made with the Edit tool only and attempted once, with no Bash or other workaround. The code phase has two implementer slices: in slice 1 the implementer commits groups 1, 2 and 4-7 and does not push (agents do not push, AGENTS.md); the code-phase change-orchestrator pushes those commits; slice 2 is the single Edit attempt of item 3 (group 3); then the change-orchestrator pushes and does the proofs group (group 8). If the prompt is denied, item 3 goes to one follow-up issue with the two exact edits and the other six items go on to the code gate. If the prompt stalls, the run waits at the prompt for the engineer, with the six items already committed by the slice 1 implementer and pushed by the change-orchestrator, and the main agent reports it in the morning; nobody works around it (D9).
- **Item 4, focus clauses.** One AND line appended as the last line of each of five scenarios; each states behaviour an existing test already asserts (proposal, Research summary).
- **Item 5, README.** The two lines under the title replaced by the issue's text verbatim (D5). Line wrap: the neighbouring paragraphs of `README.md` are hard-wrapped (the replaced lines 3-4 at 85 columns; the paragraphs at :16-18, :20-24 and :40-42 at up to 100), so the text is wrapped at word boundaries with no line over 100 characters, as the three lines in tasks.md 5.1.
- **Item 6, flaky echo checks.** A hex-only fragment ("abc", "aaaa") can occur in a random UUID of the error body's `instance`. "not-a-uuid" and "zzzz" cannot ("n", "o", "t", "u", "i", "z" are not hex digits). "not-a-uuid" still fails UUID parsing, so the `INVALID_FORMAT` path is unchanged; 20001 and 301 "z" are as long as before, so `TOO_LONG` is unchanged. The four matching scenario lines change one token each (D4).
- **Item 7, `[accounts/R4-S11]` test.** 150 teachers with 200-character names make the page of 100 about 38 KB instead of about 18.5 KB, well over the 16 KB response buffer; the measured size is recorded (tasks.md 7.4). `LastResortErrorFilter` (`backend/src/main/java/com/teachdash/common/LastResortErrorFilter.java:29-40`) catches a `RuntimeException` from the chain: if the response is already committed it rethrows it (:32-33) and never resets it; otherwise it resets the response, writes the coded 500 body and flushes it (:36-39), because unflushed, Tomcat can replace the body with its own error page (the comment at :38). After the request, `jdbc` checks that `spring_session` does not exist and `spring_session_broken` does, which proves the save failure really happened. The existing `@AfterEach` renames the table back.

### Spec edits are content (D7)

The function `only_bookkeeping` in `scripts/flow/lib.sh` counts commits that touch only `openspec/specs/**` as the spec sync, which needs no review; PR #621 changes the function but keeps that rule (D8). This change's edits under `openspec/specs/` are content. So they are committed in the code phase, inside the code-gate review range, before the code gate request, never with the archive commit, and the code-gate-reviewer reviews them like the other files. Before the code gate request, "Proofs" records `git diff --name-only main...HEAD -- openspec/specs` (the seven files) and states that the request range ends at that head. Any later commit that touches only `openspec/specs/**` is content and gets a re-review (a re-review report that closes the findings, in the format the workflow requires), never treated as bookkeeping. Archive merges nothing into `openspec/specs/` (`skip_specs`).

### Proofs (tooling change)

No Red step and no tests gate. Each task names its proof; the proofs go to the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`):

- Whole change: `scripts/check-scenario-coverage.sh` passes; `npx -y @fission-ai/openspec@1.15.0 validate --specs --no-interactive` passes (non-strict; the 33 "very long" warnings exist on main and are not this change's); CI green. The spec range: `git diff --name-only main...HEAD -- openspec/specs` lists the seven spec files at the head of the code gate request (D7).
- Item 1: the awk command (tasks.md 1.1, headings matched with `/^#+ /`) prints nothing; main's output, the R4-S11 line, is recorded beside it.
- Item 2: `git diff main -- openspec/specs/web-client/spec.md` shows exactly the two quoted fragment replacements; the new text matches `frontend/src/ui/DataTable.test.tsx:99-100`.
- Item 3: `git diff main -- .agents/design/design-code.md` shows exactly the quoted sentence replacement and the added clause; `python3 -I scripts/check-design-index` passes. Limit: the index check proves only that the design index still resolves; the text itself is checked by the reviewer against `openspec/specs/web-course-students/spec.md:163-164`. If the permission prompt was denied, "Proofs" says so and lists item 3 as a step for the engineer with the two edits and the number of its follow-up issue (D9). A stalled prompt never reaches "Proofs": the run waits at the prompt for the engineer (D9).
- Item 4: `git diff main -- openspec/specs/web-auth/spec.md openspec/specs/web-teacher-students/spec.md` shows exactly the five added AND lines; each new AND line names its asserting test.
- Item 5: `git diff main -- README.md`: lines 3-4 removed, the text added, nothing else.
- Item 6: `git diff main --` the three test files shows exactly the listed token changes (and the comment at `VoiceRecordingAnswerTest:168`); `git diff main --` the three spec files shows exactly the four one-token changes; the proof grep lists only `ApiErrorsTest`, `RenameCourseTest` and `CreateLessonTest`; the three test classes pass. Limit: the grep sees only literal `containsString` values, not the dynamic "12345" checks (D6).
- Item 7: (a) the test passes; (b) a one-off local run in which the spy throws without `breakSessionStore()` (no table rename) fails at the new `jdbc` assertion; (c) the measured body size of the page of 100 with the store intact (expected about 38 KB); (d) a one-off local run without the flush in `LastResortErrorFilter` fails in `assertInternalError` (status or `code`), and its failure message is recorded. If the test still passes without the flush, the code phase stops and reports the issue's premise as unproven; no count, name length or other value is tuned without a logged decision. Every one-off edit is restored; the PR changes no file under `backend/src/main`.

## Risks / Trade-offs

- [Items 6 and 7 change approved tests] → No assertion is weakened (item 6 changes only the values; item 7 adds data and two assertions); the owner approves them in code review (D2), and "Decisions to check" lists them.
- [A 200-character name does not fit the column] → `users.name` is varchar(200); `"T" + "x".repeat(199)` is exactly 200 characters, so it fits exactly.
- [The 16 KB buffer is measured, not configured] → It is the observed response buffer, not a setting this change controls; the page size is measured and recorded (expected about 38 KB, more than twice the buffer), and the one-off run without the flush must fail in `assertInternalError`; if it does not, the phase stops (Proofs, item 7).
- [The item 7 proofs pass on main too] → The two one-off runs (spy throwing without the rename; no flush) and the measured size show what item 7 adds; "the test passes" alone does not.
- [The spec edits slip into the archive commit or a later spec-only commit and skip review] → D7: committed in the code phase inside the code-gate range; the spec file list at the request head is in "Proofs"; a later spec-only commit gets a re-review.
- [The `design-code.md` edit raises a permission prompt in an unattended run] → D9: the last edit task, Edit tool only, attempted once, no workaround; the attempt is a second implementer slice: the slice 1 implementer commits groups 1, 2 and 4-7 without pushing, and the code-phase change-orchestrator pushes them before the attempt. On a denial item 3 goes to one follow-up issue, the other six items go on, and the `GATE code` return reports it with the issue number (not `BLOCKED`). On a stall the run waits at the prompt for the engineer and the main agent reports it in the morning; nobody works around it.
- [The README text "live lessons" conflicts with constitution §3] → A stop-list decision that would park the issue; in this run the main agent decided it by its own recommendation on the engineer's relayed words (D5 (i)). The text is the wording of issue #610, kept verbatim (D5 (ii)); the owner checks it at the final review, with alternative B "...exercises, homework and classes.".
- [Rebase conflict with PR #621] → It touches none of these files (D8): it changes `scripts/check-scenario-coverage.sh`, which this change runs and does not edit, and `only_bookkeeping` and `gate-check`, which this change only relies on. Its rule that a tooling change touches nothing under `backend/src/main` holds: the flush removal of task 7.2 is local only and restored.

## Migration Plan

No migration, no production code. Revert the commits to restore the old text and tests.
