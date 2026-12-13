# Design

## Context

See proposal.md, "Why". Three delete dialogs exist:

- Lesson (course page): `DeleteLessonDialog` wraps the shared `DeleteDialog` in `frontend/src/pages/LessonDialogs.tsx` (about :176-248): `<Text>{body}</Text>`, the danger `StatusMessage` on a failure, `DialogActions` with the safe button first and focused. A delete 404 calls `onGone` (`CoursePage.tsx` `onDeleteGone`, R7-S10). After a failure focus goes back to the safe button (`useRefocusAfterError(keep, …)`).
- Part (lesson page): `DeletePartDialog` in `frontend/src/pages/PartDialogs.tsx` reuses `DeleteDialog`; a 404 calls `onPartGone` (`LessonPage.tsx` about :393-403, R12-S7).
- Item (lesson page): `DeleteItemDialog` in `frontend/src/pages/ItemDialogs.tsx`: position `Text`, body `Text`, banner, actions; after a failure focus goes to "Delete item" (R3-S20). It has no `onGone`: the page's `deleteOpenItem` (`LessonPage.tsx` about :779-816) handles a 404 inside `send`, under `items.hold()`, with the R3-S13 alert, the neighbour focus, the items reload and R3-S28.

Each dialog mounts only while its page state is set (`CoursePage.tsx` about :799-807, `LessonPage.tsx` about :1419-1442), so every open is a fresh mount and every close an unmount. `apiRequest` (`api/client.ts`) takes a `signal`, rethrows a deliberate abort, and calls the global session handler on a 401 before it throws. The count endpoints exist (`content-delete-impact` R1, R2): 200 `{affectedStudents: n}`, 401, 403, 404 `NOT_FOUND` at any level.

## Goals / Non-Goals

**Goals:**
- One shared count part used by the three dialogs, reusable without change by the course dialog of #651 (proposal decision 2).
- The count never blocks or delays the delete, and a stale answer never acts.

