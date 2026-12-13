# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 8). `ItemType<P>` has `answerable()` (default false), `validateAnswer(payload, body, context)`, `check(payload, answer, context)`, `comparesText()` and `acceptedAnswers(payload)`. Answers are stored by answers R1 to R3 and read by answers R8 and R9 (`AnswerReadService`, `StudentAnswerResponse`, `TeacherAnswerResponse`). Constitution: section 3 (package by feature), section 5 (the answer is never logged or put in a metric), section 8 (scoping, tests for another teacher), section 9 (`en` and `ru`).

## Goals / Non-Goals

Goals: three answerable, auto-checked types with per-unit marks; one shared projection of `marks` for the read path that later answer issues fill in.

Non-goals: screens, verdicts, attempts, any text comparison for these types.

## Decisions

1. No migration. Flyway migrations added: none. No new dependency.
2. `ItemType` gets `autoChecked()` (default false, true for dropdown, test, true-false and gap-fill; voice-recording, photo-answer and free-text stay false), `marks(payload, answer, context)` (default null) and the changed `acceptedAnswers(payload, answer)`. Gap-fill ignores `answer` in `acceptedAnswers`; sort (#543) will need it. Types that are not answerable need no override of `autoChecked()`.
3. Body rules go through one shared helper in `items/domain` (D3): it takes the unit count and a per-element validator and returns the value to store and the errors for `answer` missing or null (`REQUIRED`), a non-list (`INVALID_TYPE`), a count mismatch (`TOO_LONG`, `TOO_SHORT`), a `null` element (accepted, stored as null) and an element error at `answer[i]`. An index element is a JSON integer in `int` range (`INVALID_TYPE` otherwise, including `1.0`, `1.5`, `1e0` and `2147483648`), then range-checked (`INVALID_FORMAT`); each element gets at most one error, `INVALID_TYPE` first, and count and element errors are returned together, sorted as in answers R2-S9 (D5). Elements past the unit count get only the count error (`TOO_LONG`), not an element error, because no unit exists to check them against (D9). Each of the three types supplies its element rule and its unit count from the payload. The gap-fill code is not moved onto the helper: its `null` element is `REQUIRED` (R2-S7) and its strings have their own length and character rules.
4. The check and the marks of each type are written once as a per-unit method; `check` is `correct` iff every unit is `correct` (a `null` unit is `wrong`), and `marks` maps the same method over the units. Gap-fill's inline per-gap match in `GapFillItemType.check` is extracted into a per-gap method, so its `check` and `marks` use the same code (answers R4 behaviour unchanged).
5. The read path builds each answer's `AnswerContext` with the course normalisation (answers R5) for `marks` (D4); only gap-fill uses it now. If the normalisation configuration changed after the submit, `marks` follow the current configuration and may differ from the stored `result`, which is shown as stored; accepted, as the configuration changes only with a deploy.
6. `marks` and `acceptedAnswers` are computed on every read from the answer and the snapshot of the answered item, never from the current item, so they stay consistent with the stored answer after the teacher edits the item. A stored answer with more or fewer units than the snapshot is not possible: a submit is validated against the item at submit time and the snapshot is that item. `itemChanged` keeps its meaning. The R9 entry carries `acceptedAnswers` from its snapshot with the same projection as R8.
7. No logging of the answer: the validation errors carry only the field and the code (the existing handler), the helper never builds a message from a value, and marks and projections throw `IllegalStateException` without a stored value, as the existing projections do.
8. Test item index sets: the selected indexes are compared as a set with the set of `correct` option indexes; order in the body does not matter. Repeats are refused before the check.

## Risks / Trade-offs

- A drift between the check and `marks` would show a wrong mark beside a `correct` result. Mitigation: both come from the same per-unit method (decision 4), and the scenarios assert `result` and `marks` together.
- `marks` follow the current normalisation configuration (decision 5). Accepted, see the decision.
- The change of the `acceptedAnswers` signature touches gap-fill and the hook scenario R8-S6. Mitigation: the scenario is MODIFIED in this change.

## Migration Plan

None. Rollback is reverting the change; no data is written in a new shape (answers are stored as before).
