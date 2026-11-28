# Design

## Context

#251: a review of `openspec/specs/` on `main` (245eda1) found no contradictions, only wording and coverage gaps in the item specs, and `openspec validate --all --strict` fails on the `items` requirements over 500 characters. This change fixes the wording in the specs and makes two scenarios true in the code. No migration, no dependency, no endpoint.

## Decisions

### D1 Corrupt stored data in the student view (Clarification 2)

`studentView` of `gap-fill` and `free-text` throws `IllegalStateException` with a fixed message that contains no stored value, as `DropdownItemType` ("Cannot build a student view for a corrupt dropdown payload") and `WordBoxItemType` do.

- `GapFillItemType.studentView(payload)`: a null payload, a null or empty `segments` list, a null segment and a text segment with a null `text` throw; the message for a segment of an unknown type no longer contains the stored `type` (today: "... of type " + type).
- `FreeTextItemType.studentView(payload)`: a null payload or a null `prompt` throws.
- A null payload (a stored JSON `null`) also throws `IllegalStateException` in the dropdown, word-box, matching, sort, true-false, reorder and numeric types, where it gives a `NullPointerException` today (`test` already checks it). Each existing corrupt-data scenario of these types gets a null-payload case (Clarification 9).

The exact message strings are the implementer's choice, with the rule: no stored value.

### D2 One definition of "blank" (Clarification 4)

`items` R5 holds the definition and says it applies to every `item-<type>` capability; `item-dropdown` R2 refers to `items` R5.

### D3 Requirement text shortened to stay under 500 characters

The validator limit is 500 characters per requirement text. The new sentences of decisions 2, 3, 5 and 6 would have pushed `item-*` requirement texts over it, and decision 7 requires `items` R1, R2 and R4 to go under it. The list below covers every removal and every rewording of existing requirement text except the rewordings from decisions 5 and 6 (the repeat phrase, the "No student endpoint yet (#125)" note and the "corrupt data throws" sentence), which are not listed one by one. Where a scenario of the same requirement states the removed text, it is named; "-" means no scenario states it as such.

- `items` R1: the full path, now `.../parts/{partId}/items` (R3 has it); the list of response properties, now "the item (R1-S1)" (R1-S1, R3-S1); "`title` is always returned, null when unset" (R1-S1, R1-S13); the long text about a non-string `title`, now "is a binding error (R1-S17)", with "hides other envelope errors, and an earlier binding error hides a title error" moved into R1-S17; the check order, now "in the order of R1-S9" with the order moved into R1-S9.
- `items` R2: "(the first binding error wins)" (R2-S3); "any" payload string and "a known field or not" (R2-S5, R2-S13); "no key is echoed" (R2-S6, R2-S10, R2-S13); "of the record or its constraints"; "The stored payload is the record serialised without null fields" (R2-S9); "list" in "list indexes compared as numbers" and the example `payload.segments[2]` before `payload.segments[10]` (-); the integer sentence is now "A JSON integer out of `Integer` range, also in the body, gives `INVALID_TYPE`" (R2-S14: it lost "at the field path" and "never 500").
- `items` R4: the non-string `title` sentence (now covered by "binding-error rule included", R4-S15); the list of what stays after an edit, now "nothing else changes (R4-S1)"; the check order, now in R4-S8.
- `item-dropdown` R1: the notation example `gap ["a", "b"] -> 1` is a gap with `correct` 1 (now in R1-S1). R2: "Bean Validation, then `extraChecks` (limits first)" (R2-S11); "`Character.isWhitespace` only," (now "as items R5"); "duplicates" is now "a repeated option".
- `item-free-text` R1: "The answer is checked by the teacher, so no accepted answer is stored." (the spec's Purpose).
- `item-gap-fill` R1: "the stored envelope"; "added with items R1 and edited with items R4" is now "added and edited as items R1 and R4". R2: "Bean Validation runs first, then `extraChecks`" (R2-S11); "Text is `REQUIRED` only if missing, `null` or ""; whitespace is allowed" (R2-S4, R2-S12).
- `item-gap-fill-word-box` R1: "plus `extraWords`"; "added (items R1), edited (items R4), stored as sent" (R1-S1, R1-S3, R1-S5); the notation `gap "go"`: answer "go" (now in R1-S1). R2: "Bean Validation runs first, then `extraChecks`, whose errors come together" (R2-S11).
- `item-matching` R1: "(so it does not depend on the pairing)" is now "(independent of pairs)". R2: "an exact repeat ... at the later one" is now the repeat phrase.
- `item-numeric` R1: "Other teachers get 404" (R1-S5); "(rules in R2)"; "a `null` question list, a `null` question or a `null` text" is now "a `null` question list, question or text"; "added with items R1 and edited with items R4" is now "added and edited as items R1 and R4".
- `item-reorder` R3: "so it does not depend on the correct order" (the requirement's title).
- `item-sort` R1: "added with items R1 and edited with items R4" is now "as items R1 and R4"; "values stored as sent" is now "stored as sent"; "(independent of the columns)" and "no column per word" (R1-S8, R1-S9). R2: "(both checked first)" (R2-S12); "UTF-16 code units" is now "UTF-16 units"; "a repeated title, and a repeated word in any column, `INVALID_FORMAT` at the later one" keeps its meaning with the repeat phrase.
- `item-test` R1: "Texts are plain text" (decision 6). R2: "(`null` is dropped)" for `multiple` (R1, R2-S13); "Zero correct is allowed" (R3); "Structure rule, after Bean Validation:" (R2-S11). R3: "this" key order is now "key order"; "(not shuffled)"; "and is never computed from `correct`" is now "never from `correct`"; "(#126)" (decision 6).
- `item-true-false` R1: "added with items R1 and edited with items R4" is now "as items R1 and R4"; "`allowNotStated` is false when missing" (R1-S7). R2: "no exact duplicate (`INVALID_FORMAT` at the later one)" is now "not repeated (`INVALID_FORMAT`)"; "A wrong JSON type is `INVALID_TYPE` (booleans per #242)" (R2-S8).

### D4 The repeat phrase (Clarification 5)

"A repeat is an exact match with an earlier value and is reported at the later one." sits in the R2 text of dropdown, gap-fill, word-box, matching, sort, test and true-false. The scenario headings that name a repeat are not changed (OpenSpec matches a MODIFIED scenario by its full heading, and `openspec validate` rejects a changed one); their bodies already say "the later one" and "exact". Scenario IDs do not change.

## Flyway migrations

None.

## Dependencies

None.
