# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section, no Red step, no test review task and no tests gate. Each task says how it is proven; the proofs go to the PR block "Proofs" (group 8). The old and new texts are the issue's, copied verbatim; do not reword them. Two slices for the `implementer`; nothing under `frontend/` is edited. Slice 1 is groups 1, 2 and 4-7: the implementer commits them and does not push (agents do not push, AGENTS.md). The code-phase change-orchestrator then pushes slice 1's commits. Slice 2 is group 3, the single Edit attempt on `.agents/design/design-code.md`. Then the change-orchestrator pushes and does group 8.

Do the groups in file order: 1, 2, 4, 5, 6, 7, then 3, then 8. Group 3 keeps its number (it is item 3 of the issue) but is the last edit task of the code phase, because its edit raises a permission prompt (D9).

All edits under `openspec/specs/` are content, not the spec sync (design.md, D7): commit them in the code phase, inside the code-gate review range, before the code gate request, never with the archive commit; the code-gate-reviewer reviews them.

## 1. Item 1: `accounts/R4-S11` THEN line

- [x] 1.1 In `openspec/specs/accounts/spec.md`, scenario `accounts/R4-S11` (the WHEN line is the last line of the scenario, :188), add after the WHEN line the line below (the text of `openspec/changes/archive/2026-11-01-accounts/specs/accounts/spec.md`; the test is `SessionFailureTest` `[accounts/R4-S11]`):

  ```
  - **THEN** the response is 500 with code `INTERNAL_ERROR` and no internal details in the body
  ```

  Proof: every `#### Scenario:` block in `openspec/specs` has a THEN line (`openspec validate` does not check steps). Run this command on main and after the edit, and record both outputs in "Proofs":

  ```
  awk 'FNR==1||/^#+ /{if(s&&!t)print h; s=0} /^#### Scenario:/{s=1;t=0;h=FILENAME":"FNR": "$0} s&&/^- \*\*THEN\*\*/{t=1} END{if(s&&!t)print h}' openspec/specs/*/spec.md
  ```

  On main it prints the R4-S11 line (checked on this branch before the edit):

  ```
  openspec/specs/accounts/spec.md:186: #### Scenario: accounts/R4-S11 The coded error replaces a large response
  ```

  After the edit it prints nothing.

## 2. Item 2: `web-client/R41-S1` column count

