# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section, no Red step, no test review task and no tests gate. Each task says how it is proven; the proofs go to the PR block "Proofs" (group 8). The old and new texts are the issue's, copied verbatim; do not reword them. One slice for the `implementer`: nothing under `frontend/` is edited.

All edits under `openspec/specs/` are content, not the spec sync (design.md, D7): commit them in the code phase, inside the code-gate review range, before the code gate request, never with the archive commit; the code-gate-reviewer reviews them.

## 1. Item 1: `accounts/R4-S11` THEN line

- [ ] 1.1 In `openspec/specs/accounts/spec.md`, scenario `accounts/R4-S11` (the WHEN line is the last line of the scenario, :188), add after the WHEN line the line below (the text of `openspec/changes/archive/2026-11-01-accounts/specs/accounts/spec.md`; the test is `SessionFailureTest` `[accounts/R4-S11]`):

  ```
  - **THEN** the response is 500 with code `INTERNAL_ERROR` and no internal details in the body
  ```

  Proof: every `#### Scenario:` block in `openspec/specs` has a THEN line (`openspec validate` does not check steps): this command prints nothing (on main it prints the R4-S11 line):

  ```
  awk 'FNR==1||/^#{1,4} /{if(s&&!t)print h; s=0} /^#### Scenario:/{s=1;t=0;h=FILENAME":"FNR": "$0} s&&/^- \*\*THEN\*\*/{t=1} END{if(s&&!t)print h}' openspec/specs/*/spec.md
  ```

## 2. Item 2: `web-client/R41-S1` column count