**Non-Goals:**
- The course delete dialog (#651).
- Any change to the dialogs' title, body text, buttons, busy state, failure banner, focus or keyboard behaviour.
- A retry for a failed count.

## Decisions

1. **API functions.** New `frontend/src/api/deleteImpact.ts` with `lessonDeleteImpact(courseId, lessonId, signal)`, `partDeleteImpact(courseId, lessonId, partId, signal)` and `itemDeleteImpact(courseId, lessonId, partId, itemId, signal)`, each `GET …/delete-impact` through `apiRequest`, returning `n`. A body whose `affectedStudents` is not a non-negative integer throws, so a malformed 200 is a failure (R13-S6). The course reader is added by #651 in the same file. Alternative: put each reader in `lessons.ts`, `parts.ts` and `items.ts`; one file keeps the four endpoints of one backend controller together.
2. **`useDeleteImpact(read)` in `frontend/src/pages/useDeleteImpact.ts`.** `read(signal)` returns `n`. The hook starts the read once per mount with an `AbortController` (as `useLanguages` does) and aborts it on unmount (R14-S5); a late answer after unmount does nothing, because the mount flag guards every state change. It returns the line's state (`loading`, `count n`, `failed`, or nothing for n = 0) and two calls for the dialog: `hold()` when Delete is pressed and `release()` whenever the confirm's run ends with the dialog still mounted (a failed delete is one such case; the item `send` can also return at once without closing, `LessonPage.tsx` about :780-781), so the line never stays on "Counting students…". While held, an arriving answer is stored, not applied; `release()` applies the stored answer or lets a later one apply (R14-S2). An answer of 404 calls the dialog's `onGone` when it is applied, never while held, and never after the dialog closed, so a delete 404 (which closes the dialog) and a count 404 cannot both run a gone flow (R14-S3, R14-S4). A 401 changes nothing (the session handler of `apiRequest` runs the session-ended flow, R15-S5); an abort changes nothing; any other failure is `failed`. No cache: the hook keeps nothing beyond its mount (R14-S7). Alternative: a seq counter as `AssignStudentDialog`; the mount-scoped abort is enough because each open is a new mount.
3. **`DeleteImpactLine` in `frontend/src/pages/DeleteImpactLine.tsx`.** Takes the hook's state and a plural key (`lessons.delete.impact`, `parts.delete.impact`, `items.delete.impact`) and renders `<Text live>` with `deleteImpact.loading`, `t(key, { count: n })` or `deleteImpact.failed`, and no text for n = 0. A fourth dialog (the course dialog of #651) passes its own reader to `useDeleteImpact` and its own plural key (named by #651) to `DeleteImpactLine`, with no change to either (proposal decision 2).
4. **`live` prop on `frontend/src/ui/Text`** (proposal decision 11). With `live`, `Text` renders an always-present wrapper with `role="status"` (implicitly polite and atomic) and the `<p>` inside it only when there is text. The wrapper has no margin, so with no text it adds no space (R13-S5) and no empty paragraph; the `<p>` keeps the `Text` look and margin. Without `live`, `Text` is unchanged. Alternatives: a `<p role="status">` rendered empty adds an empty paragraph; a new `src/ui` component duplicates `Text`.
5. **Dialog wiring.** `DeleteDialog` gets one optional prop, `impact: { read, pluralKey }`, renders `DeleteImpactLine` after the body `Text` and before the banner, calls `hold()` when the confirm is pressed and `release()` whenever `run` ends with the dialog still mounted (decision 2). Its existing `onGone` serves the count 404 too. `DeleteItemDialog` gets `read` and a new `onGone`, renders the line after the body `Text`, and follows the same `hold()` and `release()` rule around `send`. Delete is never disabled by the count. Because a hook cannot be called conditionally, `useDeleteImpact` also accepts no reader and then reads nothing and returns no line; with a reader it behaves as decision 2 says (code phase). The safe-button focus on open and after a failure are unchanged.
6. **The item `onGone` reuses the page's gone branch** (proposal decision 13). In `LessonPage.tsx` the part of `deleteOpenItem` after the request (remove the row with `itemGone`, replace `?item`, set the neighbour focus, close the dialog, reload the items, R3-S28's parts reload) becomes one function used by both the delete's 404 and the count's 404; the count path sends no `DELETE` and runs under the same `items.hold()`. The guard is free when the count's 404 is applied: the dialog opens only while no item or part request runs (R3-S10, R3-S26), the modal dialog blocks the page, the delete itself is the only item request that can start while it is open, and the answer is held while that delete runs and applied only once the confirm's run has ended with the dialog still mounted, in the failure case after the delete released the guard (decision 2).
7. **Strings** (proposal decision 9): the keys of "Copy" below. `ru` plurals have `_one`, `_few`, `_many` and `_other` (other equal to few); `{{count, number}}` and U+00A0 between the number and the noun, as `items.count_*` already do. `deleteImpact.loading` is not a button busy label, so `busyLabels.test.ts` does not change.
8. **No new dependency, no Flyway migration, no token, radius or shadow change.**

## Risks / Trade-offs