- [x] 2.1 In `openspec/specs/web-client/spec.md`, `web-client/R41-S1`: "a data table with three columns" becomes "a data table" (:1479); "that cell spans all three columns: it has both `colspan="3"` and `aria-colspan="3"`" becomes "that cell spans all columns: its `colspan` and `aria-colspan` both equal the number of columns" (:1482). Nothing else in the scenario changes (the GIVEN's "a text and a button" stays: D6). Proof: `git diff main -- openspec/specs/web-client/spec.md` shows exactly these two quoted replacements and nothing else; the new text matches `frontend/src/ui/DataTable.test.tsx:99-100`, which asserts 4.

## 4. Item 4: focus clauses

- [x] 4.1 In `openspec/specs/web-auth/spec.md` add one AND line as the last line of each scenario: R7-S10 (:280) `- **AND** in the second run focus is on the page title, because the pressed submit is gone`; R7-S11 (:286) `- **AND** after "Try again" focus is on the page title, both when the answer is a new failure and when the form is shown`; R7-S15 (:307) `- **AND** when "Try again" shows the form, focus is on the page title`; R8-S5 (:353) `- **AND** when "Try again" after a failed preview shows the button, focus is on the page title`.
- [x] 4.2 In `openspec/specs/web-teacher-students/spec.md` R4-S10 (:244) add `- **AND** "Try again" after a failed load moves focus to the new "Try again" when the load fails again, to the link field when a link loads, and to "Create link" when there is no link`.

  Proof of 4.1 and 4.2: `git diff main -- openspec/specs/web-auth/spec.md openspec/specs/web-teacher-students/spec.md` shows exactly the five quoted AND lines added, each as the last line of its scenario, and nothing else. "Proofs" names, for each new AND line, its asserting test: R7-S10, R7-S11, R7-S15, R8-S5 in `frontend/src/pages/JoinPage.test.tsx` (:490-496, :525-537, :639-644, :979-983); R4-S10 in `frontend/src/pages/StudentsJoinLink.test.tsx` (:528-553). Line numbers are from main 98aaf2b7; confirm each pairing when writing "Proofs".

## 5. Item 5: README

- [x] 5.1 In `README.md`, the two lines under the title (:3-4) become the issue's text "A lightweight teaching platform for tutors of any subject and their students: courses of lessons with exercises, homework and live lessons. Each course has an instruction language (English or Russian for now) and may have a target language." (constitution section 9; no whiteboard and no video calls, which are not built). The text is kept verbatim (D5); the alternative B "...exercises, homework and classes." goes to "Decisions to check". Line wrap: the neighbouring paragraphs of `README.md` are hard-wrapped (the replaced lines 3-4 at 85 columns; the paragraphs at :16-18, :20-24 and :40-42 at up to 100), so the text is wrapped at word boundaries with no line over 100 characters, as exactly these three lines:

  ```
  A lightweight teaching platform for tutors of any subject and their students: courses of lessons
  with exercises, homework and live lessons. Each course has an instruction language (English or
  Russian for now) and may have a target language.
  ```

  Proof: `git diff main -- README.md`: lines 3-4 removed, the text added (the three lines above), nothing else.

## 6. Item 6: flaky echo checks (tests and four spec lines)

- [x] 6.1 `backend/src/test/java/com/teachdash/answers/api/VoiceRecordingAnswerTest.java`: the submitted id `"abc"` becomes `"not-a-uuid"` (:178) and in the comment above the list (:168).
- [x] 6.2 `backend/src/test/java/com/teachdash/items/api/ImagePayloadTest.java`: `"a".repeat(301)` becomes `"z".repeat(301)` (payload of the R2-S6 test, :307) and `containsString("aaaa")` becomes `containsString("zzzz")` (:322).
- [x] 6.3 `backend/src/test/java/com/teachdash/items/api/AudioPayloadTest.java`: `"a".repeat(20001)` becomes `"z".repeat(20001)` (two places, :199 and :272) and both `containsString("aaaa")` become `containsString("zzzz")` (:214 and :287).
- [x] 6.4 Spec edits (D4), one token each, nothing else in those scenarios changes: `openspec/specs/item-voice-recording/spec.md:66` (R2-S3) "abc" becomes "not-a-uuid"; `openspec/specs/item-audio/spec.md:71` (R2-S4) and `:81` (R2-S6) 20001 "a" becomes 20001 "z"; `openspec/specs/item-image/spec.md:86` (R2-S6) 301 "a" becomes 301 "z".

  Proof of 6.1-6.4: `git diff main -- backend/src/test/java/com/teachdash/answers/api/VoiceRecordingAnswerTest.java backend/src/test/java/com/teachdash/items/api/ImagePayloadTest.java backend/src/test/java/com/teachdash/items/api/AudioPayloadTest.java` shows exactly the token changes listed in 6.1-6.3 (including the comment at `VoiceRecordingAnswerTest:168`) and nothing else; `git grep -nE 'containsString\("[0-9a-fA-F-]{2,8}"\)' backend/src/test` lists only `ApiErrorsTest` (the query value `abc` of a fixed path) and `RenameCourseTest` / `CreateLessonTest` (the `instance` is removed before the check); `./gradlew test --tests '*VoiceRecordingAnswerTest' --tests '*ImagePayloadTest' --tests '*AudioPayloadTest'` (in `backend/`) passes; `git diff main -- openspec/specs/item-voice-recording openspec/specs/item-audio openspec/specs/item-image` shows exactly the four one-token changes.

## 7. Item 7: a stronger `[accounts/R4-S11]` test

- [x] 7.1 `backend/src/test/java/com/teachdash/accounts/api/SessionFailureTest.java`, `[accounts/R4-S11]`: create the 150 teachers with 200-character names (`createUser("TEACHER", "T" + "x".repeat(199), "teacher" + i + "@example.com", null, true)`), so the page of 100 is about 38 KB and not about 18.5 KB, well over the 16 KB response buffer. After the request, assert through `jdbc` that the table `spring_session` does not exist and `spring_session_broken` does (the save failure really happened). No existing assertion changes. Proof: `./gradlew test --tests '*SessionFailureTest'` passes.
- [x] 7.2 Prove once, locally, that the test fails when the flush in `LastResortErrorFilter` is removed: comment out `response.flushBuffer()` in `backend/src/main/java/com/teachdash/common/LastResortErrorFilter.java` (line 39), run `./gradlew test --tests '*SessionFailureTest'`, then restore the file. The flush removal is local only and restored, so the PR has no file under `backend/src/main` (PR #621 adds the rule that a tooling change touches nothing under `backend/src/main`, D8). Expected: `[accounts/R4-S11]` fails in `assertInternalError`, at the status or the `code` assertion (the Tomcat body replacing the coded one), not at the new `jdbc` assertion or in the setup. If the test still passes without the flush: stop and report the issue's premise as unproven; do not tune the count, the name length or any other value without a logged decision. Proof: the failing run and its failure message recorded in "Proofs"; `git diff main -- backend/src/main` is empty.
- [x] 7.3 Prove once, locally, that the new `jdbc` assertion catches a 500 without a session save failure: in the `[accounts/R4-S11]` spy, throw a `RuntimeException` instead of calling `breakSessionStore()` and the real method (no table rename), run `./gradlew test --tests '*SessionFailureTest'`, then restore the test to its 7.1 form. Expected: the test fails at the new `jdbc` assertion (`spring_session` still exists). Proof: the failing run and its failure message recorded in "Proofs"; `git diff main -- backend/src/test` shows only the edits of 6.1-6.3 and 7.1.
- [x] 7.4 Measure once, locally, the body size of the page of 100 with the store intact: in a one-off run of the `[accounts/R4-S11]` setup with `breakSessionStore()` left out of the spy (the response is the page of 100), print the byte length of the response body before the assertions (for example `response.asByteArray().length`), then restore the test to its 7.1 form. Expected: about 38 KB. Proof: the measured size recorded in "Proofs"; `git diff main -- backend/src/test` shows only the edits of 6.1-6.3 and 7.1.

## 3. Item 3: `design-code.md` "Data table" (the last edit task)

Do this group after groups 1, 2, 4, 5, 6 and 7 and before group 8. `Edit(/.agents/design/**)` is under `ask` in `.claude/settings.json` (`.agents/design/**` under `ask` in `opencode.json` too), so the edit raises a permission prompt. This group is slice 2: before it, the slice 1 implementer has committed groups 1, 2 and 4-7 without pushing (agents do not push, AGENTS.md), and the code-phase change-orchestrator has pushed those commits. The slice 2 implementer makes 3.1 and 3.2 with the Edit tool only and attempts them once. Never use Bash (`sed`, `python`, a redirect) or any other tool to get round the prompt (D9). The slice 2 implementer commits and does not push; after slice 2 the change-orchestrator pushes and does group 8.

- [x] 3.1 In `.agents/design/design-code.md`, section "Data table", in the Semantics bullet (:315): "In Russian the four buttons sit under the title when the main container is 72rem or less (at 64rem and wider)." becomes "In Russian the row buttons (four on the lesson list, Unassign on the students rows) sit under the title or the name when the main container is 72rem or less (at 64rem and wider)."
- [x] 3.2 In the Narrow bullet (:318), after "lesson list: the number and the title, then the four buttons on their own line, on two lines in Russian when needed" add "; course students rows: the name, the date line, then Unassign on its own line".
- [ ] 3.3 If the permission prompt is denied: retry nothing; item 3 is not done in this PR; the other six items go on to the code gate. The code-phase orchestrator files one follow-up issue for item 3 with the two exact text edits of 3.1 and 3.2, after searching open and closed issues for the same point (no duplicate), because the PR has `Closes #610` and the merge closes the issue. "Decisions to check" (8.3), "Proofs" (8.2) and the code gate return list item 3 as a step for the engineer with the two exact text edits ready to apply and the follow-up issue number. The code-phase orchestrator reports the denial in its `GATE code` return and does not return `BLOCKED` for the whole phase. 3.1 and 3.2 then stay unticked in the archive by design (D9). If the prompt stalls: it cannot be passed; the run waits at the prompt for the engineer, with groups 1, 2 and 4-7 already committed by the slice 1 implementer and pushed by the change-orchestrator, and the main agent reports it in the morning; nobody works around it (D9). Tick 3.3 when the prompt was granted (nothing to do) or when, after a denial, the follow-up issue is filed and the step is listed.

  Proof of 3.1 and 3.2: `git diff main -- .agents/design/design-code.md` shows exactly the quoted replacement in the Semantics bullet and the added clause in the Narrow bullet, and nothing else; `python3 -I scripts/check-design-index` passes. Limit, said in "Proofs": the index check proves only that the design index still resolves; the text itself is checked by the reviewer against `openspec/specs/web-course-students/spec.md:163-164`.

## 8. Proofs (PR block "Proofs")

- [ ] 8.1 Whole change: `scripts/check-scenario-coverage.sh` passes; `npx -y @fission-ai/openspec@1.15.0 validate --specs --no-interactive` passes (non-strict; the 33 "very long" warnings exist on main and are not this change's); CI green. Proof: the outputs in "Proofs".
- [ ] 8.2 Right before the code gate request, write the proofs of groups 1, 2, 4-7, 3 and 8.1 to a file and publish it with `scripts/flow/pr-block proofs <file>`: item 1 the awk output on main (the R4-S11 line) beside the empty output after the edit; item 2 the `git diff` and the match with `DataTable.test.tsx:99-100`; item 3 the `git diff` and `check-design-index` passing, with its limit, or, if the prompt was denied, that fact and the step for the engineer with the two edits and the follow-up issue number (3.3); item 4 the `git diff` and each new AND line with its asserting test; item 5 the `git diff` (lines 3-4 removed, the text added, nothing else); item 6 the `git diff` of the three test files and of the three spec files, the grep output and the three test classes passing; item 7 the test passing, the failing run without the flush and its failure message (7.2), the failing run of the throwing spy without the rename (7.3), the measured page size (7.4), and `git diff main -- backend/src/main` empty; the spec range: the output of `git diff --name-only main...HEAD -- openspec/specs` (the seven files: `accounts`, `item-audio`, `item-image`, `item-voice-recording`, `web-auth`, `web-client`, `web-teacher-students`), stating that the code gate request range ends at that head (D7). Proof: the PR description shows the "Proofs" block.
- [ ] 8.3 Publish the decisions for the owner as the PR block "Decisions to check" (`scripts/flow/pr-block decisions <file>`): items 6 and 7 change approved tests (D2); the four spec edits of item 6 (D4); the README text, a stop-list decision decided by the main agent instead of parking, with its basis (D5 (i) and (ii)) and alternative B "...exercises, homework and classes."; if the item 3 prompt was denied, item 3 as a would-be park (a denied permission prompt) decided by the main agent under D5 (i) and D9, a stop-list type decision, and as a step for the engineer with the two exact edits of 3.1 and 3.2 and the follow-up issue number (D9). Proof: the block is in the PR description.

## Workflow follow-up

- Request the code review gate after the independent review, with the proofs in the PR; the request range ends at the head whose spec file list is in "Proofs" and includes every `openspec/specs/` edit (D7). If the item 3 prompt was denied, the `GATE code` return reports it, lists item 3 as a step for the engineer and names the follow-up issue, and does not return `BLOCKED` (D9). A stalled prompt never reaches the request: the run waits at the prompt for the engineer and the main agent reports it in the morning (D9).
- Any commit after the code gate request that touches only `openspec/specs/**` is content: it gets a re-review (a re-review report that closes the findings, in the format the workflow requires), never treated as bookkeeping (D7).
- Archive the change in the same PR after code approval (`skip_specs`: nothing merges into `openspec/specs/`; the archive commit carries no spec edit). If the item 3 prompt was denied, 3.1 and 3.2 stay unticked in the archive by design (D9): the archive phase does not treat them as an error and does not ask.
- Mark the PR ready for the final code owner review.