- [ ] 2.1 In `openspec/specs/web-client/spec.md`, `web-client/R41-S1`: "a data table with three columns" becomes "a data table" (:1479); "that cell spans all three columns: it has both `colspan="3"` and `aria-colspan="3"`" becomes "that cell spans all columns: its `colspan` and `aria-colspan` both equal the number of columns" (:1482). Nothing else in the scenario changes (the GIVEN's "a text and a button" stays: D6). Proof: the new text matches `frontend/src/ui/DataTable.test.tsx:99-100`, which asserts 4.

## 3. Item 3: `design-code.md` "Data table"

- [ ] 3.1 In `.agents/design/design-code.md`, section "Data table", in the Semantics bullet (:315): "In Russian the four buttons sit under the title when the main container is 72rem or less (at 64rem and wider)." becomes "In Russian the row buttons (four on the lesson list, Unassign on the students rows) sit under the title or the name when the main container is 72rem or less (at 64rem and wider)."
- [ ] 3.2 In the Narrow bullet (:318), after "lesson list: the number and the title, then the four buttons on their own line, on two lines in Russian when needed" add "; course students rows: the name, the date line, then Unassign on its own line".

  Proof of 3.1 and 3.2: `python3 -I scripts/check-design-index` passes. Limit, said in "Proofs": this proves only that the design index still resolves; the text itself is checked by the reviewer against `openspec/specs/web-course-students/spec.md:163-164`.

## 4. Item 4: focus clauses

- [ ] 4.1 In `openspec/specs/web-auth/spec.md` add one AND line as the last line of each scenario: R7-S10 (:280) `- **AND** in the second run focus is on the page title, because the pressed submit is gone`; R7-S11 (:286) `- **AND** after "Try again" focus is on the page title, both when the answer is a new failure and when the form is shown`; R7-S15 (:307) `- **AND** when "Try again" shows the form, focus is on the page title`; R8-S5 (:353) `- **AND** when "Try again" after a failed preview shows the button, focus is on the page title`.
- [ ] 4.2 In `openspec/specs/web-teacher-students/spec.md` R4-S10 (:244) add `- **AND** "Try again" after a failed load moves focus to the new "Try again" when the load fails again, to the link field when a link loads, and to "Create link" when there is no link`.

  Proof of 4.1 and 4.2: "Proofs" names, for each new AND line, its asserting test: R7-S10, R7-S11, R7-S15, R8-S5 in `frontend/src/pages/JoinPage.test.tsx` (:490-496, :525-537, :639-644, :979-983); R4-S10 in `frontend/src/pages/StudentsJoinLink.test.tsx` (:528-553). Line numbers are from main 98aaf2b7; confirm each pairing when writing "Proofs".

## 5. Item 5: README

- [ ] 5.1 In `README.md`, the two lines under the title (:3-4) become "A lightweight teaching platform for tutors of any subject and their students: courses of lessons with exercises, homework and live lessons. Each course has an instruction language (English or Russian for now) and may have a target language." (constitution section 9; no whiteboard and no video calls, which are not built). The text is kept verbatim (D5); the alternative B "...exercises, homework and classes." goes to "Decisions to check". Proof: `git diff main -- README.md` shows only these two lines replaced.

## 6. Item 6: flaky echo checks (tests and four spec lines)

- [ ] 6.1 `backend/src/test/java/com/teachdash/answers/api/VoiceRecordingAnswerTest.java`: the submitted id `"abc"` becomes `"not-a-uuid"` (:178) and in the comment above the list (:168).
- [ ] 6.2 `backend/src/test/java/com/teachdash/items/api/ImagePayloadTest.java`: `"a".repeat(301)` becomes `"z".repeat(301)` (payload of the R2-S6 test, :307) and `containsString("aaaa")` becomes `containsString("zzzz")` (:322).
- [ ] 6.3 `backend/src/test/java/com/teachdash/items/api/AudioPayloadTest.java`: `"a".repeat(20001)` becomes `"z".repeat(20001)` (two places, :199 and :272) and both `containsString("aaaa")` become `containsString("zzzz")` (:214 and :287).
- [ ] 6.4 Spec edits (D4), one token each, nothing else in those scenarios changes: `openspec/specs/item-voice-recording/spec.md:66` (R2-S3) "abc" becomes "not-a-uuid"; `openspec/specs/item-audio/spec.md:71` (R2-S4) and `:81` (R2-S6) 20001 "a" becomes 20001 "z"; `openspec/specs/item-image/spec.md:86` (R2-S6) 301 "a" becomes 301 "z".

  Proof of 6.1-6.4: `git grep -nE 'containsString\("[0-9a-fA-F-]{2,8}"\)' backend/src/test` lists only `ApiErrorsTest` (the query value `abc` of a fixed path) and `RenameCourseTest` / `CreateLessonTest` (the `instance` is removed before the check); `./gradlew test --tests '*VoiceRecordingAnswerTest' --tests '*ImagePayloadTest' --tests '*AudioPayloadTest'` (in `backend/`) passes; `git diff main -- openspec/specs/item-voice-recording openspec/specs/item-audio openspec/specs/item-image` shows exactly the four one-token changes.

## 7. Item 7: a stronger `[accounts/R4-S11]` test

- [ ] 7.1 `backend/src/test/java/com/teachdash/accounts/api/SessionFailureTest.java`, `[accounts/R4-S11]`: create the 150 teachers with 200-character names (`createUser("TEACHER", "T" + "x".repeat(199), "teacher" + i + "@example.com", null, true)`), so the page of 100 is about 38 KB and not about 18.5 KB, well over the 16 KB response buffer. After the request, assert through `jdbc` that the table `spring_session` does not exist and `spring_session_broken` does (the save failure really happened). No existing assertion changes. Proof: `./gradlew test --tests '*SessionFailureTest'` passes.
- [ ] 7.2 Prove once, locally, that the test fails when the flush in `LastResortErrorFilter` is removed: comment out `response.flushBuffer()` in `backend/src/main/java/com/teachdash/common/LastResortErrorFilter.java` (line 39), run `./gradlew test --tests '*SessionFailureTest'` and see `[accounts/R4-S11]` fail, then restore the file. Proof: the failing run recorded in "Proofs"; `git diff main -- backend/src/main` is empty.

## 8. Proofs (PR block "Proofs")

- [ ] 8.1 Whole change: `scripts/check-scenario-coverage.sh` passes; `npx -y @fission-ai/openspec@1.15.0 validate --specs --no-interactive` passes (non-strict; the 33 "very long" warnings exist on main and are not this change's); CI green. Proof: the outputs in "Proofs".
- [ ] 8.2 Write the proofs of groups 1-7 and 8.1 to a file and publish it with `scripts/flow/pr-block proofs <file>`: item 1 the awk command prints nothing; item 2 the text matches `DataTable.test.tsx:99-100`; item 3 `check-design-index` passes, with its limit (only the index; the reviewer checks the text against `web-course-students/spec.md:163-164`); item 4 each new AND line with its asserting test; item 6 the grep output and the three test classes passing; item 7 the test passing and the one-off failing run without the flush, with the production file restored and unchanged in the PR. Proof: the PR description shows the "Proofs" block.
- [ ] 8.3 Publish the decisions for the owner as the PR block "Decisions to check" (`scripts/flow/pr-block decisions <file>`): items 6 and 7 change approved tests (D2); the four spec edits of item 6 (D4); the README text, a stop-list decision, with alternative B (D5). Proof: the block is in the PR description.

## Workflow follow-up

- Request the code review gate after the independent review, with the proofs in the PR; the review range includes every `openspec/specs/` edit (D7).
- Archive the change in the same PR after code approval (`skip_specs`: nothing merges into `openspec/specs/`; the archive commit carries no spec edit).
- Mark the PR ready for the final code owner review.
