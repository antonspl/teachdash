# Design

## Context

See proposal.md for the motivation and the decisions (E1-E2 the engineer's, M1-M9 the main agent's on the engineer's delegation). On `main` (5c7fd2c2, after #119) the lesson page body is `Page layout="builder"`: the lesson tree, `<main>` (the builder header, then the part list), then the editor pane outside `<main>`. The outline is one `PartList`; each part holds its own rows `ul` (`ui/ItemRows.tsx`, one `button` per row, one tab stop). A row press at 64rem selects and keeps focus on the row (R1-S15). The editor head's title is an `h2` with `tabindex="-1"`, held by the `editorHeading` ref; #119 already focuses it after some actions. The only skip link is the global one in `ui/AppFrame.tsx`.

## Goals / Non-Goals

- Goals: two skip links to the editor head's title, shown only while focused, from 64rem with an item selected; strings in `en` and `ru`; the #118 long-tab-path live check passes.
- Non-goals: a roving tab stop (E1); changing the global skip link; a focus fallback when a link unmounts (M7); the phone editor view; edits to `.agents/design/` (M8).

## Decisions

1. **A shared `ui/SkipLink.tsx` (M3).** An `<a>` with `href="#<id>"` (a native link, so it is in the links list of a screen reader). `onClick` calls `preventDefault` and focuses the element with that id, so the address gets no hash and the router is not reached; Enter and a mouse click behave the same. The prop is the target id. The component has its own CSS module and never takes a `className` (pages set none). `AppFrame`'s link stays as it is.
2. **Target (M4).** `EditorHead`'s `h2` gets an `id` from one constant exported by `ui/EditorPane.tsx`. The link focuses the element with that exported id (the head `h2`, `tabindex="-1"`), found by `getElementById`, so the handler and the other focus paths of #119 share one target. Activating a link only calls `focus()`: `ask` and `leaveItem` are reached only from row presses, "Add item", back and the rail, so no unsaved-changes dialog and no navigation.
3. **Two call sites (M1).** The first `SkipLink` and its `position: relative` wrapper live in `ui/PartOutline.tsx` (`PartList` takes a `before` slot, rendered always; LessonPage passes the link or nothing), not in `LessonPage`: a conditional wrapper there remounted every row and broke the R1-S15 tests (M13). The link is rendered directly before the list, so it is the first tab stop of the outline and precedes every part's head and rows. The second is rendered inside the selected row's `li`, after the row's `button`: `ItemRows` takes a slot (a prop) that it renders there for the selected row only. The row stays one `button` with no button inside (R1-S1); the link is a sibling in the `li`, not part of the row's accessible name.
4. **Shown when (M5).** Both links render only when `wide && editorView.kind === 'item'` (`LessonPage.tsx`, the same conditions that show the head: the gone state included). `editorView` is `loading` or `prompt` otherwise, and the pane is not rendered when the item is not found or below 64rem. The second link also needs the selected row to be listed.
5. **Look (M2).** Both links are hidden with the visually-hidden rule (the CSS is copied per component, as `Content.module.css` and `DataTable.module.css` do) and on `:focus` become an overlay: `position: absolute`, so no element moves. No transition (reduced motion). No new token.
6. **Strings (M6, E2).** `items.editor.skip` in `en.json` and `ru.json`; the Russian is an infinitive, as `frame.skipToMain`.

## Risks / Trade-offs

- **A focused link unmounts** (the item is deleted in another tab, a part is found gone (R1-S39), the window crosses 64rem): focus falls to `<body>`. Accepted (M7); nothing was pressed, so the page rule about a pressed control does not apply. Live-check item 3 records where focus goes. Fallback if wanted: the first row of the former selection's part.
- **The overlay covers text while focused.** The first link covers the first part head's name, the second covers the start of what follows the selected row. In `ru` the focused first link also covers the first letter of the part head's "Удалить" (visual-reviewer-1 F2). The cover lasts only while Tab rests on the link; the next Tab clears it. Accepted.
- **Screen-reader lists.** Both links are named alike and appear in the links list; the second one is inside the list item of the selected row. Accepted: they go to the same place from two positions.
- **The global skip link and this one are two implementations.** Accepted (M3); sharing them is not planned.
- **Browsers that skip links on Tab** (Safari without the Option setting): the keyboard test is the live check (item 7); no workaround.

## Migration Plan

No Flyway migration, no new dependency, no new token, no new icon. No request is added or changed.

## Existing tests this change edits

Each is named at the spec stage; an existing test file not listed here is named in the slice report and the PR before it is edited.

- `frontend/e2e/items.spec.ts`: R9-S33 (near line 1101, the tab order of the outline into the editor) and the editor head order test (near line 503) gain the new stop where an item is selected (M9); the R1-S27 test is checked against the reworded clause. Adds a stop; no assertion is weakened or removed.
- `frontend/e2e/russianFit.spec.ts` (R1-S27, second test) and `frontend/src/pages/PartDialogs.test.tsx` (R9-S2: the sibling check moves one level up to the new anchor wrapper, M12) gain the new stop or the wrapper level only; no assertion is weakened.
- `frontend/src/pages/LessonPage.test.tsx` and `frontend/src/ui/ItemRows.test.tsx`: new tests only; tests that count a row's `li` children or the order of focusable elements in the outline, if any, are read first and named in the slice report.
- Must not change: `frontend/src/frame.test.tsx` (the global skip link) and `frontend/e2e/focusRing.spec.ts` unless a new run is added.

## Stale design text (list only, M8)

`.agents/design/design-code.md` "Components/Builder", the Editor bullet (lines about 344-350), says the editor tab order follows "Up, Down, Delete from 64rem" with no skip link. It is not edited here. Proposed wording for the engineer: add "From 64rem, with an item open, a skip link "Go to the item editor" is the first stop of the part list (after the outline head's "Rename") and a second one follows the selected row; both move focus to the editor head's title (#490)." The PR block "Decisions to check" lists it.

## UI design

### Screens touched

- `/teacher/courses/:courseId/lessons/:lessonId?item=<id>` (teacher), 64rem and wider: the part outline (top of the part list and the selected row's list item) gains two links that show only while focused.
- Unchanged: the phone layout, the editor pane's look, the rows, the rail, the lesson tree and the global skip link. At rest the page looks exactly as on `main`.

### Layout (desktop and 360 px)

- Desktop (64rem and wider): the first link sits at the top-start of the part list, over the first part's head while focused; the second sits at the block-end edge of the selected row's `li`, over the start of what follows (the next row or "Add item") while focused. Both are absolute overlays, `z-index: 1`, each inside a `position: relative` container: the first in a wrapper around the link and the list in `ui/PartOutline.tsx` (`before` slot of `PartList`), the second in the selected row's `li` in `ItemRows.module.css`; width `max-content` capped at the outline column, text wrapping. Nothing is reserved at rest and nothing moves while focused.
- 360 px and below 64rem: no link; the layout is unchanged.

```text
1280, item selected, Tab on the first link        1280, Tab on the second link (row 2 selected)
+------------------------------+                  +------------------------------+
|[ Go to the item editor ]     |  <- overlay      | Vocabulary   3 items         |
|  Vocabulary   3 items        |                  | (T) Theory  Hello...         |
| (T) Theory  Hello...         |                  | (T) Theory  Goodbye          |  <- selected
| (T) Theory  Goodbye          |  <- selected     |[ Go to the item editor ]     |  <- overlay
| (T) Theory  Thanks           |                  | (T) Theory  Thanks           |
+------------------------------+                  +------------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Resting (not focused): nothing visible; the link is in the accessibility tree and the tab order only.
- Focused: the overlay look of the visual plan.
- After activation (success): focus is on the editor head's title, the link is hidden again.
- Empty (no item selected, an empty part): no link. Loading (the editor view is loading): no link. Error (item not found, outline failed): no link. Gone (the item was deleted elsewhere, the head and banner shown): the first link is present; the second only while the selected row is listed (R14-S7). Disabled: not applicable. Phone: no link.

### Copy (i18n keys and text)

- `items.editor.skip`: en "Go to the item editor"; ru «Перейти к редактору элемента». Neutral, sentence case, an infinitive in Russian. No other string.

### A11y (focus order, keyboard, aria-*)

- Tab order from 64rem with an item selected: the global skip link, the rail, the lesson tree, the outline head's "Rename", then the first skip link (the first stop of the part list), each part's revealed actions, its rows (the second skip link right after the selected row's button), its "Add item", the next part, "Add part", then the editor pane. Without a selection the outline order is as before (R1-S27 covers the with-selection run, `?item=i2`).
- Both links are native `<a>` elements; Enter activates, and a click does the same. No `aria-*`, no `aria-controls`, no key handler. The accessible name is the text.
- Activation focuses the head's `h2` (`tabindex="-1"`, a focus target, not a tab stop) (after a keyboard activation the global `:focus-visible` ring shows; after a pointer activation no ring is claimed, since programmatic focus after a click does not match `:focus-visible`, as in R1-S15); selection, address and unsaved text are unchanged and no dialog opens.
- A link that unmounts while focused: focus may fall to `<body>` (M7).
- Target size: not smaller than `--control-height`; contrast of the accent text on the surface 8.0:1; the edge is at least 3:1.

### Components and tokens (reused or new)

- New: `src/ui/SkipLink.tsx` and `SkipLink.module.css`.
- Changed: `ui/EditorPane.tsx` (an exported id on the head's title), `ui/ItemRows.tsx` (a slot after the selected row's button), `ui/PartOutline.tsx` (the `before` slot and the first link's wrapper), `pages/LessonPage.tsx` (the two call sites), `en.json` and `ru.json`.
- Tokens: none new. Used: `--size-visually-hidden`, `--color-surface`, `--color-control-border`, `--border-width`, `--border-width-strong`, `--color-focus-ring`, `--focus-offset`, `--radius`, `--space-group`, `--control-height`, `--text-base`, `--weight-strong`, `--color-accent`.

### Visual plan per screen and state

Screen: lesson page, 64rem and wider, item selected, outline column (`--outline-width`, `--color-background`).

State: link at rest (not focused)
- Hierarchy: none visible. Layout: absolute, 1px clipped (the visually-hidden rule with `--size-visually-hidden`), no space reserved; the outline looks exactly as today. Density: unchanged.

State: link focused (the one new look; the same for both links)
- Hierarchy: tertiary and transient; it reads above what it covers while it has focus, never louder than a primary button (no fill).
- Look: `--color-surface` box, `--border-width` `--color-control-border` edge, `--radius`, padding `--space-group`, `min-block-size: var(--control-height)`, text `--text-base`, `--weight-strong`, `--color-accent`; ring `--border-width-strong` `--color-focus-ring` with the inset offset `calc(-1 * var(--border-width-strong) - var(--focus-offset))` so the pane edge does not clip it. No shadow, no transition.
- Layout: the first link at the top-start of the part list over the first part's head; the second at the block-end edge of the selected row's `li`; `z-index: 1`. No layout shift. Russian is longer: the text wraps (`overflow-wrap: anywhere`), never truncated; width `max-content` capped at the column.
- Forced colours: the edge and the ring stay drawn (an `outline`, not a shadow).

State: after activation (editor head focused)
- Hierarchy: the head `h2` (`--text-large`, 600) is the focused element, with the global ring after a keyboard activation and is the primary of the pane; the link hides again. The pane scrolls its own content, so the heading is brought into view at the pane top.

State: loading, prompt, gone, not-found, phone
- Loading, prompt, not-found, phone: no link, no layout change. Gone: the first link present, the second only while the row is listed.

Left out by name: the phone editor view; an in-flow variant (M2).

### Live-check items

Teacher account, English unless stated, `/teacher/courses/<id>/lessons/<id>`:
1. 1280x800, a part with 50 items, keyboard only (#118 live item 9 repeated): (a) open the page with `?item=<id of row 30>`, Tab from the top: count presses to the first link, Enter, then to "Up", "Down", "Delete"; (b) click or Enter on row 30, then Tab: count presses to the second link, Enter, then to "Up". Record both counts in the PR block. Reason: the shots cannot show key counts.
2. 1280x800 `ru`: both focused links wrap, no overflow, the ring is not clipped, the covered text around them reads again after Tab. Reason: other locales are not shot.
3. 1024x800 and 1023x800: links present, absent; widening from 1000 to 1100 with an item selected shows both; crossing 64rem while a link has focus (where focus goes; `<body>` is accepted, M7). Reason: the width switch is not a shot.
4. 1280x800: a part with 1 item, an empty part, the selected item's part first and last in the list: the first link precedes the first part's head in each case and the second follows the selected row. Reason: layout variants.
5. Links absent: loading (hold the items request), unknown `?item=`, phone 360x800; present: the gone banner (another tab deleted the item), where the first link is present and the second only while the row is listed; a part found gone while a link has focus. Reason: states beyond the shot list.
6. Forced colours or Windows high contrast: the focused links' edge and ring. 200% zoom. `prefers-reduced-motion`.
7. Desktop Safari and Firefox on macOS: reaching both links with the keyboard (Tab versus Option+Tab setting), Enter moving focus to the heading with its ring. VoiceOver or NVDA: the links are announced in the links list and the heading is announced on arrival.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins.

- Native elements first; never key handlers on a `<button>`; a skip link is an `<a>` (`project-rules.md#Resolved conflicts` C7; `checklist.md#Accessibility`: "include skip link for main content").
- "Provide a skip link so keyboard users can bypass repetitive navigation" (`accessibility.md#Skip links (2.4.1)`); pattern: `.skip-link` absolute, hidden by `translateY(-100%)`, `:focus { transform: none }`, accent text on surface, padding `--space-group` (`accessibility-patterns.md#Skip link`). Our departure: the outline is not at the viewport top, so hide with the visually-hidden rule instead.
- Visually hidden rule: `position: absolute; width/height: var(--size-visually-hidden); margin: calc(-1 * ...); overflow: hidden; clip-path` (`accessibility.md#Perceivable`, "Visually hidden class"; `design-code.md#Tokens/Layout` `--size-visually-hidden`). It lives in a `src/ui/` component; pages set no `className` (`project-rules.md#Base rules`).
- Focus: "`:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`, on every interactive element; `outline: none` is never used. Where a row meets a pane edge the outline is inset so it is not clipped" (`design-code.md#States`, Focus). Never `outline: none` without replacement; sticky elements must not cover the focused element (`checklist.md#Focus States`; `accessibility.md#Focus not obscured (2.4.11)`).
- Focus target: the item heading is an `h2` with `tabindex="-1"`, a focus target and not a tab stop; "a view change focuses the new view's heading"; "When the pressed control disappears, focus moves to a named target, never to `<body>`" (`design-code.md#Components/Builder` Editor; `#Accessibility` Focus after actions).
- Tab order: "the tab order follows: Up, Down, Delete from `64rem`"; "The tab order is the visual order" for part heads; "A hidden head is not rendered, so it has no tab stops" (`design-code.md#Components/Builder`; `visual-layout.md#Layout assessment`: DOM and focus order agree with the visual order).
- Tokens only: no raw colours, px or rem; reuse a token first; a new one is role-named and listed in "UI design" (`project-rules.md#Base rules`, C3). Colours: accent for actions and place; `--color-accent` on surface 8.0:1; `--color-control-border` is the edge of a thing a person operates, at least 3:1 (`design-code.md#Colour`, `#Tokens/Colour`).
- Target size 24 CSS px floor; a control is not smaller than `--control-height` (`project-rules.md` C9, C18; `accessibility.md#Target size (2.5.8)`).
- Shadow only on overlays: no shadow on the link (`design-code.md#Space and shape`). One radius `--radius`. Spacing by role (`--space-group` inside a group); parents lay out with `gap` (`design-code.md#Space and shape`).
- Reduced motion: no non-essential motion; a state change stays visible as an instant change (`project-rules.md` C6). The link needs no transition.
- Copy: neutral, sentence case, second person, no apologies; all through i18n in en and ru; Russian action text is an infinitive, formal, text wraps and is never truncated; «» quotes (`design-code.md#Copy and languages`; `project-rules.md` C1, C10, C11).
- Russian is 20 to 40 percent longer: "layouts absorb it with wrapping and fixed per-language widths, not by truncating" (`design-code.md#Layout and screens`).
- Only desktop is shot (1280x800 and state crops); phone width and locales are proven by Playwright phone projects and the live check (`index.md#Visual sources`).
- Precedence: the change's spec > design code > `project-rules.md` > `visual-criteria.md` > vendored sources (`index.md#Precedence`). A change that alters a behaviour stated in a design file updates that file in the same PR.

### Shot list

Desktop 1280x800, `en`:
1. Full: the lesson page, an item selected, focus on the first skip link (keyboard Tab), the link over the first part's head. Reason: the first new look in context.
2. Full: the same page with the focus on the second link right after the selected row (Tab from the focused row), the link over what follows the row. Reason: the second placement and its overlay.
3. Full: the same page after Enter on a link (keyboard run), focus on the editor head's title with its ring, no link visible. Reason: the target and the hidden state in one shot; no separate "before" is needed because the resting look does not change.
4. Element crop (1x, `zshots.md`): the focused first link at the outline top. Reason: edge, ring and padding legible.
5. Element crop (1x, `zshots.md`): the focused second link under the selected row. Reason: the overlay over the next row legible.

Phone width and `ru` are not shot: the Playwright runs of R14-S6 and R14-S8 and live-check items 2 and 3 cover them.
