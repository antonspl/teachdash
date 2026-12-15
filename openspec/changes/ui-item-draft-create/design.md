# Design

## Context

See proposal.md for the motivation and the decisions (E1-E5 the engineer's, D1-D17 the main agent's on the engineer's delegation). On `main` (after #119) `pickType` in `frontend/src/pages/LessonPage.tsx` posts whatever `initialPayload(lang)` returns, with no null check; `createItem` in `api/items.ts` sends `{type, payload}` with no `title`; `useItems` has `append(partId, item)` and one in-flight guard `hold()`; `?item=<id>` is the only selection state, and phones push a history entry marked `{itemEntry: true}`. `useItemDraft` keeps the typed title and payload of the open item and tells `unsaved`; the unsaved-changes guard (`ask`, `leaveItem`, `useLeaveGuardRegistration`, `LeaveGuard`) keys on `itemDraft?.unsaved`. The registry entry type (`items/registry.ts`) already accepts `initialPayload` returning `null` with a `draftPayload`; `ITEM_TYPES` holds only the Theory entry, so no draft type exists yet.

## Goals / Non-Goals

- Goals: open and save a draft of a type with no valid starting payload on the lesson page, reusing the page's guard, footer and error mapping; state the mixed 400 case once for every editor; prove it without a real draft type.
- Non-goals: any draft type (each type issue supplies its entry); a question for browser Back and Forward (#666); an Editor contract change; a stored draft; edits to `.agents/design/` (D18: list only).

## Decisions

1. **The draft is a synthetic item with the id `new`.** The page feeds `useItemDraft` an `Item` `{id: 'new', type, title: null, payload: draftPayload(lang), version: 0}` while a draft exists, so `unsaved` (a comparison with the base), the guard registration, `ask`, `leaveItem`, the "Add item" question and the beforeunload prompt work unchanged. The draft is held in page state outside `useItems`; it is not in the saved count. Alternative: a separate draft state with its own `unsaved`, guard and dialog logic. Rejected: it duplicates what exists.
2. **Selection `new`.** `selection` and the unknown-id rule treat `new` as found only while a draft exists; `new` with no draft is an unknown id and is dropped like any other (R1-S41, EP4 of #118). The draft row is a trailing `li` of `ItemRows` via a new prop; the part's `useRevealedParts` source gets the draft's part (R15-S6).
3. **`pickType` branches on `null` right after `entryFor` (D17, E5).** `null`: no `hold()`, no request; at 50 loaded items the picker's `pickers.fail(messageForCode('ITEM_LIMIT_REACHED'))` and the pressed entry's focus (as for a failed create), else the draft opens and the Title field is focused (D3). A new constant holds the limit 50 (none exists in `frontend/src`). An existing untouched draft is dropped silently at the pick (D11); the question is asked at "Add item" by the existing path.
4. **First Save.** `onSave` gets a draft branch: `items.hold()`, then `createItem(courseId, lessonId, partId, type, payload, title)`; `createItem` takes an optional `title` and sends it only when not null (D13). On 201 one state change: `items.append(partId, created)`, clear the draft, and one `navigate({search: '?item=<id>'}, {replace: true})` that keeps the `itemEntry` marker and the own-query-change state on phones (D12), with `focusItem` set to the editor heading (R16-S4, R-a: the unknown-id effect must not fire a competing replace between the append and the navigate). A late 201 after a leave only appends the row (R16-S11, as R8-S35). Text typed while the POST is held is carried over when the draft is re-keyed from `new` to the id: it stays as unsaved changes on the saved item, and focus moves to the heading only from "Save" or the body (D19, R16-S12).
5. **Errors.** `saveErrorsFor` keeps the 400 mapping (`title`, `payload.<path>`, fallback `errors.VALIDATION_FAILED`) and gains 409 `ITEM_LIMIT_REACHED` -> `errors.ITEM_LIMIT_REACHED` (D8); 5xx and network -> `errors.generic`. A 404 on the first Save reloads the parts and, when the part is gone, enters the existing gone state with `lastShown` holding the synthetic item (D9); when the part is still listed, the footer banner `errors.generic` shows and the draft stays (D21, R16-S13). The gone banner of R8-S19 is reused as it is (D23). A draft whose part is found gone by a part action or a reload takes the same gone state (D22, R17-S10), where `keepGoneOfPart` must read the draft's part too.
6. **The mixed 400 case (D14).** In the form's error effect (`ui/EditorPane.tsx`) the controls marked `[aria-invalid="true"]` inside the Editor's own region (not the Title field, not the footer) are counted against the distinct payload keys given (D20; a title error plus an unshown payload key gives the banner); fewer marked controls than keys adds the banner `errors.VALIDATION_FAILED` to the field marks, and focus stays on the first marked control. The rule is the page's for every `Editor`, so it holds for `PATCH`, the first Save and the answer frame of #135. Cost: one control showing two keys also gives a banner, true but redundant; an Editor that marks a control and its container for one key reaches the key count and hides a missing one, a known limit. It departs from web-client R17 (all at the fields, or the form-level message) on purpose, since the page cannot know an Editor's controls; web-client R17 governs other forms and is not modified. Alternatives: B an Editor contract change to report the shown keys (exact, but touches #120-#479 and #135), C a banner only (loses the field errors).
7. **Footer, head and preview of a draft.** `EditorFooter` takes a draft mode: the note `items.draft.notSaved` with no icon, "Discard" always enabled (D4). `EditorHead` shows the type's full name until the first Save (D2) and the position line `items.editor.positionDraft`, with no Up, Down or Delete. `ItemPreview` is replaced by the heading "How students see it" and the muted line `items.draft.preview`, with no box (D5).
8. **Tests (D15).** Vitest component tests with a stub registry through `ItemTypesContext` (the pattern of `pages/ItemEditor.test.tsx` and `items/registry.test.tsx`) for the behaviour of R15-R17 and the modified scenarios; one Playwright spec on a fixture build under `frontend/e2e/fixtures/` (as `mountContent.ts`: an in-memory Vite build of `App` with a stub registry and `page.route` for `/api/*`) for the shots, 360 px, history and reload. No test-only entry in the production registry (it would show in the picker and the bundle). The folder is test-only and deletable as one unit.

## Risks / Trade-offs

- **201 race (R-a).** After `append` the selected id is still `new` with the draft cleared until the navigate commits; the unknown-id effect could remove `?item`. Mitigation: set the state and call `navigate` together, and R16-S4 asserts one replace and the item selected.
- **A late 201 (R-b).** The draft may be dropped before the answer. Mitigation: the answer only appends the row (R16-S11).
- **Discard on an untouched draft (R-c).** With R8-S1's rule it could not be closed; D4 keeps Discard enabled.
- **Stale 50 count (R-f).** Another tab may fill the part; the 409 on Save is the real check (R16-S6).
- **Phone marker (R-g).** If the 201 replace drops the `itemEntry` marker, Back replaces instead of going back one entry (R16-S3).
- **Browser Back and Forward stay unguarded until #666** (R17-S8): a draft is lost without a question, never shown as another item's text.
- **Fixture build cost.** Mocking `/api/me`, lessons, parts and items for `App` is not tried yet; it is the one test-only cost (D15).
- **The row text.** `--type-label-width` is `3rem`: a long short name of a future draft type may break mid-word; not this change (design-code lists it).

## Migration Plan

No Flyway migration, no new dependency, no new token, no new icon. No endpoint is added or changed: `POST .../parts/{partId}/items` already takes `{type, payload, title}` (items R1). No rollback beyond reverting the change.

## Existing tests this change edits

Each is named at the spec stage; an existing test file not listed here is named in the slice report and the PR before it is edited.

- `frontend/src/pages/saveErrors.test.ts` (or the file that covers `saveErrorsFor`): a case for 409 `ITEM_LIMIT_REACHED` is added; no assertion is changed.
- `frontend/src/pages/ItemEditor.test.tsx`: the mixed-case rule may change the expectations of R7-S13 only if its fixture renders one marked control with several keys; read first and named in the slice report.
- `frontend/src/ui/ItemRows.test.tsx`, `frontend/src/pages/LessonPage.test.tsx`: new tests only; tests that count a row's `li` children or the rows of a part are read first.
- Must not change: `frontend/src/frame.test.tsx`, `frontend/e2e/focusRing.spec.ts` unless a new run is added.

## Decisions to check

List only (D18); `.agents/design/` is not edited here. The stale lines of `.agents/design/design-code.md`, each with the proposed wording of frontend-researcher-1 ("Stale design-source lines"), go into the PR block "Decisions to check":

- `design-code.md:345` (Item row): no draft row. Add: "A draft row (a type with no valid starting payload, `?item=new`) is the last row of its part: the type icon and short name as any row, the muted text 'Not saved yet'; selected while it is open."
- `design-code.md:346` (Item type picker): no limit banner shown at once for a draft type. Add: "A draft type picked in a part of 50 items shows the same banner at once, with no request."
- `design-code.md:347` (Editor): no draft head or draft preview area. Add: "A draft's head shows the type's full name and the muted line 'New item in <part>', with no Up, Down or Delete; its preview area shows the heading and a muted line, not the box, until the first Save."
- `design-code.md:351` (Editor footer): "Saved" or "Unsaved changes" only. Add: "A draft shows the note 'Not saved yet' with no icon, and its Discard is always enabled."
- `design-code.md:401` (Focus after actions): no focus rule for a draft. Add: "A draft opens on its Title field; after the first Save focus goes to the editor heading."

## UI design

### Screens touched

- `/teacher/courses/:courseId/lessons/:lessonId?item=new` (teacher), wide (64rem and wider) and phone (below 64rem): the part outline gains a draft row; the editor pane (or the phone editor view) shows a draft's head, fields, footer and preview line; the picker panel shows the limit banner at once for a draft type; the footer shows a banner on a failed first Save.
- Unchanged: the saved-item screens, the Discard dialog (component and text), the rail, the lesson tree, the picker's look.

### Layout (desktop and 360 px)

- Desktop: the draft row is the last `li` of its part, before "Add item", on the grid of the other rows (icon, type short name, text); selected look as any selected row. The pane is two columns from a 50rem editor width (form left, with the sticky footer; right column sticky: heading "How students see it" and the muted line, no box); a narrower pane is one column capped at `--reading-width`, with the line after the footer. The part's count line is unchanged.
- 360 px: the outline never shows a draft row (the editor view replaces it; Back drops the draft, D6). The editor view is one column: head, Title, Editor, banner (in the flow above the footer), footer above the tab bar with the note on its own line, then the type-name line, the heading "How students see it" and the muted line. No horizontal scroll; Russian wraps.

```text
1280, draft just opened (untouched)
+----------------------+-----------------------------------------------------+
| Vocabulary  2 items  | (icon) Gap fill                                     |
| (T) Theory  Hello... |        New item in "Vocabulary"                     |
| (T) Theory  Goodbye  |                                                     |
| (G) Gap  Not saved   |  Title (optional)        How students see it        |
|     yet  <- selected |  [____________]          Appears here after you     |
| [+ Add item]         |  <type Editor>           save the item.             |
|                      | ---------------------------------------------------|
|                      | [Save] [Discard]   Not saved yet                    |
+----------------------+-----------------------------------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Empty: the untouched draft (fields empty or at `draftPayload`, note "Not saved yet", Save and Discard enabled, the muted preview line).
- Edited: as untouched; the note stays "Not saved yet"; the guard is active.
- Loading (Save in flight): "Save" reads "Saving…", `aria-busy`, natively disabled with its width kept; "Discard" disabled; fields editable; the in-flight guard ignores other item and part requests.
- Error: 400 at the fields (danger border, alert icon, message) with focus on the topmost marked control; the mixed case adds the footer banner "Some of the entered values are not valid."; 409 limit: banner "You have reached the item limit for this part."; 5xx and network: "Something went wrong. Please try again."; 404: the gone state of R8-S19 with "Close item". The draft and the typed text stay in every case.
- Success: the saved row, head "Item n of N in …" with Up, Down and Delete, the note "Saved" with `check`, the preview box, focus on the heading, the hidden status "Item added.".
- Disabled: Save while the `Editor` is busy (R7-S5), as for a saved item.
- Picker at 50 items: the existing panel banner at once, focus on the pressed entry, no draft.

### Copy (i18n keys and text)

- New: `items.draft.notSaved`: en "Not saved yet"; ru «Ещё не сохранено» (the row text and the footer note). `items.draft.preview`: en "Appears here after you save the item."; ru «Появится здесь после сохранения элемента.». `items.editor.positionDraft`: en `New item in “{{part}}”`; ru «Новый элемент в части «{{part}}»». Neutral, sentence case, second person where addressed, ё written, «» quotes.
- Reused: `items.created` ("Item added." / «Элемент добавлен.»), `items.editor.preview.heading` ("How students see it"), `errors.ITEM_LIMIT_REACHED`, `errors.generic`, `errors.VALIDATION_FAILED`, the Discard dialog strings, the busy label "Saving…".

### A11y (focus order, keyboard, aria-*)

- Pick: focus on the Title field (D3); on a phone in the editor view. At 50 items focus stays on the pressed entry.
- Tab order in the pane: the head (no buttons), the Title field, the Editor's controls, "Save", "Discard", then anything in the preview area. From 64rem the two skip links of R14 serve the draft (the second after the draft row).
- The draft row is one native `button` (no `aria-*` beyond `aria-current="true"` while selected); its name is "<short name>, Not saved yet". The heading is an `h2` with `tabindex="-1"`; the muted preview line is plain text, not a live region; the note has no `role`. Banners: `role="alert"` for errors. The hidden status "Item added." goes through the page's status region.
- After the first Save the pressed "Save" leaves the page's form key, so focus moves to the editor heading (a named target, never `<body>`). After Discard of a draft focus goes to the part's "Add item" (open point of proposal.md). The Discard dialog returns focus as R8-S11 says.
- Keyboard: no key handler beyond native buttons and Escape in the dialog; Enter in the Title field submits as R7-S12 says.

### Components and tokens (reused or new)

- No new component and no new token: the draft row, head, footer note and preview line are variants of `ItemRows`, `EditorPane`, `EditorFooter` and `ItemPreview`.
- Tokens used: `--color-accent-subtle`, `--selection-bar-width`, `--color-text-muted`, `--type-label-width`, `--space-inline`, `--text-large`, `--text-small`, `--space-block`, `--action-bar-height`, `--editor-column-min`, `--reading-width`.

### Visual plan per screen and state

Scope: the lesson page, wide and phone. Grayscale check: the draft row is the same box as its neighbours and is told apart by words ("Not saved yet"), not by colour.

1. **Outline, draft row (wide, selected).** Hierarchy: primary the selected row (accent-subtle fill, 3px bar, accent icon); secondary the type short name; tertiary "Not saved yet" in `--color-text-muted` (5.7:1 on `--color-accent-subtle`). Layout: the last `li` of its part, before "Add item"; same grid as rows (icon, type, text); count line unchanged. Density: as rows.
2. **Outline on a phone.** No draft row is visible (the editor view replaces the outline; Back drops the draft, D6).
3. **Editor pane, draft untouched (wide, pane at 50rem and wider).** Hierarchy: head (`--text-large` heading = the type's full name, muted `--text-small` "New item in “part”") > Title field and Editor > footer > preview line. Layout: two columns as saved items. Footer: "Save" (primary), "Discard" (secondary, enabled), note "Not saved yet" (`--text-small`, muted, no icon). Tokens reused: `--text-large`, `--text-small`, `--color-text-muted`, `--space-block`, `--action-bar-height`, `--editor-column-min`.
4. **Editor pane, 64rem to 50rem and the phone editor view.** One column, `--reading-width` cap: head, Title, Editor, banner (in flow on a phone), footer, the type-name line on a phone, the heading "How students see it" and the muted line. Phone: footer above the tab bar, note on its own line.
5. **Draft edited.** As 3. The note stays "Not saved yet". Guard active.
6. **Saving.** "Saving…", `aria-busy`, Discard disabled, fields editable.
7. **Errors.** 400: field errors at Title and Editor controls (danger border, icon, message in `--text-small`), focus on the topmost; the mixed case adds the footer banner (`role="alert"`). 409 limit, 5xx, network: the banner; 404: the gone state. The draft and typed text stay.
8. **After 201.** The row becomes a saved row (type text from the entry), the head gains "Item n of N" with Up, Down and Delete, the note reads "Saved" with `check`, the preview box appears, focus is on the heading.
9. **Picker at 50 items.** The existing panel banner (`StatusMessage` danger) at once, focus on the pressed entry.
10. **Discard dialog.** Unchanged component and text.

Left out by name: the Discard dialog (unchanged), the tree drawer.

### Live-check items

| # | Route / account | State | Why not a shot |
|---|---|---|---|
| L1 | `/teacher/courses/<id>/lessons/<id>`, teacher, en, 360 px | no real draft type exists on the dev stack until #120 and the others land: check with the first type issue; here only the fixture build | the real flow cannot be run in the live check |
| L2 | same, ru, 360 px and 80rem | draft row text «Ещё не сохранено», head line with a 40-letter part name, muted preview line, note; wraps, no horizontal scroll | other locale and width are not shot |
| L3 | same, en, 1024 px (tree drawer) and 1100 px | single-column pane (below 50rem): the muted line after the footer; the sticky footer clears the line | other width |
| L4 | same, phone, edited draft, system Back | Back with an edited draft: no question (#666), draft gone, outline shown | phone behaviour, not a shot |
| L5 | same, 360 px | first Save 201 on a phone: one history entry back leads to the outline; focus on the editor view heading | phone and history, not a shot |
| L6 | same, en, 80rem | 400 with a mixed payload error: field errors plus the banner; focus on the first marked field | needs an Editor with several controls (fixture) |
| L7 | same, en, 80rem | 50-item part, draft type picked: banner at once, no request in the network panel | state needs 50 items |
| L8 | same, en, 80rem | 404 on the first Save (part deleted in another tab): the gone state and "Close item" | two-tab state |

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins.

- "Selected (an item row in the builder) = `accent-subtle` fill plus the same 3px bar. The 3px bar is reserved for these two meanings and is never used as decoration." (`design-code.md#Direction`)
- "Status is never colour alone: success, neutral and danger always carry an icon and a word." (`design-code.md#Direction`)
- "Item row: a `button` row (no buttons inside): ... the type column is the type icon ... and the short type name ... then the item text ... Selected: `--color-accent-subtle` fill and a 3px accent bar over the left edge. The text wraps and is never clamped. Phones have no selected row." (`design-code.md#Components/Builder`)
- "Editor: head: the type icon (muted), the item title (`--text-large`), 'Item n of N in Part' (muted `--text-small`) and the word buttons 'Up', 'Down', 'Delete' (muted)... The student preview is 'How students see it', a `--color-surface-sunken` box in `--text-reading`... A phone shows the item type's name on a small muted line above the preview." (`design-code.md#Components/Builder`)
- "Editor footer: 'Save' (primary), 'Discard' (secondary) and a status note ('Saved' with `check`, or 'Unsaved changes', `--text-small`, muted)." (`design-code.md#Components/Builder`)
- "Item type picker: ... A failure leaves it open with a `role="alert"` banner at its bottom and focus on the pressed entry." (`design-code.md#Components/Builder`)
- "Loading (a request in flight): the button is disabled, its label becomes the progressive form ('Saving…'), `aria-busy="true"`, and its minimum width is kept." (`design-code.md#States`)
- "Error: an input gets a `--border-width-strong` `--color-danger-text` border..., an alert icon... and the message below it...; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner." (`design-code.md#States`)
- "Error banners are `role="alert"`; success and neutral banners are `role="status"`." (`design-code.md#Components/Banner`)
- "Dialog: ... The safe choice comes first... First focus skips the head close button and goes to the first field, or to the safe choice." (`design-code.md#Components/Dialog`)
- "Picking an item type moves focus to the new item's first field... A dialog that closes returns focus to the element that opened it... When the pressed control disappears, focus moves to a named target, never to `<body>`; a view change focuses the new view's heading." (`design-code.md#Accessibility`)
- "Every sticky or fixed bottom bar (... builder editor footer) reserves its height on the scrolling container with `scroll-padding-bottom`." (`design-code.md#Accessibility`)
- "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons)." (`design-code.md#Space and shape`)
- "UI copy is neutral, sentence case, second person, no apologies (C1, C10)." Russian: "formal «вы», «» quotes, `…` for the ellipsis, a non-breaking space between a number and its unit, always write ё; a busy label is a noun («Сохранение…»)." (`design-code.md#Copy and languages`)
- "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping and fixed per-language widths, not by truncating." (`design-code.md#Layout and screens`)
- "At 360 every page fits without horizontal scroll." (`design-code.md#Layout and screens`)
- "A token is still added only when no existing one fits (project rules C3)." (`design-code.md#Tokens`; `project-rules.md` C3)
- "Native elements first... Never add key handlers to a `<button>`." (`project-rules.md` C7)
- "Error messages say what happened and how to fix it, not just the problem" and "Warn before navigation with unsaved changes (`beforeunload` or router guard)." (`checklist.md` Content & Copy, Forms)
- "Focus moves once, to that field, which reads its description; no error summary takes the focus after it." (`accessibility-patterns.md#Error handling`)
- "work kept when something fails (no wiped form)" (`critique-rubric.md#Nielsen's 10 heuristics`, heading 5, Error prevention)
- "Say what went wrong and how to fix it (C10)." and "An action keeps the same name through the whole flow, so a button that says \"Publish\" leads to a message that says \"Published\"." (`frontend-design-copy.md#Writing in the interface`)
- "One clearly primary element per screen... a primary action the only one of its kind in its group." (`visual-criteria.md#1. Hierarchy`)
- "Do empty, loading and error states keep the layout steady, with no jumps?" (`visual-criteria.md#6. Density`)
- "Empty states are text plus a `src/ui/` action. No image assets." (`project-rules.md` C14)
- Desktop only is shot; phone and locales are met by phone Playwright assertions and the live check. (`index.md#Visual sources`)

### Shot list

Desktop 1280x800, `en`, taken from the fixture build (stub registry, mocked API), since no real draft type exists (D15). No "before" shots: the saved-item screens do not change.

Full screens (3):

1. S1 `lesson-draft-open`: the draft just opened, untouched; the draft row selected in its part, the editor pane with the head, empty fields, the footer "Not saved yet", the preview heading with the muted line.
2. S2 `lesson-draft-errors`: an edited draft after a 400 with a mixed payload error; field errors, the footer banner, the row still "Not saved yet". Shows the D14 rule.
3. S3 `lesson-draft-saved`: after the 201; the saved row, the head with Up, Down and Delete, the note "Saved", the preview box, the focus ring on the heading. Shows the transition.

Element crops (4, 1x, `.agents/zshots.md`):

4. C1 `draft-row`: the draft row beside a saved row, selected look, in the outline. Reason: the only new row look.
5. C2 `draft-footer-preview`: the footer (Save, Discard, "Not saved yet") with the preview column's heading and muted line. Reason: the two new states of changed components.
6. C3 `draft-limit-banner`: the picker panel with the limit banner shown by a draft type at once. Reason: the same banner from a new trigger; one crop proves it.
7. C4 `draft-footer-saving`: the footer while the first Save runs ("Saving…", Discard disabled, the note still "Not saved yet"), with the footer banner of a 409 or 5xx below it as the same crop's second state. Reason: the changed footer's Saving and banner states, not covered by S2 (a mixed banner above the fields) or by the saved item's Saving shot.
