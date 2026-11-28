## MODIFIED Requirements

### Requirement: R3 The student view shuffles the units and does not depend on the stored order
`studentView` SHALL return `{"mode", "entries": [{"units", "hint"?}]}`: per entry the units sorted by `String.compareTo`, then `Collections.shuffle(list, new Random(seed))`, seed = `String.join("\u0000", sorted units).hashCode()`; no rotate. The view is the same for every stored order of the same units; a chance match of the correct order is accepted. Corrupt data throws `IllegalStateException`, no stored value in its message (R3-S5). No student endpoint yet (#125): unit scenarios only.

#### Scenario: item-reorder/R3-S1 The student view shuffles each entry's units with the seeded algorithm, in English and Russian
- **GIVEN** the `reorder` type and a payload `{"mode": "words", "entries": [{"units": ["I", "like", "green", "apples"], "hint": "Я люблю зелёные яблоки"}, {"units": ["Я", "люблю", "читать", "книги"]}]}` (unit level: there is no student endpoint yet)
- **WHEN** `studentView` is called with the payload
- **THEN** the result has exactly the properties `mode` and `entries`, in this order, with `mode` equal to "words" and two entries; the first entry has exactly the properties `units` and `hint`, in this order, with `units` equal to `["apples", "green", "I", "like"]` (sorted `["I", "apples", "green", "like"]`, shuffled with the seed `-194232188`) and `hint` equal to the stored one; the second entry has exactly the property `units` (no `hint` key) equal to `["Я", "читать", "люблю", "книги"]` (sorted `["Я", "книги", "люблю", "читать"]`, seed `-375214001`); a sort-only implementation fails

#### Scenario: item-reorder/R3-S2 Sentences are shuffled with the seed of the sorted units, and a chance match is kept
- **GIVEN** the `reorder` type and a payload `{"mode": "sentences", "entries": [{"units": ["Сначала мы позавтракали.", "Потом пошли в школу.", "После уроков вернулись домой."]}, {"units": ["go", "went"]}]}` (unit level)
- **WHEN** `studentView` is called with the payload
- **THEN** the first entry's `units` equal `["После уроков вернулись домой.", "Сначала мы позавтракали.", "Потом пошли в школу."]` (sorted `["После уроков вернулись домой.", "Потом пошли в школу.", "Сначала мы позавтракали."]`, seed `656002372`) and the second entry's `units` equal `["go", "went"]` (seed `105080108`; this equals the stored order, a chance match that is accepted and not rotated)

#### Scenario: item-reorder/R3-S3 The shuffled order is the same on every call and for every stored order of the same units, and keeps repeated units
- **GIVEN** the `reorder` type and three payloads, each `{"mode": "letters", "entries": [{"units": [...]}]}`, with the units `["a", "b"]`, `["b", "a"]` and `["a", "b", "a"]` (unit level)
- **WHEN** `studentView` is called three times with the first payload, and once with each of the others
- **THEN** the three results for `["a", "b"]` are equal, with `units` equal to `["a", "b"]` (seed `93315`); `["b", "a"]` gives the same view, `["a", "b"]` (the same units in another stored order, same seed `93315`); `["a", "b", "a"]` gives `["b", "a", "a"]` (sorted `["a", "a", "b"]`, seed `89674852`), with both "a" kept; and the words payload `["apples", "like", "I", "green"]` gives the same view as R3-S1's `["I", "like", "green", "apples"]`: `["apples", "green", "I", "like"]` (seed `-194232188`)

#### Scenario: item-reorder/R3-S4 The serialised student view has only the allowed properties, in English and Russian
- **GIVEN** the `reorder` type and two payloads: an English one `{"mode": "words", "entries": [{"units": ["The", "cat", "sat"], "hint": "A short sentence"}, {"units": ["go", "went"], "hint": null}]}` and a Russian one `{"mode": "letters", "entries": [{"units": ["к", "о", "т"], "hint": "Животное"}]}` (unit level)
- **WHEN** each payload's student view is serialised to JSON with the application's JSON mapper
- **THEN** the JSON of each view is an object with exactly the properties `mode` and `entries`; each entry is an object with exactly the property `units` and, only when the stored entry has a non-null hint, `hint` (the second English entry has a `null` hint and no `hint` key); each `units` array has the same elements as the stored units (each stored unit appears as often as it is stored) and there is no property name other than these

#### Scenario: item-reorder/R3-S5 The student view of corrupt data fails without echoing the stored values
- **GIVEN** the `reorder` type and corrupt payloads built in the test, each (except the first) next to a valid entry with the unit "secret-unit": a `null` payload (a stored JSON `null`), `mode` `null`, an unknown `mode` "secret-mode", `entries` `null`, a `null` entry, an entry with `units` `null`, an entry with a `null` unit, an entry with `units` `[]`, an entry with the units `["x", "x"]` (unit level)
- **WHEN** `studentView` is called with each payload
- **THEN** each of the nine calls throws `IllegalStateException`, and no message contains "secret-unit", "secret-mode" or any stored value
