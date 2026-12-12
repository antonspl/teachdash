# Design

## Context

The items API is complete (`openspec/specs/items` R1-R7): `GET`, `POST`, `PATCH .../position` and `DELETE` under `/api/teacher/courses/{c}/lessons/{l}/parts/{p}/items`. The frontend has no items client, no item rows, no editor pane and no picker. #117 built the lesson page (`pages/LessonPage.tsx`, 788 lines), the part outline (`ui/PartOutline.tsx`, every part head shows its actions) and the lesson tree. The decisions D-a to D-d, Q1 to Q14 and the engineer's decisions 1 to 6 are in the proposal's Clarifications; the derived points Q-1 to Q-7 are marked there as to confirm.

## Goals / Non-Goals

- Goals: item rows and counts in each part, the "Add item" type picker (Theory only), the selection in `?item=`, the editor pane (head and read-only text) from 64rem and the two phone views, "Up", "Down" and "Delete" in the editor head with the plain delete dialog, the reveal rule of the part heads, strings in `en` and `ru`.
- Non-goals: item editors, fields, the footer, "How students see it", autosave (#119, #120); item type names beyond "Theory" and "Other"; the badge "Students send it" (#386 point 4); #386 points 2, 5, 6; the affected-student count in the delete dialog (#137); drag and drop; counts in the tree rows; student pages.

## Decisions

1. **Data (Other, D-a).** `api/items.ts` next to `api/parts.ts`: `listItems`, `createItem`, `moveItem`, `deleteItem`; ids stay strings; an item is `{id, type, title, payload, position, version, createdAt, updatedAt}` and `payload` stays untyped until #119. A new hook `pages/useItems.ts` (extracted from the lesson page, the 788-line file does not grow) loads one `GET` per part in parallel once the parts are known, and holds per part `loading`, `failed` or the items, plus the action lock. "Add item" is rendered only once that part's items have loaded, so positions and counts are known.
2. **Request model (as D14 of #117).** A create places the 201 item by its `position` (last) without a reload. After a move the part's list is requested again with the rows staying on screen (the response holds only the moved item); the move target is the item's index in the shown list plus or minus one, never the stored `position`. After a delete the item is removed locally at once and the list is requested again. A failed reload keeps the rows and shows an alert with "Try again" above them. An in-flight ref ignores every item action and "Add item" while a move runs; "Up", "Down" and "Delete" are ignored (not disabled) while the reload after a move or a delete runs. A 401 anywhere goes through the session-ended flow; a late answer is dropped when a newer request of the same part started.
3. **Selection (Q2).** `?item=<id>` is the only selection state. Choosing a row at 64rem and wider replaces the history entry, on phones it pushes one so the browser's Back leaves the editor view. The lesson page's own `navigate(location.pathname, {replace, state})` calls keep the search string. An id found in no part is dropped by replacing the entry, but only once every part's items have answered; while any part is loading or failed the id is kept (it may belong to that part). A query-only change by the page's own controls is not a view change, so the app frame moves no focus (`design-code.md#Accessibility`); the page sets the focus targets itself.
4. **Editor pane (D-b, D-d, Q3, Q9).** From 64rem the builder is three panes: tree, outline (`--outline-width`, the token returns), editor (the rest, surface, divider on its left edge, `position: sticky; top: 0; height: 100vh; overflow-y: auto` like the tree pane). Below 64rem the outline and the editor are two views chosen by `?item`; the title bar keeps the lesson `h1` and the course parent line, and in the editor view its back button leads to the outline (Q-2). The head holds the muted type icon, the heading (`h2`, `tabindex="-1"`: the title, else the type's full name), the position line and the three word buttons. The body is the shared `Content` (web-content-items R4 to R6) of the theory text with `lang` = the course's instruction language and headings from level 3, in a sunken box; for an unknown type the body is empty. Nothing in it can be edited.
5. **Row (Q7).** A `button` per item, no button inside. Grid `icon | type short name (--type-label-width) | text`, the text being the first non-blank line of `payload.text` shown literally and wrapping (`overflow-wrap: anywhere`), never clamped. The row's accessible name is the short type name, a comma and the text. The `Other` type has an empty icon slot.
6. **Picker (Q1, Q14, D-a).** A disclosure: the trigger is the quiet "Add item" button with `plus`, `aria-expanded` and `aria-controls`; the panel is `<ul aria-label="Item type">` of `li > button`, the same markup for the popover (64rem and wider) and the inline panel (below). Opening focuses the first entry; Escape closes and focuses "Add item"; Tab or Shift+Tab out of the panel, an outside pointer press and a second press of "Add item" close it; the anchor scrolling out of the scroll area closes it and leaves focus on "Add item" without scrolling. One picker is open at a time. The popover's position is a new pure function `placePicker({anchor, panel, viewport, inset})` in `ui/pickerPlacement.ts` (right of the anchor, top aligned, flipped up when the bottom would pass the inset, a maximum height with an inner scroll when taller than the viewport minus twice the inset, left clamped to the right inset); `ui/Menu.tsx` and `overlayPosition.ts` are not changed (the menu has a mandatory head and no flip). A pick sends `POST` `{type: "theory", payload: {text}}` with the placeholder `items.placeholder.theory` of the UI language (Q4) and no `title`. A failure (409 `ITEM_LIMIT_REACHED`, 404, 5xx, network) leaves the panel open with a `role="alert"` banner at its bottom and focus on the pressed entry (Q14). Success: the panel closes, the item is appended and selected, `?item` is set, focus goes to the editor's heading (D-d), and a hidden status is announced (Q8).
7. **Reveal rule (D7 of #117, Q10).** `useRevealedParts` keeps three sources: S the part of the selected item (64rem and wider only), F the part holding keyboard focus (a `focusin` whose target matches `:focus-visible`; a mouse down never counts), A the part of the last action (an item added, moved or deleted, a part renamed or moved). A part head renders its action lines when its part is in one of the sources, or its items are none, loading or failed, or the width is below 64rem; otherwise the buttons are not rendered (not `opacity`), so they leave the tab order and the accessibility tree. Scroll compensation: on a click on a row, and on a keyboard focus change that adds or removes action lines above the row, the row's top is measured before the state change and the window scroll is adjusted in a layout effect (after layout, before paint) so it moves by at most 1 CSS px. A programmatic focus on a part head after a pick in the tree follows the browser's `:focus-visible` rule (after a pointer pick it does not count as F).
8. **Delete dialog.** A `DeleteItemDialog` like `DeletePartDialog`: "Keep item" first and focused, the danger "Delete item" second, a banner on failure, the body in its own key for #137; a 404 closes the dialog and shows the gone message.
9. **Focus (D-d, Q6, Q11).** Per case, never `<body>`: see "A11y" below.
10. **Tab order (Q6).** The DOM order is the visual order by width: "Up", "Down", "Delete" in the editor head from 64rem, "Delete", "Up", "Down" below it (the `useIsWide` context decides the order of the elements, not CSS `order`).
11. **Specs.** New `web-content-items` R1 to R3; MODIFIED `web-content-structure` R9 with its whole text copied: the reveal rule is added to the requirement, R9-S2 and R9-S15 change, R9-S16 to R9-S33 are new, the other scenarios keep their text. The capability `web-content-items` is already in `FRONTEND_CAPABILITIES` of `scripts/check-scenario-coverage.sh`.
12. **Design code (Q-7).** Task 7.1 updates `.agents/design/design-code.md` as `.agents/design/index.md` requires.

## Risks / Trade-offs

- **The reveal rule hides actions.** A mouse user reaches "Rename", "Up", "Down" and "Delete" of a part with items only by choosing one of its items (or acting in it), and a keyboard user tabbing forward enters a part at its first row, after its head, so the actions are reached with Shift+Tab. Flagged in the live check (item 6).
- **Layout shift under the pointer or focus.** Lines appearing or going shift the row; the scroll compensation (R9-S30 to R9-S32) covers click and Tab, and a missed case moves the clicked row.
- **Tab distance.** Rows are tab stops before the editor pane in the DOM, so a keyboard user passes every later row (up to 50 per part, 20 parts) to reach "Up", "Down" and "Delete". Not a WCAG failure; #119 may add a skip target or a roving tab stop.
- **`LessonPage.tsx` navigation.** Its `navigate(location.pathname, ...)` drops the search string and would erase `?item`; task 2.1 fixes every call.
- **N parallel items requests.** At most 20 parts at page load; exact-URL mocks in the e2e and unit tests answer 500 or 404 for unknown URLs, so every existing mock gets the items route (tasks.md names the files).
- **The 409 appears only at the 51st item**, so the real-backend run makes 50 `POST`s first.
- **Russian widths.** The editor actions in Russian are about 13rem (an estimate, not measured), so EH2 (dropped) is reached at 1024 CSS px and not at 1280 with the tree; measured in the live check.
- **The placeholder is stored content.** Until #119, every added item keeps "Theory text goes here." and students can see it (the student pages are #135). Listed in the PR block "Decisions to check".
- **Picker focus on open** departs from the APG disclosure pattern (no focus move) because `design-code.md#Accessibility` says Escape returns focus to the opener, which implies focus inside.
- **PK4 (right clamp) is not reachable from 64rem in a browser**; its unit test of `placePicker` is its proof, and the shot list names it as unreachable.
- The Russian word «элемент» and the placeholder wording are the researcher's choice; the engineer may reword.

## Migration Plan

No Flyway migrations, new dependencies, external services or deployment steps. One new design token, `--editor-title-min: 20rem`, in `tokens.css` (Q13); no new icon beyond those that exist (`plus`, the type icons; a `theory` icon is added only if none exists, reusing the icon set's conventions). Items are loaded through the application's own domain only (constitution §10).

## UI design

### Screens touched

- `/teacher/courses/:courseId/lessons/:lessonId` (teacher): the part outline with item rows, counts and the reveal rule; the item picker; the editor pane (desktop) and the editor view (phones); the "Delete “…”?" dialog; per-part loading, failed and empty states.
- The phone title bar on the lesson page: the back button leads to the outline in the editor view (Q-2).
- Admin and student screens, the course page and the tree: unchanged.
- `.agents/design/design-code.md` is updated by task 7.1.

### Layout (desktop and 360 px)

From 80rem: rail, tree (`--tree-width`), outline (`--outline-width`, `--color-background`, padding `--space-block`), editor pane (the rest, surface, left divider, padding `--space-block`, sticky 100vh). From 64rem to 79.999rem: the tree is the drawer and the outline and the editor sit side by side. Below 64rem: two views, the outline (full width, `--space-group` gutters) and the editor view, never both. Common: parts `--space-section` apart; inside a part the head, the rows list, then "Add item", `--space-inline` apart; rows `--space-adjacent` apart; focus ring `--border-width-strong` at `--focus-offset` outside on rows and buttons, `calc(-1 * var(--border-width))` inside on picker entries; no transitions except background, border and colour at `--duration-fast`.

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
| Picker | Closed; open at its six placements; idle, hover and focus entry; busy (the pressed entry "Adding…", `aria-busy`, every entry natively `disabled`, width kept); error (the banner, entries enabled, focus on the pressed entry); limit (the 409 banner). |
| Editor pane | EP1 prompt, EP2 head and body, EP3 "Loading…" while the items of any part are loading and `?item` is set, EP4 unknown id (treated as EP1, the param removed). |
| Editor head | EH1 to EH4, EV1, EV2; "Up" disabled on the first item, "Down" on the last (`--opacity-disabled`, native `disabled`); while a move runs the buttons are not disabled but ignored; the failed-move alert under the head. |
| Delete dialog | Idle (safe choice first), busy ("Deleting…", locked, width kept), failed (banner, buttons enabled). |
| Success | A hidden `LiveStatus` (`role="status"`, visually hidden): "Item added.", "Item moved to position {{position}} of {{total}}.", "Item deleted."; no visible banner (Q8). |

#### Closed lists

Each state has one scenario and one shot or crop.

Editor head (identity block: icon `--icon-size` muted, centred on the first title line, `--space-inline` before the column of title (`--text-large`, 600, `--line-height-large`) and position line (`--text-small` muted, `--line-height-small`), `--space-adjacent` between them; the actions group `flex: none`, `--space-adjacent` between buttons; head `column-gap: var(--space-inline)`, `row-gap: var(--space-adjacent)`, `align-items: baseline`, wraps; identity `min-inline-size: var(--editor-title-min)`, `flex: 1 1 0`; head to body `--space-block`; pane padding `--space-block`):

| State | Placement | Scenario |
| --- | --- | --- |
| EH1 fits (64rem and wider) | identity block left, [Up][Down][Delete] right on the title's first-line baseline | R3-S1 |
| EH2 dropped (64rem and wider, inner width below `--editor-title-min` + actions + `--space-inline`) | the actions group wraps below the identity block, start-aligned with the icon, same gaps (reached in Russian at 1024) | R3-S2 |
| EV1 phone | line 1: icon, title, "Delete" at the right of the title's first line; the position line under the title; "Up" "Down" `--space-adjacent` apart on the line below, `--space-adjacent` under the line above | R3-S3 |
| EV2 phone, long part name or Russian | the title and position line wrap, "Delete" stays at the right of the title's first line, "Up" "Down" may wrap to two lines at 360, nothing touches | R3-S4 |
| EH3 long title (any width) | the title wraps (`overflow-wrap: anywhere`, `text-wrap: balance`), the position line follows with `--space-adjacent`, never truncated; EH1 or EH2 by width | R1-S21 |
| EH4 no title | heading text is the type's full name | R1-S20 |

The editor view body (EV3) is the `Content` box `--space-block` below the head, full width.

Item row (a `button`: surface fill, `--border-width` `--color-divider` edge, `--radius`, padding `--space-group`, grid `--icon-size | --type-label-width | 1fr`, column gap `--space-inline`, `align-items: start`, `min-height: var(--control-height)`, type name `--text-small` muted, text `--text-base`):

| State | Look | Scenario |
| --- | --- | --- |
| IR1 default | as above, no `aria-current` | R1-S8 |
| IR2 hover (`@media (hover: hover)`) | `--color-surface-sunken` | R1-S9 |
| IR3 pressed | `--color-neutral-background` | R1-S10 |
| IR4 selected (64rem and wider) | `aria-current="true"`, `--color-accent-subtle` fill, `--selection-bar-width` bar in `--color-accent` over the left edge (pseudo-element), icon `--color-accent`; hover does not change the fill | R1-S11 |
| IR5 focus-visible | outer ring | R1-S12 |
| IR5b selected + focus | the outer ring beside the bar, fill unchanged | R1-S13 |
| IR6 phones | no selected row, no hover | R1-S14 |
| IR7 text length | one line, or any number of wrapped lines, never clamped; icon and name align to the first line | R1-S3 |
| IR8 unknown type | empty icon slot, "Other" | R1-S4 |

Picker (trigger quiet "Add item" with `plus`; panel `--picker-width`, `--border-width` `--color-control-border`, `--radius`, surface, padding `--space-adjacent`; entry = grid `--icon-size | 1fr`, gap `--space-inline`, padding `--space-adjacent` `--space-inline`, `min-height: var(--control-height)`, name 600 `--text-base`, description `--text-small` muted):

| State | Placement | Scenario |
| --- | --- | --- |
| PK1 right of the button (64rem and wider, room below) | `left = anchor.right + --space-adjacent`, `top = anchor.top`, `--shadow-overlay` | R2-S2 |
| PK2 flipped up | `top = anchor.bottom - panel.height`, same `left` | R2-S3 |
| PK3 taller than the viewport minus 2 x `--space-inline` | a `max-height` that fits, `overflow-y: auto`, `overscroll-behavior: contain`, top clamped | R2-S4 |
| PK4 no room on the right | `left` clamped to the right inset `--space-inline` (unit test only) | R2-S5 |
| PK5 anchor scrolled out | the panel closes, focus on "Add item" without scroll | R2-S6 |
| PK6 phones, inline panel | in flow after the button, `inline-size: min(100%, var(--picker-width))`, `margin-block-start: var(--space-inline)`, no shadow | R2-S7 |

Entry states: idle, hover `--color-surface-sunken`, focus ring inset, busy (R2-S13), error (R2-S16), limit (R2-S17).

Part head (name line: the `h2` and the count, `gap: var(--space-inline)`, then "Delete" at the right on the baseline; second line "Rename", "Up", "Down" `gap: var(--space-adjacent)`, `--space-adjacent` below the name line; count `--text-small` muted `tabular-nums`; a long name wraps and the count wraps under it, start-aligned, "Delete" stays at the right of the name's first line):

| State | Look | Scenario |
| --- | --- | --- |
| PH1 revealed (64rem and wider) | both lines | R9-S16 |
| PH2 not revealed | name line with the count, no "Delete", no second line, buttons not rendered | R9-S17 |
| PH3 empty part | as PH1 always | R9-S18 |
| PH4 items loading / failed | as PH1 | R9-S19, R9-S20 |
| PH5 phones | PH1 for every part | R9-S21 |

Reveal sources (at most three parts): S R9-S22, F R9-S23, A R9-S24 to R9-S27, mouse down R9-S28, the limit R9-S29, scroll compensation R9-S30 to R9-S32, tab order R9-S33. Instant, no animation.

Messages (all `--space-inline` below their anchor, `StatusMessage`): M1 items load failed (R1-S6); M2 reload failed (R3-S12, R3-S22); M3 item gone (R3-S13, R3-S21); M4 move failed (R3-S11); M5 create failed or limit, in the picker (R2-S16, R2-S17); M6 delete failed, in the dialog (R3-S20).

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
| `items.delete.confirm` / `.confirming` / `.cancel` | Delete item / Deleting… / Keep item | Удалить элемент / Удаление… / Оставить элемент |
| `items.created` / `.deleted` | Item added. / Item deleted. | Элемент добавлен. / Элемент удалён. |
| `items.moved` | Item moved to position {{position}} of {{total}}. | Элемент перемещён на позицию {{position}} из {{total}}. |
| `items.errors.gone` | This item no longer exists. The list has been updated. | Этого элемента больше нет. Список обновлён. |
| `errors.ITEM_LIMIT_REACHED` | You have reached the item limit for this part. | Достигнут предел числа элементов в этой части. |

Checks: neutral, sentence case, «» in ru, no «пожалуйста», `ё`, a single `…`, a no-break space in the Russian count; the busy labels are nouns, so `busyLabels.test.ts` gets `items.adding` and `items.delete.confirming`; `copyRules.test.ts` and `parity.test.ts` cover the new keys. The value of `items.placeholder.theory` is stored data, copied from the key at creation. `items.editor.back` is the spec-writer's addition (Q-2). Fit estimates at 13/16 px: «Изображение» (11 letters) about 80px in the 5.5rem Russian label column; «Теория» fits; «Добавить элемент» about 11rem with the icon; «Оставить элемент» and «Удалить элемент» stack on narrow dialogs; «12 элементов» about 85px beside the name.

### A11y (focus order, keyboard, aria-*)

- Tab order from 64rem: skip link, rail, tree, then the outline by part: the revealed head (Delete, Rename, Up, Down), the rows in order, "Add item" (and its panel when open), the next part, "Add part", then the editor pane (Up, Down, Delete). Below 64rem: the outline as above, or in the editor view the back button, then Delete, Up, Down. A hidden head is not rendered, so it has no tab stops; a disabled button is skipped.
- Roles: the rows list is named "Items in “{{title}}”"; each row is a native `button` with `aria-current="true"` when selected; "Add item" has `aria-expanded` and `aria-controls`; the panel is `<ul aria-label="Item type">` (no `aria-haspopup`, no menu or listbox role); the editor pane is a region named "Item"; the item heading is `h2` with `tabindex="-1"` (a focus target, not a tab stop); the count is plain text, not a live region; alerts are `role="alert"`, the success status is a visually hidden `role="status"`.
- Keys: native Tab, Shift+Tab, Enter and Space only (project rule C7); the only key handler is Escape on the picker. Up and Down are the single-pointer alternative to dragging (WCAG 2.5.7); target size at least 24px (WCAG 2.5.8).
- Focus per case (all named targets, never `<body>`): "Add item" press opens the picker with focus on the first entry; Escape closes and focuses "Add item"; a successful pick: the panel closes and focus goes to the editor heading (`h2` from 64rem; the editor head's heading in the phone editor view); a failed pick: the panel stays and focus is on the pressed entry; "Up" and "Down": the pressed button keeps focus, else the other one when the move disabled it; "Delete": the dialog's first focus is "Keep item", Keep and Escape return to the head's "Delete", a confirm focuses the next row of the part, else the previous row, else that part's "Add item" (`design-code.md#Accessibility`), and a 404 on delete or move follows the same rule; a row choice from 64rem keeps focus on the row; a row tap on phones focuses the editor heading; the phone back button (and the browser's Back) focuses the row that was open, else the next, the previous, "Add item"; "Try again" that brings the items back focuses "Add item" when it had focus (Q-4).
- Dialogs are native `<dialog>`; Escape closes unless busy; focus returns to the opener except where the action removed it.

### Components and tokens (reused or new)

- Reused: `Page`, `TitleBar`, `Dialog`, `Button` (quiet, muted, secondary, danger), `ButtonRow`, `StatusMessage`, `ErrorWithRetry`, `Text`, `LiveStatus`, `Content`, `useIsWide`, `useSubmit`, the part dialogs and `LessonDialogs.tsx` `DeleteDialog` as models, icon `plus`.
- New: `api/items.ts`, `pages/useItems.ts`, `ui/ItemRows` (rows), `ui/ItemPicker` with `ui/pickerPlacement.ts`, `ui/EditorPane` and its head, `pages/ItemDialogs.tsx` (`DeleteItemDialog`), `useRevealedParts`, the type icons for `theory` and the reuse of an existing icon where the set already has one.
- Changed: `ui/PartOutline.tsx` (count, reveal, rows slot), `pages/LessonPage.tsx` (three panes, two views, `?item`, search kept on navigate), `ui/Page.tsx` and its CSS (the third pane), `ui/TitleBar.tsx` (back target and name, only if its props need it).
- Tokens: one new, `--editor-title-min: 20rem` (the minimum width of the editor head's title block before the actions drop under it); no existing token fits (`--picker-width` has another role, a percentage cannot give a reachable dropped state). Existing: `--outline-width`, `--picker-width`, `--type-label-width`, `--selection-bar-width`, `--shadow-overlay`, `--reading-width`, `--color-accent-subtle`, `--color-surface-sunken`, `--color-neutral-background`, `--color-control-border`, `--color-divider`, `--space-*`, `--text-*`, `--icon-size`, `--control-height`, `--opacity-disabled`, `--radius`. No new dependency.

### Visual plan per screen and state

- **Lesson page, desktop, data, 1280x800.** Primary: the lesson `h1` and, once an item is selected, the editor title (`--text-large`, 600). Secondary: part names (600) and the selected row (accent-subtle fill and bar). Tertiary: counts, type names, the position line, muted action words. Outline: parts `--space-section` apart; each part head, rows `--space-adjacent` apart, then the quiet "Add item"; no card around a part; no shadow except the picker. Editor: surface pane, `--color-divider` left edge, padding `--space-block`; the head (EH1), then the `Content` box (`--color-surface-sunken`, `--radius`, `--space-group` padding, `--text-reading`, capped at `--reading-width`) `--space-block` below. Density as the course page rows.
- **No selection / empty part.** The editor pane shows the muted prompt (`--text-base`, `--color-text-muted`) at the top (padding `--space-block`), not centred. An empty part shows `items.empty`, then "Add item", with its actions shown.
- **Picker open.** PK1 or PK2 over the editor pane edge with `--shadow-overlay`; the first entry carries the inset focus ring.
- **Loading / failed.** Muted "Loading…"; `ErrorWithRetry` (danger banner, alert icon, secondary "Try again"); the part keeps its space.
- **Editor head dropped (1024, ru).** EH2 under the identity block. Long title: EH3.
- **Delete dialog.** As the part dialog: `--dialog-width`, "Keep item" first, the danger "Delete item" second, stacked on phones.
- **Phones.** Outline: the same rows without selection, parts full width with `--space-group` gutters, every head PH1, the inline panel under "Add item", the last element clears the tab bar. Editor view: the title bar, then EV1 and EV2, then the `Content` box.
- Left out of the plan by name: the badge "Students send it" (#386), fields, footer, "How students see it" and autosave (#119), tree counts (#386), other type names (#120).
- Departures from the design code, stated: none beyond the open points it leaves to #118 (the picker's roles and keyboard, the phone back button's target), and the picker's focus on open versus the APG disclosure; no clamp on the row text (Q7, the design code wins), phones as the design code says (Q5).

### Live-check items

Teacher account, `/teacher/courses/<id>/lessons/<id>`, English unless stated:

1. 360x800, en and ru: an outline with a part of 8 items including a 200-letter Cyrillic text and a 40-letter word, head PH5, the inline panel open under "Add item" (and with the limit banner): no horizontal scroll, the last element clears the tab bar.
2. 360x800 ru: tap a row; the editor view with a long part name and «Вверх» «Вниз» «Удалить» (EV1, EV2); the back button and the browser's Back return to the outline with focus on the row.
3. 1024x800 and 1280x800 ru: EH1 against EH2 (measure the real width of the actions); 1280 with the tree hidden (wider editor); 1920 (the editor cap, no dead space).
4. 1280x500 (short window): the picker flip (PK2) and the height limit (PK3); scrolling the outline with the picker open closes it (PK5).
5. Keyboard at 1280: Tab order outline to editor; Shift+Tab to reach a hidden part's actions through a row; Escape, Tab and outside click on the picker; "Up" and "Down" at the first and last item; Delete confirm, Keep and Escape; delete of the last and the only item; focus never on `<body>`.
6. The reveal rule with five parts: click rows in different parts (the clicked row does not jump), Tab through parts, the last-action part stays, an empty part always shows; a teacher finds "Rename" of a part with items; 200% zoom (phone layout) and `prefers-reduced-motion`.
7. Real backend: 50 items then a 51st (`ITEM_LIMIT_REACHED` in the picker); a held items request and a failing one (M1, M2); another tab deletes the item (M3); a 20 000-character theory text (the row shows the first line, the `Content` box renders it); an item of an unknown type (needs data).
8. VoiceOver or NVDA: the picker, the row names ("Theory, <text>"), the hidden statuses, the count.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- Tokens only; pages import no CSS and set no `className`; one `--radius`; `--shadow-overlay` on overlays only (the popover picker; the inline phone panel has none); inline SVG icons only; sentence case, neutral second person, no apologies; «» in ru (`project-rules.md#Base rules`, C1, C3, C5, C10, C11, C16, C21).
- "Item row: a `button` row (no buttons inside): surface fill, divider edge, `--radius`; the type column is the type icon (`--icon-size`, muted) and the short type name (`--text-small`, muted, width `--type-label-width`, so the text of all rows lines up), then the item text (the first line ...) ... Hover: sunken fill. Selected: `--color-accent-subtle` fill and a 3px accent bar over the left edge ... Phones have no selected row. After the rows: a quiet "Add item" button (icon + word)" (`design-code.md#Components/Builder`).
- "Item type picker: `--picker-width` wide, edge `--color-control-border`, `--shadow-overlay` when it floats; each entry is the type icon, the full name (600) and a muted `--text-small` line. "Add item" has `aria-expanded`. ... a popover to the right of "Add item", top aligned with it and flipped up when there was no room, on desktop, and an inline panel under the button without a shadow on phones" (same).
- "Editor: head: the type icon (muted), the item title (`--text-large`), "Item n of N in Part" (muted `--text-small`) and the word buttons "Up", "Down", "Delete" (muted); the whole line drops under the title when it does not fit. On phones "Delete" is on the title line at the right and "Up"/"Down" on the line below." (same). Q5 follows this literally.
- "A part head: the part name (600) with its item count (`--text-small`, muted) ... On desktop several parts can show their actions at once (up to three): the part holding the selected item, the part with keyboard focus and the part of the last action; an empty part always shows its actions ... The focus trigger is keyboard focus only, so a mouse down never adds an action line; on phones every part head shows them. When a selection removes the action line above the row the person clicked, the outline pane's scroll is adjusted so the clicked row stays under the pointer." (same). The part head's badge is not built (D-c).
- "Below `64rem` ... The builder is two views, the outline and the editor ... a tap on an item row (outline to editor) focuses the editor's item title (heading, `tabindex="-1"`); the back button of the editor (editor to outline) focuses the item row that was open." (same). Panes "each scrolling alone" (same).
- "Edit actions on part and item heads (Rename, Up, Down, Delete) are words only, in muted text colour (hover: text colour). Move actions are words at every width, 360 included." "the builder's Delete is a muted, non-red word button ... always open a confirmation dialog ... the danger button appears only for the destructive confirmation inside that dialog." "Create and page-level quiet actions are icon + word ... including repeated "Add item" ... Their icon is `plus`." (`#Buttons, icons and tooltips/Button roles`)
- Dialog: "The safe choice comes first ... First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields." (`#Components/Dialog`)
- Focus: "An item delete moves focus to the next item row in the same part, else the previous item row, else that part's "Add item" ... Picking an item type moves focus to the new item's first field ... Closing the picker with Escape returns focus to its opener ... A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element ... When the pressed control disappears, focus moves to a named target, never to `<body>`." (`#Accessibility`). `aria-current="true"` on the selected item; `aria-expanded` and `aria-controls` on "Add item" (same). "Escape also closes a menu, drawer or picker and returns focus to its opener." (same)
- Focus ring: "`:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset` ... picker items by `calc(-1 * var(--border-width))` (-2px)" (`#States`). Disabled = `--opacity-disabled` + native `disabled`; a loading button is disabled with a progressive label, `aria-busy`, width kept; empty = text plus a `src/ui/` action; error banners `role="alert"` (`#States`, `#Components/Banner`).
- "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons; `--space-adjacent` inside a word-button group)." "Parents lay children out with `gap`; components do not carry outer margins." (`#Space and shape`)
- Type: item type names, hints and metadata are `--text-small`, never below; the item editor title is `--text-large`; counters `tabular-nums` (`#Type`). Russian "runs 20 to 40 percent longer: layouts absorb it with wrapping and fixed per-language widths (`--type-label-width`...), not by truncating." (`#Layout and screens`); "text wraps and is never truncated" and the ru copy rules (`#Copy and languages`). Q7 follows these: no clamp on the row text.
- Drag alternative: "Up" and "Down" are the single-pointer alternative (WCAG 2.5.7; `accessibility-patterns.md#Dragging movements`); native elements first, never key handlers on a `<button>` (C7); target size 24px floor (C9).
- Hierarchy by size, weight and colour in grayscale first; one primary per view; group spacing exceeds within-group spacing (`refactoring-ui.md#1`, `#2`). Visual criteria 1 to 7 are the self-critique yardstick (`visual-criteria.md`).
- Departures stated in this change: picker focus moves to the first entry on open (the APG disclosure does not); success feedback of item actions is a hidden `LiveStatus`; one new token `--editor-title-min`.

### Shot list

Desktop 1280x800 (the dropped-head crop at 1024x800), English, teacher account, with realistic data from the first shot: a lesson with a part of nine items (long and short texts with Ё, Й and descenders: "Йогурт и ёмкость", "Съешьте ещё этих мягких французских булок", "Quick brown fox jumps over the lazy dog"), a part with a 60-letter title, an empty part, a part loading and one failed. Taken by `.agents/zshots.md`: full screens `page.setViewportSize` then viewport only; crops with `locator.screenshot()`; `scale: 'css'`. Phone crops use a 360x800 viewport with the same method (engineer decision 5(b): a shot of every state of the closed lists; the researcher's "phone is assertions only" is replaced).

Full screens (4):

1. `items-lesson.png`: an item selected in the middle part, its head revealed, the empty part's actions shown, tree and editor pane with head and `Content` box (main screen).
2. `items-no-selection.png`: nothing selected, the editor prompt, only the empty part showing actions (EP1, PH2, PH3).
3. `items-picker-open.png`: PK1 open beside "Add item", focus on the entry.
4. `items-ru.png` (exception, Russian; reason: the Russian actions and the type label width are the risk, and EH1 or EH2 is decided there): the selected state in `ru`.

Crops (each a state of a closed list or of this design):

- Rows: `item-row-default.png` (IR1), `item-row-hover.png` (IR2), `item-row-pressed.png` (IR3, mouse held), `item-row-selected.png` (IR4), `item-row-focus.png` (IR5), `item-row-selected-focus.png` (IR5b), `item-row-long.png` (IR7: a 200-letter Cyrillic wrapped text and a two-line text), `item-row-other.png` (IR8).
- Part head: `part-head-revealed.png` (PH1), `part-head-hidden.png` (PH2), `part-head-empty.png` (PH3 with `items.empty` and "Add item"), `part-head-loading.png` (PH4 loading), `part-head-failed.png` (PH4 failed, M1), `part-head-long-name.png` (the 60-letter name and the count under it), `part-heads-three.png` (the reveal limit: five parts, three revealed, one empty).
- Editor head and pane: `editor-head-fits.png` (EH1), `editor-head-dropped.png` (EH2, ru at 1024x800), `editor-head-long.png` (EH3), `editor-head-notitle.png` (EH4), `editor-move-failed.png` (M4), `editor-prompt.png` (EP1), `editor-loading.png` (EP3).
- Picker: `picker-flipped.png` (PK2, the page scrolled so the button is low), `picker-tall.png` (PK3, a 1280x200 viewport), `picker-busy.png`, `picker-error.png`, `picker-limit.png` (M5), `picker-focus.png` (the focused entry). PK4 is named unreachable (unit test only) and PK5 has no picture of its own (the closed panel after a scroll is covered by the assertion).
- Messages and dialog: `items-load-failed.png` (M1, in the full part), `items-reload-failed.png` (M2), `item-gone.png` (M3), `item-delete-dialog.png`, `item-delete-busy.png`, `item-delete-error.png`.
- Phones (360x800): `phone-outline.png` (PH5 with rows, the last element clear of the tab bar), `phone-outline-after-back.png` (no selected row, IR6), `phone-picker-panel.png` (PK6), `phone-editor-view.png` (EV1), `phone-editor-long-ru.png` (EV2, Russian, a long part name).
- Before: `before/before-part.png`, one part of the lesson page on `main`.

Output folder: `frontend/screenshots/ui-item-list/`.
