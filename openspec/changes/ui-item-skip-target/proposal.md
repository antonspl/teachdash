# Skip links from the item rows to the editor head

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #490 to the main agent. Marks: **E** is the engineer's decision (from the issue body: Decisions); **M** is "decided by the main agent on the engineer's delegation (unattended run)"; "stop-list decision" marks a decision that touches the stop list. Source: `.agents/reports/ui-item-skip-target/clarify.md`; the frontend-researcher's options and design questions are in `.agents/reports/ui-item-skip-target/frontend-researcher-1.md`.

### Engineer's decisions (issue #490)

- **E1** A skip target is chosen; a roving tab stop for the rows is not built. The first item editor (#119) does not change the choice.
- **E2** Strings are added in `en` and `ru`.

### Decisions by the main agent on the engineer's delegation (unattended run)

- **M1** Two links, not one: one before the part list (the first tab stop of the outline, before every part's rows) and one right after the selected row, inside that row's list item. This widens the issue's Scope, which names one link. Reason: a row press at 64rem keeps focus on the row (R1-S15), so the first link alone does not shorten the select-then-Tab path that the issue's live check repeats. Undo: drop the second link (R14-S3, the second-link parts of S4, S5 and S7).
- **M2** Each link is visually hidden until it has focus, then shown as an overlay (absolute, no layout shift). No new token.
- **M3** A new `frontend/src/ui/SkipLink.tsx` (an anchor with `href="#<id>"`, `preventDefault`, focuses the target, no URL change). The global skip link of `AppFrame` is not touched.
- **M4** The target is the editor head's title `h2` (already `tabindex="-1"`), which gets an exported id; the link focuses the element with that exported id (the head `h2`, `tabindex="-1"`). Activating a link changes no selection, opens no "Discard changes?" dialog and changes no URL.
- **M5** The links show only from 64rem while the editor view is an item (the gone state included): not while it loads, with no item selected (the prompt), when the item is not found, or below 64rem (on phones the editor is its own view and focus already goes to its title).
- **M6** The i18n key `items.editor.skip`: en "Go to the item editor", ru «Перейти к редактору элемента».
- **M7** If a link unmounts while it has focus (the item is deleted in another tab, the part is found gone, the window crosses 64rem), focus may fall to `<body>`. Accepted, listed in the live check, not specified as a fallback. Undo: add a fallback (the first row of the former selection's part).
- **M8** (stop-list decision: the issue lists only ADDED R14) MODIFIED R1 with a change to R1-S27 only: its AND clause on the tab order names the links when an item is selected. Undo: reword R14 around R1-S27 and restore the scenario from `main`. `.agents/design/design-code.md` is NOT edited: its Builder editor text (the "tab order follows ..." sentence) is stale after this change, and the PR lists it for the engineer with proposed wording (list-only, as in #119 M38).
- **M9** The existing e2e tab-order tests (`frontend/e2e/items.spec.ts` R9-S33 near line 1101 and the editor head order test near line 503) gain the new stop in the code phase (the test change adds a stop and weakens nothing); a test-diff `reviewer` checks it.
- **M10** (stop-list decision, decided by the main agent on the engineer's delegation, by analogy with M8; the issue lists only ADDED R14) MODIFIED `web-content-structure` R9 with a change to R9-S33 only (id kept): its THEN tab order passes the second skip link "Go to the item editor" right after the selected row of the second part (web-content-items/R14), since the scenario's test opens with an item selected. Every other R9 scenario is as on `main`. Undo: restore R9-S33 from `main` and reword R14.
- **M11** (run decision, reviewer-1 F1) Spec wording fixes in `web-content-items`: the R14-S3 THEN could not hold together with "no other element moving" (now: top at or below the row button's bottom, within the list item's inline extent, above the bottom edge of what follows); R14-S5 named a head close control that does not exist from 64rem (now the gone state's "Close item"); the R1-S27 clause said "no item selected" against a test that opens `?item=i2` (R14-S1 and design.md checked). No scenario checks less. Undo: restore the 04d8a3fd wording.
- **M12** Existing tests edited only by adding the new stop, checked by a fresh test-diff reviewer (reviewer-1, no weakening): `e2e/items.spec.ts` [web-content-structure/R9-S33], `e2e/russianFit.spec.ts` [web-content-items/R1-S27] (second test) and `src/pages/PartDialogs.test.tsx` [web-content-structure/R9-S2] (the sibling check moves one level up to the new anchor wrapper). The editor head order test near line 503 needed no edit.
- **M13** The first link's wrapper is in `ui/PartOutline.tsx` (`before` slot of `PartList`), not in `LessonPage`: a conditional wrapper in LessonPage remounted all rows and broke the R1-S15 tests.
- **M14** Code-phase review fixes (run decisions): code-gate-reviewer-1 F4 resolved by rewording decision 2, M4 and task 2.1 to the id-based focus (code unchanged); F5 fixed in the PR instead of an issue; visual-reviewer-1 F2 accepted in Risks; F3 crops recorded as 1x per zshots.md. Undo: restore the earlier wording.

## Research

Agreed angle and its conclusion (`.agents/reports/ui-item-skip-target/clarify.md`):

- **frontend-researcher-1: the lesson page outline and editor head.** There is one skip link in the application (`AppFrame`), hidden by a transform that works only at the viewport top, so it cannot be reused in the outline; the outline is one `PartList`, so one link before it precedes every part's rows; the editor head `h2` is a focus target (`tabindex="-1"`, the `editorHeading` ref) and needs only an id; the head exists only for `editorView.kind === 'item'`; activating a link only calls `focus()`, so the unsaved-changes guard is not reached. Gap found: a link before the list does not shorten the select-then-Tab path (M1). The visual plan, shot list, live-check items and "Design rules in play" are in design.md "UI design".

## Why

#118 lists the items as rows, one tab stop each, and tab distance was accepted there with this follow-up: a keyboard user who selects a row of a part with up to 50 items must tab past every remaining row of the part, and every later part, to reach "Up", "Down" and "Delete" in the editor head. A skip target lets the keyboard user jump to the editor head from the start of the outline and from the selected row.

## What Changes

- A skip link "Go to the item editor" before the part list and a second one right after the selected row, each visible only while focused, from 64rem while an item is selected.
- Activating a link focuses the editor head's title heading; selection, address and unsaved text are unchanged and no dialog opens.
- A new shared `SkipLink` component, an id on the editor head's title, the i18n key `items.editor.skip` in `en` and `ru`.
- The two existing e2e tab-order tests gain the new stop (M9); R9-S33 of `web-content-structure` is reworded to match (M10).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-structure`: MODIFIED R9 (only R9-S33's THEN changes, M10).
- `web-content-items`: ADDED R14 (skip links from the item rows to the editor head). MODIFIED R1 (only the AND clause of R1-S27, the tab order, changes; the other R1 scenarios are as on `main`, M8).

## Impact

Frontend only: `frontend/src/ui/SkipLink.tsx` and its CSS module, `ui/EditorPane.tsx` (an id on the head's title), `ui/ItemRows.tsx` (a slot after the selected row), `pages/LessonPage.tsx` (the two call sites), the `en` and `ru` bundles, unit and Playwright tests. No backend, API, migration, dependency or token change. `web-content-items` and `web-content-structure` are already in `FRONTEND_CAPABILITIES`.

## Out of scope

- A roving tab stop for the rows (E1) and any change to how rows are focused or selected.
- The global skip link of `AppFrame`: it is not touched, and sharing one component between it and `SkipLink` is not planned (no issue; not needed now).
- Edits to `.agents/design/design-code.md` (M8: listed in the PR for the engineer).
- A focus fallback when a focused link unmounts (M7).
- The phone editor view (no link there) and the editors of other item types.
