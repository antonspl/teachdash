# Design

## Context

See proposal.md for the motivation and the decisions (E1 the engineer's, D1-D8 and D11 the main agent's on the engineer's delegation, D13 the orchestrator's, D9, D10, D12 and D14 the spec-writer's, D12 and D14 accepted by the orchestrator, logged). On `main` (after #119 and #578) `ITEM_TYPES` in `frontend/src/items/registry.ts` is `[theoryEntry, gapFillEntry]` and is the picker's order; each entry holds `names` (the i18n keys `short`, `full`, `description`), an `icon` name and the editor parts; `typeNames(undefined)` gives "Other". `ui/ItemPicker.tsx` renders one `<ul aria-label="Item type">` of `li > button` from `ItemTypesContext`. `ui/icons.tsx` has five type icons (`tTheory`, `tImage`, `tPick`, `tType`, `tAudio`); `icons.test.tsx` copies the design-code icon table by hand and fails on any icon not in it (web-client R21). `--type-label-width` is `3rem` (`5.5rem` under `:root:lang(ru)`).

## Goals / Non-Goals

- Goals: one catalogue of the 19 types that decides names, descriptions, icons, groups and order in `en` and `ru`; the 14 missing icons in the existing style; a grouped picker that lists the registered types only; proof that every short and full name fits at 360 px and wider.
- Non-goals: any type's registry entry, editor, preview or student view; showing unregistered types; a token, radius or shadow change; a backend change; edits to `.agents/design/` beyond E1.

## Decisions

1. **The catalogue is data in `frontend/src/items/catalogue.ts` (D9).** An ordered list of the 19 `{code, group, icon, names}`; `group` is one of `material | gaps | questions | orderMatch | recorded`, `icon` an `IconName`, `names` the three i18n keys. Exports the list, the group order with their label keys, and a lookup by code. It has no component and no editor part.
2. **The registry takes its parts from it.** `theoryEntry` and `gapFillEntry` read `code`, `names` and `icon` from the catalogue row of their code instead of their own literals (R12-S6). `ITEM_TYPES` stays `[theory, gap-fill]`; a later type issue adds its entry and nothing else (R12-S9).
3. **The picker groups the registered entries.** From `ItemTypesContext` it keeps the entries, orders them by the catalogue (groups in catalogue order, entries within a group in catalogue order), and renders per non-empty group one outer `li` with a label and a nested `<ul>` of `li > button`. An entry whose code is in no catalogue group (a test stub only, D12) follows the groups in registry order as one more outer `li` with a nested `<ul>` and no label (R7-S17). No unregistered type is rendered (D1).
4. **Panel markup (D13).** The panel keeps its one outer `<ul aria-label>` from `items.picker.label`; each group is one `li` of it. A group label is a plain `<p>` (or `<span>`) with an id, not a heading and not focusable; the nested `<ul>` of the group has `aria-labelledby` naming that id; the muted look and the `--space-block` gap between groups come from `ItemPicker.module.css`. The entries (button, busy label, disabled while a create runs, the inset focus ring) are unchanged.
5. **Two short names are shortened (D3).** `items.types.numeric.short` is "Value" and `items.types.image.short` is «Картинка» (ru). The check of R13-S1 runs over all 19 short names in the browser and reports any other that fails the 2 CSS px margin; such a name is shortened in the same way and logged in the PR block.
6. **Icons.** 14 components in `ui/icons.tsx` with the shared `SvgIcon` attributes, one entry each in the `icons` object; the geometry is the table below, drawn and viewed once at 20, 40 and 80 px by frontend-researcher-1 (sheet `.agents/reports/ui-item-type-catalogue/icon-sheet.png`). Each icon gets its row in the design-code icon table (E1) and its literal list in `icons.test.tsx`. No icon package (C16).
7. **Strings (D10).** Keys as the proposal says; ё written as ё; neutral tone; the texts are R12-S3 and R12-S4, each description ending in a full stop (D2). The five group labels are `items.groups.*`.
8. **Tests.** Vitest: the catalogue test of R12-S1 and R12-S2 (codes, groups, keys in `en.json` and `ru.json` for every code in both languages, icons), the names and descriptions (R12-S3, R12-S4), icons (R12-S5 through the R21 tests), the entries (R12-S6), the picker's groups (R2-S30, R2-S31, R7-S17, R12-S7, R12-S9). Playwright (R13): a fixture under `frontend/e2e/fixtures/` with a registry holding all 19 types over mocked `/api/*`, as `itemDraft.spec.ts` does, in a spec titled `[web-content-items/R13-S<n>]`; a word-split is detected by comparing the line boxes of each word's `Range`. The production registry never gets a test entry (R13-S4).

### The 14 new icons

All `viewBox 0 0 20 20`, shared attributes; geometry as it goes into `icons.tsx` and the design-code table:

| Icon | Concept | Geometry |
|---|---|---|
| t-video | screen with an outlined play triangle (the `play` icon is a solid triangle alone) | rect x 3 y 5 w 14 h 10 rx 2 + `M8.75 7.75v4.5l3.75-2.25z` |
| t-link | external link: box open at the top right with an arrow out (not the chain of `link`) | `M8.5 4.5h-3A1.5 1.5 0 0 0 4 6v8.5A1.5 1.5 0 0 0 5.5 16H14a1.5 1.5 0 0 0 1.5-1.5v-3M12 4h4v4M16 4l-6 6` |
| t-embed | embed code brackets with a slash | `M7.5 6.5L4 10l3.5 3.5M12.5 6.5L16 10l-3.5 3.5M11 5l-2 10` |
| t-word-box | a sentence line with a gap above a tray holding two words | `M3.5 5.5h4M12.5 5.5h4M9 7.25h2M3.5 10.5v5.5h13v-5.5M6.5 13.5h2.5M11 13.5h2.5` |
| t-test | checklist: an empty box and a ticked row | rect x 3.5 y 4 w 4.5 h 4.5 rx 1 + `M10.5 6.25h6M3.5 13.5l2 2 3-4M10.5 13.75h6` |
| t-true-false | a tick and a cross, each with its statement line | `M3.5 6.5l2 2 3.5-4M11.5 6.5h5M4 12l4 4M8 12l-4 4M11.5 14h5` |
| t-numeric | number sign | `M8 3.5l-1 13M13.5 3.5l-1 13M4 7.5h12M3.5 12.5h12` |
| t-free-text | text area: frame with two long lines and a short one | rect x 3.5 y 3.5 w 13 h 13 rx 1.5 + `M6.5 7.5h7M6.5 10.5h7M6.5 13.5h3.5` |
| t-matching | two lines crossing between left and right stubs | `M3.5 6h4l5 8h4M3.5 14h4l5-8h4` |
| t-reorder | double vertical arrow beside bars of falling length | `M5 4v12M2.5 6.5L5 4l2.5 2.5M2.5 13.5L5 16l2.5-2.5M10.5 5h6M10.5 10h4.5M10.5 15h3` |
| t-sort | two columns, each with a header rule | rect x 3.5 y 3.5 w 5.5 h 13 rx 1 + rect x 11 y 3.5 w 5.5 h 13 rx 1 + `M3.5 7.5h5.5M11 7.5h5.5` |
| t-label-pictures | two small pictures, each with its label line under it (not the single framed picture of `t-image`) | rect x 3 y 4 w 6 h 6 rx 1 + rect x 11 y 4 w 6 h 6 rx 1 + `M3.5 13.5h5M11.5 13.5h5` |
| t-voice-recording | microphone | rect x 7.5 y 3 w 5 h 9 rx 2.5 + `M5 9.5a5 5 0 0 0 10 0M10 14.5V17` |
| t-photo-answer | camera | rect x 3 y 6 w 14 h 9.5 rx 1.5 + circle cx 10 cy 10.75 r 2.5 + `M7.5 6l1-2h3l1 2` |

## Risks / Trade-offs

- **Fit is font-dependent.** "Number" already broke as "Numbe/r" on macOS; «Изображение» fit by half a pixel and fails on wider fonts (Verdana-like 90.8 px). R13 measures in the browser, over all 19 names and both languages; the margin is 2 CSS px. Windows and Linux fonts and browser text size are not covered by the shots: live check L5. The widths in this document were measured on macOS with 13 px `system-ui`; the 2 px margin of R13-S1 is checked by the test in each Playwright project on its own machine (the fonts of the CI image), and a name that fails there is shortened as D3.
- **`t-word-box`** is the busiest icon (three marks in 14 units); at 20 px it reads as a tray with text, not unmistakably. Looked at in shot S1 and in the live check.
- **Test churn.** The panel keeps its outer list named "Item type" (D13), so the lookups stay; a test that counts that list's `listitem`s or reads its direct children is the one at risk (read first, named in the slice report).
- **Short names that share no word with the full name** (Test / Multiple choice, Text / Written answer, ru Пары / Соответствие, Текст / Письменный ответ, Группы / Сортировка по столбцам): a screen reader hears one name on the row and another on the editor head. The issue's table decides them; D7 keeps the row's name as it is. Also ru «Группы» may be read as student groups (planned #54) and "T / F" is read "T slash F". The engineer can revisit this at the gate.
- **A full picker is about 1300 px tall** once all 19 types are registered: the floating panel then scrolls inside (R2-S4 becomes reachable). Not a problem now (two entries); a note for the later type issues.
- **Hiding unregistered types** leaves most of the 19 rows untested in the real picker; the catalogue test and the fixture build carry them.

## Migration Plan

No Flyway migration, no new dependency, no new token, no backend change. 14 icons are added to the shared set. Rollback is a revert of the change.

## Existing tests this change edits

Each is named at the spec stage; an existing test file not listed here is named in the slice report and the PR before it is edited. No assertion is weakened (D11); a fresh `reviewer` checks the diff of these tests against their scenarios.

- `frontend/src/items/registry.test.tsx:119-162` (R7-S9): the Theory description strings ("Explanation or text to read."; «Объяснение или текст для чтения.»); the codes list at `:143` is unchanged.
- `frontend/src/pages/ItemEditor.test.tsx:324-336` (R7-S1, second run): the application's registry gives "Material" with "Theory" and "Gaps" with "Gap fill"; the entries' text lines change to the new Theory description.
- `frontend/src/ui/ItemPicker.test.tsx:156-162` (R2-S2) and `:461` (R2-S19): the group labels and the new Theory description; the PANEL height (R2-S4, R2-S21) is a value the test sets.
- `frontend/e2e/items.spec.ts:2564-2566` (R2-S2): the description "Explanation or text to read.".
- `frontend/src/ui/icons.test.tsx` (web-client R21-S1 to S3): the table copied by hand gains the 14 literal lists; assertions only added.
- The lookups of the list named "Item type" stay as they are (D13). A test that counts the outer list's `listitem`s or reads its direct children is read first and named in the slice report, since the entries now sit in nested lists.
- Must not change: the "Other" tests (R1-S4, R7-S3), `gapFill/entry.test.tsx` (the final stop stays, D2), `e2e/focusRing.spec.ts` beyond the lookup.

## Decisions to check

For the engineer, at the gate and in the PR block:

- **D3** the two shortened short names, with the measured widths: English "Number" 48.5 px against 48 px (breaks mid-word) becomes "Value" (33.2 px); Russian «Изображение» 87.5 px against 88 px (0.5 px spare, 90.8 px in a Verdana-like font) becomes «Картинка» (59 px). The other 17 short names measure at most 61.9 px in `ru` (Пропуски, against 88) and 42.6 px in `en` (Theory, against 48). Design-code "Labels are not shortened to fit" concerns labels cut mid-word; a shorter noun with the full name kept is the case the issue allows.
- **D1** the picker hides unregistered types (the alternative, 19 entries with 17 disabled, shows controls that do nothing and a wall of options).
- **D12** the placement of an entry that is in no catalogue group (test registries only) and **D13** the group markup.
- **Stale lines of `.agents/design/design-code.md`**, listed and not edited (outside E1): line 346 on `main`, 360 after the icon rows of this change (Builder, item type picker: "each entry is the type icon, the full name (600) and a muted `--text-small` line" and "the panel is a `<ul>` named 'Item type' of `li > button`") is stale; proposed wording: "the panel is the `<ul>` named 'Item type' that holds, per group of the catalogue that has a registered type, one `li` with a muted `--text-small` label and a nested `<ul>` of `li > button` named by it (`aria-labelledby`); a group with no registered type has no label"; line 418 on `main`, 432 after the icon rows (Deferred: "Item type names, including the 'verbs' objection to Pick and Type ...: #118, #120") is settled by #545; proposed wording: delete the item.
- **D16** group labels from the start, as the issue says: with two registered types each label stands over one entry (ru «Пропуски» over «Пропуски»), and `visual-criteria.md` 7 (no label above content that adds nothing) counts against it until more types are registered. Option B: a label only once a group holds 2 or more registered entries. Undo: that one condition in `ItemPicker.tsx`; R2-S30, R7-S17 and R12-S7 would change. **D15** the gap between groups is `--space-block`.
- **Short names that share no word with the full name** (Risks): a possible follow-up if the engineer wants the full name in the row's accessible name (D7).

## UI design

### Screens touched

- `/teacher/courses/:courseId/lessons/:lessonId` (teacher), wide (64rem and wider) and phone (below 64rem): the item type picker (popover and inline panel) gains group labels and the new descriptions; the outline rows show the catalogue's short names and icons; the editor head shows the catalogue's full name and icon.
- Unchanged: the editors, previews and student views (other changes), the rail, the tree drawer, every other screen.

### Layout (desktop and 360 px)

- Desktop: the popover is as today (`--picker-width`, right of "Add item", flips up, inner scroll beyond the viewport) with one group per registered catalogue group: a label line, then its entries. About 48 px taller with two groups (two label lines and the gap `--space-block`).
- 360 px: the inline panel is as today (`min(100%, --picker-width)`, no shadow); labels and descriptions wrap; the longest label, «Порядок и соответствие», is about 140 px against 288 px free at a 320 px panel.
- Rows: `icon (20) | short name (13 px, muted, in --type-label-width) | text`, unchanged; every short name fits on one line.

```text
Picker, 1280 and 360, two registered groups (en)
+--------------------------------------+
| Material                             |   muted --text-small, 600
| (T) Theory                           |   600, --text-base
|     Explanation or text to read.     |   muted --text-small
|                                      |   --space-block
| Gaps                                 |
| (G) Gap fill                         |
|     The student types the missing    |
|     words.                           |
| [banner on a failed create]          |
+--------------------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Idle: the groups of the registered types; focus on the first entry of the first group.
- Loading (a create runs): the pressed entry reads "Adding…", every entry is natively disabled, the panel stays open; the labels stay (R2-S31).
- Error: the danger banner at the bottom of the panel, under the last group, focus on the pressed entry (R2-S16).
- Empty: no state of its own; the picker always holds at least Theory.
- Success: the panel closes as today (R2-S14).
- Disabled: only the entries, while a create runs; a label is no control.

### Copy (i18n keys and text)

- New keys: `items.groups.material`, `.gaps`, `.questions`, `.orderMatch`, `.recorded`: "Material", "Gaps", "Questions", "Order and match", "Recorded answers"; «Материал», «Пропуски», «Вопросы», «Порядок и соответствие», «Ответ записью». `items.types.<camelCode>.short`, `.full`, `.description` for the 17 types other than Theory and Gap fill (D10).
- Changed strings: `items.types.theory.description` ("Explanation or text to read."; «Объяснение или текст для чтения.»). The other three existing strings keep their words.
- All 19 names, short names and descriptions: R12-S3 and R12-S4 of the delta. Neutral, sentence case, ё written, «» quotes, each description ending in a full stop.

### A11y (focus order, keyboard, aria-*)

- The panel is the list named "Item type"; each group is one item of it holding a label and a nested list named by that label (`aria-labelledby`); a label is plain text, not a heading, not focusable. A screen reader announces the outer list, then "Material, list, 1 item" on entering a group.
- Tab order is the DOM order across the groups, entry by entry; opening focuses the first entry of the first group; Escape closes and focuses "Add item"; Tab from the last entry and Shift+Tab from the first close the panel (R2-S8, R2-S9, R2-S20). No key handler on a `<button>` (C7); no arrow-key handling.
- Icons are `aria-hidden="true"` with `focusable="false"`; the entry's accessible name is the full name and the description, as today. A row's accessible name stays "short name, text" (D7).
- The focus ring of an entry stays inset (`calc(-1 * var(--border-width-strong))`).

### Components and tokens (reused or new)

- No new component; a `GroupLabel` is a few lines in `ItemPicker.tsx` and its CSS module. 14 icon components in `ui/icons.tsx` (shared `SvgIcon`).
- Tokens used, all existing: `--picker-width`, `--color-control-border`, `--shadow-overlay`, `--radius`, `--space-adjacent`, `--space-block`, `--space-inline`, `--text-small`, `--weight-strong`, `--color-text-muted`, `--control-height`, `--type-label-width`, `--icon-size`. New tokens: none (C5).

### Visual plan per screen and state

Scope: the picker (popover and inline panel) and the outline row's type column; the editor head only through its name and icon.

1. **Picker, popover from 64rem, two registered types (Material: Theory; Gaps: Gap fill), idle.** Hierarchy: primary the entry names (600, `--text-base`, `--color-text`); secondary the group labels (`--text-small`, `--weight-strong`, `--color-text-muted`); tertiary the descriptions (`--text-small`, 400, muted); icons muted at `--icon-size`. Tokens: all existing. Layout: panel unchanged; each group is a label and its list; the label's left padding is `--space-inline`, as an entry's; `--space-adjacent` between a label and its first entry, `--space-block` (20 px, D15) between groups, which exceeds the 8 px between two entries; no divider, no card in card. A group with no registered type is absent. Density: the panel grows by two label lines and the group gap (about 48 px); entries keep the minimum height `--control-height`.
2. **Picker, inline panel below 64rem (360 px).** Same markup and tokens, no shadow, `min(100%, --picker-width)` wide; labels and descriptions wrap between words (`overflow-wrap: anywhere` as the entries).
3. **Picker busy and error.** Unchanged: locked, the pressed entry reads "Adding…", the banner at the bottom; the labels stay. Both states are shot as crops C4 and C5, because R2-S31 changes them (the labels in them).
4. **Outline row (1280 and 360).** `icon (20) | short name (13 px muted, in --type-label-width) | text`; every short name on one line in both languages after D3; the text is primary, the type muted; selected row: accent icon, as today. The 14 new icons are muted like the five existing.
5. **Editor head.** The type icon (muted) and the full name as the heading when untitled (R1-S20); long full names such as «Пропуски со списком слов» or «Сортировка по столбцам» wrap in the title block, never truncate (R13-S5).
6. **Icon sheet.** The 19 type icons in one row at 20 px (muted on the surface), one stroke style, optical size equal, none touching the 20-unit edge.

Left out: no new screens; the editors, previews and student views of the new types are other changes.

### Live-check items

| # | Route / account | State | Why not a shot |
|---|---|---|---|
| L1 | `/teacher/courses/<id>/lessons/<id>`, teacher, ru, 360 px | open "Добавить элемент": group labels «Материал» and «Пропуски» and both descriptions without clipping | phone and locale are not shot |
| L2 | same, en, 360 px | outline rows of Theory and Gap fill: short names on one line | phone |
| L3 | same, ru, 1024 px and 1100 px (just above 64rem) | the popover with labels placed right of "Add item", flips up near the bottom | other widths |
| L4 | same, 1280 px, ru and en | rows of Theory and Gap fill in the type column: "Theory", "Gaps" / «Теория», «Пропуски» | other locale |
| L5 | a browser with a wider system font (Windows with Segoe UI, Linux with DejaVu Sans) | the type column of a row, and the picker | font-dependent fit, not reproducible by a shot |
| L6 | same page, zoom 200% | the picker: inner scroll, labels and descriptions wrap | not a shot |

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins.

- Icons (`design-code.md#Buttons, icons and tooltips/Icons`): "One set of inline SVG components in `src/ui/` (project rules C16; `PlusIcon` is the model). viewBox `0 0 20 20`, `fill="none"`, `stroke="currentColor"`, `stroke-width="1.75"`, round caps and joins, size `--icon-size` ... Decorative icons carry `aria-hidden="true"` and `focusable="false"`." "Meanings are fixed: `t-*` are item types ... Never emoji (C16)."
- No icon package (`project-rules.md` C16): "Icon sets are not added ... Icons are inline SVG components in `src/ui/` ... one set with one stroke style."
- Icon table change needs a spec change (`web-client` R21, `openspec/specs/web-client/spec.md`).
- Tokens only; a new value is a new role-named token listed in "UI design" (`project-rules.md` C3, C5: existing tokens are an engineer decision). This change adds none.
- Item type row (`design-code.md#Components/Builder`): "the type column is the type icon (`--icon-size`, muted) and the short type name (`--text-small`, muted, width `--type-label-width`, so the text of all rows lines up) ... The text wraps and is never clamped."
- Type labels (`design-code.md#Layout and screens`): "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping and fixed per-language widths (`--type-label-width` ...), not by truncating." Type sizes: "Never below `--text-small`" (`design-code.md#Type`).
- Picker (`design-code.md#Components/Builder`, Item type picker): "`--picker-width` wide, edge `--color-control-border`, `--shadow-overlay` when it floats; each entry is the type icon, the full name (600) and a muted `--text-small` line ... a disclosure ... the panel is a `<ul>` named 'Item type' of `li > button` (no menu or listbox role ...), the same markup in both placements. Opening focuses the first entry ... Escape closes it and focuses 'Add item'; Tab or Shift+Tab out of the panel ... close it ... Its focus ring is inset."
- Menu group label precedent (`design-code.md#Components/Menu`): "a group with a visible label (a muted `--text-small` line, not `aria-hidden`, naming the group through `aria-labelledby`)".
- States (`design-code.md#States`): "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute"; focus ring `--border-width-strong` `--color-focus-ring` `--focus-offset`, "picker items by `calc(-1 * var(--border-width-strong))`"; hover only under `@media (hover: hover)`.
- Space (`design-code.md#Space and shape`): spacing by role (`--space-adjacent` inside a thing, `--space-group` inside a group, `--space-block` between blocks of a group, which is the role of the gap between picker groups); "Shadow only on overlays ... The inline picker on phones is not an overlay and has no shadow." (`refactoring-ui.md` section 2: "Spacing between groups must exceed spacing within groups".)
- Colour: `--color-text-muted` passes 4.5:1 on surface, background, sunken, rail and accent-subtle (`design-code.md#Colour`).
- Copy (`design-code.md#Copy and languages`, `project-rules.md` C1, C2, C10, C11): neutral, sentence case, no all-caps; "Labels are not shortened to fit: a long Russian label wraps"; ru ё always; one family `--font-body` (C4).
- Cognitive load (`critique-rubric.md`): "up to 4 visible options at any decision point; 8 or more: overloaded"; "The wall of options: 10 or more choices with no hierarchy. Fix: group them".
- Visual criteria (`visual-criteria.md` 1, 3, 6, 7): one primary element per screen; text from the token scale; empty and long states keep the layout steady; no label above content that adds nothing.
- Accessibility (`checklist.md`, `accessibility.md`): native elements first, no key handlers on `<button>` (C7); decorative icons `aria-hidden`; target 24 px (C9, C18); label in name (WCAG 2.5.3); text zoom 200% and reflow at 360 px (phone Playwright assertions and the live check).
- Verification of fit (`index.md`, "Visual sources" note): only desktop is shot; phone and other locales are met by the phone Playwright projects, the code-gate check and the live check.

### Shot list

Desktop 1280x800, `en`, the real stack for S2, S3 and C0 to C3 (Theory and Gap fill are registered; the held and failed create of C4 and C5 by route interception, as `itemDraft.spec.ts` does) and a test-only fixture page for S1 (built by task 3.1 from the icon set, outside the production registry and the bundle).

Full screens (2 app screens and 1 fixture sheet):

1. S1 `type-icon-sheet`: the 19 type icons in one row at 20 px and a second row at 80 px on `--color-surface` (the fixture page; a sheet, not an app screen). Reason: one stroke style and distinct shapes (R12).
2. S2 `lesson-rows`: the lesson page, teacher, a part with Theory and Gap fill items, one selected: the rows with the type column. Reason: the rows after the catalogue (R13).
3. S3 `lesson-picker-open`: the same page with "Add item" open, the popover with its two group labels and entries. Reason: the picker's new look (R12, R2-S2).

Element crops (6):

4. C0 `picker-before`: the picker of `main`, two entries with no labels. Reason: the before shot; the look changes.
5. C1 `picker-en` and C2 `picker-ru`: the panel crop in each language (label hierarchy and spacing). Reason: the changed component, other locale.
6. C3 `row-types`: one row crop each of the Theory and Gap fill items seeded for S2 (the short names "Theory" and "Gaps"). Reason: the column fit.
7. C4 `picker-busy`: the panel crop with the create held: the pressed entry "Adding…", the entries disabled, the labels kept (R2-S31). Reason: a changed state.
8. C5 `picker-error`: the panel crop after a create answered 500: the banner under the last group, the labels kept (R2-S31). Reason: a changed state.
