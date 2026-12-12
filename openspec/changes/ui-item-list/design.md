# Design

## Context

The items API is complete (`openspec/specs/items` R1-R7): `GET`, `POST`, `PATCH .../position` and `DELETE` under `/api/teacher/courses/{c}/lessons/{l}/parts/{p}/items`. The frontend has no items client, no item rows, no editor pane and no picker. #117 built the lesson page (`pages/LessonPage.tsx`, 788 lines), the part outline (`ui/PartOutline.tsx`, every part head shows its actions) and the lesson tree. The decisions D-a to D-d, Q1 to Q14 and the engineer's decisions 1 to 6 are in the proposal's Clarifications; the derived points Q-1 to Q-7 are confirmed there as decisions of the main agent on the engineer's delegation; the critic round 1 decisions (Q1 to Q5 of the critic) are logged there too.

## Goals / Non-Goals

- Goals: item rows and counts in each part, the "Add item" type picker (Theory only), the selection in `?item=`, the editor pane (head and read-only text) from 64rem and the two phone views, "Up", "Down" and "Delete" in the editor head with the plain delete dialog, the reveal rule of the part heads, strings in `en` and `ru`.
- Non-goals: item editors, fields, the footer, "How students see it", autosave (#119, #120); item type names beyond "Theory" and "Other"; the badge "Students send it" (#386 point 4); #386 points 2, 5, 6; the affected-student count in the delete dialog (#137); drag and drop; counts in the tree rows; student pages.

## Decisions

1. **Data (Other, D-a).** `api/items.ts` next to `api/parts.ts`: `listItems`, `createItem`, `moveItem`, `deleteItem`; ids stay strings; an item is `{id, type, title, payload, position, version, createdAt, updatedAt}` and `payload` stays untyped until #119. A new hook `pages/useItems.ts` (extracted from the lesson page, the 788-line file does not grow) loads one `GET` per part in parallel once the parts are known, and holds per part `loading`, `failed` or the items, plus the action lock. "Add item" is rendered only once that part's items have loaded, so positions and counts are known. A part created after the page load (R11 of #117) is "loaded, empty" at once, without an items request (it has no items); a renamed or moved part keeps its items state, rows and selection (the position line takes the new name); when the part holding the selected item is deleted, the id is found in no part and is dropped by replacing the entry once every remaining part has answered (decision 3).
2. **Request model (as D14 of #117).** A create places the 201 item by its `position` (last) without a reload. After a move the part's list is requested again with the rows staying on screen (the response holds only the moved item); the move target is the item's index in the shown list plus or minus one, never the stored `position`. After a delete the item is removed locally at once and the list is requested again. A failed reload keeps the rows and shows an alert with "Try again" above them. An in-flight ref ignores every item action and "Add item" while a move runs; "Up", "Down" and "Delete" are ignored (not disabled) while the reload after a move or a delete runs. A 401 anywhere goes through the session-ended flow; a late answer is dropped when a newer request of the same part started.
3. **Selection (Q2).** `?item=<id>` is the only selection state. Choosing a row at 64rem and wider replaces the history entry, on phones it pushes one so the browser's Back leaves the editor view. The lesson page's own `navigate(location.pathname, {replace, state})` calls keep the search string. An id found in no part is dropped by replacing the entry, but only once every part's items have answered; while any part is loading or failed the id is kept (it may belong to that part). On phones the back button goes back one history entry (the entry the tap added; the history length does not grow), or, when the editor view was opened by a deep link, replaces the entry with the outline address; after a delete the editor entry is replaced by the outline address, so the browser's Back never reopens an item that is gone. A query-only change by the page's own controls is not a view change, so the app frame moves no focus (`design-code.md#Accessibility`); the page sets the focus targets itself.
4. **Editor pane (D-b, D-d, Q3, Q9).** From 64rem the builder is three panes: tree, outline (`--outline-width`, the token returns), editor (the rest, surface, divider on its left edge, `position: sticky; top: 0; height: 100vh; overflow-y: auto` like the tree pane). Below 64rem the outline and the editor are two views chosen by `?item`, and the editor pane has the states EP1 prompt, EP2 head and body, EP3 "Loading…" (only while `?item` is set, its id is found in no part yet and some part is loading), EP3b the item shown at once when the id is found in a loaded part while another part is still loading, EP4 unknown id (every part answered; the param is removed, EP1), EP5 id unresolved while a part failed and none is loading (the id is kept; at 64rem and wider the prompt of EP1, below it the editor view with the back button and the same prompt text, so the way out is the back button) and EP6 the phone editor view while EP3 holds ("Loading…" under the title bar with its back button); the title bar keeps the lesson `h1` and the course parent line, and in the editor view its back button leads to the outline (Q-2). The head holds the muted type icon, the heading (`h2`, `tabindex="-1"`: the title, else the type's full name), the position line and the three word buttons. The body is the shared `Content` (web-content-items R4 to R6) of the theory text with `lang` = the course's instruction language and headings from level 3, in a sunken box; for an unknown type the body is empty. Nothing in it can be edited. Outline scrolling is a **stop-list decision** (main agent, on the engineer's delegation, critic Q5 option (a): "the outline scrolls with the document, window compensation (as drafted), and `design-code.md` is updated by task 12.1"): the outline scrolls with the document and the editor pane is sticky, which departs from `design-code.md#Components/Builder` ("Three panes ... each scrolling alone", "the outline pane's scroll is adjusted"); #117's tree is already sticky and the outline in flow, and a scrolling outline pane would need a new scroll container and break `scroll-padding` for the phone tab bar.
5. **Row (Q7).** A `button` per item, no button inside. Grid `icon | type short name (--type-label-width) | text`, the text being the first non-blank line of `payload.text` shown literally and wrapping (`overflow-wrap: anywhere`), never clamped. The row's accessible name is the short type name, a comma and the text. The `Other` type has an empty icon slot.
6. **Picker (Q1, Q14, D-a).** A disclosure: the trigger is the quiet "Add item" button with `plus`, `aria-expanded` and `aria-controls`; the panel is `<ul aria-label="Item type">` of `li > button`, the same markup for the popover (64rem and wider) and the inline panel (below). Opening focuses the first entry; Escape closes and focuses "Add item"; Tab or Shift+Tab out of the panel, an outside pointer press and a second press of "Add item" close it; the anchor scrolling out of the scroll area closes it and leaves focus on "Add item" without scrolling, and while the anchor is in view the panel follows it (placed again on scroll and resize, PK1 or PK2). The browser crossing 64rem with the panel open closes it with focus on "Add item". A banner is cleared when the panel closes, so a reopened panel is clean. While a create runs (busy, PK7) the panel is locked like the delete dialog: Escape, an outside press and a second press of "Add item" do not close it, an outside press still acts on its target, and the panel closes only on success; a failure leaves it open with the banner. The press that closes an idle panel is not consumed, so a press on a row also selects it. One picker is open at a time. The popover's position is a new pure function `placePicker({anchor, panel, viewport, inset})` in `ui/pickerPlacement.ts` (right of the anchor, top aligned, flipped up when the bottom would pass the inset, and when it fits neither below nor above its top clamped to the top inset (PK2b), a maximum height with an inner scroll when taller than the viewport minus twice the inset, left clamped to the right inset); `ui/Menu.tsx` and `overlayPosition.ts` are not changed (the menu has a mandatory head and no flip). A pick sends `POST` `{type: "theory", payload: {text}}` with the placeholder `items.placeholder.theory` of the UI language (Q4) and no `title`. A failure (409 `ITEM_LIMIT_REACHED`, 404, 5xx, network) leaves the panel open with a `role="alert"` banner at its bottom and focus on the pressed entry (Q14). Success: the panel closes, the item is appended and selected, `?item` is set, focus goes to the editor's heading (D-d), and a hidden status is announced (Q8).
7. **Reveal rule (D7 of #117, Q10).** `useRevealedParts` keeps three sources: S the part of the selected item (64rem and wider only), F the part holding keyboard focus (a `focusin` whose target matches `:focus-visible`; a mouse down never counts), A the part of the last action (an item added, moved or deleted, a part renamed or moved). A is also set when a part's "Rename" or "Delete" dialog opens and when a part's "Up" or "Down" is pressed (before the request), so the head stays when the dialog takes focus away from the part and the dialog's Cancel, Keep and Escape return focus to a button that still exists. A part head renders its action lines when its part is in one of the sources, or its items are none, loading or failed, or the width is below 64rem; otherwise the buttons are not rendered (not `opacity`), so they leave the tab order and the accessibility tree. Scroll compensation: on a click on a row, and on a keyboard focus change that adds or removes action lines above the row, the row's top is measured before the state change and the window scroll is adjusted in a layout effect (after layout, before paint) so it moves by at most 1 CSS px. The compensation covers a click, Enter or Space on a row, Tab or Shift+Tab into a hidden part and Tab or Shift+Tab out of a revealed part (lines above the focused row go), and any change of the part of the last action by an action in another part. Its limit: it holds only while the document has room for the removed height below the row and above it (enough content); at the end of the document or at scroll 0 the browser clamps the scroll and the row moves by the shortfall (R9-S38). A programmatic focus on a part head after a pick in the tree follows the browser's `:focus-visible` rule (after a pointer pick it does not count as F).
8. **Delete dialog.** A `DeleteItemDialog` like `DeletePartDialog`: "Keep item" first and focused, the danger "Delete item" second, a banner on failure, the body in its own key for #137; a 404 closes the dialog and shows the gone message.
9. **Focus (D-d, Q6, Q11).** Per case, never `<body>`: see "A11y" below.
10. **Tab order (Q6).** The DOM order is the visual order by width: "Up", "Down", "Delete" in the editor head from 64rem, "Delete", "Up", "Down" below it (the `useIsWide` context decides the order of the elements, not CSS `order`).
11. **Specs.** New `web-content-items` R1 to R3; MODIFIED `web-content-structure` R9 with its whole text copied (the sentences of main R9 are kept): the reveal rule is added to the requirement, R9-S2 and R9-S15 change, R9-S16 to R9-S39 are new, the other scenarios keep their text. The capability `web-content-items` is already in `FRONTEND_CAPABILITIES` of `scripts/check-scenario-coverage.sh`.
12. **Design code (Q-7).** Task 12.1 updates `.agents/design/design-code.md` as `.agents/design/index.md` requires; it also records the outline scroll departure of decision 4.

## Risks / Trade-offs

- **The reveal rule hides actions.** A mouse user reaches "Rename", "Up", "Down" and "Delete" of a part with items only by choosing one of its items (or acting in it), and a keyboard user tabbing forward enters a part at its first row, after its head, so the actions are reached with Shift+Tab. Flagged in the live check (item 6).
- **Layout shift under the pointer or focus.** Lines appearing or going shift the row; the scroll compensation (R9-S30 to R9-S32) covers click and Tab, and a missed case moves the clicked row.
- **Tab distance.** Rows are tab stops before the editor pane in the DOM, so a keyboard user passes every later row (up to 50 per part, 20 parts) to reach "Up", "Down" and "Delete". Not a WCAG failure. Accepted (main agent, on the engineer's delegation, critic Q1 option (a): "accept, file a follow-up (skip target or roving tab stop in #119)"); the follow-up is issue #490 and the live check has an item for it.
- **`LessonPage.tsx` navigation.** Its `navigate(location.pathname, ...)` drops the search string and would erase `?item`; task 2.1 fixes every call.
- **N parallel items requests.** At most 20 parts at page load; exact-URL mocks in the e2e and unit tests answer 500 or 404 for unknown URLs, so every existing mock gets the items route (tasks.md names the files).
- **The 409 appears only at the 51st item**, so the real-backend run makes 50 `POST`s first.
- **Russian widths.** The editor actions in Russian are about 13rem (an estimate, not measured). At 1280 with the tree the editor's inner width is about 551px (1280 minus the rail 80, the tree 224, the outline 384, the divider 1 and two paddings of 20) against the minimum 20rem plus the actions plus 0.5rem (about 536px with the estimate): a 15px margin on an estimate. A Playwright probe measures the real Russian actions width (task 11.2) before the final shots, and the result decides which of EH1 and EH2 `items-ru.png` shows. R3-S2 stays at 1024 ru, where the drop is certain.
- **The placeholder is stored content.** Until #119, every added item keeps "Theory text goes here." and students can see it (the student pages are #135). Listed in the PR block "Decisions to check".
- **Picker focus on open** departs from the APG disclosure pattern (no focus move) because `design-code.md#Accessibility` says Escape returns focus to the opener, which implies focus inside.
- **PK4 (right clamp) is not reachable from 64rem in a browser**; its unit test of `placePicker` is its proof, and the shot list names it as unreachable.
- The Russian word «элемент» and the placeholder wording are the researcher's choice; the engineer may reword.

## Migration Plan

No Flyway migrations, new dependencies, external services or deployment steps. No new design token: the editor head's title minimum is `min-inline-size: calc(var(--reading-width) / 2)` (20rem), which reverses the earlier decision Q13 (one new token `--editor-title-min`); so `tokens.test.ts` (93 tokens), the main scenario web-client/R24-S1 and the design-code token table are not touched (critic Q3 option (b): "no token: `min-inline-size: calc(var(--reading-width) / 2)`"). No new icon: `plus` and the type icon `t-theory` exist in `icons.tsx` (no `icons.test.tsx` edit). Items are loaded through the application's own domain only (constitution §10).

## UI design

### Screens touched

- `/teacher/courses/:courseId/lessons/:lessonId` (teacher): the part outline with item rows, counts and the reveal rule; the item picker; the editor pane (desktop) and the editor view (phones); the "Delete “…”?" dialog; per-part loading, failed and empty states.
- The phone title bar on the lesson page: the back button leads to the outline in the editor view (Q-2).
- Admin and student screens, the course page and the tree: unchanged.
- `.agents/design/design-code.md` is updated by task 12.1.

### Layout (desktop and 360 px)

From 80rem: rail, tree (`--tree-width`), outline (`--outline-width`, `--color-background`, padding `--space-block`), editor pane (the rest, surface, left divider, padding `--space-block`, sticky 100vh). From 64rem to 79.999rem: the tree is the drawer and the outline and the editor sit side by side. Below 64rem: two views, the outline (full width, `--space-group` gutters) and the editor view, never both. Common: parts `--space-section` apart; inside a part the head, the rows list, then "Add item", `--space-inline` apart; rows `--space-adjacent` apart; focus ring `--border-width-strong` at `--focus-offset` outside on rows and buttons, `calc(-1 * var(--border-width-strong))` inside (-2px, as `design-code.md#States`) on picker entries; no transitions except background, border and colour at `--duration-fast`.

```text
1280 /teacher/courses/c1/lessons/l1?item=i2
+----+------------+--------------------------+---------------------------------+
|rail|[Hide]      | Greetings                | (I) Theory          [Up Down Delete]
|    |Course      |                          |     Item 2 of 3 in "Vocabulary" |
|    |English B1  | Vocabulary  3 items      |                                 |
|    |> At market |   Delete                 | +-----------------------------+ |
|    |v Greetings | Rename Up Down           | | Hello, my name is Anna.     | |
|    |  Vocabulary| [i] Theory  Hello, ...   | +-----------------------------+ |
|    |  Dialogues |#[i] Theory  Hello, my... |   (sunken box, reading text)    |
|    |> Past      | [i] Theory  Goodbye!     |                                 |
|    |            | [+ Add item] -> popover  |                                 |
|    |            | Dialogues  2 items       |                                 |
|    |            | [i] Theory  ... (no head |                                 |
|    |            |      lines: not revealed)|                                 |
|    |            | [+ Add item]             |                                 |
|    |            | [+ Add part]             |                                 |
+----+------------+--------------------------+---------------------------------+
360 outline                                    360 editor view
+---------------------------+                  +---------------------------+
| < English B1              |                  | < Back: Greetings         |
| Greetings                 |                  | Greetings                 |
+---------------------------+                  +---------------------------+
| Vocabulary 3 items Delete |                  | (I) Theory        Delete  |
| Rename Up Down            |                  |   Item 2 of 3 in "Vocab." |
| [i] Theory  Hello, my ... |                  | Up Down                   |
| [i] Theory  Goodbye!      |                  | +-----------------------+ |
| [+ Add item]              |                  | | Hello, my name is ... | |
| (inline panel under it)   |                  | +-----------------------+ |
| [+ Add part]  (tab bar)   |                  +---------------------------+
```

### States per screen (empty, error, loading, disabled, success)

| Surface | States |
| --- | --- |
| Part body | Loading: muted "Loading…" with `aria-busy`, no rows, no count, no "Add item", head actions shown (R1-S5). Failed: `ErrorWithRetry` "The items could not be loaded." with "Try again", no rows, no "Add item", head actions shown (R1-S6). Empty: the text `items.empty` then "Add item", count "0 items", head actions shown (R1-S7). Data: rows, count, "Add item". A failed reload after a move or a delete keeps the rows and shows the alert with "Try again" above them (R3-S12, R3-S22). Item gone (404): the alert `items.errors.gone` above the rows, the row removed (R3-S13, R3-S21). |
| Item row | The closed list below. |
| Picker | Closed; open at its placements (PK1 to PK6, PK2b); idle, hover and focus entry; busy, locked (PK7: the pressed entry "Adding…", `aria-busy`, every entry natively `disabled`, width kept, Escape, an outside press and a second press of "Add item" do not close it); error (the banner, entries enabled, focus on the pressed entry); limit (the 409 banner); reopened after a failure (clean, no banner). |
| Editor pane | EP1 prompt (R1-S18), EP2 head and body (R1-S19), EP3 "Loading…" only while `?item` is set, its id is found in no part and some part is loading (R1-S16), EP3b the found item shown at once while another part is still loading (R1-S29), EP4 unknown id after every part answered (treated as EP1, the param removed, R1-S17), EP5 id unresolved while a part failed and none is loading (the id kept; EP1's prompt, and below 64rem the editor view with the back button and the same prompt, R1-S30), EP6 the phone editor view while EP3 holds ("Loading…" under the title bar, R1-S31). |
| Editor head | EH1 to EH4, EV1, EV2; "Up" disabled on the first item, "Down" on the last (`--opacity-disabled`, native `disabled`); while a move runs the buttons are not disabled but ignored; the failed-move alert under the head. |
| Delete dialog | Idle (safe choice first), busy ("Deleting…", locked, width kept), failed (banner, buttons enabled). |
| Success | A hidden `LiveStatus` (`role="status"`, visually hidden): "Item added.", "Item moved to position {{position}} of {{total}}.", "Item deleted."; no visible banner (Q8). |

#### Closed lists

Each state has one scenario and one shot or crop.

Editor head (identity block: icon `--icon-size` muted, centred on the first title line, `--space-inline` before the column of title (`--text-large`, 600, `--line-height-large`) and position line (`--text-small` muted, `--line-height-small`), `--space-adjacent` between them; the actions group `flex: none`, `--space-adjacent` between buttons; head `column-gap: var(--space-inline)`, `row-gap: var(--space-adjacent)`, `align-items: baseline`, wraps; identity `flex: 1 1 0` and, from 64rem only (never on the phone head, where it would overflow 312px of inner width at 360), `min-inline-size: calc(var(--reading-width) / 2)` (20rem, no token); head to body `--space-block`; pane padding `--space-block`):

| State | Placement | Scenario |
| --- | --- | --- |
| EH1 fits (64rem and wider) | identity block left, [Up][Down][Delete] right on the title's first-line baseline | R3-S1 |
| EH2 dropped (64rem and wider, inner width below the minimum 20rem + actions + `--space-inline`) | the actions group wraps below the identity block, start-aligned with the icon, same gaps (reached in Russian at 1024; at 1280 with the tree it depends on the measured width, task 11.2) | R3-S2 |
| EV1 phone | line 1: icon, title, "Delete" at the right of the title's first line; the position line under the title; "Up" "Down" `--space-adjacent` apart on the line below, `--space-adjacent` under the line above | R3-S3 |
| EV2 phone, long part name or Russian | the title and position line wrap, "Delete" stays at the right of the title's first line, "Up" "Down" may wrap to two lines at 360, nothing touches | R3-S4 |
| EH3 long title (any width) | the title wraps (`overflow-wrap: anywhere`, `text-wrap: balance`), the position line follows with `--space-adjacent`, never truncated; EH1 or EH2 by width | R1-S21 |
| EH4 no title | heading text is the type's full name | R1-S20 |
| EH5 "Up" or "Down" disabled (first, last, only item) | `--opacity-disabled`, skipped by Tab, same placement as EH1 | R3-S5 |

The editor view body (EV3) is the `Content` box `--space-block` below the head, full width.

Item row (a `button`: surface fill, `--border-width` `--color-divider` edge, `--radius`, padding `--space-group`, grid `--icon-size | --type-label-width | 1fr`, column gap `--space-inline`, `align-items: start`, `min-height: var(--control-height)`, type name `--text-small` muted, text `--text-base`):

| State | Look | Scenario |
| --- | --- | --- |
| IR1 default | as above, no `aria-current` | R1-S8 |
| IR2 hover (`@media (hover: hover)`) | `--color-surface-sunken` | R1-S9 |
| IR3 pressed | `--color-neutral-background` | R1-S10 |
| IR3b selected + pressed | the selected fill and bar stay (as hover) | R1-S35 |
| IR4 selected (64rem and wider) | `aria-current="true"`, `--color-accent-subtle` fill, `--selection-bar-width` bar in `--color-accent` over the left edge (pseudo-element), icon `--color-accent`; hover does not change the fill | R1-S11 |
| IR5 focus-visible | outer ring, 4px outward from the edge (`--border-width-strong` at `--focus-offset`); rows are `--space-adjacent` (4px) apart, so the ring reaches the neighbour's edge and does not cover its content | R1-S12 |
| IR5c hover + focus | the ring on the sunken fill | R1-S35 |
| IR5b selected + focus | the outer ring beside the bar, fill unchanged | R1-S13 |
| IR6 phones | no selected row, no hover | R1-S14 |
| IR7 text length | one line, or any number of wrapped lines, never clamped; icon and name align to the first line | R1-S3 |
| IR8 unknown type | empty icon slot, "Other" | R1-S4 |

Picker (trigger quiet "Add item" with `plus`; panel `--picker-width`, `--border-width` `--color-control-border`, `--radius`, surface, padding `--space-adjacent`; entry = grid `--icon-size | 1fr`, gap `--space-inline`, padding `--space-adjacent` `--space-inline`, `min-height: var(--control-height)`, name 600 `--text-base`, description `--text-small` muted):

| State | Placement | Scenario |
| --- | --- | --- |
| PK1 right of the button (64rem and wider, room below) | `left = anchor.right + --space-adjacent`, `top = anchor.top`, `--shadow-overlay` | R2-S2 |
| PK2 flipped up | `top = anchor.bottom - panel.height`, same `left` | R2-S3 |
| PK2b fits neither below nor above (e.g. a 150px panel, anchor in the middle of a 200px viewport) | flipped, then `top` clamped to the top inset `--space-inline`; the panel is inside the viewport (unreachable in a browser, the panel is about 65px; proven by a unit test of `placePicker`) | R2-S21 |
| PK3 taller than the viewport minus 2 x `--space-inline` | a `max-height` that fits, `overflow-y: auto`, `overscroll-behavior: contain`, top clamped (unreachable in a browser: the one-entry panel is about 65px and the viewport would be under about 80px; proven by a unit test of `placePicker`, as PK4) | R2-S4 |
| PK4 no room on the right | `left` clamped to the right inset `--space-inline` (unit test only) | R2-S5 |
| PK5 anchor scrolled out | the panel closes, focus on "Add item" without scroll | R2-S6 |
| PK5b anchor in view, page scrolling | the panel follows the anchor (placed again on scroll and resize) | R2-S22 |
| PK6 phones, inline panel | in flow after the button, `inline-size: min(100%, var(--picker-width))`, `margin-block-start: var(--space-inline)`, no shadow | R2-S7 |
| PK7 busy, locked | as PK1 with the pressed entry "Adding…", entries disabled; Escape, an outside press and a second press of "Add item" are ignored | R2-S23 |
| PK8 reopened after a failure | clean panel, no banner, entries idle | R2-S24 |
| PK9 browser crosses 64rem with the panel open | the panel closes, focus on "Add item" (no picture: the result is the closed trigger, asserted at a resize) | R2-S25 |

Entry states: idle, hover `--color-surface-sunken`, focus ring inset, busy (R2-S13), error (R2-S16), limit (R2-S17).

Part head (name line: the `h2` and the count, `gap: var(--space-inline)`, then "Delete" at the right on the baseline; second line "Rename", "Up", "Down" `gap: var(--space-adjacent)`, `--space-adjacent` below the name line; count `--text-small` muted `tabular-nums`; a long name wraps and the count wraps under it, start-aligned, "Delete" stays at the right of the name's first line):

| State | Look | Scenario |
| --- | --- | --- |
| PH1 revealed (64rem and wider) | both lines | R9-S16 |
| PH2 not revealed | name line with the count, no "Delete", no second line, buttons not rendered | R9-S17 |
| PH3 empty part | as PH1 always | R9-S18 |
| PH4 items loading / failed | as PH1 | R9-S19, R9-S20 |
| PH5 phones | PH1 for every part | R9-S21 |

Reveal sources (at most three parts): S R9-S22, F R9-S23, A R9-S24 to R9-S27 (also on opening a part's rename or delete dialog and on pressing its "Up" or "Down": R9-S34 to R9-S36), mouse down R9-S28, the limit R9-S29, scroll compensation R9-S30 to R9-S32, R9-S37 and its limits R9-S38, tab order R9-S33. Instant, no animation.

Messages (all `--space-inline` below their anchor and an alert above the rows has `--space-inline` between it and the first row, `StatusMessage`): M1 items load failed (R1-S6); M2 reload failed (R3-S12, R3-S22); M3 item gone (R3-S13, R3-S21); M4 move failed (R3-S11); M5 create failed or limit, in the picker (R2-S16, R2-S17); M6 delete failed, in the dialog (R3-S20).

### Copy (i18n keys and text)

| Key | en | ru |
| --- | --- | --- |
| `items.add` | Add item | Добавить элемент |
| `items.adding` (busy) | Adding… | Добавление… |
| `items.listLabel` | Items in “{{title}}” | Элементы части «{{title}}» |
| `items.count_one` / `_other` (ru `_one`, `_few`, `_many`, `_other`) | {{count, number}} item / items | {{count, number}} элемент / элемента / элементов (other = элемента) |
| `items.empty` | No items yet. Use the button below to add the first one. | Элементов пока нет. Добавьте первый элемент кнопкой ниже. |
| `items.loadFailed` | The items could not be loaded. | Не удалось загрузить элементы. |
| `items.picker.label` | Item type | Тип элемента |
| `items.types.theory.short` / `.full` | Theory / Theory | Теория / Теория |
| `items.types.theory.description` | Text for students to read. | Текст для чтения учениками. |
| `items.types.other.short` / `.full` | Other / Other item | Другое / Другой элемент |
| `items.placeholder.theory` (stored) | Theory text goes here. | Здесь будет текст теории. |
| `items.editor.label` | Item | Элемент |
| `items.editor.empty` | Select an item to open it here. | Выберите элемент в списке, чтобы открыть его здесь. |
| `items.editor.position` | Item {{position}} of {{total}} in “{{part}}” | Элемент {{position}} из {{total}} в части «{{part}}» |
| `items.editor.back` | Back: {{lesson}} | Назад: {{lesson}} |
| `items.move.up` / `.upFor` | Up / Up: {{title}} | Вверх / Вверх: {{title}} |
| `items.move.down` / `.downFor` | Down / Down: {{title}} | Вниз / Вниз: {{title}} |
| `items.delete.action` / `.actionFor` | Delete / Delete: {{title}} | Удалить / Удалить: {{title}} |
| `items.delete.title` | Delete “{{title}}”? | Удалить «{{title}}»? |
| `items.delete.body` | The item is deleted. This cannot be undone. | Элемент будет удалён. Это действие нельзя отменить. |
| delete dialog body | Two paragraphs: the position line (the key `items.editor.position`, reused, no new key), then `items.delete.body`; the title stays `items.delete.title` | the same |
| `items.delete.confirm` / `.confirming` / `.cancel` | Delete item / Deleting… / Keep item | Удалить элемент / Удаление… / Оставить элемент |
| `items.created` / `.deleted` | Item added. / Item deleted. | Элемент добавлен. / Элемент удалён. |
| `items.moved` | Item moved to position {{position}} of {{total}}. | Элемент перемещён на позицию {{position}} из {{total}}. |
| `items.errors.gone` | This item no longer exists. The list has been updated. | Этого элемента больше нет. Список обновлён. |
| `errors.ITEM_LIMIT_REACHED` | You have reached the item limit for this part. | Достигнут предел числа элементов в этой части. |

Checks: neutral, sentence case, «» in ru, no «пожалуйста», `ё`, a single `…`, a no-break space (U+00A0) between the number and the word in the count in both languages, as the existing `students.count_*` keys have it (the test strings carry it); the busy labels are nouns, so `busyLabels.test.ts` gets `items.adding` and `items.delete.confirming`; `copyRules.test.ts` and `parity.test.ts` cover the new keys. The value of `items.placeholder.theory` is stored data, copied from the key at creation. `items.editor.back` is the spec-writer's addition (Q-2). Fit estimates at 13/16 px: «Изображение» (11 letters) about 80px in the 5.5rem Russian label column; «Теория» fits; «Добавить элемент» about 11rem with the icon; «Оставить элемент» and «Удалить элемент» stack on narrow dialogs; «12 элементов» about 85px beside the name.

### A11y (focus order, keyboard, aria-*)

- Tab order from 64rem: skip link, rail, tree, then the outline by part: the revealed head (Delete, Rename, Up, Down), the rows in order, "Add item" (and its panel when open), the next part, "Add part", then the editor pane (Up, Down, Delete). Below 64rem: the outline as above, or in the editor view the back button, then Delete, Up, Down. A hidden head is not rendered, so it has no tab stops; a disabled button is skipped.
- Roles: the rows list is named "Items in “{{title}}”"; each row is a native `button` with `aria-current="true"` when selected; "Add item" has `aria-expanded` and `aria-controls`; the panel is `<ul aria-label="Item type">` (no `aria-haspopup`, no menu or listbox role); the editor pane is a region named "Item"; the item heading is `h2` with `tabindex="-1"` (a focus target, not a tab stop); the count is plain text, not a live region; alerts are `role="alert"`, the success status is a visually hidden `role="status"`.
- Keys: native Tab, Shift+Tab, Enter and Space only (project rule C7); the only key handler is Escape on the picker. Up and Down are the single-pointer alternative to dragging (WCAG 2.5.7); target size at least 24px (WCAG 2.5.8).
- Focus per case (all named targets, never `<body>`): "Add item" press opens the picker with focus on the first entry; Escape closes and focuses "Add item"; a successful pick: the panel closes and focus goes to the editor heading (`h2` from 64rem; the editor head's heading in the phone editor view); a failed pick: the panel stays and focus is on the pressed entry; "Up" and "Down": the pressed button keeps focus, else the other one when the move disabled it; "Delete": the dialog's first focus is "Keep item", Keep and Escape return to the head's "Delete", a confirm focuses the next row of the part, else the previous row, else that part's "Add item" (`design-code.md#Accessibility`), and a 404 on delete or move follows the same rule; a row choice from 64rem keeps focus on the row; a row tap on phones focuses the editor heading; the phone back button (and the browser's Back) focuses the row that was open, else the next, the previous, "Add item"; "Try again" (the part's, and the alert's after a failed reload) that brings the items back focuses that part's "Add item" when it had focus (Q-4); after a failed delete the confirm button (it was disabled and busy) takes focus again; a part's rename or delete dialog opened from a head revealed by keyboard focus keeps the head (A is set on open), so Cancel, Keep and Escape return focus to "Rename" or "Delete"; a keyboard walk into a hidden part and out of it keeps the focused row where it was (R9-S32, R9-S37); a click on a row focuses it by the page (a programmatic focus, no ring, not a focus source), because Safari and Firefox on macOS do not focus a clicked button.
- Dialogs are native `<dialog>`; Escape closes unless busy; focus returns to the opener except where the action removed it.

### Components and tokens (reused or new)

- Reused: `Page`, `TitleBar`, `Dialog`, `Button` (quiet, muted, secondary, danger), `ButtonRow`, `StatusMessage`, `ErrorWithRetry`, `Text`, `LiveStatus`, `Content`, `useIsWide`, `useSubmit`, the part dialogs and `LessonDialogs.tsx` `DeleteDialog` as models, icon `plus`.
- New: `api/items.ts`, `pages/useItems.ts`, `ui/ItemRows` (rows), `ui/ItemPicker` with `ui/pickerPlacement.ts`, `ui/EditorPane` and its head, `pages/ItemDialogs.tsx` (`DeleteItemDialog`), `useRevealedParts`, the existing type icon `t-theory` (no new icon).
- Changed: `ui/PartOutline.tsx` (count, reveal, rows slot), `pages/LessonPage.tsx` (three panes, two views, `?item`, search kept on navigate), `ui/Page.tsx` and its CSS (the third pane), `ui/TitleBar.tsx` (back target and name, only if its props need it).
- Tokens: none new; the minimum width of the editor head's title block before the actions drop under it is `calc(var(--reading-width) / 2)` (20rem), applied from 64rem only. Existing: `--outline-width`, `--picker-width`, `--type-label-width`, `--selection-bar-width`, `--shadow-overlay`, `--reading-width`, `--color-accent-subtle`, `--color-surface-sunken`, `--color-neutral-background`, `--color-control-border`, `--color-divider`, `--space-*`, `--text-*`, `--icon-size`, `--control-height`, `--opacity-disabled`, `--radius`. No new dependency.

### Visual plan per screen and state

- **Lesson page, desktop, data, 1280x800.** Primary: the lesson `h1` and, once an item is selected, the editor title (`--text-large`, 600). Secondary: part names (600) and the selected row (accent-subtle fill and bar). Tertiary: counts, type names, the position line, muted action words. Outline: parts `--space-section` apart; each part head, rows `--space-adjacent` apart, then the quiet "Add item"; no card around a part; no shadow except the picker. Editor: surface pane, `--color-divider` left edge, padding `--space-block`; the head (EH1), then the `Content` box (`--color-surface-sunken`, `--radius`, `--space-group` padding, `--text-reading`, capped at `--reading-width`) `--space-block` below. Density as the course page rows.
- **No selection / empty part.** The editor pane shows the muted prompt (`--text-base`, `--color-text-muted`) at the top (padding `--space-block`), not centred. An empty part shows `items.empty`, then "Add item", with its actions shown.
- **Picker open.** PK1 or PK2 over the editor pane edge with `--shadow-overlay`; the first entry carries the inset focus ring.
- **Loading / failed.** Muted "Loading…"; `ErrorWithRetry` (danger banner, alert icon, secondary "Try again"); the part keeps its space.
- **Editor head dropped (1024, ru).** EH2 under the identity block. Long title: EH3. The measured Russian width decides whether `items-ru.png` at 1280 shows EH1 or EH2 (task 11.2).
- **Delete dialog.** The body is the position line (`items.editor.position`) as its own paragraph, then `items.delete.body`. As the part dialog: `--dialog-width`, "Keep item" first, the danger "Delete item" second, stacked on phones.
- **Phones.** Outline: the same rows without selection, parts full width with `--space-group` gutters, every head PH1, the inline panel under "Add item", the last element clears the tab bar. Editor view: the title bar, then EV1 and EV2, then the `Content` box.
- Left out of the plan by name: the badge "Students send it" (#386), fields, footer, "How students see it" and autosave (#119), tree counts (#386), other type names (#120).
- Departures from the design code, stated: **stop-list decision** (main agent on the engineer's delegation, critic Q5 option (a): "the outline scrolls with the document, window compensation (as drafted), and `design-code.md` is updated by task 12.1"): the outline scrolls with the document and only the editor pane is sticky, where `design-code.md#Components/Builder` says "Three panes ... each scrolling alone" and "the outline pane's scroll is adjusted"; task 12.1 changes those lines and the line "Builder decisions of #387". Besides, the picker's focus on open versus the APG disclosure. No clamp on the row text (Q7, the design code wins), phones as the design code says (Q5). The open points it leaves to #118 (the picker's roles and keyboard, the phone back button's target) are decided here.

### Live-check items

Teacher account, `/teacher/courses/<id>/lessons/<id>`, English unless stated:

1. 360x800, en and ru: an outline with a part of 8 items including a 200-letter Cyrillic text and a 40-letter word, head PH5, the inline panel open under "Add item" (and with the limit banner): no horizontal scroll, the last element clears the tab bar.
2. 360x800 ru: tap a row; the editor view with a long part name and «Вверх» «Вниз» «Удалить» (EV1, EV2); the back button and the browser's Back return to the outline with focus on the row.
3. 1024x800 and 1280x800 ru: EH1 against EH2 (the real width of the actions is measured by the probe of task 11.2 before the final shots; here it is confirmed by eye); 1280 with the tree hidden (wider editor); 1920 (the editor cap, no dead space).
4. 1280x500 (short window): the picker flip (PK2); scrolling the outline with the picker open (the panel follows the anchor, PK5b, and closes when "Add item" leaves the area, PK5); the browser window resized across 64rem with the panel open (PK9). PK2b, PK3 and PK4 are unreachable and proven by the unit test of `placePicker`.
5. Keyboard at 1280: Tab order outline to editor; Shift+Tab to reach a hidden part's actions through a row; Escape, Tab and outside click on the picker; "Up" and "Down" at the first and last item; Delete confirm, Keep and Escape; delete of the last and the only item; focus never on `<body>`.
6. The reveal rule with five parts: click rows in different parts (the clicked row does not jump), Tab through parts, the last-action part stays, an empty part always shows; a teacher finds "Rename" of a part with items; 200% zoom (phone layout) and `prefers-reduced-motion`.
7. Real backend: 50 items then a 51st (`ITEM_LIMIT_REACHED` in the picker); a held items request and a failing one (M1, M2); another tab deletes the item (M3); a 20 000-character theory text (the row shows the first line, the `Content` box renders it); an item of an unknown type (needs data).
8. Desktop Safari and Firefox on macOS at 1280 (the Playwright projects run only `desktop-chromium` and the two phone projects, so 64rem and wider never runs in WebKit): click a row (the page focuses it, no ring), then Tab and Shift+Tab, and the picker's focus on open, Escape and outside press.
9. Keyboard tab distance (follow-up #490): select a row of a part with many items and count the Tab presses to "Up", "Down" and "Delete"; record the number in the PR block.
10. VoiceOver or NVDA: the picker, the row names ("Theory, <text>"), the hidden statuses, the count.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- Tokens only; pages import no CSS and set no `className`; one `--radius`; `--shadow-overlay` on overlays only (the popover picker; the inline phone panel has none); inline SVG icons only; sentence case, neutral second person, no apologies; «» in ru (`project-rules.md#Base rules`, C1, C3, C5, C10, C11, C16, C21).
- "Item row: a `button` row (no buttons inside): surface fill, divider edge, `--radius`; the type column is the type icon (`--icon-size`, muted) and the short type name (`--text-small`, muted, width `--type-label-width`, so the text of all rows lines up), then the item text (the first line ...) ... Hover: sunken fill. Selected: `--color-accent-subtle` fill and a 3px accent bar over the left edge ... Phones have no selected row. After the rows: a quiet "Add item" button (icon + word)" (`design-code.md#Components/Builder`).
- "Item type picker: `--picker-width` wide, edge `--color-control-border`, `--shadow-overlay` when it floats; each entry is the type icon, the full name (600) and a muted `--text-small` line. "Add item" has `aria-expanded`. ... a popover to the right of "Add item", top aligned with it and flipped up when there was no room, on desktop, and an inline panel under the button without a shadow on phones" (same).
- "Editor: head: the type icon (muted), the item title (`--text-large`), "Item n of N in Part" (muted `--text-small`) and the word buttons "Up", "Down", "Delete" (muted); the whole line drops under the title when it does not fit. On phones "Delete" is on the title line at the right and "Up"/"Down" on the line below." (same). Q5 follows this literally.
- "A part head: the part name (600) with its item count (`--text-small`, muted) ... On desktop several parts can show their actions at once (up to three): the part holding the selected item, the part with keyboard focus and the part of the last action; an empty part always shows its actions ... The focus trigger is keyboard focus only, so a mouse down never adds an action line; on phones every part head shows them. When a selection removes the action line above the row the person clicked, the outline pane's scroll is adjusted so the clicked row stays under the pointer." (same). The part head's badge is not built (D-c).
- "Below `64rem` ... The builder is two views, the outline and the editor ... a tap on an item row (outline to editor) focuses the editor's item title (heading, `tabindex="-1"`); the back button of the editor (editor to outline) focuses the item row that was open." (same). Panes "each scrolling alone" (same): departed from, see the stop-list decision above.
- "Edit actions on part and item heads (Rename, Up, Down, Delete) are words only, in muted text colour (hover: text colour). Move actions are words at every width, 360 included." "the builder's Delete is a muted, non-red word button ... always open a confirmation dialog ... the danger button appears only for the destructive confirmation inside that dialog." "Create and page-level quiet actions are icon + word ... including repeated "Add item" ... Their icon is `plus`." (`#Buttons, icons and tooltips/Button roles`)
- Dialog: "The safe choice comes first ... First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields." (`#Components/Dialog`)
- Focus: "An item delete moves focus to the next item row in the same part, else the previous item row, else that part's "Add item" ... Picking an item type moves focus to the new item's first field ... Closing the picker with Escape returns focus to its opener ... A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element ... When the pressed control disappears, focus moves to a named target, never to `<body>`." (`#Accessibility`). `aria-current="true"` on the selected item; `aria-expanded` and `aria-controls` on "Add item" (same). "Escape also closes a menu, drawer or picker and returns focus to its opener." (same)
- Focus ring: "`:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset` ... picker items by `calc(-1 * var(--border-width-strong))` (-2px)" (`#States`). Disabled = `--opacity-disabled` + native `disabled`; a loading button is disabled with a progressive label, `aria-busy`, width kept; empty = text plus a `src/ui/` action; error banners `role="alert"` (`#States`, `#Components/Banner`).
- "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons; `--space-adjacent` inside a word-button group)." "Parents lay children out with `gap`; components do not carry outer margins." (`#Space and shape`)
- Type: item type names, hints and metadata are `--text-small`, never below; the item editor title is `--text-large`; counters `tabular-nums` (`#Type`). Russian "runs 20 to 40 percent longer: layouts absorb it with wrapping and fixed per-language widths (`--type-label-width`...), not by truncating." (`#Layout and screens`); "text wraps and is never truncated" and the ru copy rules (`#Copy and languages`). Q7 follows these: no clamp on the row text.
- Drag alternative: "Up" and "Down" are the single-pointer alternative (WCAG 2.5.7; `accessibility-patterns.md#Dragging movements`); native elements first, never key handlers on a `<button>` (C7); target size 24px floor (C9).
- Hierarchy by size, weight and colour in grayscale first; one primary per view; group spacing exceeds within-group spacing (`refactoring-ui.md#1`, `#2`). Visual criteria 1 to 7 are the self-critique yardstick (`visual-criteria.md`).
- Departures stated in this change: the outline scrolls with the document and the editor pane is sticky (stop-list decision above); picker focus moves to the first entry on open (the APG disclosure does not); success feedback of item actions is a hidden `LiveStatus`; no new token.

### Shot list

Desktop 1280x800 (the dropped-head crop at 1024x800), English, teacher account, with realistic data from the first shot: a lesson with a part of nine items (long and short texts with Ё, Й and descenders: "Йогурт и ёмкость", "Съешьте ещё этих мягких французских булок", "Quick brown fox jumps over the lazy dog"), a part with a 60-letter title, an empty part, a part loading and one failed. Taken by `.agents/zshots.md`: full screens `page.setViewportSize` then viewport only; crops with `locator.screenshot()`; `scale: 'css'`. Phone crops use a 360x800 viewport with the same method, and the 1024x800 crop and the short viewports are set by `page.setViewportSize`. These departures from the role default (desktop only) are a decision of the main agent on the engineer's delegation (critic Q4 option (a): "keep, recorded as the main agent's decision in design.md and the PR block"), not of engineer decision 5(b), which says only "one shot or crop per state"; the closed lists include phone placements (EV1, EV2, PK6, PH5, IR6) and a phone assertion does not show spacing. The researcher's "phone is assertions only" is replaced. Language and width of the editor-head shots: `editor-head-fits.png` en 1280x800 with the tree; `editor-head-dropped.png` ru 1024x800; `editor-head-long.png` en 1280x800 with a 200-letter title; `editor-head-notitle.png` en 1280x800; `editor-head-disabled.png` en 1280x800; `items-ru.png` ru 1280x800 with the tree (EH1 or EH2 as the measurement of task 11.2 gives; the shot is named by what it shows).

Full screens (4):

1. `items-lesson.png`: an item selected in the middle part, its head revealed, the empty part's actions shown, tree and editor pane with head and `Content` box (main screen).
2. `items-no-selection.png`: nothing selected, the editor prompt, only the empty part showing actions (EP1, PH2, PH3).
3. `items-picker-open.png`: PK1 open beside "Add item", focus on the entry.
4. `items-ru.png` (exception, Russian; reason: the Russian actions and the type label width are the risk, and EH1 or EH2 is decided there): the selected state in `ru`.

Crops (each a state of a closed list or of this design):

- Rows: `item-row-default.png` (IR1), `item-row-hover.png` (IR2), `item-row-pressed.png` (IR3, mouse held), `item-row-selected-pressed.png` (IR3b), `item-row-hover-focus.png` (IR5c), `item-row-selected.png` (IR4), `item-row-focus.png` (IR5), `item-row-selected-focus.png` (IR5b), `item-row-long.png` (IR7: a 200-letter Cyrillic wrapped text and a two-line text), `item-row-other.png` (IR8).
- Part head: `part-head-revealed.png` (PH1), `part-head-hidden.png` (PH2), `part-head-empty.png` (PH3 with `items.empty` and "Add item"), `part-head-loading.png` (PH4 loading), `part-head-failed.png` is dropped: it showed the state of M1 as `items-load-failed.png`, which stays (PH4 failed, M1, in the full part); `part-head-long-name.png` (the 60-letter name and the count under it), `part-heads-three.png` (the reveal limit: five parts, three revealed, one empty). No picture of their own, with the reason: a part created later (R1-S32) looks as `part-head-empty.png`; a renamed, moved or deleted part (R1-S33, R1-S34), the dialogs opened from a keyboard-revealed head (R9-S34, R9-S35), a part moved by keyboard (R9-S36) and the compensation limits (R9-S37, R9-S38) are transitions whose resulting looks are PH1 and PH2, asserted in the tests.
- Editor head and pane: `editor-head-fits.png` (EH1), `editor-head-dropped.png` (EH2, ru at 1024x800), `editor-head-long.png` (EH3), `editor-head-notitle.png` (EH4), `editor-move-failed.png` (M4), `editor-prompt.png` (EP1; EP5 looks the same and is asserted by the kept id), `editor-loading.png` (EP3), `editor-found-while-loading.png` (EP3b), `editor-head-disabled.png` (EH5: "Up" disabled on the first item).
- Picker: `picker-flipped.png` (PK2, the page scrolled so the button is low), `picker-busy.png` (PK7), `picker-error.png`, `picker-limit.png` (M5), `picker-focus.png` (the focused entry), `picker-entry-hover.png` (the hovered entry), `picker-scrolled.png` (PK5b: the panel after the page scrolled, still beside the button), `picker-reopened.png` (PK8). PK2b, PK3 and PK4 are named unreachable (unit test of `placePicker` only); PK5 and PK9 have no picture of their own (the closed panel after a scroll or a resize is covered by the assertion).
- Messages and dialog: `items-load-failed.png` (M1, in the full part), `items-reload-failed.png` (M2), `item-gone.png` (M3), `item-delete-dialog.png` (position line, then the text), `item-delete-dialog-ru.png` (ru, 1280x800), `item-delete-busy.png`, `item-delete-error.png`.
- Phones (360x800): `phone-outline.png` (PH5 with rows, the last element clear of the tab bar), `phone-outline-after-back.png` (no selected row, IR6), `phone-picker-panel.png` (PK6), `phone-editor-view.png` (EV1), `phone-editor-long-ru.png` (EV2, Russian, a long part name), `phone-editor-loading.png` (EP6), `phone-editor-unresolved.png` (EP5 below 64rem), `phone-part-head-ru.png` (PH5 with a long Russian title), `phone-picker-banner.png` (PK6 with the banner of R2-S16), `item-delete-dialog-phone.png` (the stacked delete dialog).
- Before: `before/before-part.png`, one part of the lesson page on `main`.

Output folder: `frontend/screenshots/ui-item-list/`.
