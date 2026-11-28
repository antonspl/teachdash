# Design

## Context

#251: a review of `openspec/specs/` on `main` (245eda1) found no contradictions, only wording and coverage gaps in the item specs, and `openspec validate --all --strict` fails on the `items` requirements over 500 characters. This change fixes the wording in the specs and makes two scenarios true in the code. No migration, no dependency, no endpoint.

## Decisions

### D1 Corrupt stored data in the student view (Clarification 2)

`studentView` of `gap-fill` and `free-text` throws `IllegalStateException` with a fixed message that contains no stored value, as `DropdownItemType` ("Cannot build a student view for a corrupt dropdown payload") and `WordBoxItemType` do.

- `GapFillItemType.studentView(payload)`: a null payload, a null `segments` list or a null segment throws; the message for a segment that is neither a text with a `text` nor a gap no longer contains the stored `type` (today: "... of type " + type).
- `FreeTextItemType.studentView(payload)`: a null payload or a null `prompt` throws.

The exact message strings are the implementer's choice, with the rule: no stored value.

### D2 One definition of "blank" (Clarification 4)

`items` R5 holds the definition and says it applies to every `item-<type>` capability; `item-dropdown` R2 refers to `items` R5.

### D3 Requirement text shortened to stay under 500 characters

The validator limit is 500 characters per requirement text. The new sentences of decisions 2, 3, 5 and 6 would have pushed 17 requirement texts over it, and decision 7 requires `items` R1, R2 and R4 to go under it. Each of these was shortened by removing text that a scenario of the same requirement already states, so the behaviour is unchanged and still specified. Each removal and the scenario that states it:

- `items` R1: the list of response properties and "`title` is always returned, null when unset" (R1-S1, R1-S13); the full path (R3 has it); the explanation that a non-string title hides other envelope errors and that an earlier binding error hides it (moved into R1-S17); the check order (moved into R1-S9, which the text now points to).
- `items` R2: "the first binding error wins" (R2-S3); "no key is echoed" (R2-S6, R2-S10, R2-S13); "the stored payload is the record serialised without null fields" (R2-S9); the long form of the integer-range rule (R2-S14).
- `items` R4: the list of fields that stay after an edit (R4-S1); the check order (moved into R4-S8).
- `item-dropdown` R1: the notation example `gap ["a", "b"] -> 1` (now in R1-S1). R2: "Bean Validation, then `extraChecks` (limits first)" (R2-S11).
- `item-free-text` R1: "the answer is checked by the teacher, so no accepted answer is stored" (the spec's Purpose).
- `item-gap-fill` R1: "the stored envelope". R2: "Bean Validation runs first, then `extraChecks`" (R2-S11) and "text is `REQUIRED` only if missing, `null` or ""; whitespace is allowed" (R2-S4, R2-S12).
- `item-gap-fill-word-box` R1: the notation example `gap "go"` (now in R1-S1) and "stored as sent" (R1-S3). R2: "Bean Validation runs first, then `extraChecks`, whose errors come together" (R2-S11).
- `item-matching` R1: "(so it does not depend on the pairing)" is now "(independent of pairs)".
- `item-numeric` R1: "Other teachers get 404" (R1-S5) and "(rules in R2)".
- `item-sort` R1: "(independent of the columns)" and "no column per word" (R1-S8, R1-S9).
- `item-reorder` R3: "so it does not depend on the correct order" (the requirement's title).
- `item-test` R2: "(`null` is dropped)" for `multiple` (R1 and R2-S13), "Zero correct is allowed" (R3) and "after Bean Validation" (R2-S11). R3: "(not shuffled)" and "this key order" became "in key order".
- `item-true-false` R1: "`allowNotStated` is false when missing" (R1-S7). R2: "A wrong JSON type is `INVALID_TYPE` (booleans per #242)" (R2-S8).

### D4 The repeat phrase (Clarification 5)

"A repeat is an exact match with an earlier value and is reported at the later one." sits in the R2 text of dropdown, gap-fill, word-box, matching, sort, test and true-false. The scenario headings that name a repeat are not changed (OpenSpec matches a MODIFIED scenario by its full heading, and `openspec validate` rejects a changed one); their bodies already say "the later one" and "exact". Scenario IDs do not change.

## Flyway migrations

None.

## Dependencies

None.
