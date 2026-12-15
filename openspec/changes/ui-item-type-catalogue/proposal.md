# Names, descriptions and icons of every item type: the catalogue

## Clarifications

Unattended run (orchestrator mode): the engineer delegated the questions of #545 to the main agent. Marks: **E** is the engineer's own decision; **D** is "decided by the main agent on the engineer's delegation"; "stop-list decision" marks a decision that departs from written text (the issue or a spec), each with its undo; "mine, logged" marks a detail the spec-writer had to fix to make the artifacts consistent. Sources: `.agents/reports/ui-item-type-catalogue/clarify.md` and `.agents/reports/ui-item-type-catalogue/frontend-researcher-1.md`.

### Engineer's decisions

- **Issue #545 table and groups.** The table of 19 types (codes, English and Russian full and short names, descriptions, icons, groups, order) and the five group names (Material «Материал», Gaps «Пропуски», Questions «Вопросы», Order and match «Порядок и соответствие», Recorded answers «Ответ записью») are the engineer's written decisions, verbatim, except where D2 and D3 below say otherwise. The names are nouns, which settles the objection of #118 and #120 against 'Pick' and 'Type'.
- **E1** (the engineer's own words: "Да, разрешаю"). This change MAY edit `.agents/design/design-code.md`, limited to (a) one row in the icon table per new type icon (14) and (b) replacing the placeholder type names ('Pick', 'Type', 'Pick from a list', 'Type the answer' and the like) with the names of the issue table. Nothing else in `.agents/design/` changes. The edit is its own task in tasks.md. The stale lines outside the grant (`design-code.md` line 346, the picker markup sentence, and line 418, Deferred) are only listed in design.md "Decisions to check", not edited.

### Decisions by the main agent on the engineer's delegation

- **D1 Picker content (stop-list decision: MODIFIED requirements the issue does not list).** The picker shows only registered types, grouped by catalogue group in catalogue order; a group with no registered type has no label; no unregistered type is shown, not even disabled. A later type issue only adds its registry entry and its type then appears in its group. Hence MODIFIED `web-content-items` R2 (S2 and S19 quote the picker contents and the old Theory description; S4 and S21 quote the panel height; new S30 and S31) and R7 (S1 and S9; new S17); the requirement texts are unchanged and stay under 500 characters. Undo: restore R2 and R7 and show the flat list.
- **D2 Final full stops (stop-list decision, punctuation only).** All 19 descriptions keep a final full stop, as the four existing strings do; the table's text is otherwise verbatim. Undo: drop the stops and modify R9 and the gap-fill entry test.
- **D3 Two short names shortened (allowed by the issue: "a short name that does not fit is shortened in the table within this change").** English `numeric` short name "Value" in place of "Number" (measured 48.5 px against the 48 px of `--type-label-width`); Russian `image` short name «Картинка» in place of «Изображение» (87.5 px against 88 px, 0.5 px spare, over on a wider system font). Full names stay as in the table. R13 proves every final short name fits in both languages with a margin of at least 2 CSS px; if another fails in the code phase it is shortened the same way and logged. No token changes (C5). Undo: restore the table's names and widen the token (a stop-list decision of its own).
- **D4 No MODIFIED web-client R21.** R12 names the 14 new icons and requires each its row in the design-code icon table (the spec change R21 asks for); `icons.test.tsx` gains the 14 literal lists (assertions only added). Undo: a MODIFIED web-client R21 as well.
- **D5 Group label.** A muted small (`--text-small`) line per group that names its `<ul>` through `aria-labelledby`, weight per frontend-researcher-1's plan (600, existing tokens only), `--space-block` between groups (D15), no divider. Keyboard order, focus, Escape and Tab, the popover from 64rem, the inline panel below and the busy and error states are unchanged. Undo: `h3` headings.
- **D6 A type with no registry entry.** An item of such a type (for example `matching` before its issue) still shows "Other"; R1-S4 and R7-S3 are unchanged (R12-S8). Undo: a MODIFIED R1 with the catalogue short name.
- **D7 Row accessible name.** It stays "short name, text" (R7-S2). Undo: the full name in the name, a MODIFIED R1 and R7.
- **D8 Proof of R13.** A Playwright check at 360 px and 1280 px, in `en` and `ru`, over all 19 short names in a real row type label and all 19 full names with descriptions in a real picker entry: no overflow and no mid-word break. The way to render unregistered types is test-only and stays out of the production registry (the pattern of #578, `frontend/e2e/itemDraft.spec.ts` and its fixture build).
- **D9 (mine, logged) Catalogue module.** `frontend/src/items/catalogue.ts` beside `registry.ts`; the registry entries take name, short name, description and icon from it.
- **D10 (mine, logged) i18n keys.** `items.types.theory.*` and `items.types.gapFill.*` stay; the other 17 types get camelCase keys `items.types.<camelCode>.{short,full,description}`; the groups `items.groups.{material,gaps,questions,orderMatch,recorded}`.
- **D11 Existing tests that change (run decisions, no weakening).** Listed in design.md "Existing tests this change edits": `registry.test.tsx:119-162`, `ItemEditor.test.tsx:324-336`, `ItemPicker.test.tsx:156-162` and `:461`, `e2e/items.spec.ts:2564-2566` and the table in `icons.test.tsx` (R21). The lookups of the list named "Item type" stay as they are (D13). In the code phase a fresh `reviewer` checks the test diff against the scenarios. Undo: none.
- **D12 (writer's choice, accepted by the orchestrator, logged) An entry whose code is in no catalogue group.** Only test registries have one (R7-S1 and the stubs of R15): the picker lists such an entry after the groups, in registry order, in a list with no label (R7-S17). Without a rule the stub registries of existing tests would show nothing. Undo: stub entries use catalogue codes.
- **D13 (orchestrator's decision, logged; was the writer's `role="group"` option) Panel markup.** The panel keeps its one outer `<ul aria-label="Item type">` (`items.picker.label`) as today. Each non-empty group is one `li` of that outer list holding the muted group label (a plain element with an id, not a heading, not focusable) and a nested `<ul aria-labelledby="<label id>">` of `li > button` entries. Entries in no catalogue group (D12) follow as one more outer `li` holding a nested `<ul>` with no label. No `role="group"` wrapper. Reason: the existing lookups of the list named "Item type" stay as they are, so fewer existing tests change, and it is closer to design-code line 346. Undo: the `role="group"` wrapper with one labelled `<ul>` per group.
- **D14 (writer's choice, accepted by the orchestrator, logged; the 2 px R13 margin too) Panel height numbers.** R2-S4 and R2-S21 state the two-entry panel as "about 130 CSS px" and "under about 145px"; with two group labels they read "about 180" and "under about 195". The two numbers follow the researcher's estimate of two label lines (about 40 px) and the 8 px more of the group gap `--space-block` (20 px) over `--space-group` (12 px); the unit tests give the sizes. Undo: none.
- **D15 Gap between groups (decided by the main agent on the engineer's delegation; replaces the `--space-group` of D5, finding F5 of the spec critic).** The gap between two groups is `--space-block` (20 px), the design-code role "between blocks of a group"; `--space-group` is "inside a group: row padding" and, 12 px against the 8 px between entries, would give only a trivial step. No new token. Undo: `--space-group` again, in D5, design.md, tasks 2.1 and R13-S3.
- **D16 Group labels from the start (decided by the main agent on the engineer's delegation; question Q1 of the spec critic, finding F10).** The picker shows a label for every group with a registered type from the start, as the issue says, even when each group holds one entry. With two registered types each label stands over one entry (ru «Пропуски» over «Пропуски»), the panel is about 48 px taller, and `visual-criteria.md` 7 ("no label above content that adds nothing") is the cost; it is listed in design.md "Decisions to check". Option B: a label only once a group holds 2 or more registered entries. Undo: that one condition in the picker; R2-S30 and R12-S7 would then change. No scenario changes now.
- **D17 (run decision, code phase; existing test not named at the spec stage).** `frontend/src/pages/ruPages.test.tsx:1352` (R2-S19) expects the new ru Theory description (D10 text); same assertion, new expected copy. Checked by a fresh reviewer (no weakening). Undo: revert the string with D10.
- **D18 (run decision, code phase; existing tests not named at the spec stage).** `frontend/e2e/items.spec.ts:3211, 3238, 3301` (R2-S26) click the dialogue row at `{ x: 8, y: 8 }` instead of its centre, because the taller busy popover covers the row centre; assertions unchanged. Options: click a visible point (taken, easiest to undo) or move the popover. Checked by a fresh reviewer (no weakening). The covered row is follow-up #708. Undo: drop the position.
- **D19 (run decision, code phase).** The bug hunt found that the ru `numeric` description «Вопрос, ответ на который число.» lacks a dash. Not changed: it is the issue table's text, given as final by the engineer, and R12-S4 quotes it. Proposed text: «Вопрос, ответ на который — число.». Undo: one string in `ru.json` plus R12-S4.
- **D20 (code phase) Follow-up issues, searched first:** #708 (the busy popover covers outline rows), #709 (a CI check that the fixture marker is not in `dist`), #711 (R1-S25 on phone-safari failed once in the full suite at 20df680f and did not reproduce in 80 repeats and 8 runs of `itemsPhone.spec.ts`; judged a flake, D22).
- **D21 (implementer's choice, code phase) The "before" crop C0.** No "before" set had been taken, so C0 was shot from a stack built from `main` in a temporary worktree and the branch stack was rebuilt after. Option: declare C0 unreachable. Undo: drop the C0 shot.
- **D22 (code phase) R1-S25 failure.** One failure of `itemsPhone.spec.ts:226` on phone-safari in the full suite; not reproduced (alone 20/20, 60/60 at 12 workers, the whole file x8: 296 passed, 0 failed). Judged a flake with no fix in this change; filed as #711. Undo: none.

## Research

Agreed angles and conclusions:

- `frontend-researcher-1` (UI): the 14 icons drawn in the existing family (`viewBox 0 0 20 20`, stroke 1.75, round caps); the picker lists registered types only; the group label as a muted line naming its list; fit measured in Chromium and WebKit, 13 px `system-ui`: English "Number" 48.5 px over the 48 px column and Russian «Изображение» 87.5 px against 88; all other short names fit; the `t-word-box` icon is the weakest at 20 px; the lines of `design-code.md` to edit under E1.
- `researcher` (registry and spec angle): `ITEM_TYPES` is the picker order; the picker, rows and editor head read names through the registry; requirements in conflict are R2 (S2, S19) and R7 (text, S1, S9); R9 only if the gap-fill full stop went; later type issues #464-#472 plug in with a registry entry.

## Why

The registry of #119 holds two types, with placeholder names ('Pick', 'Type') that #118 and #120 objected to, and five type icons. Every type issue after them needs a name, a short name, a description, an icon and a place in the picker. One catalogue decides these once, in `en` and `ru`, so each type issue only supplies its registry entry; and the picker, which would be a flat list of 19 entries, gets group labels so that it stays readable.

## What Changes

- A catalogue of the 19 item types in picker order, each with a group, full name, short name, description and icon (R12), in `frontend/src/items/catalogue.ts`; the registry entries of Theory and Gap fill take their parts from it. The Theory description reads "Explanation or text to read." (Russian «Объяснение или текст для чтения.»).
- 14 new type icons as inline SVG components in `frontend/src/ui/icons.tsx` (video, link, embed, word box, test, true or false, numeric, free text, matching, reorder, sort, label pictures, voice recording, photo answer), each with a row in the design-code icon table (E1).
- The picker shows its registered types in groups, each a muted label over its own list; unregistered types are not shown (D1). Today that is "Material" with Theory and "Gaps" with Gap fill.
- Short and full names, descriptions and group labels in `en.json` and `ru.json`; two short names shortened (D3). R13: every short name fits the row's type column and every full name with its description fits a picker entry at 360 px and wider in both languages, proven in a browser.
- `.agents/design/design-code.md`: 14 icon rows and the type names (E1), as a task of this change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-items`: ADDED R12 (the catalogue, names and icons) and R13 (fit in the rows and the picker at 360 px and wider, in both languages). MODIFIED R2 (the picker contents under group labels; new scenarios R2-S30 and R2-S31) and R7 (the picker of the registry and the Theory entry; new scenario R7-S17). `web-content-items` is already in `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`. web-client R21 and web-content-items R1, R9 and R11 are not modified.

## Impact

Frontend only: new `frontend/src/items/catalogue.ts` and its test; `frontend/src/items/registry.ts`, `theory/entry.tsx` and `gapFill/entry.tsx` (names, icon and description from the catalogue); `frontend/src/ui/icons.tsx` and `icons.test.tsx` (14 icons, 14 literal lists); `frontend/src/ui/ItemPicker.tsx` and its CSS (groups); the `en` and `ru` bundles; the existing tests of design.md; one Playwright spec with a test-only fixture (D8); `.agents/design/design-code.md` (E1). No backend, no endpoint, no migration, no dependency, no token, radius or shadow.

## Out of scope

- Any type's editor, preview, student view or registry entry: each is its own issue (#464-#478, #547 and the others); this change adds the catalogue, not entries.
- Showing unregistered types, disabled or otherwise (D1); a catalogue name for an item of a type with no entry (D6); the full name in a row's accessible name (D7).
- A token, radius, shadow or `--type-label-width` change (C5).
- Edits to `.agents/design/` beyond E1: the stale lines 346 and 418 are listed for the engineer in design.md "Decisions to check", not edited.
