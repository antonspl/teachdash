# Proposal

## Clarifications

Issue #541 (`answers-choice`). Questions asked and the answers, in the order given. Answers 1 to 3 are the engineer's; answers 4 to 8 (D1 to D5) are marked "decided by the main agent on the engineer's delegation" (unattended run, easiest to undo).

1. Q: What is the scope, contract and reserved R range? A: The text of issue #541 is the agreed scope, contract, reserved R range and decisions: `item-dropdown` R3, `item-test` R4, `item-true-false` R3 ADDED; `answers` R8 and R9 MODIFIED (no new numbers). Size: 3 ADDED requirements (one per type), about 20 scenarios. [engineer]
2. Q: In what order do the issues run? A: #541 is the first of a chain #541, #542, #543, #544; each later issue starts from the previous change's branch without waiting for a merge. #541 starts from `origin/main`. [engineer]
3. Q: Is anything on the stop list foreseeable? A: No: no new dependency, no migration, no data deletion, no access weakening. [engineer]
4. Q: Does a `null` element of a gap-fill answer change? A: No. Gap-fill keeps rejecting a `null` element with `REQUIRED` at `answer[i]` (answers R2-S7 unchanged). The issue's rule "a `null` element is an unanswered unit, accepted, and wrong" applies only to the types of #541 to #544 (here dropdown, test and true / false). Reason: the issue scopes the rule to those types and does not list R2-S7; easiest to undo. [decided by the main agent on the engineer's delegation, D1]
5. Q: Why is answers R2 MODIFIED? A: Only to fix R2-S3: it uses a `test` item as the example of a non-answerable item, which becomes false. The example becomes a `link` item (a type with no answer, `item-link`); the `gap-fill-word-box` example is replaced too, by an `embed` item, as #542 makes the word box answerable: only display types that none of #541 to #544 makes answerable stay (`theory`, `embed`, `link`); the WHEN and THEN are otherwise unchanged and the scenario ID stays S3. R2 is copied whole from main, as a MODIFIED delta replaces the whole requirement. The existing test `SubmitAnswerTest` (R2-S3) changes accordingly. The extension to the word-box example is likewise [decided by the main agent on the engineer's delegation, D2]
6. Q: Where do the body rules of the three new types live? A: In one shared validation helper in `items/domain` used by the three types; gap-fill code is unchanged (design.md, decision 3). [decided by the main agent on the engineer's delegation, D3]
7. Q: How does the read path get the normalisation for `marks`? A: Answers R8 and R9 build each answer's `AnswerContext` with the course normalisation (answers R5) for `marks`, as the issue says; in this change only gap-fill uses it (design.md, decision 5). [decided by the main agent on the engineer's delegation, D4]
8. Q: What are the legal index values of a dropdown or test answer, and the error precedence? A: An index (a dropdown element, each element of a test inner list) is a JSON integer in `int` range; any other number (`1.0`, `1.5`, `1e0`, `2147483648`) or a non-number is `INVALID_TYPE` at `answer[i]`; an integer outside the option range is `INVALID_FORMAT` at `answer[i]`. Each element gets at most one error (`INVALID_TYPE` wins over `INVALID_FORMAT`; for a test element one error per question). Count errors (`TOO_LONG`, `TOO_SHORT` at `answer`) and element errors are reported together, as gap-fill does (answers R2-S9). #542 to #544 reuse the rule. [decided by the main agent on the engineer's delegation, D5]
9. Q (tests phase): How is the corrupt-snapshot guard of design decision 7 tested, as no scenario covers it (review F3, marked `issue`)? A: Fixed in this PR, not filed as an issue: three plain unit tests in `ChoiceCorruptGuardTest` (no scenario ID) check that `marks` and `acceptedAnswers` throw `IllegalStateException` without the stored value for corrupt dropdown, test and true-false payloads. Undo: delete the test class. [decided by the orchestrator in the unattended run, D6]
10. Q (tests phase): Does the guard also throw for a stored answer whose length differs from the snapshot (review F4)? A: Not tested: design decision 6 says such an answer is not possible, so the test does not pin it; design.md is unchanged. Undo: add the assertion and one line to decision 7. [decided by the orchestrator in the unattended run, D7]
11. Q (tests phase): May the existing `AnswersLogTest`, which the spec stage did not name, change? A: Yes, made stricter only: it now also refuses any marks list (`[WRONG]`, `[CORRECT, WRONG]`, quoted or lower-case forms, case-insensitive) in the log, for answers R8-S13 and R9-S9; no assertion was removed (review F2, checked by `reviewer-2.md`). Undo: revert the regex line. [decided by the orchestrator in the unattended run, D8]
12. Q (code phase): Does an element past the unit count also get an element error (slice review F5, `reviewer-5.md`)? A: No: it gets only the count error `TOO_LONG` at `answer`, as there is no unit (no options) to check it against; no scenario has a bad element past the count. Recorded in design decision 3. Undo: validate extra elements by type only (`INVALID_TYPE`) in `ChoiceAnswerBody` and drop the sentence. [decided by the orchestrator in the unattended run, D9]
13. Q (code phase): How is code-gate F1 (`code-gate-reviewer-1.md`: the corrupt-snapshot guards accepted a dropdown with no gap and a `not-stated` statement when `allowNotStated` is not true) handled? A: Fixed in this PR in production code only: both now throw `IllegalStateException` (design decision 7). No test was added, as that would change the approved `ChoiceCorruptGuardTest` and reopen the tests gate for a guard against payloads that saving already refuses. Undo: revert the two checks; or add the two payloads to `ChoiceCorruptGuardTest` with a tests gate re-request. [decided by the orchestrator in the unattended run, D10]

