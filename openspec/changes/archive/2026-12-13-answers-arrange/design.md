# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 19). `ItemType<P>` has `answerable()`, `autoChecked()`, `validateAnswer(payload, body, context)`, `check(payload, answer, context)`, `marks(payload, answer, context)`, `comparesText()` and `acceptedAnswers(payload, answer)`, all from #541 on this branch. Answers are stored by answers R1 to R3 and read by answers R8 and R9 (`AnswerReadService`, `StudentAnswerResponse`, `TeacherAnswerResponse`). The three student views are seeded shuffles with no ids, so an answer carries the texts the student placed. Constitution: section 3 (package by feature), section 5 (the answer is never logged or put in a metric), section 8 (scoping, tests for another teacher), section 9 (`en` and `ru`).

## Goals / Non-Goals

Goals: three answerable, auto-checked types with per-unit marks and accepted answers.

Non-goals: screens, the teacher's verdict, attempts, hints, reveal, length or character checks on answer strings.

## Decisions

1. No migration. Flyway migrations added: none. No new dependency.
2. Each type overrides `answerable()` (true), `autoChecked()` (true), `validateAnswer`, `check`, `marks` and `acceptedAnswers`; `comparesText()` stays false (D2). The read path is unchanged: R8 and R9 already map `marks` and `acceptedAnswers`.
3. Top level (D4): `ChoiceAnswerBody.validate(body, units, elementError)` with units = pairs (matching), entries (reorder), columns (sort). The callback sees only non-null elements and may keep per-call state (the used rights of matching, the placed words of sort). Its Javadoc names the three types. Elements past the count get only `TOO_LONG` (#541 D9). A null element is accepted.
4. Exact comparison (D2, D3): texts are compared with `String.equals` on the stored payload; no normalisation, no trim, no case change; a string that is not a stored text is `INVALID_FORMAT`; the errors never hold a sent value.
5. Matching (D6): element is a string else `INVALID_TYPE`; it must equal one of the stored rights else `INVALID_FORMAT`; a right already used by an earlier non-null element is `INVALID_FORMAT` at the later one. Unit `i` is `CORRECT` iff the text equals the right of pair `i`; null is `WRONG`. `acceptedAnswers[i]` is `[right i]`.
6. Reorder (D5): inner value is an array of strings else `INVALID_TYPE` (a null or non-string inside included); inner size differs from the entry's unit count: `TOO_SHORT` or `TOO_LONG`; else the sorted multiset of texts differs: `INVALID_FORMAT`; one error per `answer[i]` (the order is type, length, multiset). Entry `i` is `CORRECT` iff the sent list equals the stored units list element by element (equal units are interchangeable because only texts are compared); null is `WRONG`. `acceptedAnswers[i]` is the stored units.
7. Sort (D7): the top-level count is the column count; the inner rules are `INVALID_TYPE` for a non-array or a null or non-string word, `INVALID_FORMAT` for a word that is not in the item or was already placed earlier in sent order (column by column), reported at the column of the later occurrence. Within one column `INVALID_TYPE` wins over `INVALID_FORMAT` (D11), and every string word counts as placed for the repeat rule whatever errors its column has, so `[[4, "cat"], ["cat"]]` gives `INVALID_TYPE` at `answer[0]` and `INVALID_FORMAT` at `answer[1]`. The mark unit is a placed word, so `marks` and `acceptedAnswers` have the placed-word count, in sent order, and `acceptedAnswers[k]` is `[title of the column that holds word k]`. `check` is `CORRECT` iff the placed words are all the words of the item and each is in its column; it does not call `ChoiceAnswerBody.overall` on the marks, because `overall([])` is `CORRECT` and an unplaced word has no mark. Nothing placed gives `marks` [] and `acceptedAnswers` [] and `WRONG`. A null column places nothing.
8. `marks` and `acceptedAnswers` are computed on every read from the answer and the snapshot of the answered item (D8), never from the current item; the answer is stored as sent. A corrupt snapshot (a payload that does not parse, a number of pairs, entries or columns outside the limits, a stored answer that is not a list) throws `IllegalStateException` without the stored value, as #541 D7 and #542 D8. These guards get plain unit tests without scenario IDs, as #541 D6 (D12).
9. No logging of the answer: the validation errors carry only the field and the code; the never-log rule of answers R2-S14 and R8-S13 applies to the new code, and there is no new log scenario (D9, D12).

## Risks / Trade-offs

- A drift between `check` and `marks` would show a wrong mark beside a `correct` result. Mitigation: both come from the same per-unit method (for sort, from one placement pass), and the scenarios assert `result` and `marks` together.
- For sort the answer list length is the column count while the mark unit is a placed word, so a client reading `marks[i]` as column `i` is wrong; the requirement and R3-S1 to R3-S3 state it. Undo: mark per word of the item in stored order (D7).
- Reorder with equal units cannot tell which of two equal units the student moved; accepted, the texts are what is compared.
- No length check on strings (D3): a long refused string is cut by the 64 KiB body limit of answers R2 only; it is never echoed.
- A stored answer to an older item version may fail the current item's shape; reads use the snapshot, so it still reads (D8).

## Migration Plan

None. Rollback is reverting the change; answers are stored as before.
