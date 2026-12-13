# Proposal

## Clarifications

Issue #544 (`answers-labels`). Questions asked and the answers, in the order given. Answers 1 to 5 are the engineer's; answers 6 to 13 (this change's D1 to D8) are marked "decided by the orchestrator on the engineer's delegation" (unattended run, easiest to undo).

1. Q: What is the scope, contract and reserved R range? A: The text of issue #544 is the agreed scope, contract, reserved R range (`item-label-pictures` R4) and decisions; 1 ADDED requirement, about 8 scenarios. [engineer]
2. Q: Does #544 wait for the merge of #541 (PR #630), #542 (PR #631) and #543 (PR #634)? A: No. The branch is stacked: it starts from `answers-arrange` at 52f17f1b. The engineer's words: "unattended, orchestrator mode. Do all 4, just take as base a previous branch". The PR is opened against `main`, so until #630, #631 and #634 are merged its diff also shows their commits; the spec gate range and the reviews start at 52f17f1b. [engineer]
3. Q: Against which state is the contract verified, and whose decisions are followed? A: Against this branch, which holds `autoChecked()`, `marks(payload, answer, context)`, `acceptedAnswers(payload, answer)`, the extended answers R8 and R9 and the word-box type of #542 as the closest model; the issue's "Verified on origin/main" paragraph describes the state before #541. The decisions of #541 to #543 are followed where the same question comes up: an access scenario with teacher B's read (#542 D16, #543 D9), corrupt-snapshot guards as plain unit tests without scenario IDs (#541 D6, #543 D12), no new log scenario (#543 D9, D12), one error per path (#541 D5). [engineer]
4. Q: How is a MODIFIED answers requirement written? A: It would be copied from this branch's `openspec/specs/answers/spec.md`, with scenario numbers continuing after the last `S<n>` there. None is needed (see D1). [engineer]
5. Q: Is anything on the stop list foreseeable? A: No: no new dependency, no migration, no data deletion, no access weakening. [engineer]
6. Q: Is a requirement of `answers` modified? A: No. R2, R8 and R9 fit as written (R8 is type-generic; R2-S3 uses only theory, embed and link; label-pictures is nowhere used as a non-answerable example). This follows #541 D2, #542 D1 and #543 D1. Undo: add a MODIFIED requirement. [decided by the orchestrator on the engineer's delegation, D1]
7. Q: What are the body and element rules? A: As word-box (#542 D6): the top level goes through `ChoiceAnswerBody` with the unit count = the number of pictures (`REQUIRED`, `INVALID_TYPE`, `TOO_SHORT`, `TOO_LONG` at `answer`; elements past the count get only `TOO_LONG`, #541 D9). Each element is null or a string: a non-string is `INVALID_TYPE`, more than 100 UTF-16 units `TOO_LONG`, a NUL or lone surrogate `INVALID_FORMAT`, in that order, at `answer[i]`, one error per element, a refused value never echoed. A null or blank element (whitespace = `Character.isWhitespace` or `isSpaceChar`, as #542 D10) is unanswered and wrong. The answer is stored as sent. Undo: relax or add a rule. [decided by the orchestrator on the engineer's delegation, D2]
8. Q: What happens to a text that is not a label of the item? A: It is accepted and wrong, in every mode: an extra label, any free string, a label of another picture. The same text may be given for two pictures (at most one can be right unless the normalisation makes two labels equal). Undo: add an `INVALID_FORMAT` for a text that is not among the labels in pick and drag. [decided by the orchestrator on the engineer's delegation, D3]
9. Q: Does the mode (type, pick, drag) change validation or the check? A: No, one rule for all modes. `comparesText()` is true; a picture is correct iff its text equals its own `label` after the normalisation of answers R4 and R5 (the same `AnswerText.sameNormalised` call as gap-fill and word-box), also in pick and drag. `acceptedAnswers` per picture is `[label]` from the snapshot, extra labels never included; the type mode accepts no alternatives. Two labels that differ only in case or ё/е (allowed by item-label-pictures R2, exact uniqueness) may both match one text; each picture is compared with its own label only, and that is accepted (from the issue). The research raised an exact comparison for pick and drag; the issue already fixes the normalisation for all modes, so it is not taken. Undo: compare exactly in pick and drag. [decided by the orchestrator on the engineer's delegation, D4]
10. Q: How are `autoChecked`, `marks` and the corrupt snapshot handled? A: `autoChecked()` is true; `marks` come per picture from the same per-unit method as `check`; `marks` and `acceptedAnswers` always come from the snapshot of the answered item; a corrupt snapshot throws `IllegalStateException` without the stored value (the answer hooks reuse the type's `requireComplete` guard and add the checks it lacks: the picture count and the shape of the stored answer, each throwing `IllegalStateException` without the stored value). Undo: n/a. [decided by the orchestrator on the engineer's delegation, D5]
11. Q: Which scenarios cover the decisions? A: `en` and `ru` text with `ё`; one access scenario (a lesson closed for the student, another teacher's item, a teacher submitting gets 403, and teacher B's read of Anna's answers gets the same 404, as #542 D16); one item-edit scenario (snapshot, `itemChanged` true, the teacher's `item` from the snapshot); one scenario that the mode changes nothing; no new log scenario (the never-log rule of answers R2-S14 and R8-S13 applies to the new code); the corrupt guards are plain unit tests without scenario IDs. Undo: drop or add scenarios. [decided by the orchestrator on the engineer's delegation, D6]
12. Q (spec critique F1, Q1): a label of only whitespace (item-label-pictures R2-S4 allows U+00A0) can never be matched, because a blank text is unanswered; what then? A: Accepted as a known limit: such a picture is always wrong, so the item cannot be correct. Reason: the issue (the engineer's agreed contract) says "a blank is unanswered (wrong)", and word-box (#542 D6) does the same; comparing a blank text (option a) would contradict the issue, refusing blank-only labels (option b) would modify R2 and could refuse stored payloads. Undo: compare a blank text like any other text (option a). [decided by the orchestrator on the engineer's delegation, D7]
13. Q (code-gate review F1, low, marked issue): the approved R4-S4 test checks that the refused 101-letter texts are absent from the bodies and the log, but not the NUL text; fix it here or file an issue? A: Fixed in this PR (the engineer prefers fixing review findings in the PR): the NUL text is added to the values that must be absent from the response bodies and the log. It adds assertions and changes no THEN, so it does not weaken the scenario; a fresh `reviewer` checks the test diff and the tests gate is requested again (re-approval, tests changed after pass 2). The same gap in `WordBoxAnswerTest` (#542) is outside this change and goes to issue #639. Undo: revert the test commit. [decided by the orchestrator on the engineer's delegation, D8]

Research angles: one, done before the proposal on this branch (no angle with an open question remained). Conclusions: `LabelPicturesItemType` (`items/domain/labelpictures`) overrides no answer hook yet; its private `requireComplete` corrupt guard is used only by `studentView` and is reused by the answer hooks. The payload is `{mode: type|pick|drag, pictures: 2 to 12 of {mediaId, label (at most 100), alt? (at most 300)}, extraLabels? (at most 5, not in type)}`, labels unique by exact match; the student view lists the pictures in stored order and, not in type, all labels shuffled anew per call, so the answer carries label texts, never positions. `WordBoxItemType`'s helpers fit unchanged (`ChoiceAnswerBody.validate` and `overall`, `AnswerText.hasForbiddenCharacter`, the blank test, `sameNormalised`); the Javadoc of `ChoiceAnswerBody` lists types by name and gets label-pictures added. The last numbers are answers R2-S14, R8-S14 and R9-S9, and item-label-pictures ends at R3. Test fixtures: `LabelPicturesPayloads.uploadImages(teacher, n)` and `ChoiceAnswersApiTest.openItemFor(...)` with the teacher created and logged in first. Existing tests that change: none expected.

## Why

Students can answer gap-fill, voice-recording, photo-answer and (since #541 to #543) dropdown, test, true / false, numeric, free-text, word-box, matching, reorder and sort items. The label-pictures item has a teacher side (item-label-pictures) but no answer. This change makes it answerable and auto-checked, with per-picture `marks`. The student view shuffles the labels anew on every read, so the answer carries the label text typed, picked or dropped for each picture in stored order. It is the last of four answer issues (#541 to #544).

## What Changes

- `label-pictures` becomes answerable and auto-checked in all three modes: answer body, `check`, `marks` and `acceptedAnswers` (item-label-pictures R4).
- The answer is one label text or null per picture, compared with the picture's own label after the normalisation of answers R4 and R5.
- No change to the entries of answers R8 and R9: they already carry `marks` and `acceptedAnswers`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `item-label-pictures`: ADDED R4.

## Impact

- Backend only: `com.teachdash.items.domain.labelpictures` (`LabelPicturesItemType`; the `ChoiceAnswerBody` Javadoc names the type). No frontend, no dependency, no Flyway migration.
- Existing tests that change: none. The `autoChecked()` assertion lives in the new test class `LabelPicturesAnswerTest`.

## Out of scope

- The screens of the label-pictures item (the frontend issue of the type).
- The teacher's verdict and comment (#297, #421), attempts, hints and reveal (#430), restart (#425), answer review history (#579).
- Rejecting a text that is not a label of the item (D3).
