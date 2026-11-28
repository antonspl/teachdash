# Tasks

Backend only. The spec wording edits (11 capabilities) land when the change is archived; the tests and the two code fixes below are the only code work.

## 1. Failing tests

Each test has `@DisplayName("[<scenario ID>] ...")`. The tests fail at their THEN step with the current code (a `NullPointerException` instead of `IllegalStateException`, a message that echoes "secret-type", no exception for a null `prompt`). No stub and no migration is needed: the classes exist.

- [ ] 1.1 `GapFillItemTypeTest`: `[item-gap-fill/R1-S10]` calls `studentView` with a null payload, a payload with null `segments`, a payload with a null segment and a payload with a segment of the type "secret-type"; each throws `IllegalStateException` (not `NullPointerException`) and no message contains "secret-type"
- [ ] 1.2 `FreeTextItemTypeTest`: `[item-free-text/R1-S9]` calls `studentView` with a null payload and with a payload with a null `prompt` and the limits 7 and 777; each throws `IllegalStateException` and no message contains "777"
- [ ] 1.3 Run the two tests and `scripts/check-scenario-coverage.sh`; confirm both tests fail at the THEN step; every other scenario ID, including the retitled ones, keeps its test; push and stop for test review

## 2. Engineer approves tests in the PR

- [ ] 2.1 Engineer approves tests in the PR (hard stop: no production code before the "tests approved" comment and the ticked box)

## 3. Code (backend)

- [ ] 3.1 `GapFillItemType.studentView`: throw `IllegalStateException` with a fixed message for a null payload, a null `segments` list and a null segment; remove the stored type from the message for an unknown type (R1-S10), in the style of `DropdownItemType` and `WordBoxItemType`
- [ ] 3.2 `FreeTextItemType.studentView`: throw `IllegalStateException` with a fixed message for a null payload and a null `prompt` (R1-S9)
- [ ] 3.3 Full backend test suite and `scripts/check-scenario-coverage.sh` green; `openspec validate --all --strict` passes for `items` and every `item-*` capability

## Workflow follow-up

- `reviewer` after the code slice, then the `code-gate-reviewer` on the whole PR, then ask for the code gate in the PR with the commit range.
- Archive the change in the same PR (the eleven capabilities get their modified requirements; closes #251).
- Mark the PR ready for the final review by a code owner other than the engineer.
