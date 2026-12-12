# Lesson page: items in a part, add with a type picker, reorder, delete

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #118 to the main agent. The main agent decided each open question after the researchers gave their options, took the easiest option to undo, and marked a decision that touches the stop list as "stop-list decision". Source: `.agents/reports/ui-item-list/clarify.md`.

### Engineer's decisions (issue #118 and the start brief)

1. Everything in the issue body is in scope, including its "Design code (#171)" section: the capability `web-content-items` gets R1-R3 (R4-R6 exist from #114), at most 4 new requirements; an item's Up, Down and Delete sit in the item header next to "Item n of N" and the rows have no buttons; the badge "Students send it"; picking a type focuses the new item's first field; the picker is a popover on desktop and an inline panel on phones; the editor footer and the preview belong to #119; Delete opens a plain confirmation dialog (#137 adds the affected-student count); item type names are deferred.
2. From #117 (archived `openspec/changes/archive/2026-12-11-ui-parts/`): D7 left to #118 the reveal rule "up to three parts show their actions" (the part holding the selected item, the part with keyboard focus, the part of the last action; keyboard focus only; an empty part always shows its actions; scroll keeps the clicked row under the pointer). Read D7, D12, its design.md and issue #386; take from #386 only what #118 needs.
3. Item editors do not exist yet (#119 theory, #120 gap fill). Decide and log what "add an item" creates and shows (which types the picker offers, what the selected item's pane shows) from the backend specs of #111/#112 and the design code "Builder" section. Use `Content` (#114) only if item text must be shown.
4. Standing UI rules: neutral copy tone in `en` and `ru`; buttons never touch fields, cards or each other; controls sit exactly where the design code says; every frontend-researcher brief demands its role sources in full, ui-ux-pro-max queries and a "Sources used" list; the final screenshot set covers every state in "UI design"; a reviewer's fix is quoted verbatim in decisions and briefs; focus and keyboard rules are walked per case, never bundled.
5. Lessons of #117 and #114: (a) `tasks.md` names every existing test file the change breaks or extends (auto mode denies edits to unnamed test files); (b) every element whose position or spacing depends on context (the editor-head actions, the picker, the selected row, the part-head action lines) gets a closed list of allowed states with one scenario each, and one shot or crop per state with realistic content (long titles, Russian, descenders, Ё/Й).
6. Follow-up issues may be created and must be logged.

### Decisions delegated to the main agent (unattended run)

Each is "decided by the main agent on the engineer's delegation (unattended run)", the easiest to undo. Reasons and undo follow each one.

- D-a Picker offers only "Theory"; "add" creates `{type: "theory", payload: {text: <placeholder>}}`. Options: A theory only, B many types with placeholders, C a disabled picker (researcher-1). Reason: no type accepts an empty payload, theory is the only safe create, #120 adds gap-fill. Undo: add entries.
- D-b #118 adds the editor pane (desktop third pane, phones the outline and editor two views) with the editor head only (icon, title, "Item n of N in Part", Up, Down, Delete); fields, footer, preview and autosave are #119's. Reason: the design code says "two panes until #118 adds the editor"; no fields exist.
- D-c The badge "Students send it" stays in #386 (the API has no homework or answerable data); the item count in the part head is in. **Stop-list decision** (it narrows engineer decision 1, which lists the badge). Undo: build the badge when the data exists (#386 point 4).
- D-d Until an editor exists, picking a type focuses the new item's title heading in the editor (`tabindex="-1"`); #119 moves it to the first field. Reason: no field exists. Undo: #119.
- Autosave and its failure state (design code "Open, decided in #118") are deferred to #119: there are no fields here.

Questions of frontend-researcher-1, each decided by the main agent on the engineer's delegation (unattended run):

- Q1 The picker is a disclosure: the trigger "Add item" has `aria-expanded` and `aria-controls`, the panel is a list of native buttons, the same markup as popover and inline panel. Opening focuses the first entry; Escape closes and returns focus to "Add item"; Tab out or an outside click closes. Not an APG menu or listbox. The departure from the APG disclosure ("no focus move on open") is accepted and logged. Taken as recommended.
- Q2 The selected item is in `?item=<id>` (push on phones so Back works, replace on desktop); the lesson page's `navigate` keeps the search string. Taken.
- Q3 Before editors, the editor body is the read-only `Content` of the theory text in a sunken box, `lang` = the course language, with no "How students see it" heading (#119's). Taken.
- Q4 The placeholder text follows the UI language: en "Theory text goes here.", ru «Здесь будет текст теории.». It is stored content that students see until #119 lets the teacher edit it, so it goes into the PR block "Decisions to check". Taken.
- Q5 **Researcher recommendation rejected.** The researcher proposed a phone title bar whose h1 is the item title. The main agent rejected it and follows `design-code.md#Components/Builder` literally: on phones the editor head's title line (icon, item title heading with `tabindex="-1"`, "Delete" at its right) and "Up" and "Down" on the line below; the title bar has the back button to the outline. Reason: engineer decision 4, "controls exactly where the design code says"; the design code wins on a conflict.
- Q6 Tab order equals visual order: Up, Down, Delete on desktop; Delete, Up, Down on phones; Up and Down are disabled at the ends (decided by the sources). Taken.
- Q7 **Researcher recommendation rejected.** The researcher proposed a two-line clamp on the row text. The main agent rejected it: `design-code.md#Copy and languages` says "text wraps and is never truncated" and the row shows "the first line" of the item text, so the row shows the first non-blank line, wrapping, with no clamp. An unknown type has an empty icon slot and the name "Other" («Другое»). Reason: the design code wins on a conflict.
- Q8 Success of add, move and delete goes to a visually hidden `LiveStatus`; failures are visible alerts at their source (picker, part, under the editor head, delete dialog). Taken.
- Q9 The editor pane is sticky at 100vh like the tree pane; the outline scrolls with the document; scroll compensation uses the window scroll. Taken.
- Q10 "Actions" means all four buttons including Delete; a part whose items are loading or failed shows its actions; an empty part's count reads "0 items"; the selected-part source applies from 64rem only. Taken.
- Q11 On desktop, choosing a row keeps focus on the row; on phones focus goes to the editor title. Taken.
- Q12 The Russian word for an item is «элемент» (элемент, элемента, элементов). Taken.
- Q13 (reversed by the critic round 1, Q3 below) One new token `--editor-title-min: 20rem`. Replaced: no token, the minimum is `min-inline-size: calc(var(--reading-width) / 2)`.
- Q14 A create failure, 409 `ITEM_LIMIT_REACHED` included, keeps the picker open with a `role="alert"` banner and returns focus to the pressed entry. Taken.
- Other: all parts' items load in parallel at page load; "Add item" appears once a part's items have loaded; deleting the selected item clears `?item` (no auto-select; the desktop editor shows its empty prompt, phones return to the outline); the items logic and UI components are extracted from `LessonPage.tsx`.
- The en text of `errors.generic` ("Something went wrong. Please try again.") is outside this change and is not filed (polite, not informal).

### Critic round 1 (frontend-spec-critic-1: 22 findings, Q1 to Q5), decided by the main agent on the engineer's delegation (unattended run)

- Q1 / F15 Keyboard tab distance to "Up", "Down" and "Delete": option (a), quoted: "accept, file a follow-up (skip target or roving tab stop in #119)" plus "a live-check item". The follow-up is issue #490; the live check has the item.
- Q2 / F3 PK3 (a panel taller than the viewport) with one entry: option (a), quoted: "unit test of `placePicker` only and the shot list names it unreachable, like PK4". R2-S4 is a unit-test scenario.
- Q3 / F1 The title minimum: option (b), quoted: "no token: `min-inline-size: calc(var(--reading-width) / 2)`". It reverses the earlier decision Q13 (one new token `--editor-title-min`); no token is added, so `tokens.test.ts`, web-client R24-S1 and the design-code token table are not touched. The minimum applies from 64rem only, never to the phone head (F19).
- Q4 / F16 The phone crops (360x800), the 1024x800 crop and the `setViewportSize` use: option (a), quoted: "keep, recorded as the main agent's decision in design.md and the PR block". They are the main agent's decision, not engineer decision 5(b).
- Q5 / F11 **Stop-list decision.** The outline scrolls with the document and the editor pane is sticky: option (a), quoted: "the outline scrolls with the document, window compensation (as drafted), and `design-code.md` is updated by task 12.1". It departs from `design-code.md#Components/Builder` ("each scrolling alone"); task 12.1 changes those lines.
- F22(b) The delete dialog cannot tell untitled items apart; critic fix quoted: "consider the position line in the body". Decided: the body shows the position line first, reusing `items.editor.position`, as its own paragraph, then "The item is deleted. This cannot be undone."; no new i18n key; the title stays "Delete “{{title}}”?". R3-S14 and design.md are updated.
- Confirmed as decisions of the main agent (choices spec-writer-2 made from the findings' wording): F2 (part A, the last action, is set when a part's rename or delete dialog opens and when its Up or Down is pressed); F6 (the panel follows its button on scroll and resize; a busy picker is locked against Escape, an outside press and a second press of "Add item"; the banner clears when the panel closes; the panel closes when the window crosses 64rem; an outside press on a row also selects that row); F7 (compensation limited at the document ends, R9-S38); F9 (phones: an unresolved id while a part has failed shows the editor view with the back button and the existing prompt text, no new copy); F21 (the back button pops one history entry; a deep link or a delete replaces the entry); F22(a) (a selected row keeps its fill when pressed; a hovered, focused row shows the ring on the sunken fill).
- Every fix-in-spec finding (F2, F4 to F10, F12 to F14, F17 to F22) is fixed in the artifacts as the finding says. Spec choices taken from a finding's wording are in the spec-writer-2 report.

### Critic round 2 (frontend-spec-critic-2: 14 findings F23 to F36, Q6 to Q8), decided by the main agent on the engineer's delegation (unattended run)

- Q6 / F27 The row text preview: option (a), quoted: "keep the unclamped wrapped first line (the design-code reading; undo is one CSS line)", plus "a live-check number (the height of a 300-character paragraph row)" as a live-check item (design.md live-check 7; the number goes to the PR block for the engineer).
- Q7 / F28 The editor head width at wide panes: option (a), quoted: "cap the head and the body together at `--reading-width`". The head and the body share one column; R3-S27, the closed list state EH6, R1-S19, R3-S1 and R3-S2 (the column's width), the shot `editor-head-wide.png` and live-check 3 follow.
- Q8 / F29 The row spacing against the focus ring: option (b), quoted: "rows `--space-inline` (8px) apart so the ring clears the neighbour by 4px". R1-S12, the row spacing in design.md and the shot `item-row-focus.png` follow.
- F36 (issue) The placeholder follows the UI language but is shown with `lang` = the course's instruction language: no spec change; it is logged in the PR block "Decisions to check", and design.md Risks names the `lang` mismatch.
- Fix-in-spec findings fixed as each finding says, the first alternative where it names several: F23 (the tree and rail SHALL sentences restored in the MODIFIED R9 text, other wording trimmed to stay under 500 characters); F24 (the closers are locked while a create runs: Tab, the anchor scrolling out and the window crossing 64rem join Escape, an outside press and a second press; R2-S23, R2-S6, R2-S25); F25 (the in-flight guard covers every item request of any part, create included, and excludes the part-action guard; a row press may still select and the new item wins when the create succeeds; R2-S26, R3-S10, R3-S26); F26 (the page marks the history entries it pushes, back pops only an entry that carries the marker; R1-S25, R1-S26, R1-S36); F30 (an unknown type shows the head alone, no box drawn; R1-S4, EP2o, shot `editor-other.png`); F31 (skip rules in tasks.md "Test files", `itemsPhone.spec.ts` is new, live-check 8); F32 (R9-S31 loses its Enter and Space runs, which stay in R9-S30); F33 (task 12.1 rewrites the design-code focus line and the departures list names it); F34 (R10 of #117, the `refactoring-ui.md` headings); F35 (the Russian width probe runs at the start of slice 4.2 and its numbers go into design.md Risks and R3-S2).
- Choices made while writing from a finding's wording, confirmed as decided by the main agent on the engineer's delegation (unattended run): an unknown-type item draws no body box (F30 names no option); a row chosen while a create runs yields to the new item when the create succeeds (F25 asks to state the winner); the two guards exclude each other (F25 asks to state the relation). Each is easy to undo.

### Critic round 3 (frontend-spec-critic-3: F37, F38), decided by the main agent on the engineer's delegation (unattended run)

- F37 Phones during a create: the critic's first option, quoted: "the row press is ignored while a create runs (simplest)" (R2-S26).

### Derived while writing the spec

These came up while writing the scenarios. Each is confirmed as a decision by the main agent on the engineer's delegation (unattended run).

- Q-1 PK4 (the picker clamped to the right viewport edge) cannot be reached in a browser from 64rem (the anchor's right edge plus `--picker-width` stays far inside the viewport), so its scenario is proven by a unit test of the pure placement function, with PK1 to PK3.
- Q-2 On phones the title bar keeps the lesson `h1` and the course parent line; in the editor view its back button leads to the outline and is named "Back: {lesson title}".
- Q-3 On phones the head is: line 1 icon, title and "Delete" at the right; the position line under the title; "Up" and "Down" on the line below.
- Q-4 After "Try again" brings back a part's items, focus goes to that part's "Add item" when it was on "Try again".
- Q-5 A 404 on creating an item shows the generic picker banner like any other failure.
- Q-6 Phone states (outline, editor view, picker panel, editor head) get crops at 360x800 in the shot list; this is the main agent's decision (Q4 above), not engineer decision 5(b).
- Q-7 The same PR updates `.agents/design/design-code.md` (the picker's roles and keyboard, the editor head on phones, the three-pane decisions), as #117 did in its D15.

### Code phase, decided by the main agent on the engineer's delegation (unattended run)

- C-1 R1-S10 (pressed row): a release on the row chooses it (R1-S15), so "returns to the hover fill on release" holds for a release off the row; the scenario says so and its test releases off the row (frontend-implementer-4). Options: (a) clarify the scenario; (b) keep the pressed-to-hover step before the choice takes effect. Chosen (a), the easiest to undo (one line).
- C-2 Failure text of create, move and delete (code-gate-reviewer-1 F3, visual-reviewer-1 F5): every non-404 failure shows `errors.generic` ("Something went wrong. Please try again."), so the delete dialog no longer shows the server message per error code; the scenarios quote the real text. Options: (a) `errors.generic` everywhere; (b) map error codes in all three. Chosen (a), the easiest to undo.
- C-3 R3 heading restored (code-gate-reviewer-1 F2): an editing slip of ab84ef15, no change of meaning.

### Final review (owner's review, PR #414, `.agents/reports/ui-item-list/final-review-1.md`), decided by the main agent on the engineer's delegation (unattended run)

- FR-1 (point 1, part buttons vanish on a mouse click): at 64rem and wider, a part head whose buttons are shown because of keyboard focus inside the part keeps them while the pointer presses one of them; the press activates the button (e.g. "Rename" opens its dialog). Holds in browsers where a clicked button takes no focus (Safari). Behaviour only, no mechanism prescribed. web-content-structure/R9-S40.
- FR-2 (point 2, any 404 read as "the item is gone"): when a move or a delete of an item answers 404, the row is removed and the part's items reload as before; when that items reload answers 404, or when an item create answers 404, the parts list is reloaded as the part flows do: a part that is gone leaves the outline, and a lesson that is gone shows the existing "gone" state. No never-succeeding "Try again" stays. Supersedes Q-5. R2 text (its closing sentence "Each placement and state is a scenario." dropped to keep it under 500 characters), R2-S16 (its 404 run moves out), R2-S27, R3-S28. Confirmed by the main agent (bug-hunt round): "as the part flows do" includes their gone message "This part no longer exists. The list has been updated." and their focus rule (the next part's head, else the previous part's, else "Add part", web-content-structure/R11-S11).
- FR-3 (point 3, focus lost on phones): on phones, tapping an item row moves focus to the item heading of the editor view also when an "Add item" panel was open in that part, or when a failed-move alert was showing. R1-S37.
- FR-4 (point 4, a 404 on move clears the wrong selection): at 64rem and wider, when a move answers 404 and the teacher has meanwhile selected another item, that selection and the focus stay where they are; only the gone row is removed. The selection is cleared and focus moves to the neighbour only if the gone item is still the selected one when the answer arrives. R3-S29.
- FR-5 (point 5, adding an item hides the stale-list notice): the stale-list notice (shown when the reload after a successful move failed) and its "Try again" stay when an item is then created in that part; the new row is added under the notice. R2-S28.

### Bug hunt (`.agents/reports/bug-hunt/ui-item-list-1.md`, PR #414), decided by the main agent on the engineer's delegation (unattended run)

B3 and B5 become follow-up issues and have no spec lines here.

- FR-6 (B1, a pointer press on a keyboard-revealed head lost at the top of the page): at 64rem and wider, a pointer press on a head button shown only by keyboard focus activates that button also when another part's head is shown as the last action and the page is at the top (not scrolled): the pressed button does not move away before the click lands. Behaviour only, no mechanism. web-content-structure/R9-S41.
- FR-7 (B2, items 404 outside move and delete): every items request of a part that answers 404 reloads the parts list, not only the reload after a move or delete: the first load of a part's items, and "Try again" on the items alert. A gone part leaves the outline with the message of R3-S28; a gone lesson shows the not-found state. No "Try again" that can never succeed stays. R1-S38.
- FR-8 (B4, phone focus to `<body>` after a move 404): on phones, when a move of an item answers 404 after the teacher went back to the outline (browser Back) while the request ran, the row is removed and focus goes to the next row, else the previous row, else that part's "Add item" (the rule of R3-S23), never to the body. R3-S30.
- FR-9 (B6, `?item` of a gone part kept): when a part leaves the outline because an item create or an items request answered 404 (R2-S27, R3-S28), `?item` naming an item of that part is dropped and the editor pane shows the prompt of R1-S18, as when the part is found gone by a part action. R1-S39.
- FR-10 (spec-writer-7 open point on R3-S29): when a move answers 404 after another item was selected, the alert of R3-S13 "This item no longer exists. The list has been updated." still shows. R3-S29.

## Research

- **researcher: backend contract and #117/#386 scope (researcher-1).** `GET/POST/PATCH position/DELETE` under `/api/teacher/courses/{c}/lessons/{l}/parts/{p}/items`: the list is an array sorted by position, no paging; `POST {type, payload, title?}` gives 201 and appends last; 400 `VALIDATION_FAILED` with `errors[{field, code}]`; 409 `ITEM_LIMIT_REACHED` at the 51st item; 404 for a wrong id; `PATCH .../{id}/position` is clamped to 1..count and returns only the moved item (the list is requested again); `DELETE` gives 204 and later items shift. An item is `{id, type, title|null, payload, position, version, createdAt, updatedAt}`. There are 18 types and no type-list endpoint; no type accepts an empty payload, `theory {text}` (non-blank, at most 20000) is the simplest. "Students send it" is not stored (code-only `answerable()`), so the badge has no data (#386 point 4). #117 D7 left the reveal rule, the keyboard-focus trigger, the mouse-down rule and the scroll compensation to #118; #386 points 2, 5 and 6 stay out and point 4's count is computable. Options for "add": A theory only (taken), B many types with placeholders, C a disabled picker.
- **researcher: frontend code map and tests inventory (researcher-2).** `LessonPage.tsx` (788 lines) with `ui/PartOutline.tsx` (actions always visible, no reveal logic), `ui/LessonTree.tsx`, `pages/useLessonTree.ts`; no item rows, no editor pane, no item API client; the focus and move bookkeeping of parts is the model for items. Reusable: `DeleteDialog` through a `DeleteItemDialog`, `ui/Menu.tsx` (the only popover, no inline panel), `StatusBadge`, `Button`. Tests that break or must be extended are listed in `tasks.md`; the main risks are `parts.empty` asserted in seven places, exact-URL mocks answering 500 or 404 for the new per-part GETs, and item headings that must not be `h2` in the part list.
- **frontend-researcher-1 (UI).** Items fit the lesson page as rows under each part head, a third editor pane from 64rem and a two-view outline and editor on phones; the picker is a disclosure with a list of native buttons; the selected item belongs in `?item=`; the reveal rule is state from three sources with hidden actions not rendered. One new token, `--editor-title-min` (dropped by the critic round 1, Q3). The visual plan, closed lists, copy, live-check items, shot list and "Design rules in play" are in `design.md` "UI design". Source: `.agents/reports/ui-item-list/frontend-researcher-1.md`.

## Why

Issue #118 gives the teacher the contents of a part: see its items, add one with the type picker, move it up and down and delete it. #117 built the parts, so every part is empty today and the lesson page shows no way to put anything in a part.

## What Changes

- Each part loads its items and shows them as rows under the part head, with the item count beside the part name and loading, failed and empty states per part.
- "Add item" opens the type picker (a popover on desktop, an inline panel on phones). It offers only "Theory" and creates a theory item with a placeholder text.
- The selected item is kept in `?item=<id>`. From 64rem a third pane, the editor, shows the item's head (icon, title, "Item n of N in Part", "Up", "Down", "Delete") and its text read-only; on phones the outline and the editor are two views.
- "Delete" opens a plain confirmation dialog.
- The part head's actions follow the reveal rule of the design code (up to three parts show their action lines) in place of "every part shows them" (the modified R9).
- New strings in `en` and `ru`, including `errors.ITEM_LIMIT_REACHED`.
- `.agents/design/design-code.md` is updated (Q-7).

## Capabilities

### New Capabilities

- `web-content-items` R1 (items in a part, selection and the editor pane), R2 (add an item with the type picker), R3 (move and delete an item from the editor head).

### Modified Capabilities

- `web-content-structure` R9 (the lesson page): the reveal rule replaces "every part head shows its actions"; R9-S2 and R9-S15 change, the other scenarios keep their text, and R9-S16 to R9-S39 are new.

## Impact

Frontend only: an items API client, an items hook and UI components (rows, picker, editor pane and head, delete dialog), changes to the lesson page, the part outline and the title bar, `en` and `ru` bundles and tests. No backend, API, migration or dependency change.

## Out of scope

- Item editors, fields, the editor footer, "How students see it" and autosave (#119, #120).
- Item type names beyond "Theory" and "Other" (deferred).
- The badge "Students send it" (#386 point 4) and #386 points 2 (current-part bar), 5 (lesson Rename, Preview, tree Add lesson) and 6 (lesson-row muted state).
- The affected-student count in the delete dialog (#137).
- A skip target or a roving tab stop for the item rows (follow-up issue #490, with #119).
- Drag and drop, item counts in the tree rows, a get-one-item endpoint, student pages (#135).
