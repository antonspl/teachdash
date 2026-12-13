# Proposal

## Clarifications

Issue #543 (`answers-arrange`). Questions asked and the answers, in the order given. Answers 1 to 5 are the engineer's; answers 6 to 19 (this change's D1 to D14) are marked "decided by the orchestrator on the engineer's delegation" (unattended run, easiest to undo).

1. Q: What is the scope, contract and reserved R range? A: The text of issue #543 is the agreed scope, contract, reserved R range (`item-matching` R3, `item-reorder` R4, `item-sort` R3) and decisions; 3 ADDED requirements, about 20 scenarios. [engineer]
2. Q: Does #543 wait for the merge of #541 (PR #630) and #542 (PR #631)? A: No. The branch is stacked: it starts from `answers-input` at 8f32098f (which is stacked on `answers-choice`). The engineer's words: "unattended, orchestrator mode. Do all 4, just take as base a previous branch". Until #630 and #631 are merged the PR diff against `main` also shows their commits; the spec gate range and the reviews start at 8f32098f. [engineer]
3. Q: Against which state is the contract verified, and whose decisions are followed? A: Against this branch, which holds #541's and #542's `autoChecked()`, `marks(payload, answer, context)`, `acceptedAnswers(payload, answer)` and the extended answers R8 and R9; the issue's "Verified on origin/main" paragraph describes the state before #541. The #541 and #542 decisions are followed where the same question comes up (see D1, D4, D7, D8 and D9 below for where). [engineer]
4. Q: How is a MODIFIED answers requirement written? A: It is copied from this branch's `openspec/specs/answers/spec.md`, and its scenario numbers continue after the last `S<n>` there. (No MODIFIED requirement is needed here, see D1.) [engineer]
5. Q: Is anything on the stop list foreseeable? A: No: no new dependency, no migration, no data deletion, no access weakening. [engineer]
6. Q: Is a requirement of `answers` modified? A: No. R2, R8 and R9 fit as written ("one value per unit" fits a variable number of placed words for sort; R2-S3 uses only gap-fill, theory, embed and link). This follows #541 D2 and #542 D1. Undo: add a MODIFIED requirement. [decided by the orchestrator on the engineer's delegation, D1]
7. Q: How are the texts compared? A: Exactly (`String.equals`), `comparesText()` false, no course normalisation, as the payload compares texts; `ё` and `е` are different texts, as is every difference of case or whitespace. Scenarios in `en` and `ru` pin it. Undo: compare after the course normalisation. [decided by the orchestrator on the engineer's delegation, D2]
8. Q: Are the answer strings checked for length, NUL or lone surrogate? A: No. A string that is not a stored text (a right, a unit or a word) is `INVALID_FORMAT` at `answer[i]`; a refused value is never echoed in the response or the log. Undo: add the length and character checks as for word-box. [decided by the orchestrator on the engineer's delegation, D3]
9. Q: What are the top-level body rules? A: They go through `ChoiceAnswerBody` with the unit count = the pairs (matching), the entries (reorder) or the columns (sort): `REQUIRED`, `INVALID_TYPE`, `TOO_SHORT` and `TOO_LONG` at `answer`; elements past the count get only `TOO_LONG` (#541 D9). A null outer element: for matching and reorder an unanswered unit (wrong); for sort a column with no words placed (accepted). Undo: refuse a null element. [decided by the orchestrator on the engineer's delegation, D4]
10. Q: What are the inner-list rules of reorder and sort? A: A non-array inner value, or a null or non-string inside it, is `INVALID_TYPE` at `answer[i]`. Reorder: a wrong inner length is `TOO_SHORT` or `TOO_LONG` at `answer[i]`, else a list that is not the same multiset of texts as the entry's units is `INVALID_FORMAT` at `answer[i]`. At most one error per `answer[i]` (`FieldErrorCodes` reduces them). Undo: treat a null inside as unanswered. [decided by the orchestrator on the engineer's delegation, D5]
11. Q: What is a repeat in matching? A: The later occurrence (the higher `i`) of a right is `INVALID_FORMAT` at its `answer[i]`; the first stays valid; nulls do not count as a use; a non-string element is `INVALID_TYPE`. Undo: reject every occurrence, or accept repeats and mark them wrong. [decided by the orchestrator on the engineer's delegation, D6]
12. Q: How does sort check, mark and project? A: A word that is not in the item, or a word placed again (the later occurrence in sent order, column by column), is `INVALID_FORMAT` at `answer[i]` of the column that holds that occurrence. The result is `correct` iff every word of the item is placed and placed in its column. `marks` and `acceptedAnswers` list the placed words in sent order (`marks[k]` belongs to the k-th placed word, `acceptedAnswers[k]` is `[title of the column that holds it]`); nothing placed gives `marks` [] and `acceptedAnswers` [] and the result `wrong`. The check does not use `overall([])`, which is `correct`. Undo: mark per word of the item in stored order. [decided by the orchestrator on the engineer's delegation, D7]
13. Q: Where do `marks` and `acceptedAnswers` come from, and what happens on a corrupt snapshot? A: From the snapshot of the answered item, on every read; a corrupt snapshot throws `IllegalStateException` without the stored value (#541 D7, #542 D8); the answer is stored as sent. Undo: n/a. [decided by the orchestrator on the engineer's delegation, D8]
14. Q: Which scenarios cover the decisions? A: Per type one access scenario (a lesson closed for the student, another teacher, and teacher B's read of Anna's answers gets the same 404, as #542 D16); `en` and `ru` text scenarios with `ё`; no new log scenario (the never-log rule of answers R2-S14 and R8-S13, tested with gap-fill and voice, applies to the new code); at least one item-edit scenario showing `marks` and `acceptedAnswers` from the snapshot with `itemChanged` true. Undo: drop scenarios. [decided by the orchestrator on the engineer's delegation, D9]
15. Q: What is noted about the stacked PR? A: The PR is opened against `main`, so until #630 and #631 merge its diff shows their commits; the reviews cover 8f32098f..HEAD only. Undo: n/a. [decided by the orchestrator on the engineer's delegation, D10]
16. Q: In a sort column with several errors, which wins, and do words of a column with an error count as placed? A: `INVALID_TYPE` wins over `INVALID_FORMAT` within one column (one error per path, as #541 D5); every string word is scanned in sent order for the repeat rule whatever errors its column has, so `[[4, "cat"], ["cat"]]` gives `INVALID_TYPE` at `answer[0]` and `INVALID_FORMAT` at `answer[1]`. Undo: skip columns with an error in the repeat scan. [decided by the orchestrator on the engineer's delegation, D11]
17. Q: Are the log and the corrupt-snapshot guards covered by scenarios? A: No new log or corrupt-snapshot scenario; the never-log rule of answers R2-S14 and R8-S13 applies to the new code, and the corrupt-snapshot guards get plain unit tests without scenario IDs (as #541 D6, `ChoiceCorruptGuardTest`). Undo: add scenarios. [decided by the orchestrator on the engineer's delegation, D12]
18. Q: Code-gate F1 (low, issue): the sort `owningColumn` corrupt guard has no test; fix in this PR? A: No; added to the open issue #632 (corrupt-guard tests) as a comment. A new passing test after the tests gate cannot take the tests gate red path, and the approved `ArrangeCorruptGuardTest` stays unchanged. Undo: add the test class in this PR with a tests gate re-request. Report: `.agents/reports/answers-arrange/code-gate-reviewer-1.md`. [decided by the orchestrator on the engineer's delegation, D13]
19. Q: Code-gate F2 and F3 (low, issue): a non-short-circuit `|` in `SortItemType` and a wrong Clarifications count in design.md; issue or fix here? A: Fixed in this PR (the engineer's standing preference to fix review follow-ups in the PR), with a code-gate re-review of the fix. Undo: revert the fix commit. [decided by the orchestrator on the engineer's delegation, D14]

Research angles: one, done before the proposal on this branch (no angle with an open question remained). Conclusions: matching is `{pairs: [{left, right}]}` with 2 to 25 pairs, lefts unique and rights unique (exact), each 1 to 100 units; its student view lists the lefts in stored order and the rights shuffled. Reorder is `{mode, entries: [{units, hint?}]}` with at most 25 entries of 2 to 25 units, at least 2 distinct, duplicates allowed; the view shuffles each entry's units. Sort is `{columns: [{title, words}]}` with 2 to 10 columns of 1 to 25 words, words unique across all columns (exact), at most 50; the view lists the titles in order and all words shuffled. `ChoiceAnswerBody` fits the top level (units = pairs, entries, columns); its errors are reduced to one per path by `FieldErrorCodes`; `overall([])` gives `correct`, so sort must not rely on it. The R8 and R9 text ("one value per unit") fits a variable placed-word count, so no MODIFY; no existing test breaks (the last scenarios are answers R2-S14, R8-S14, R9-S9; the existing `ChoiceAnswersApiTest` and `assertAccess` are reused, plus teacher B's read).

## Why

Students can answer gap-fill, voice-recording, photo-answer and (since #541 and #542) dropdown, test, true / false, numeric, free-text and word-box items. The matching, reorder and sort items have a teacher side (item-matching, item-reorder, item-sort) but no answer. This change makes them answerable and auto-checked, with per-unit `marks`. The three student views are seeded shuffles with no ids, so the answers carry the texts the student placed, never positions in a shuffled list: the check needs no seed and a stored answer reads the same after an edit. It is the third of four answer issues (#541 to #544).

## What Changes

- `matching`, `reorder` and `sort` become answerable and auto-checked: answer bodies, `check`, `marks` and `acceptedAnswers` (item-matching R3, item-reorder R4, item-sort R3).
- Matching: one right text or null per left item. Reorder: one list of units or null per entry. Sort: one list of words per column; the mark unit is a placed word.
- No change to the entries of answers R8 and R9: they already carry `marks` and `acceptedAnswers`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `item-matching`: ADDED R3.
- `item-reorder`: ADDED R4.
- `item-sort`: ADDED R3.

## Impact

- Backend only: `com.teachdash.items.domain` (the three item types; the `ChoiceAnswerBody` Javadoc names them). No frontend, no dependency, no Flyway migration.
- Existing tests that change: none. The `autoChecked()` assertions of the three types live in the new test classes (`MatchingAnswerTest`, `ReorderAnswerTest`, `SortAnswerTest`).

## Out of scope

- The screens of these types (the frontend issues of the same types).
- The teacher's verdict and comment (#297, #421), attempts, hints and reveal (#430), restart (#425), answer review history (#579).
- The types of #544 (labels).
- Length, NUL and surrogate checks on answer strings (D3).