Research angles: one, done before the proposal by a researcher on `main` (no angle with an open question remained). Conclusions: the stored payloads are `dropdown` `{segments: [{type: "text"|"gap", text, options: [2..5 strings], correct: int}]}` (units are the gaps in segment order), `test` `{questions: [{text, multiple: Boolean|null, options: [2..10 {text, correct}]}]}` (`multiple` null means false; more than one correct option needs `multiple` true) and `true-false` `{allowNotStated: Boolean|null, statements: [{text, answer: "true"|"false"|"not-stated"}]}` (null means false); the highest existing requirements are item-dropdown R2, item-test R3 and item-true-false R2; answers R8 and R9 list their properties exactly in the text and in R8-S1, R9-S1 and R8-S6 (the hook scenario); `AnswerContext` is `(studentId, courseId, itemId, answerFiles, normalisation)` and the read path builds none today; the per-gap match of gap-fill is inline in `GapFillItemType.check`.

## Why

Students can answer only gap-fill, voice-recording and photo-answer items. The dropdown, test and true / false items have a teacher side (item-dropdown, item-test, item-true-false) but no answer. This change makes them answerable and automatically checked, and adds the per-unit `marks` to the results the screens will show. It is the first of four answer issues (#541 to #544).

## What Changes

- `dropdown`, `test` and `true-false` become answerable and auto-checked: answer bodies, per-unit check, `marks` and `acceptedAnswers` (item-dropdown R3, item-test R4, item-true-false R3).
- `ItemType.autoChecked()` (default false) is introduced and is true for every type that returns `correct` or `wrong`; `ItemType.marks(payload, answer, context)` (default null) and `acceptedAnswers(payload, answer)` (was `acceptedAnswers(payload)`).
- Answers R8 and R9 are MODIFIED: every entry has a new `marks` property, and the teacher's entry (R9) carries `acceptedAnswers` too. Marks are computed when the answers are read, from the snapshot; no stored column.
- Gap-fill returns `autoChecked()` true and its `marks` are the answers R4 match of each gap; its other behaviour is unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `item-dropdown`: ADDED R3.
- `item-test`: ADDED R4.
- `item-true-false`: ADDED R3.
- `answers`: MODIFIED R2 (the S3 example), R8 and R9 (the `marks` property, `acceptedAnswers` in R9).

## Impact

- Backend only: `com.teachdash.items.domain` (`ItemType`, the three item types, a shared answer-body helper, `GapFillItemType`), `com.teachdash.answers` (read service and the two DTOs). No frontend, no dependency, no Flyway migration.
- Existing tests that change: `SubmitAnswerTest` (R2-S3), `AcceptedAnswersHookTest` (R8-S6), `StudentAnswersTest` and `TeacherAnswersTest` (the exact property lists, R8-S1 and R9-S1, R8-S7), and any other test that asserts the exact properties of an entry (for example `AnswersReadApiTest` support code, the photo and voice read tests).

## Out of scope

- The screens of these types (the frontend issues of the same types).
- The teacher's verdict and comment on unchecked answers (#297, #421), attempts, hints and reveal (#430), restart (#425), answer review history (#579).
- The types of #542 (input), #543 (arrange) and #544 (labels); they fill `marks` for their types after this change.
- Normalisation for text matching: no text is compared in these three types.
