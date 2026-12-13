# Design

## Context

See proposal.md, "Why". The lesson page on `main` (91bef224):

- Tree: `frontend/src/ui/LessonTree.tsx` renders the course label, the lessons (chevron button and `Link`, the current one with `aria-current="page"`, about :136-144) and the part links of an expanded lesson with no `aria-current` (about :184-192; their `href` is the lesson URL). CSS: the current lesson's white tab at `LessonTree.module.css` about :50-53, the guide line about :107-112, the muted small part link about :124-130. The page renders it in place from 80rem (`TreePane`) and in a modal drawer from 64rem (`TreeDrawer`, `frontend/src/ui/TreePane.tsx`: close icon button first, then the tree); below 64rem there is no tree (`LessonPage.tsx` about :969-973).
- Data: the page loads the course, the lessons and the open lesson's parts together (`LessonPage.tsx` about :187-224), then the items per part of the open lesson only (`useItems`).
- Selection: `?item` only (`LessonPage.tsx` about :517-520). `items.resolve(id)` gives `found` (with `partId`), `loading`, `failed` or `unknown`. The selection is dropped on a part delete or a part found gone (`dropSelectionOf`, about :407-417), an item delete and an unknown id (about :555-565). Parts move Up and Down; items move only within their part (no cross-part move, #595).
- Outline head: `frontend/src/ui/BuilderHeader.tsx` holds the optional "Show lessons", the course line and the `h1` (`TitleBar`). Below 64rem it is `display: contents` and the `TitleBar` is the phone title bar.
- Dialogs: `CreateLessonDialog` and `RenameLessonDialog` (`frontend/src/pages/LessonDialogs.tsx` about :116-175) take `opener`, `onCancel`, `onCreated`/`onRenamed` and `onNotFound`/`onGone`; focus returns to `opener` through `Dialog returnFocusTo`; the shared `TitleDialog` runs no title rules, shows field codes under Title and other failures as a banner, and locks while a request runs.
- Statuses: the outline's visible status slot above the parts (`status`, part kinds only today) and the hidden `LiveStatus` region used for item actions (`announcement`). The document title is the app name (`App.tsx`); the page sets none from the lesson, so a rename has no document title to update (proposal decision 12).

R9 on `main` was checked scenario by scenario (proposal decision 2). Reworded: R9-S8 (only "the tree has no 'Add lesson' button" goes), R9-S12 (the pick marks nothing by itself; the marker follows the selected item, R19) and R9-S15 (the tab order gains "Add lesson" and "Rename"). Not changed, with the reason: R9-S3 ("Loading…" is the only text in the outline, no "Add part"; "Rename" is not rendered while loading, R20-S14); R9-S5 (run 1, parts failed: the tree "keeps the course name and its controls", "Add lesson" among them; run 2, lessons failed: "only the course name and 'Hide'", and "Add lesson" waits for the lessons, R20-S2); R9-S6 (not found: no tree, no "Rename"); R9-S10 and R9-S11 (drawer focus unchanged, proposal decision 8); R9-S13 and R9-S39 (no tree on phones; "Rename" under the title bar does not contradict them); R9-S1, R9-S2, R9-S4, R9-S7, R9-S9, R9-S14 and R9-S16 to R9-S41 (the outline and its heads are unchanged).

## Goals / Non-Goals

**Goals:**
- One source for the marker: the selected item's part, so every path that changes the selection (select, delete, part delete, reload, unknown id, a later cross-part move) moves the marker with no code of its own.
- Reuse the course page's create and rename dialogs unchanged.

**Non-Goals:**
- Counts on lesson rows (#656, #657).
- "Preview" (#136).
- Any change to the drawer's focus on open, to the tree's expand state or to its scroll on a selection change.

## Decisions

1. **The marker comes from the selection** (proposal decisions 4, 5). `LessonPage` passes `currentPartId = selection?.kind === 'found' ? selection.partId : undefined` to `LessonTree`, which sets `aria-current="true"` and a marker class on the part link with that id under the current lesson only. The look: `--color-text`, `--weight-strong`, and a `--selection-bar-width` bar in `--color-accent` drawn over the `--border-width` `--color-tree-guide` line (for example an inset `::before` on the link that overlaps the guide line), no fill; the row height does not change. Alternative: a separate "current part" state set on pick; rejected because it could disagree with the selection. How to undo: stop passing `currentPartId`.
2. **No marker on phones** (proposal decision 6): there is no tree below 64rem; nothing is added there. How to undo: nothing to undo.
3. **Cross-part move** (proposal decision 7): no scenario here. Note for #595: the marker derives from the selected item's part, so an item moved to another part moves the marker once `items.resolve` returns the new part; #595 adds a scenario for it. How to undo: nothing to undo.
4. **Drawer focus and tree scrolling** (proposal decision 8): `TreeDrawer`'s `initialFocus` stays the current lesson link; the tree's `scrollCurrentIntoView` keeps reading `[aria-current="page"]` (the lesson link), so the new `aria-current="true"` on a part never drives a scroll; nothing expands a lesson on a selection change. How to undo: point `initialFocus` at the marked part.
5. **"Add lesson" in the tree** (proposal decision 9). `LessonTree` gets an optional `onAddLesson` (and a ref for the button), rendered as a quiet `Button` with `icon="plus"` and `lessons.add` after the lesson list, only when `lessonsStatus === 'ok'`; it is a child of the tree's content, so the content's `--space-group` gap separates it from the last row. `LessonPage` keeps `creatingLesson: { opener }` and renders `CreateLessonDialog` with `onCreated` inserting the lesson into `lessons` by its `position` (as the course page does), setting the hidden `announcement` to `lessons.created`, and closing the dialog; `onNotFound` is `showGone`. Focus returns to the opener through `returnFocusTo`. Alternative: open the new lesson (its `h1` takes focus); rejected for consistency with R6-S2. How to undo: navigate to the new lesson in `onCreated`.
6. **The dialog over the drawer** (proposal decision 10). The create dialog is a modal `<dialog>` opened while the drawer `<dialog>` is open, so it stacks over it; Escape closes only the top dialog (the drawer's `onCancel` must not run for an Escape that the create dialog handled; live-check item 1 checks a double Escape in Chrome). After the dialog closes, focus goes to its opener when it is still connected; otherwise to the in-place tree's "Add lesson" at 80rem and wider (to "Show lessons" when the tree is hidden), to "Show lessons" when the drawer closed within 64-80rem, and to the `h1` below 64rem, never `<body>` (R20-S10, R20-S26). The below-64rem target (proposal decision 10): where does focus go when the width dropped below 64rem while the dialog was open, where neither "Add lesson" nor "Show lessons" exists? Options: (a) the `h1`, as the page already does when the width leaves the drawer band with the drawer open (`LessonPage.tsx` about :975-983); (b) the head's "Rename"; (c) the create dialog closes together with the drawer. Choice: (a), because it matches the page's existing behaviour and is the easiest to undo; decided by the main agent on the engineer's delegation. How to undo (a): change the fallback target in one place. Alternative logged: close the drawer before opening the dialog. How to undo: close the drawer first and return focus to "Show lessons".
7. **"Rename" in the head** (proposal decisions 11, 12). `BuilderHeader` gets an optional `actions` node rendered as its own wrapping row under the `TitleBar` (`--space-inline` below the `h1`, `--space-button-gap` row and column gaps, left-aligned); below 64rem the row is the first row of the outline under the title bar. `LessonPage` passes a quiet `Button` with `icon="pencil"`, the word `lessons.rename.action` and `ariaLabel` `lessons.rename.actionFor`, only when the page has loaded with no load error and no not-found; while the first load runs it passes an empty row of `--control-height`, so nothing moves when the button appears; in the phone editor view it passes none. `RenameLessonDialog` gets the open lesson; `onRenamed` replaces the lesson in `lessons` (the `h1` and the tree read it from there), sets a new status kind `lessonRenamed` shown by the outline's status slot as `lessons.renamed`, and closes the dialog; `onGone` is `showGone`. #136 adds "Preview" to the same row. Alternatives: beside the `h1` (no room in the 24rem outline, Russian does not fit); a new key "Rename lesson" as the name (consistency with the course page won). How to undo: move the row or the name.
8. **Statuses** (proposal decisions 9, 12): a create from the tree is announced by the hidden `LiveStatus` region (the tree has no visible status slot); a rename uses the outline's visible status slot, like a part action, replacing any part status there. How to undo: show the create status in the outline's slot as well.
9. **Copy and tokens** (proposal decision 13): no new i18n key and no new or changed token, radius or shadow; no new dependency; no Flyway migration.

## Risks / Trade-offs

- [Nested modal dialogs: Chrome force-closes a `<dialog>` on a repeated Escape; a double Escape while "Creating…" runs could close the drawer under the busy dialog] → Escape is ignored by the busy create dialog (R20-S7); the drawer's `onClose` guard already handles a forced close; live-check item 1.
- [The current lesson collapsed by the teacher hides the marker, and the lesson row does not say a part inside is current] → Accepted: it is the teacher's own disclosure state (frontend-researcher risk; R19-S15).
- [The head row with "Rename" and #136's "Preview" holds both only on two lines in Russian at the 24rem outline (estimated, not measured)] → The row wraps with `--space-button-gap` gaps (R20-S12, R20-S25); #136 checks its own fit.
- [#136 and #568 edit the same head and tree files] → Whichever lands second rebases (proposal decision 2).
- [The accessible name "Rename: <title>" equals a part's "Rename: <title>" when a part has the lesson's title] → Accepted for consistency with the course page (Q10 a).

## Migration Plan

None: a frontend change deployed with the frontend. Rollback is reverting the change.

## UI design

### Screens touched

- `/teacher/courses/:courseId/lessons/:lessonId` (the lesson builder): the tree (in place from 80rem, the drawer from 64rem), the outline head (from 64rem) and the phone title bar area (below 64rem), and the reused create and rename lesson dialogs opened from there.

### Layout (desktop and 360 px)

Desktop, 1280 (tree in place):

```
+--------+----------------+------------------------+------------------+
| rail   | tree           | outline                | editor           |
|        | Course         | Greetings  (h1)        |                  |
|        | English B1     | [pencil Rename]        |                  |
|        | > Greetings    |                        |                  |
|        | | Vocabulary   | Vocabulary ...         |                  |
|        | ┃ Dialogues    | Dialogues  [selected]  |                  |
|        | | Quiz         | Quiz ...               |                  |
|        | > At the market| [+ Add part]           |                  |
|        |                |                        |                  |
|        | [+ Add lesson] |                        |                  |
+--------+----------------+------------------------+------------------+
  ┃ = the 3px accent bar of the marked part over the guide line
```

- 64-80rem: the head is "Show lessons", the course line, the `h1`, then the "Rename" row; the drawer holds the close button, the tree and "Add lesson" last.
- 360 px: the title bar (back, parent line, `h1`), then the "Rename" row as the first row of the outline view, then banners and parts; no tree, no marker, no "Add lesson"; no "Rename" in the editor view.

### States per screen (empty, error, loading, disabled, success)

- Tree, no selection / selection loading / failed / unknown / item or part deleted: no marker (R19-S3, R19-S5 to R19-S7, R19-S10 to R19-S12).
- Tree, an item resolved: the marker on its part (R19-S1); follows rename and move (R19-S8, R19-S9).
- Tree, lessons loading or failed: "Loading…" or the course name only, as today; no "Add lesson" (R20-S2).
- Head, page loading: the "Rename" row reserved and empty (R20-S14); load error and not-found: no "Rename".
- Create and rename dialogs: as on the course page: empty or prefilled, field error, limit banner (create), generic banner, busy ("Creating…", "Renaming…" with `aria-busy`), success (R20-S3 to R20-S8, R20-S15 to R20-S21).
- Success: create → the new row last, hidden status, focus on "Add lesson" (R20-S4); rename → `h1` and tree row updated, visible status, focus on "Rename" (R20-S16).
- Gone (404): the lesson not-found state, focus on its `h1` (R20-S8, R20-S21).
- Empty course: none: a course with no lessons has no lesson page.

### Copy (i18n keys and text)

No new key. Reused (en; ru):

- `lessons.add`: "Add lesson"; «Добавить урок» (the tree button)
- `lessons.rename.action`: "Rename"; «Переименовать» (the head button's word)
- `lessons.rename.actionFor`: "Rename: {{title}}"; «Переименовать: {{title}}» (its accessible name)
- `lessons.create.*` and `lessons.rename.*`: the dialogs, as on the course page ("Add a lesson" / «Новый урок», "Rename lesson" / «Переименовать урок», "Title" / «Название», "Cancel" / «Отмена», "Create lesson" / «Создать урок», "Rename" / «Переименовать», "Creating…" / «Создание…», "Renaming…" / «Переименование…»)
- `lessons.created`: "Lesson “{{title}}” added."; «Урок «{{title}}» добавлен.»
- `lessons.renamed`: "Lesson renamed to “{{title}}”."; «Урок переименован: «{{title}}».»
- `errors.*`: the field codes, `LESSON_LIMIT_REACHED` and the generic error, as today.

Tone neutral in both languages; `parity.test.ts` and `copyRules.test.ts` pass unchanged.

### A11y (focus order, keyboard, aria-*)

- Marker: `aria-current="true"` on one part link at most; the lesson link keeps `aria-current="page"`; not by colour alone (weight and bar). The marked link keeps the tree's inset focus ring (`calc(-1 * var(--border-width-strong))`), which must not collide with the bar (shot 8).
- Tab order: R9-S15 and R20-S24. "Add lesson" is the tree's last stop; "Rename" follows the head's existing controls ("Show lessons" when shown) and precedes the parts; at 360 px it follows the back button.
- Dialogs: native `<dialog>`, first focus on Title, Tab stays inside, Escape closes an idle dialog and returns focus to the opener; a pending request keeps it open. Over the drawer, one Escape closes only the dialog (R20-S9). Focus never falls to `<body>` (R20-S10, R20-S26).
- Statuses: create → the hidden polite `role="status"` region; rename → the visible status above the parts with `role="status"`.

### Components and tokens (reused or new)

Reused: `LessonTree`, `TreePane`, `TreeDrawer`, `BuilderHeader`, `TitleBar`, `Button` (quiet, with `icon`), the `plus` and `pencil` icons, `CreateLessonDialog`, `RenameLessonDialog`, `StatusMessage`, `LiveStatus`. Changed: `LessonTree` (marker prop and the "Add lesson" slot), `BuilderHeader` (an optional action row). No new component and no new token; tokens used: `--color-text`, `--color-text-muted`, `--weight-strong`, `--text-small`, `--line-height-small`, `--selection-bar-width`, `--color-accent`, `--border-width`, `--color-tree-guide`, `--color-surface-sunken`, `--color-neutral-background`, `--border-width-strong`, `--space-group`, `--space-inline`, `--space-block`, `--space-button-gap`, `--control-height`, `--icon-size`, `--row-action-size`, `--tree-width`, `--color-rail`, `--color-surface`, `--radius`, `--text-title`, `--text-large`, `--outline-width`.

### Visual plan per screen and state

The tokens below are all existing ones; this plan adds no new token.

**Lesson page, 1280 (tree in place), an item selected in part 2**
- Primary: the h1 (`--text-title` 600). Secondary: the outline's parts and the selected row. Tertiary: the tree and "Rename".
- Tree pane unchanged: `--color-rail`, `--tree-width`, `--space-group` padding, `--space-group` gap between blocks.
- Marked part link: `--color-text`, `--weight-strong`, `--text-small`, and a `--selection-bar-width` bar in `--color-accent` over the `--border-width` `--color-tree-guide` line. No fill. Hover is `--color-surface-sunken`; the focus ring is inset `calc(-1 * var(--border-width-strong))`.
- "Add lesson": quiet Button, `plus` (`--icon-size`) + word, `--control-height`, after the lesson list at the content's `--space-group` gap, left-aligned.
- Density is unchanged: part rows stay `--row-action-size` high.

**Tree, no selection / selection loading / item or part deleted**
- No marker. Every part link is muted `--text-small` regular. The current lesson stays the white tab (`--color-surface`, `--radius`) with its name in 600.
- Nothing is greyed out, and the layout does not move when the marker comes or goes (weight only; the bar is drawn over the existing line).

**Tree, lessons loading or failed**
- "Loading…" note or the course name only, as today. No "Add lesson".

**Outline head, from 64rem**
- Optional "Show lessons" (quiet `sidebar` + word), the course line (muted `--text-small`), the h1, then the action row.
- Action row: quiet `pencil` + "Rename" (`--control-height`, text colour; hover `--color-surface-sunken`; press `--color-neutral-background`). It sits `--space-inline` under the h1 and is left-aligned. #136's "Preview" joins it at `--space-button-gap`, and the row wraps with the same row gap.
- The header keeps `--space-block` below it. While loading, the row height (`--control-height`) is reserved and empty.

**Outline head, below 64rem (outline view)**
- Title bar unchanged (back, parent line, h1 `--text-large`).
- The first row of the outline body holds "Rename" (quiet `pencil` + word) inside the `--space-group` gutters, `--space-block` under the title bar, before banners and parts. It is absent in the editor view.

**Create / Rename lesson dialogs**
- The `Dialog` is reused as is: `--dialog-width`, `--space-block` padding, one Title field, and buttons Cancel then "Create lesson" / "Rename" at `--space-button-gap`.
- Busy shows "Creating…" / "Renaming…" with `aria-busy`, keeping the width. Errors show under Title or as a danger banner.

Left out (R21 is out of this change, proposal decision 1): the frontend-researcher's "Lesson rows with counts" plan.

### Live-check items

Each item gives the URL, the role, the locale, the state, and why it is not a shot.

1. `/teacher/courses/<c>/lessons/<l>?item=<i>`, teacher, en, at 1024 px. Drawer open: the marker shows in the drawer; "Add lesson" in the drawer opens the create dialog stacked over it. Check Escape (single and double, Chrome), Cancel and create, with focus returning to "Add lesson" and the new row in view. Not a shot: the drawer band is not 1280.
2. Same, at 360 px, en and ru. Outline view: "Rename" under the title bar, the Russian label wrapping without overflow; editor view (`?item`): no "Rename"; no tree, marker or "Add lesson"; no horizontal scroll. Not a shot: phone width.
3. Same, at 1280, ru. A keyboard Tab walk: tree … «Добавить урок», then «Переименовать: …», then the parts. Visible focus ring on the marked part link next to the bar. Not a shot: an order, not a look.
4. Same, at 1280, en, Safari. Click "Rename" then Cancel, click "Add lesson" then Cancel: focus returns to the opener (Safari does not focus clicked buttons). Not a shot: browser-specific focus.
5. Deep link with `?item` and a slow items answer (throttled), teacher, en, 1280: no marker until the item resolves, then the marker. Delete the selected item and the marker goes; delete its part and the marker goes; move the part Up and the marker follows. Not a shot: timing and sequences.
6. Real backend, teacher, en, 1280: create a lesson from the tree (the row appears last), rename from the head (the h1 and tree row update, the status shows). Not a shot: an end-to-end data path.
7. `/teacher/courses/<c>/lessons/<l>`, teacher, ru, at 640 px (200% zoom of 1280): no clipping of "Rename". Not a shot: zoom.
8. 1920 px, teacher, en: the tree "Add lesson" and the head row keep their places. Not a shot: another width.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#Direction`: "“Current place” = in the rail, the current page is a white tab plus a 3px accent bar; in the tree, the current lesson is a white tab only and the current part is the 3px accent bar over the guide line only. “Selected” (an item row in the builder) = `accent-subtle` fill plus the same 3px bar. The 3px bar is reserved for these two meanings and is never used as decoration."
- `design-code.md#Direction`: "Status is never colour alone"; "One accent, petrol … used rarely, for actions and place, never for status".
- `design-code.md#Components/Tree (lesson tree)`: "Lesson row: a chevron button … and the lesson name, a link that opens the lesson's first part; a muted state or count on the right. The current lesson is an expanded white tab (surface fill, `--radius`), its name 600."
- `design-code.md#Components/Tree (lesson tree)`: "The current part is text colour, 600, with a 3px accent bar over the guide line (`aria-current`). Below the lessons: a quiet "Add lesson" button (icon + word)."
- `design-code.md#States`: "Selected / current: `aria-current` (`page` in the rail, `true` for a part or item) plus the look in Direction."
- `design-code.md#Accessibility`: "`aria-current="page"` on the current rail item; `aria-current="true"` on the current part and the selected item".
- WAI-ARIA 1.2 `aria-current` (https://www.w3.org/TR/wai-aria-1.2/#aria-current): "Authors SHOULD only mark one element in a set of elements as current with aria-current." `true`: "Represents the current item within a set."
- `design-code.md#Components/Builder`: "Outline head: the lesson title (`--text-title`, the page title of the builder; on phones it is in the title bar) and "Rename" and "Preview" quiet buttons (icon + word)."
- `design-code.md#Components/Builder`: "Below `64rem` there is no drawer. The builder is two views, the outline and the editor"; "Phones have no selected row."
- `design-code.md#Components/Builder`: "Focus: opening the drawer focuses the current lesson or part in the tree."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Create and page-level quiet actions are icon + word in text colour, including repeated "Add item", "Add lesson", "Add part" and "Add option". Their icon is `plus`."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Edit actions on part and item heads (Rename, Up, Down, Delete) are words only, in muted text colour". This applies to part and item heads, not to the outline head.
- `design-code.md#Buttons, icons and tooltips/Tooltips and icon-only buttons`: "At 360 px, use an icon-only button only for close, chevrons, back, pager … Other buttons show their label."
- `design-code.md#Components/Page header`: "Below `64rem` the action sits under the title bar next to the count and wraps under it when long."
- `design-code.md#Space and shape`: "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons; `--space-adjacent` inside a word-button group)."
- `project-rules.md#Base rules`: "Controls go exactly where the spec says."
- `design-code.md#States`: "Loading (a request in flight): the button is disabled, its label becomes the progressive form …, `aria-busy="true"`, and its minimum width is kept so the layout does not jump."
- `design-code.md#Components/Dialog`: "First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields."
- `design-code.md#Accessibility`: "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element"; "When the pressed control disappears, focus moves to a named target, never to `<body>`; a view change focuses the new view's heading".
- `design-code.md#Components/Builder`: "The tree is never disabled as a whole and nothing in it is greyed out while a request runs."
- `design-code.md#Type`: "Numbers in columns and counters use `font-variant-numeric: tabular-nums`." "Never below `--text-small`."
- `design-code.md#Copy and languages`: "a non-breaking space (U+00A0) between a number and its unit"; "text wraps and is never truncated"; "Always write ё".
- `design-code.md#Layout and screens`: "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping … not by truncating."
- `design-code.md#Layout and screens`: "The builder follows the same layout on phones: tree hidden, outline and editor as separate views".
- `refactoring-ui-patterns.md#Text wrapping and truncation`: "Truncate: navigation items". This is overridden by the design code's no-truncation rule (C0).
- `frontend-design-principles.md#Process: plan, review against the brief, build, critique`, trait 5 (to avoid): "meta strings joined with middle dots ('A · B · C')". So the count uses a comma.
- `visual-criteria.md#6. Density`: "Do empty, loading and error states keep the layout steady, with no jumps?"
- `visual-passes.md#Distill`: "If it is said elsewhere, do not repeat it here."
- `critique-rubric.md#1. Visibility of system status`: "the current location in navigation (active states)".
- `critique-rubric.md#4. Consistency and standards`: "the same actions giving the same results everywhere".
- `checklist.md#Typography`: "Non-breaking spaces"; "`font-variant-numeric: tabular-nums` for number columns".
- `checklist.md#Content Handling`: "Text containers handle long content".
- `project-rules.md`: C3 "Reuse an existing token first"; C5 (tokens unchanged); C7 "Native elements first"; C10 neutral copy, second person.
- ui-ux-pro-max (ux, "Contextual Live Badge Updates"): "Don't announce a bare number or make every badge a competing live region".

Notes for this change: the rules on counts (the count on the right, `tabular-nums`, the comma instead of middle dots, live badges) apply to R21, which is out of this change (proposal decision 1). The line "Focus: opening the drawer focuses the current lesson or part" is met by the current lesson link (proposal decision 8). Superseded design-code lines 286, 344 and 349 are listed in proposal.md "For people".

### Shot list

Desktop 1280x800, en unless noted, folder `frontend/screenshots/ui-lesson-builder-marks/`. The frontend-researcher's count shots (its 15-17) are left out with R21.

Full screens:
1. The lesson page with an item of part 2 selected: marker on part 2, "Add lesson" below the lessons, "Rename" under the h1. The main changed screen.
2. The same in ru. Russian labels.
3. The Rename lesson dialog open over the page. A reused dialog in a new context, with the Title filled.
4. The Add a lesson dialog opened from the tree. A new opener; focus is on Title.

Before (crops from `main`, where the look changes):

5. The tree on `main` (no marker, no "Add lesson").
6. The outline head on `main` (no "Rename").

State crops:

7. The tree with no item selected. Marker absent.
8. The tree with the marked part link keyboard-focused. The ring and the bar must not collide.
9. "Add lesson" keyboard-focused in the tree. Focus state of a new control.
10. "Rename" keyboard-focused in the head. Focus state of a new control.
11. The Rename dialog busy ("Renaming…", width kept). Pending state.
12. The Rename dialog with the TOO_LONG field error. Error state.
13. The create dialog with the "You have reached the lesson limit." banner. Error state.
14. The outline head while loading (reserved row, no "Rename"). Loading state with no jump.