- [The dialog shrinks when n = 0 removes "Counting students…", so the centred dialog's stacked phone buttons rise by about 21.6 px; on a slow count a tap aimed at "Keep lesson" could land on "Delete lesson"] → Accepted (proposal decision 8, J1): it needs a count slower than reading time; live-check item 4. Undo: reserve the line (J2).
- [A count 404 closes the dialog a few ms after it opened, followed by the gone alert] → The decided contract (proposal decision 13); the existing gone alerts and focus rules explain it.
- [Screen readers differ on a status region's initial text and on an answer that lands within milliseconds of the dialog opening] → The region exists from the first frame (R13-S7); live-check item 5 checks VoiceOver and NVDA.
- [Existing tests break: unit backends answer 500 to an unknown route, e2e tests with fake ids reach the real backend and get a 404 that would close the dialog] → The shared `**/delete-impact` mock of tasks.md in each mock helper; no existing assertion is weakened.
- [The failure line gives no way to retry] → Accepted (proposal decision 9); closing and reopening reads again (R14-S7).

## Migration Plan

None: a frontend change deployed with the frontend; the endpoints are live. Rollback is reverting the change.

## UI design

### Screens touched

- `/teacher/courses/:id` (course page): the lesson delete dialog.
- `/teacher/courses/:id/lessons/:lessonId` (lesson page): the part delete dialog and the item delete dialog (`?item=`, from the editor head; on phones from the editor view).

### Layout (desktop and 360 px)

One new paragraph after the body text in each dialog: title → [item: position line] → body → **count line** → [delete-failure banner] → buttons. Desktop: `--dialog-width`, padding `--space-block`. 360 px: width `100% - 2 * --space-group`, buttons stacked with the safe choice above the danger button; the line wraps and is never truncated; the dialog scrolls inside when taller than the viewport. n = 0 adds nothing. No ASCII sketch: no new screen and no significant layout change.

### States per screen (empty, error, loading, disabled, success)

For each of the three dialogs:

- Loading: "Counting students…" from the first frame; Delete enabled (R13-S1).
- Success n ≥ 1: the count sentence in the same place (R13-S2 to R13-S4).
- Empty (n = 0): no line; the dialog looks as today (R13-S5).
- Error (count): "Could not count the students who see this.", muted, Delete enabled (R13-S6).
- Disabled (deleting): "Deleting…" with `aria-busy`, safe button and Close disabled, the line keeps the state it had at the press; a held answer is applied only if the dialog stays open (R14-S1, R14-S2).
- Error (delete): body, count line, danger banner, buttons; focus as today (R14-S2).
- Gone (count 404): the dialog closes and the page's existing gone alert shows (R15-S1 to R15-S4).
- Session ended (count 401): the login page (R15-S5).

### Copy (i18n keys and text)

New keys (frontend-researcher D5; "n" stands for `{{count, number}}`, followed by U+00A0):

- `deleteImpact.loading`: en "Counting students…"; ru «Подсчёт учеников…»
- `deleteImpact.failed`: en "Could not count the students who see this."; ru «Не удалось подсчитать учеников, которые это видят.»
- `lessons.delete.impact_one`: en "n student loses access to this lesson, and the answers in it are deleted."; `_other`: "n students lose access to this lesson, and the answers in it are deleted."
  - ru `_one` «n ученик потеряет доступ к уроку, а ответы в нём будут удалены.»; `_few` and `_other` «n ученика потеряют доступ к уроку, а ответы в нём будут удалены.»; `_many` «n учеников потеряют доступ к уроку, а ответы в нём будут удалены.»
- `parts.delete.impact_*`: en "… to this part, and the answers in it are deleted."; ru «… доступ к части, а ответы в ней будут удалены.» (same forms as the lesson keys)
- `items.delete.impact_*`: en "… to this item, and the answers to it are deleted."; ru «… доступ к элементу, а ответы на него будут удалены.» (same forms); one sentence for every item type, including types that take no answers (proposal decision 16)

Neither language has a possessive (en "their", ru «их», «его»; the `ru` one would be wrong for 1 or 21 in the `one` form), so `en` and `ru` say the same thing: the answers in the content are deleted, which is true because the backend deletes every answer in the deleted content (`answers` R1-S5; proposal decision 14). ru plural categories: 1 and 21 `one`; 2-4 and 22 `few`; 0, 5-20 (11-14 included) and 25 `many`. The failure line has no "how to fix" sentence (proposal decision 9; a departure from `project-rules.md` C10). Unchanged: every existing `*.delete.*` key. Tone neutral in both languages; `parity.test.ts` and `copyRules.test.ts` keep passing.

### A11y (focus order, keyboard, aria-*)

- The line is the visible content of a polite `role="status"` region present from the first frame and for the dialog's lifetime; "Counting students…" is its initial content; the count and the failure are each announced once (R13-S7). No `aria-describedby` and no `role="alert"` for the count or the failure (proposal decision 10).
- Focus and keyboard unchanged: first focus on the safe button (skipping Close), the line takes no focus, Tab stays in the dialog, Escape closes an idle dialog (also while the count loads) and returns focus to the opener; a pending delete keeps the dialog open (R13-S9).

### Components and tokens (reused or new)

Reused: `Dialog`, `DialogActions`, `Button` (secondary and danger), `StatusMessage`, `Text`. Changed: `Text` gets the optional `live` prop (decision 4). New page-level parts: `useDeleteImpact`, `DeleteImpactLine` (`frontend/src/pages/`). No new token; all tokens used exist (`--color-text-muted`, `--text-base`, `--line-height`, `--space-block`, `--space-group`, `--space-button-gap`, `--dialog-width`).

### Visual plan per screen and state

Valid for the decided options (D1a, D2a, D3a, D4-J1, D7a). Tokens are all existing ones; no new token.

**Lesson delete dialog** (course page, `DeleteDialog`). Desktop: `--dialog-width`, `Dialog` padding `--space-block`.
- **Loading** (from the first frame):
  - Primary: the title (h2, `--text-large` 600). Secondary: the body and the muted line "Counting students…" (`--color-text-muted`, `--text-base`, `--line-height`). Tertiary: none.
  - The line is a paragraph after the body; `--space-block` between paragraphs and before the buttons (margins collapse).
  - Buttons: secondary "Keep lesson" (focused), then danger "Delete lesson" (enabled), `--space-button-gap` apart. Density is unchanged.
- **n ≥ 1:** the same slot and look. The text is replaced in place ("3 students lose access to this lesson, …"), 1-3 lines at 360 and `text-wrap: pretty`. The dialog grows; the buttons move down by half (accepted).
- **n = 0:** no line and no space. The dialog looks as it does today. Shrinking from loading moves the buttons up by half a line plus a gap (accepted, D4).
- **Failed:** the same slot and look, "Could not count the students who see this." No icon and no colour. Delete stays enabled.
- **Deleting:** "Deleting…" (`aria-busy`, width kept), Keep and Close disabled. The count line keeps the state it had at the press; a held answer is applied only if the dialog stays open (O2).
- **Delete failed:** the order is body, count line, danger `StatusMessage` banner, buttons; `--space-block` between them. Focus goes to Keep, as today.
- **Phone (360):** width `100% - 2*--space-group`; the buttons are stacked, Keep above Delete, full width. The count line wraps and is never truncated. The dialog scrolls inside when it is taller than the viewport.

**Part delete dialog** (lesson page, `DeleteDialog` with the part copy): the same layout, states and tokens as the lesson dialog, with the part copy. In the gone state (404) the page shows the R12-S7 alert above the list (an existing look).

**Item delete dialog** (lesson page, `DeleteItemDialog`).
- **Loading, n ≥ 1, failed:** title; muted position line "Item 1 of 2 in “Greetings”"; muted body; muted count line. Three muted paragraphs `--space-block` apart. The title is the only strong text and the danger button the only colour.
- **n = 0:** position line and body only, as today.
- **Deleting and delete failed:** as the lesson dialog, but after a failure focus goes to "Delete item" (R3-S20, unchanged).
- **Gone (404):** the dialog closes; the R3-S13 alert shows above the part's rows (an existing look); focus goes to the neighbour row. On phones, back to the outline (R3-S23).
- **Phone:** as the lesson dialog. The ru position line and count line wrap.

Left out: none.

### Live-check items

1. `/teacher/courses/:id`, teacher, en and ru, 360x800: the lesson dialog with n ≥ 1 and a long Cyrillic title. The line wraps, there is no horizontal scroll, Keep is stacked above Delete. Phone width and ru are not shot.
2. `/teacher/courses/:id/lessons/:lessonId`, teacher, en and ru, 360x800: the part dialog, and the item dialog (`?item=`) on the phone editor view, with n ≥ 1. Same checks. Not shot: phone.
3. `/teacher/courses/:id`, teacher, ru, 1280x800, real backend: lessons open for 1, 2 and 5 students (and 21 if the data allows) read «1 ученик потеряет», «2 ученика потеряют», «5 учеников потеряют». Not shot: other locale; plurals are proven by unit tests.
4. `/teacher/courses/:id`, teacher, en, 360x800 with DevTools "Slow 3G": "Counting students…" shows, then for an n = 0 lesson the line goes. Check the buttons' shift (D4) and that a tap on Keep is not taken by Delete. Not shot: timing on phone.
5. `/teacher/courses/:id`, teacher, en, 1280x800, VoiceOver with Safari and NVDA with Chrome:
   - On open: the title, then "Keep lesson". "Counting students…" is not read; the count is read once, politely.
   - The failure text (route blocked) is read once.
   - n = 0 reads nothing extra.
   - Not shot: a screen reader.
6. `/teacher/courses/:id`, teacher, en, 1280x800: delete the lesson in a second tab, then open its dialog in the first tab. The dialog closes, "This lesson no longer exists. The list has been updated." shows, and focus goes to the next row's Rename. Not shot: cross-tab, real backend.
7. `/teacher/courses/:id` and the lesson page, teacher, en, 1280x800 at 200% zoom: each dialog with the count line reflows and scrolls, and the buttons stay reachable. Not shot: zoom.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#Components/Dialog`: "Native `<dialog>`: width `min(var(--dialog-width), 100% - 2 * var(--space-group))` … Head: the title (h2) and a close icon button …; body; foot: buttons right-aligned, `--space-button-gap` apart, stacked in a column when narrow. The safe choice comes first … First focus skips the head close button and goes to … the safe choice when there are no fields. Padding is `--space-block`."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Danger: `--color-danger-action` fill and on-accent text, only for the destructive confirmation inside a dialog." Also: "#116-#118 ship a plain confirmation dialog for Delete; #137 adds the affected-student count … the danger button appears only for the destructive confirmation inside that dialog."
- `design-code.md#States`:
  - "Loading (a request in flight): the button is disabled, its label becomes the progressive form …, `aria-busy="true"`, and its minimum width is kept so the layout does not jump. Page loading is the text "Loading…" …, with the layout space kept."
  - "A form-level error is a banner."
- `design-code.md#Components/Banner`: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#Type`: "Never below `--text-small`." "Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`."
- `design-code.md#Colour`: "`--color-text` and `--color-text-muted` both pass 4.5:1 on surface …" "The accent is for actions and place, never for status."
- `design-code.md#Space and shape`: "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons …)." "Shadow only on overlays."
- `design-code.md#Copy and languages`:
  - "UI copy is neutral, sentence case, second person, no apologies."
  - Russian: "`…` for the ellipsis («Загрузка…»); a non-breaking space (U+00A0) between a number and its unit"; "A busy label on a button is a noun too («Удаление…»)"; "Always write ё"; "text wraps and is never truncated".
- `design-code.md#Accessibility`:
  - "With the tooltip hidden, Escape closes an idle dialog and returns focus to its opener. A pending request keeps the dialog open."
  - "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element; then the delete rule applies."
- `project-rules.md`:
  - Base rules: "UI copy goes through i18n …: sentence case, neutral tone." "pages … set no `className`: they use `src/ui/` components."
  - C3: "Reuse an existing token first."
  - C5: changing an existing token "is an engineer decision".
  - C7: "Native elements first."
  - C10: "A message says what happened and how to fix it." D5 departs from this for the failed line.
  - C11: "ru uses «»".
- `visual-criteria.md#6. Density`: "Do empty, loading and error states keep the layout steady, with no jumps?" D4-J1 departs from this, because the issue's contract outranks it (C0).
- `refactoring-ui.md#1. Visual hierarchy`: "don't use hierarchy tricks to hide important information such as terms, deletions or cancellation options."
- `refactoring-ui-patterns.md#Dialogs`: "Put the safe choice first: focus moves to the first button."
- `frontend-design-copy.md#Writing in the interface`: "Let each piece of text do exactly one job." "Say what went wrong and how to fix it (C10)."
- `frontend-design-copy.md#Restraint and self-critique`: "Spend your boldness in one place."
- `critique-rubric.md#1. Visibility of system status`: "loading indicators during requests." `critique-rubric.md#5. Error prevention`: "confirmation or undo before destructive actions."
- `visual-passes.md#Polish`: "Every control needs fitting default, hover, focus, active, disabled, loading, error and success behaviour." "Validate long, missing, localised, offline, slow … content."
- `checklist.md`:
  - Accessibility: "Async updates (toasts, validation) need `aria-live="polite"`."
  - Typography: "Loading states end with `…`."
  - Content & Copy: "Numerals for counts."
  - Navigation & State: "Destructive actions need a confirmation in a native `<dialog>`."
- `accessibility.md#Live regions (4.1.3)`: "Use live regions to announce dynamic content changes without moving focus."
- `accessibility-patterns.md#Dialogs`: "Put the safe choice first. Do not write a focus trap by hand."
- `accessibility-wcag22.md#Level AA (standard)`: "4.1.3 Status Messages: Status messages announced to screen readers."
- W3C ARIA22 (official): the `status` container must exist "before the status message occurs"; implicit `aria-live="polite"`, `aria-atomic="true"`.
- APG dialog-modal (official): omit `aria-describedby` when the content has "multiple paragraphs"; focus "the least destructive action".
- ui-ux-pro-max (vendored, lowest):
  - "Contextual Live Badge Updates: one appropriate atomic status message … Don't announce a bare number."
  - "Content Jumping: reserve appropriate space or keep async states in a stable content-driven container."
  - "Loading Indicators: … avoid flashing for near-instant work."

### Shot list

Desktop 1280x800, en, folder `frontend/screenshots/ui-delete-confirm/`. Phone and ru are not shot (role rule); they are covered by the live-check items and the phone Playwright assertions.

Full screens:
1. `lesson-delete-count-en-1280.png`: the course page with the lesson dialog, n = 3. The main changed screen.
2. `part-delete-count-en-1280.png`: the lesson page with the part dialog, n = 3. A second screen using `DeleteDialog`.
3. `item-delete-count-en-1280.png`: the lesson page with the item dialog, n = 3. The position line, body and count line stack.

Before (crops from `main`, where the look changes):

4. `before/lesson-delete-dialog-en.png`: the lesson dialog today.
5. `before/item-delete-dialog-en.png`: the item dialog today.

State crops:

6. `lesson-delete-counting-en.png`: loading, "Counting students…" with Delete enabled (count route held).
7. `lesson-delete-count-failed-en.png`: failed line (count route 500).
8. `item-delete-count-zero-en.png`: n = 0, no line and no extra gap above the buttons (proves the margin collapse).
9. `item-delete-count-delete-failed-en.png`: count line, then the danger banner, then the buttons (count 200, delete 500). A new combination.
10. `lesson-delete-count-deleting-en.png`: "Deleting…" with the count line kept (delete held).
11. `lesson-delete-count-zero-en.png`: the lesson dialog (`DeleteDialog`) at n = 0 after the change, pixel-compared with shot 4: no line and no extra gap above the buttons (R13-S5 for `DeleteDialog`).
12. `lesson-delete-count-delete-failed-en.png`: the lesson dialog (`DeleteDialog`) with the count line, then the danger banner, then the buttons (count 200 with 3, delete 500); added at the code gate (visual-reviewer F1), because shot 9 shows that stack only for `DeleteItemDialog`. The item dialog's loading, count-failed and deleting states are not shot: they use the same line in the same slot as the lesson crops 6, 7 and 10.

Not reachable in a shot run:
- the screen-reader announcements;
- the jump itself (motion between frames);
- the held count applied after a failed delete (timing; a scenario covers it);
- stale answers after a close or another dialog;
- 401 (the session flow);
- the count-404 gone alerts, which have their existing look (R7-S10, R12-S7, R3-S21) and are unchanged.
