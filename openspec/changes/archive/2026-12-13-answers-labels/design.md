# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 11). `ItemType<P>` has `answerable()`, `autoChecked()`, `validateAnswer(payload, body, context)`, `check(payload, answer, context)`, `marks(payload, answer, context)`, `comparesText()` and `acceptedAnswers(payload, answer)`, all from #541 on this branch. Answers are stored by answers R1 to R3 and read by answers R8 and R9 (`AnswerReadService`, `StudentAnswerResponse`, `TeacherAnswerResponse`). The student view shuffles the labels anew on every call, so an answer carries label texts. Constitution: section 3 (package by feature), section 5 (the answer is never logged or put in a metric), section 8 (scoping, tests for another teacher), section 9 (`en` and `ru`).

## Goals / Non-Goals

Goals: one answerable, auto-checked type with per-picture marks and accepted answers.

Non-goals: screens, the teacher's verdict, attempts, hints, reveal, rejecting a text that is not a label.

## Decisions

1. No migration. Flyway migrations added: none. No new dependency.
2. `LabelPicturesItemType` overrides `answerable()`, `autoChecked()` and `comparesText()` (true), `validateAnswer`, `check`, `marks` and `acceptedAnswers`. The read path is unchanged: R8 and R9 already map `marks` and `acceptedAnswers`.
3. Top level (D2): `ChoiceAnswerBody.validate(body, units, elementError)` with units = the number of pictures; its Javadoc names the type. The element rule is the word-box one: null accepted, a non-string `INVALID_TYPE`, over 100 UTF-16 units `TOO_LONG`, NUL or lone surrogate `INVALID_FORMAT`, one error per element; no check against the labels (D3). The error never holds a sent value.
4. Check (D4): per picture, the text and the picture's `label` are compared by the same `AnswerText.sameNormalised` call as word-box, with the course normalisation that `AnswerService` and `AnswerReadService` build when `comparesText()` is true. A null or blank text (whitespace as in #542 D10) is `WRONG`. The mode is not read. `check` is `CORRECT` iff every picture is, via `ChoiceAnswerBody.overall` of the marks (the count is never 0: item-label-pictures R2 requires 2 to 12 pictures).
5. `marks` map the same per-picture method as `check`; `acceptedAnswers[i]` is `[label i]` from the snapshot, never an extra label (D4, D5).
6. `marks` and `acceptedAnswers` are computed on every read from the answer and the snapshot of the answered item, never from the current item; a corrupt snapshot (a payload that does not parse, a number of pictures outside 2 to 12, a stored answer that is not a list) throws `IllegalStateException` without the stored value, through the existing `requireComplete` guard, which the answer hooks reuse and extend with the checks it lacks (picture count, shape of the stored answer). These guards get plain unit tests without scenario IDs (D6).
7. No logging of the answer: the validation errors carry only the field and the code; the never-log rule of answers R2-S14 and R8-S13 applies to the new code, and there is no new log scenario (D6).

## Risks / Trade-offs

- A drift between `check` and `marks` would show a wrong mark beside a `correct` result. Mitigation: both come from the same per-picture method, and the scenarios assert `result` and `marks` together.
- Labels are unique only by exact match, so two labels may normalise equal and one text can be right for both pictures; accepted (D4), pinned by R4-S3.
- A text that is not a label is accepted and wrong, so a client bug that sends another text gives no error. Accepted (D3); undo is one `INVALID_FORMAT` in pick and drag.
- A label of only whitespace (item-label-pictures R2-S4) can never be matched, because a blank text is unanswered, so such an item cannot be correct; accepted (proposal D7).
- A stored answer to an older item version may not fit the current item; reads use the snapshot, so it still reads (D5).

## Migration Plan

None. Rollback is reverting the change; answers are stored as before.
