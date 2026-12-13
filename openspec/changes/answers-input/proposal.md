# Proposal

## Clarifications

Issue #542 (`answers-input`). Questions asked and the answers, in the order given. Answers 1 to 4 are the engineer's; answers 5 to 15 (this change's D1 to D11) are marked "decided by the orchestrator on the engineer's delegation" (unattended run, easiest to undo).

1. Q: What is the scope, contract and reserved R range? A: The text of issue #542 is the agreed scope, contract, reserved R range (`item-numeric` R3, `item-free-text` R3, `item-gap-fill-word-box` R3) and decisions; 3 ADDED requirements, about 20 scenarios. [engineer]
2. Q: Does #542 wait for the merge of #541 (PR #630)? A: No. The branch is stacked: it starts from `answers-choice` at a2bee1b1, and until #630 is merged the PR diff against `main` also shows #541's commits; the spec gate range and the reviews start at a2bee1b1. The engineer's words: "unattended, orchestrator mode. Do all 4, just take as base a previous branch". [engineer]
3. Q: Against which state is the contract verified? A: Against this branch, which holds #541's `autoChecked()`, `marks(payload, answer, context)`, `acceptedAnswers(payload, answer)` and the extended answers R8 and R9; the issue's "Verified on origin/main" paragraph describes the state before #541. #541's decisions (#541 D1 to #541 D10) are followed where the same question comes up: #541 D1 (gap-fill keeps `REQUIRED` for a null element; the null-element rule applies only to the new types), #541 D2 (answers R2-S3 already uses only the display types theory, embed and link, so no MODIFY of R2 is needed here), #541 D3 and #541 D5 (the shared helper `ChoiceAnswerBody` and its count and element error rules: one error per element, count and element errors together, sorted as answers R2-S9), #541 D9 (elements past the unit count get only `TOO_LONG` at `answer`). [engineer]
4. Q: Is anything on the stop list foreseeable? A: No: no new dependency, no migration, no data deletion, no access weakening. [engineer]
5. Q: Do answers R2, R8 or R9 change? A: No. R8's text already says `marks` and `acceptedAnswers` are null for a type without units or without a projection, which covers free-text; the new scenarios go into the three item capabilities. Undo: add a MODIFIED delta. [decided by the orchestrator on the engineer's delegation, D1]
6. Q: What is a valid numeric answer string? A: ASCII digits `0-9` only, an optional leading `-`; `.` and `,` are both accepted as the decimal separator in every course language (numeric does not use the course normalisation, `comparesText()` false); digits are required on both sides of the separator. `+5`, `.5`, `5.`, `1e3`, `1 000`, `1,000.5` (two separators), the Unicode minus `−` and non-ASCII digits are `INVALID_FORMAT` at `answer[i]`; leading zeros (`007`) and `-0` are accepted (`-0` equals 0). No digit cap beyond the 32 UTF-16 units. Undo: widen the pattern. [decided by the orchestrator on the engineer's delegation, D2]
7. Q: In what order is a numeric element checked, and what is stored? A: JSON type (`INVALID_TYPE` for a non-string), then the length on the string as sent (more than 32 UTF-16 units is `TOO_LONG` at `answer[i]`), then stripped of leading and trailing whitespace (as defined in Clarification 14, so U+00A0, U+2007 and U+202F are stripped too); an empty result (including whitespace-only) is unanswered (wrong, accepted); else the format. At most one error per element. The stored value is the answer as sent (raw, not trimmed), as answers keeps the raw answer (R4-S19). Undo: store trimmed. [decided by the orchestrator on the engineer's delegation, D3]
8. Q: How is the numeric check made and what is `acceptedAnswers`? A: The given number and the stored `answer` and `tolerance` are compared as exact decimals (`BigDecimal`), never floating point: correct iff |given - answer| <= tolerance. `acceptedAnswers` per question uses the stored strings verbatim: `["<answer>"]` when the tolerance is zero by value (`0`, `0.0`, `0.00`), else `["<answer> ± <tolerance>"]` with U+00B1 and one space on each side. Undo: change the projection format. [decided by the orchestrator on the engineer's delegation, D4]
9. Q: What are the free-text body rules? A: `answer` missing, null, or a blank string (empty or whitespace-only, whitespace as in Clarification 14) is `REQUIRED` at `answer`; a non-string is `INVALID_TYPE`; a string with a NUL or a lone surrogate is `INVALID_FORMAT` without echoing the value (as gap-fill, answers R2-S9; the database cannot store them); the length is counted in UTF-16 units on the string as sent (spaces count): below `minLength` is `TOO_SHORT`, above `maxLength` (10000 when absent) is `TOO_LONG`; only `maxLength` set means no minimum beyond non-blank; only `minLength` set means a maximum of 10000. One error at `answer`, in the order REQUIRED or INVALID_TYPE, `TOO_LONG`, `TOO_SHORT`, `INVALID_FORMAT`; this follows gap-fill's element code, which checks the length before the forbidden characters. Stored exactly as sent. `check` is always `unchecked`, also for a resubmit; `autoChecked()` false; `marks` and `acceptedAnswers` null. A 10001-unit answer still fits the 64 KiB body limit, so `TOO_LONG` is testable without 413. Undo: relax a rule. [decided by the orchestrator on the engineer's delegation, D5]
10. Q: What are the word-box body rules, and is the word checked against the box? A: Elements go through `ChoiceAnswerBody` (a null element is unanswered, wrong); each element is a string (`INVALID_TYPE` at `answer[i]` otherwise), at most 100 UTF-16 units (`TOO_LONG`), no NUL or lone surrogate (`INVALID_FORMAT`), in that order, one error per element; a blank (empty or whitespace-only, whitespace as in Clarification 14) element is unanswered (wrong). The word is NOT checked against the words in the box: any string is accepted and only compared, so a word not in the box is just wrong. Stored as sent. Undo: add an `INVALID_FORMAT` for a word not in the box. [decided by the orchestrator on the engineer's delegation, D6]
11. Q: How is a word-box gap checked? A: A gap is correct iff the word equals the gap's `answer` after the course normalisation of answers R4 and R5 on both sides (`comparesText()` true; the same normalisation as gap-fill, including what R4 does with decimal commas and `ё` in `ru` courses); the same word may fill two gaps; `acceptedAnswers` per gap is `[answer]` from the snapshot, and extra words (distractors) are never included. Undo: none needed beyond the projection. [decided by the orchestrator on the engineer's delegation, D7]
12. Q: What do `autoChecked()`, `marks` and the corrupt-snapshot guard do? A: `autoChecked()` is true for numeric and word-box and false for free-text; `marks` is per unit (question, gap) from the same per-unit method as `check`, a null unit is wrong; `marks` and `acceptedAnswers` always come from the snapshot of the answered item (R8 and R9), and corrupt snapshots throw `IllegalStateException` without the stored value (as #541 D7). Undo: n/a. [decided by the orchestrator on the engineer's delegation, D8]
13. Q: How are the issue's decisions covered by scenarios? A: One scenario per type tests another teacher's access (the identical 404 of R9 for another teacher reading a student's results, and R2's 404 for a lesson not open); the text-comparing scenarios of word-box cover `en` and `ru` (Cyrillic, `ё`); the answer is never logged or put in a metric (the existing R2-S14 and R8-S13 rule), with one scenario for free-text text not in the log, as free-text is the most personal. Undo: drop scenarios. [decided by the orchestrator on the engineer's delegation, D9]
14. Q (spec critique F1): What counts as whitespace? A: A character for which `Character.isWhitespace` or `Character.isSpaceChar` is true, so U+00A0, U+2007 and U+202F count too. It applies to the numeric strip (leading and trailing), the free-text blank check (`REQUIRED`) and the word-box blank element; a string of only no-break spaces is blank. [decided by the orchestrator on the engineer's delegation, D10]. Undo: use `String.strip`.
15. Q (spec critique F2): Is `1,000` one thousand in an `en` course? A: No, it is 1.000; the comma is a decimal separator in every course language, as the issue says. [decided by the orchestrator on the engineer's delegation, D11]. Undo: refuse the `d{1,3},ddd` shape as INVALID_FORMAT.

Research angles: one, done before the proposal on this branch (no angle with an open question remained). Conclusions: the stored numeric payload is `questions` (1 to 25) of `{text, answer, tolerance, unit?}` with `answer` matching `^-?\d{1,15}(\.\d{1,10})?$` and `tolerance` matching `^\d{1,15}(\.\d{1,10})?$`, stored as sent with `.`; free-text is `{prompt, minLength?, maxLength?}`, each limit 1 to 10000, min at most max; word-box is `{segments (at most 51, up to 25 gaps) of {type: text|gap, text, answer}, extraWords? (at most 10, distractors)}`, a gap's `answer` is one string of 1 to 100 units, two gaps may share an answer, and the student view shows `wordBox` (the gap answers with duplicates plus the extra words, deterministically shuffled). `ChoiceAnswerBody.validate(body, units, elementError)` stores the raw node; its Javadoc names only the #541 types and is updated. `AnswerService` builds the normalisation only when `comparesText()`; `AnswerReadService` likewise. The existing tests in `backend/src/test/java/com/teachdash/answers/**` do not mention the three types and none should break. The last scenario numbers are answers R2-S14, R8-S14 and R9-S9; item-numeric, item-free-text and item-gap-fill-word-box end at R2.

## Why

Students can answer gap-fill, voice-recording, photo-answer and (since #541) dropdown, test and true / false items. The numeric, free-text and word-box items have a teacher side (item-numeric, item-free-text, item-gap-fill-word-box) but no answer. This change makes them answerable: numeric and word-box are checked automatically with per-unit `marks`, and free-text is stored as `unchecked` for the teacher's later verdict. It is the second of four answer issues (#541 to #544).

## What Changes

- `numeric`, `free-text` and `gap-fill-word-box` become answerable: answer bodies, `check`, `marks` and `acceptedAnswers` (item-numeric R3, item-free-text R3, item-gap-fill-word-box R3).
- `autoChecked()` is true for numeric and word-box and stays false for free-text; free-text `marks` and `acceptedAnswers` are `null`.
- The word-box check reuses the gap-fill normalisation call; the numeric check compares exact decimals.
- No change to the entries of answers R8 and R9: they already carry `marks` and `acceptedAnswers`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `item-numeric`: ADDED R3.
- `item-free-text`: ADDED R3.
- `item-gap-fill-word-box`: ADDED R3.

## Impact

- Backend only: `com.teachdash.items.domain` (the three item types, `ChoiceAnswerBody` Javadoc, possibly a small decimal helper in `numeric`). No frontend, no dependency, no Flyway migration.
- Existing tests that change: none. The `autoChecked()` assertions of the three types live in the new test classes (`NumericAnswerTest`, `FreeTextAnswerTest`, `WordBoxAnswerTest`), so `AcceptedAnswersHookTest` and answers R8-S6 stay as they are.

## Out of scope

- The screens of these types (the frontend issues of the same types).
- The teacher's verdict and comment on unchecked answers, including free-text (#297, #421), attempts, hints and reveal (#430), restart (#425), answer review history (#579).
- The types of #543 (arrange) and #544 (labels).
- Checking a word-box word against the words in the box.
