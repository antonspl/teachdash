# Proposal

Issue: #251. Spec-only cleanup of the item specs after #238 to #242 and #243, #248, #249, #250 merged, plus two small code fixes that make two new scenarios true. Backend only, no frontend.

## Clarifications

Decisions by the engineer:

1. `items` R2 says "The rules of each other type are in its `item-<type>` capability." in place of the sentence that names only `item-gap-fill`.
2. Corrupt stored data in the student view: `item-gap-fill` (null payload, null `segments` list, null segment, a text segment with a null `text`, an empty list) and `item-free-text` (null payload, null `prompt`) each get one scenario: `IllegalStateException`, no stored value in its message. This IS a behaviour change: `GapFillItemType.studentView` echoes the stored segment type in its message and throws `NullPointerException` on a null list or segment; `FreeTextItemType.studentView` checks nothing. Tasks: pass 1 tests for the two scenarios (`GapFillItemTypeTest`, a `FreeTextItemType` test), pass 2 code fix with fixed messages like `DropdownItemType` and `WordBoxItemType`. "No stored value in its message" is also added to the requirement text of every type whose corrupt-data requirement lacks it (dropdown, numeric, matching, sort, reorder, true-false, test and the two new ones); word-box R1 already has it. Round 2 additions: the gap-fill scenario also covers a text segment with a null `text` and an empty `segments` list (fixed message, as dropdown and word-box do for empty segments).
3. `item-gap-fill-word-box` R1 states the shuffle seed in one sentence, as `item-matching` R1 does (the seed was only in R1-S10).
4. "Blank" is defined once, in `items` R5 (`Character.isWhitespace` only), and R5 says that the definition applies to every `item-<type>` capability. The separate definition in `item-dropdown` R2 becomes a reference to `items` R5. No other type needs an edit for this.
5. Duplicates use one phrase in every type: "A repeat is an exact match with an earlier value and is reported at the later one." It replaces the variants in the R2 text of dropdown, word-box, matching, sort, test and true-false and is added to the R2 text of gap-fill. The scenario headings (dropdown R2-S5, gap-fill R2-S6, word-box R2-S6, test R2-S7, true-false R2-S5, matching R2-S6 and R2-S7, sort R2-S8 and R2-S9) keep their text, because OpenSpec matches a modified scenario by its heading; their bodies already say "the later one". Reorder R2-S7 ("distinct units") is not a duplicate report (it counts distinct units in an entry and rejects nothing at a later value), so it stays.
6. `item-test` R1 loses "Texts are plain text". `item-test` R3 loses the bare "(#126)". Every type uses "No student endpoint yet (#125): unit scenarios only." (dropdown and free-text said "Unit only (#125)", others had longer variants).
7. `openspec validate --all --strict`: the `items` requirements R1, R2 and R4 (over 500 characters) are shortened below 500 without changing behaviour; detail moves into the requirement's scenarios or shorter wording; no new requirement IDs. The other capabilities (accounts, api-errors, student-enrolment, web-admin-teachers, web-client, web-profile) are out of scope.
8. No other behaviour change. The 6-requirement limit: this is a wording pass over many requirements and adds none; only `item-gap-fill` and `item-free-text` change behaviour (decision 2; later also Clarification 9), all the rest is wording only.
9. A null payload in the other seven types (dropdown, word-box, matching, sort, true-false, reorder, numeric) gives a `NullPointerException` today. It is fixed in this PR, not in an issue: each type's existing corrupt-data scenario (dropdown R1-S10, word-box R1-S11, matching R1-S11, sort R1-S10, true-false R1-S9, reorder R3-S5, numeric R1-S9) gets a null-payload case (`IllegalStateException`, no stored value in the message); headings are unchanged. Pass 1 has a test and pass 2 a code fix for each.
10. `items` R5 stays as it is: "blank" stays defined in R5, which now says it applies to every `item-<type>`.

Notes for the spec gate (from the writing, not new decisions):

- The new gap-fill scenario also covers a segment of an unknown type ("secret-type"), because the echo of the stored type in the message is the behaviour decision 2 names (`GapFillItemType`:52); without it the "no stored value in its message" sentence would not be tested.
- Adding the decision 2, 3, 5 and 6 sentences to requirements that were already at 499 or 500 characters pushed 17 requirement texts over the 500-character validator limit (a warning that `--strict` fails). To keep `openspec validate --all --strict` clean for the `item-*` capabilities, each was shortened by removing text that a scenario of the same requirement already states. Every removal or rewording is listed in design.md D3.

## Research angles and conclusions

One researcher angle, agreed by the engineer: find where each wording gap of the issue sits on `main` 245eda1. Conclusions:

- "Blank" is used without a definition in free-text R2, word-box R2, numeric R2, matching R2, sort R2, reorder R2, true-false R2, test R2 and gap-fill R2; only dropdown R2 defines it.
- Corrupt-data scenarios exist in dropdown R1-S10, word-box R1-S11, matching R1-S11, sort R1-S10, reorder R3-S5, true-false R1-S9, test R3-S5 and numeric R1-S9; gap-fill and free-text have none, and their code throws a `NullPointerException` or echoes the stored type.
- The shuffle seed is stated in matching R1, sort R1 and reorder R3, and in word-box only in R1-S10.

## What Changes

- `items`: R1, R2 and R4 shortened below 500 characters (details moved into R1-S1, R1-S9, R1-S17, R4-S8); R2 points to each type's capability; R5 says that "blank" applies to every item type.
- `item-gap-fill`, `item-free-text`: new scenarios `item-gap-fill/R1-S10` and `item-free-text/R1-S9` (corrupt data in the student view); R1 says no stored value is in the message. **Code**: `GapFillItemType.studentView` and `FreeTextItemType.studentView` throw `IllegalStateException` with a fixed message on null input.
- `item-dropdown`, `item-numeric`, `item-matching`, `item-sort`, `item-reorder`, `item-true-false`, `item-test`: the corrupt-data sentence "no stored value in its message" in the requirement text.
- `item-gap-fill-word-box`: R1 states the shuffle seed.
- Wording: one "repeat" phrase, one "#125" note, "blank" referenced to `items` R5, "plain text" and "(#126)" removed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `items` (R1, R2, R4, R5)
- `item-dropdown` (R1, R2)
- `item-free-text` (R1)
- `item-gap-fill` (R1, R2)
- `item-gap-fill-word-box` (R1, R2)
- `item-matching` (R1, R2)
- `item-numeric` (R1)
- `item-reorder` (R3)
- `item-sort` (R1, R2)
- `item-test` (R1, R2, R3)
- `item-true-false` (R1, R2)

Behaviour changes: `item-gap-fill` and `item-free-text` (the two new scenarios) and the null payload in seven other types (Clarification 9: a new case in an existing scenario). Everything else is wording.

## Out of scope

- The over-500-character requirements of accounts, api-errors, student-enrolment, web-admin-teachers, web-client and web-profile.
- Any other behaviour, new item types, a student endpoint (#125). (A null payload in the other seven types is in scope, Clarification 9.)
- Reorder R2-S7 "distinct units" (a different rule from the repeat report).

## Impact

- `backend/src/main/java/com/teachdash/items/domain/gapfill/GapFillItemType.java`, `.../freetext/FreeTextItemType.java` (messages and null checks), and the `studentView` null-payload check of the seven other types.
- Tests: `GapFillItemTypeTest`, `FreeTextItemTypeTest` and the type tests of dropdown, word-box, matching, sort, true-false, reorder and numeric.
- Specs: the eleven capabilities above. No migration, no dependency, no API change.
