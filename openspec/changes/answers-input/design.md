# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 15). `ItemType<P>` has `answerable()`, `autoChecked()`, `validateAnswer(payload, body, context)`, `check(payload, answer, context)`, `marks(payload, answer, context)`, `comparesText()` and `acceptedAnswers(payload, answer)`, all from #541 on this branch. Answers are stored by answers R1 to R3 and read by answers R8 and R9 (`AnswerReadService`, `StudentAnswerResponse`, `TeacherAnswerResponse`). Constitution: section 3 (package by feature), section 5 (the answer is never logged or put in a metric), section 8 (scoping, tests for another teacher), section 9 (`en` and `ru`).

## Goals / Non-Goals

Goals: three answerable types; numeric and word-box auto-checked with per-unit marks; free-text stored as `unchecked`.

Non-goals: screens, the teacher's verdict on free-text, attempts, checking a word against the box.

## Decisions

1. No migration. Flyway migrations added: none. No new dependency.
2. Each type overrides `answerable()` (true), `validateAnswer`, `check`, and for numeric and word-box `autoChecked()` (true), `marks` and `acceptedAnswers`. Free-text keeps the defaults of `autoChecked()` (false), `marks` and `acceptedAnswers` (null); its `check` always returns `UNCHECKED`. The read path is unchanged: R8 and R9 already map `marks` and `acceptedAnswers` null for such a type.
3. Numeric and word-box use `ChoiceAnswerBody.validate` with their element rule (reuse of #541 D3 and D5); its Javadoc now names them. Elements past the unit count get only the count error (#541 D9). Numeric element rule (D3, D2, D10): type, length as sent, strip, empty is unanswered, then the pattern `-?[0-9]+([.,][0-9]+)?` on ASCII digits (written without `\d` or `Character.isDigit`, which accept other scripts). Whitespace (D10) is a character for which `Character.isWhitespace` or `Character.isSpaceChar` is true (so U+00A0, U+2007 and U+202F), in one small helper used by the numeric strip, the free-text blank check and the word-box blank element; `String.strip` and `isBlank` alone are not enough. Word-box element rule (D6): type, length 100, NUL or lone surrogate (the same character test as gap-fill, shared by a small package-visible or public helper if that does not change gap-fill behaviour, otherwise a copy of four lines).
4. Numeric compares with `BigDecimal` (D4, D11): the given string with `,` replaced by `.`, the stored `answer` and `tolerance`, `abs(given - answer).compareTo(tolerance) <= 0`. A `null` or blank element is `WRONG`. `acceptedAnswers` per question is built from the stored strings: `[answer]` when `tolerance` is zero by `compareTo`, else `[answer + " ± " + tolerance]`. `-0` parses to zero, so it equals 0.
5. Free-text has its own body code, as `ChoiceAnswerBody` is for lists: `answer` null, missing or blank (whitespace as in decision 3, D10) `REQUIRED`; not a string `INVALID_TYPE`; then at most one of `TOO_LONG`, `TOO_SHORT`, `INVALID_FORMAT` in that order, which is the order of gap-fill's element code (length before the forbidden characters). `maxLength` defaults to 10000, the minimum to none beyond non-blank. The value is stored as the sent JSON string.
6. Word-box per-gap match (D7): the gap's `answer` from the snapshot and the word are both normalised with the normalisation that `AnswerService` and `AnswerReadService` already build when `comparesText()` is true, and compared as gap-fill does for one accepted answer; `check` is `CORRECT` iff every gap is, and `marks` maps the same per-gap method. If gap-fill's per-gap method can be called with a single accepted answer without changing gap-fill, the word-box type calls it; otherwise it repeats the call and leaves gap-fill untouched. A blank word is `WRONG`. `acceptedAnswers` is `[[answer]]` per gap in gap order, from the snapshot.
7. `marks` and `acceptedAnswers` are computed on every read from the answer and the snapshot of the answered item (D8), never from the current item; corrupt snapshots (a payload that does not parse, a gap-less word-box, a question without a valid number) throw `IllegalStateException` without the stored value, as #541 D7.
8. No logging of the answer: the validation errors carry only the field and the code, the new code never builds a message from a value, and the log scenario for free-text (item-free-text R3-S7) pins it.

## Risks / Trade-offs

- A drift between the check and `marks` would show a wrong mark beside a `correct` result. Mitigation: both come from the same per-unit method, and the scenarios assert `result` and `marks` together.
- Exact decimals depend on the stored `answer` and `tolerance` being valid decimals (item-numeric R2 refuses others); a corrupt value throws (decision 7).
- `1,000` in an `en` course is read as 1.000, not one thousand, so a student who means one thousand is checked against 1 (and an item answer `1000` marks it wrong). Accepted (D11): the issue fixes the comma as a decimal separator in every course language and numeric does not use the course normalisation. The student view may hint the format. Undo: refuse the `d{1,3},ddd` shape as `INVALID_FORMAT`.
- A word not in the box is accepted and wrong, so a client bug that sends another word gives no error. Accepted (D6); undo is one `INVALID_FORMAT`.
- A free-text answer is the most personal text stored; the log scenario and the existing R2-S14 and R8-S13 rules cover it.

## Migration Plan

None. Rollback is reverting the change; answers are stored as before.
