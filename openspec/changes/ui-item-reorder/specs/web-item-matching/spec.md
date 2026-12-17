## MODIFIED Requirements

### Requirement: R4 The preview, the lesson preview, the student page and the outline row

The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, and the pairs are lost on Discard, on "Load saved version" and on another item. Until the answer issue (#532) a student sees the same `View`, live and with no "Send" button (web-student-content R3-S3), over the backend's `{left, right}`. `outlineText` SHALL return the first pair as "left - right", which the row shows wrapped and never clamped.

#### Scenario: web-item-matching/R4-S1 The preview follows the typed pairs and keeps the pairs by left index
- **GIVEN** a selected matching item with the pairs `{"apple", "яблоко"}`, `{"dog", "собака"}` and `{"house", "дом"}`, in the editor at 80rem and wider (a component test, the preview delay passed), with the pair "apple" and "яблоко" made in the preview
- **WHEN** the teacher types "s" at the end of the left text of pair 1, and in further runs changes the right text "яблоко" to "яблоки", adds a pair at the end and fills it with "fish" and "рыба", presses "Down: Pair 1", and clears the left text of pair 3
- **THEN** after the preview delay the preview shows the lists of the current pairs; in the first run the pair stays (it is kept by the left's index and the right's value) and the left item reads "apples"
- **AND** in the second run the right value "яблоко" is no longer in the lists, so the pair is dropped and the others stay; in the third run the new pair appears as an unpaired item and the pair stays; in the fourth run the pair stays with the left index 0, now "dog" (a pick follows its index, as the list choice's picks follow their gap's, preview only); in the fifth run the pair with a blank side is left out of the lists and the others stay
- **AND** the order of the right list is the shuffle of `project` of the current texts, so it can change while the teacher types or moves a row (the shuffle follows the texts, and the rotation follows the stored order of the rights), and a pair is never kept for a right text that no longer exists; a pending pick whose item no longer exists is dropped too

#### Scenario: web-item-matching/R4-S2 The preview of an empty or incomplete item and the resets
- **GIVEN** a selected matching item whose pairs are `{"", ""}` and `{"", ""}` (the texts cleared by the teacher), in a second run one complete pair and one pair with a blank right, and in a third run a draft with whatever is typed
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box, the second shows the one complete pair as two unpaired items, and the preview of a draft shows the muted line of web-content-items R15-S2 and no box, whatever is typed
- **AND** in further runs with a pair made, the pair is cleared by a confirmed "Discard changes", by "Load saved version" (web-content-items R8-S17) and by opening another item, including another matching item: the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-matching/R4-S3 `outlineText` gives the first pair as "left - right" and never throws
- **GIVEN** the `matching` entry (a unit test), and the payloads: pairs `{"apple", "яблоко"}`, `{"dog", "собака"}`; `{"", "x"}` first; `{"a", ""}` first; `{"", ""}` first; `{"pairs": []}`; `null`; `{"pairs": "x"}`; `{"pairs": [null, {"left": "go", "right": "идти"}]}`; `{"pairs": [{"left": 5, "right": "b"}]}`; and a pair whose left is "line one", a newline and "line two" with the right "r"
- **WHEN** `outlineText` is called with each
- **THEN** the results are "apple - яблоко", "x" (only the non-blank side, with no separator), "a", "", "", "", "", "go - идти" (a `null` pair is skipped), "b" (a non-string side counts as blank), and "line one - r" (the first non-blank line of each side)
- **AND** the separator is a space, an ASCII hyphen and a space, the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-matching/R4-S4 The row shows the icon, the short name and the pair, wrapped
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a matching item whose first pair is `{"apple", "a fruit that grows on trees in orchards and gardens all over the temperate world"}`, at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the first pair `{"яблоко", "плод яблони, который растёт в садах и огородах по всей стране"}`
- **WHEN** the teacher opens the lesson page, and chooses the matching row
- **THEN** the row has the muted icon `tMatching` and the short name "Match" (Russian «Пары») in the type column, which fits `--type-label-width` (3rem; 5.5rem in Russian) without breaking the word, and the text "apple - a fruit that grows on trees in orchards and gardens all over the temperate world" wrapped on as many lines as it needs, never clamped
- **AND** the accessible name of the row is "Match, " followed by the whole text of the row, and the selected row is marked as the other rows are, the editor heading of the item is "Matching" («Соответствие»), and the page has no horizontal scroll at 360 CSS px
- **AND** the picker shows the group "Order and match" («Порядок и соответствие») with the entries "Matching" and "Ordering" (web-content-items R2-S2)

#### Scenario: web-item-matching/R4-S5 The lesson preview page shows the lists and sends nothing
- **GIVEN** a lesson with a matching item of three pairs, a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher makes two pairs and undoes one
- **THEN** the item shows its title when it has one and the instruction line, the lists "Items" and "Matches" in the reading column (side by side at 1280 CSS px, stacked at 360 CSS px, R3-S6), the left items in the stored order, and the pairs as the badges of R3-S2
- **AND** no request is sent for the presses, nothing but the hidden status of R3-S8 is announced, there is no form and no button of the item besides the item buttons, and the DOM holds no pair index and no `data-*` attribute that tells which right item belongs to which left one

#### Scenario: web-item-matching/R4-S6 Until #532 a student sees the live lists and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a matching item (its `content` the student's shape `{"left": [...], "right": [...]}` as the backend gives it, the right list in its own order), a theory item and an item of an unregistered type, in a component test over a stubbed lesson, in `en` and in `ru`
- **WHEN** the page is shown and the student makes a pair
- **THEN** the matching item shows its two lists with the right items in exactly the order received (the `View` does not shuffle them again) and no "Send" button, since its entry has no `AnswerResult` (web-student-content R3-S3), the pair is shown with its badge, and no request is sent for it
- **AND** this is the state the issue accepts until #532 adds the answer frame, the controlled mode and `AnswerResult` (R5 and R6 of this capability); the unregistered item keeps its muted line and the theory item is shown as usual
