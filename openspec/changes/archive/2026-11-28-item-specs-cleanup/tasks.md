# Tasks

Backend only. The spec wording edits (11 capabilities) land when the change is archived; the tests and the two code fixes below are the only code work.

## 1. Failing tests

Each test has `@DisplayName("[<scenario ID>] ...")`. The tests fail at their THEN step with the current code (a `NullPointerException` instead of `IllegalStateException` for a null payload, list or segment, a message that echoes "secret-type", no exception for a null `prompt`). No stub and no migration is needed: the classes exist.

- [x] 1.1 `GapFillItemTypeTest`: `[item-gap-fill/R1-S10]` calls `studentView` with a null payload, a payload with null `segments`, a payload with a null segment, a segment of the type "secret-type", a text segment with a null `text` and an empty `segments` list; each throws `IllegalStateException` with a fixed message (not `NullPointerException`), the messages of the cases null segment, "secret-type" segment, null `text` and empty list are asserted equal to each other, and no message contains "secret-type"
- [x] 1.2 `FreeTextItemTypeTest`: `[item-free-text/R1-S9]` calls `studentView` with a null payload and with a payload with a null `prompt` and the limits 7 and 777; each throws `IllegalStateException` and no message contains "777"
- [x] 1.3 Null payload in the existing corrupt-data test of each type, one added case in the existing corrupt-data test (the tests keep their `@DisplayName` IDs): `DropdownItemTypeTest` `[item-dropdown/R1-S10]` (n), `WordBoxItemTypeTest` `[item-gap-fill-word-box/R1-S11]` (h), `MatchingItemTypeTest` `[item-matching/R1-S11]`, `SortItemTypeTest` `[item-sort/R1-S10]`, `TrueFalseItemTypeTest` `[item-true-false/R1-S9]`, `ReorderItemTypeTest` `[item-reorder/R3-S5]`, `NumericItemTypeTest` `[item-numeric/R1-S9]` (d): `studentView(null)` throws `IllegalStateException`, not `NullPointerException`, and no message contains a stored value
- [x] 1.4 Run the new and changed tests and `scripts/check-scenario-coverage.sh`; confirm they fail at the THEN step; every other scenario ID, including the retitled ones, keeps its test; push and stop for test review

## 2. Engineer approves tests in the PR

- [x] 2.1 Engineer approves tests in the PR (hard stop: no production code before the "tests approved" comment and the ticked box)

## 3. Code (backend)

- [x] 3.1 `GapFillItemType.studentView`: throw `IllegalStateException` with a fixed message for a null payload, a null or empty `segments` list, a null segment and a text segment with a null `text`; remove the stored type from the message for an unknown type (R1-S10), in the style of `DropdownItemType` and `WordBoxItemType`
- [x] 3.2 `FreeTextItemType.studentView`: throw `IllegalStateException` with a fixed message for a null payload and a null `prompt` (R1-S9)
- [x] 3.3 Null-payload check with a fixed message in `studentView` of `DropdownItemType`, `WordBoxItemType`, `MatchingItemType`, `SortItemType`, `TrueFalseItemType`, `ReorderItemType` and `NumericItemType` (the scenarios of task 1.3)
- [x] 3.4 Full backend test suite and `scripts/check-scenario-coverage.sh` green; `openspec validate --all --strict` passes for `items` and every `item-*` capability (the validate part waits for the archive: the 500-character warnings are in main specs, whose wording edits land then)

## Workflow follow-up

- `reviewer` after the code slice, then the `code-gate-reviewer` on the whole PR, then ask for the code gate in the PR with the commit range.
- Archive the change in the same PR (the eleven capabilities get their modified requirements; closes #251).
- Mark the PR ready for the final review by a code owner other than the engineer.
