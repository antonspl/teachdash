# Design

## Context

See proposal.md, "Why". The deactivate-teacher dialog is in `frontend/src/pages/AdminTeachersPage.tsx` (about :1116-1153): a `Dialog` with the title `adminTeachers.deactivate.title`, one `Text` paragraph from `adminTeachers.deactivate.body` and `DialogActions` with "Keep active" (secondary, first focus) and "Deactivate" (danger, busy label `adminTeachers.deactivate.confirming`). A failed request closes the dialog and shows the page alert (R4-S6). Current copy:

- `en`: "{{name}} will no longer be able to sign in, and their students will be released. The students are not restored if you reactivate the account later."
- `ru`: «{{name}} больше не сможет войти в систему, а ученики будут откреплены от учителя. Если позже активировать учётную запись снова, ученики не вернутся.»

The backend already deletes what the new text names (proposal.md, research conclusions).

## Goals / Non-Goals

**Goals:**
- The dialog text names every loss from the issue Scope, in `en` and `ru`, in a neutral tone.

**Non-Goals:**
- Any change to the dialog's structure, focus, keyboard, busy or error behaviour, or to the `Dialog` component.
- The remove-student dialog (#648).

## Decisions

1. **Change one key in place.** `adminTeachers.deactivate.body` in `en.json` and `ru.json` gets the new text; the call site already passes `name`. Alternatives: two paragraphs or a lead sentence with a list (frontend-researcher options B and C) need a second key or a new `src/ui` list component; one paragraph matches the other destructive dialogs and is easiest to undo (proposal decision 5).
2. **No `aria-describedby`, no alert role** (proposal decision 6). The warning is static text, not an error; the prop goes to #564.
3. **Texts left out** (proposal decision 4): the join link, the kept courses and lessons, the timing of answer-file erasure, backups.
4. **Tests.** One existing test changes: R4-S1 asserts the full new `en` text instead of a fragment. R4-S9 gets its own new test with the full `ru` text. The web-client R15-S3 test in `ruPages.test.tsx` is not edited: its regex `/Вера больше не сможет войти/` still matches, because the `ru` text keeps that opening (proposal decision 7). No new dependency and no Flyway migration.

## Risks / Trade-offs

- [The longer text makes the dialog taller: at 360 px with a long name about 11 lines `en` (the name appears twice) and about 9 lines `ru`, the `ru` dialog about 460 px high and the `en` one taller] → The dialog has `max-height` and `overflow: auto`; web-client R15-S6 and R29-S6 (Playwright) check that the dialog fits at 360 px; live-check items 1 and 2.
- [Short landscape phone: first focus on "Keep active" at the bottom can scroll the title and the warning out of view] → `design-code.md#Components/Dialog` fixes the first focus on the safe choice, so this stays a live-check item (item 2), not a change.
- [The `ru` term for share links may differ from the one #376 chooses] → Align the key with #376 when that change names it (proposal decision 3).
- [Without `aria-describedby` a screen reader does not read the warning when the dialog opens; focus lands on "Keep active"] → Accepted for this change (proposal decision 6); the prop is proposed on #564; live-check item 3.
- [The text does not name the join link, which deactivation also deletes] → Accepted (proposal decision 4); undo by adding a sentence to the key.

## Migration Plan

None: a copy change, deployed with the frontend. Rollback is reverting the two strings.

## UI design

### Screens touched

- `/admin` (admin teacher list): the deactivate-teacher dialog, idle and busy. Only its body text changes.

### Layout (desktop and 360 px)

No layout change. The dialog is `min(var(--dialog-width), 100% - 2 * var(--space-group))` wide (28rem on desktop), has `max-height` with `overflow: auto`, and its footer stacks in a column below 64rem. The body stays one muted `Text` paragraph between the title and the footer.

- Desktop 1280: about 6 lines `en` and about 6 lines `ru`.
- 360 px: about 9 lines `en` with a short name and about 11 with a long one (the `en` text has `{{name}}` twice), about 9 lines `ru`; at 360x800 with a long name the `ru` dialog is about 460 px high and the `en` one taller, with the buttons stacked; no horizontal scroll.

Line counts are estimates (about 57 `en` characters per line at 28rem, about 39 at 360 px), not measurements. The `en` text is about 340 characters with "Anna Smith" and about 410 with the long name, the `ru` text about 363 with the long name (frontend-spec-critic-2 F6).

### States per screen (empty, error, loading, disabled, success)

- Idle: the new warning, "Keep active" focused, "Deactivate" (danger).
- Busy (loading and disabled): "Deactivating…" on the danger button, disabled with `aria-busy="true"`; "Keep active" and Close disabled; Escape ignored; the body stays visible and unchanged (R4-S2).
- Error: the dialog closes and the page alert shows (R4-S6), unchanged.
- Success: the dialog closes and the status reads "Deactivated" (R4-S2), unchanged.
- Empty: not applicable.

### Copy (i18n keys and text)

Changed key `adminTeachers.deactivate.body` (frontend-researcher D2; the `ru` share-link term is its D5):

- `en`: "{{name}} will no longer be able to sign in. All of their students are removed from the teacher, so the students' course assignments, lesson access and answers, with their answer files, are deleted. Share links to {{name}}'s courses and lessons are deleted too. Reactivating the account later does not bring back any of the deleted data."
- `ru`: «{{name}} больше не сможет войти в систему. Все ученики будут откреплены от учителя, поэтому их прикрепления к курсам, доступ к урокам и ответы вместе с файлами ответов будут удалены. Ссылки для общего доступа к курсам и урокам тоже будут удалены. Если позже активировать учётную запись снова, ничего из удалённого не вернётся.»

The `ru` text keeps «откреплены от учителя», the possessive-free form that `design-code.md#Copy and languages` quotes, and writes ё. The `en` text names the owner of the share links with a name possessive ("{{name}}'s"; the possessive rule applies to `ru` only), says that the students are removed from the teacher (the student accounts stay), and its last sentence, like the `ru` one, refers to the deleted data, not to sign-in (frontend-spec-critic-1 F1, F3, F4). Unchanged: `adminTeachers.deactivate.title`, `.confirm`, `.confirming`, `.cancel`. Tone: neutral, no informal address, no exclamation marks, no alarmist wording; `copyRules.test.ts` and `parity.test.ts` keep passing.

### A11y (focus order, keyboard, aria-*)

Unchanged: native `<dialog>` named by its title (`aria-labelledby`); first focus on "Keep active", skipping Close; Escape closes an idle dialog and is ignored while the request runs; focus returns to the row's "Deactivate" (R4-S8). No `aria-describedby` and no `role="alert"` or `alertdialog` (proposal decision 6).

### Components and tokens (reused or new)

Reused: `Dialog`, `Text`, `DialogActions`, `Button` (secondary and danger). No new component, no new dependency, no new or changed token, radius or shadow.

### Visual plan per screen and state

**Deactivate dialog, idle (changed text only)**
- Hierarchy unchanged: the title "Deactivate {{name}}?" is primary, the longer muted body is secondary, Close is tertiary.
- Footer: "Keep active" (secondary, first focus), "Deactivate" (danger).
- Body: about 6 lines en and about 6 lines ru on desktop; at 360 about 9 en lines with a short name and about 11 with a long one, about 9 ru lines. At 360x800 with a long name the ru dialog is about 460 px high and the en one taller.
- Spacing: header margin `--space-group`, body margin `--space-block`, actions margin-top `--space-block`, padding `--space-block`. Width `min(--dialog-width, 100% - 2*--space-group)`; scrolls inside when taller than the viewport.
- Body text: muted `Text` (`--color-text-muted`, 6.5:1 on surface, `--text-base`, `text-wrap: pretty`), kept muted by proposal decision 11. Footer: safe button first, danger second, `--space-button-gap`, stacked below 64rem.
- No new tokens, radius or shadow.

**Deactivate dialog, busy (unchanged apart from the text)**
- "Deactivating…" danger disabled with `aria-busy`, "Keep active" and Close disabled, the body visible. Error: the dialog closes and the page alert shows (unchanged, R4-S6).

### Live-check items

1. `/admin`, admin, en and ru, 360x800: the deactivate dialog for «Мария Александровна Иванова-Ковалёва-Смирнова», body about 11 lines `en` and about 9 lines `ru`, fits without horizontal scroll, buttons stacked. Phone, both languages; `en` with the long name is the tallest case.
2. `/admin`, admin, en and ru, 640x360 (landscape phone): the dialog scrolls inside, the warning can be reached by scrolling, and first focus is on the safe button. Overflow beyond the shot list.
3. `/admin`, admin, en, 1280x800, VoiceOver or NVDA: opening the deactivate dialog reads the title, then "Keep active" (no `aria-describedby`, proposal decision 6); the warning can be read by moving through the dialog. A screen reader cannot be shot.
4. `/admin`, admin, en, 1280x800 at 200% zoom: the dialog reflows and scrolls, and the footer is reachable. Zoom is not shot.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#Components/Dialog`: "Native `<dialog>`: width `min(var(--dialog-width), 100% - 2 * var(--space-group))`, no border, `--radius`, surface fill, `--shadow-overlay`, backdrop `--color-backdrop`. Head: the title (h2) and a close icon button ...; body; foot: buttons right-aligned, `--space-button-gap` apart, stacked in a column when narrow. The safe choice comes first ("Keep active", then "Deactivate" with the danger fill). First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields. Padding is `--space-block`."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Danger: `--color-danger-action` fill and on-accent text, only for the destructive confirmation inside a dialog. Danger text: `--color-danger-text`, only for admin account actions such as Deactivate."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Danger and Delete: ... Both always open a confirmation dialog (... #121), and the danger button appears only for the destructive confirmation inside that dialog."
- `design-code.md#Space and shape`: "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons ...)."
- `design-code.md#States`: "Loading (a request in flight): the button is disabled, its label becomes the progressive form ..., `aria-busy="true"`, and its minimum width is kept so the layout does not jump."
- `design-code.md#Type`: "Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`."
- `design-code.md#Components/Banner`: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#Accessibility`: "With the tooltip hidden, Escape closes an idle dialog and returns focus to its opener. A pending request keeps the dialog open."
- `design-code.md#Accessibility`: "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element; then the delete rule applies." and "When the pressed control disappears, focus moves to a named target, never to `<body>`."
- `design-code.md#Layout and screens`: "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ..., not by truncating."
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies." and "Register: formal «вы» in lower case, neutral tone ...; «» quotes; `…` for the ellipsis"
- `design-code.md#Copy and languages`: "A name stays in the base case through a colon form: «Деактивировать: {{name}}?» ... Avoid demonstratives and possessives next to a name: «ученики будут откреплены от учителя» ..."
- `design-code.md#Copy and languages`: "Verb forms: action buttons are verbs in the infinitive ...; A busy label on a button is a noun too («... «Деактивация…»)" and "Always write ё"
- `project-rules.md` base rules: "pages in `frontend/src/pages/` import no CSS and set no `className`: they use `src/ui/` components." and "Buttons never touch fields, cards or each other."
- `project-rules.md#Resolved conflicts` C3: "Reuse an existing token first; add a new token only when none fits ..."
- `project-rules.md#Resolved conflicts` C7: "Native elements first (... `<dialog>`). Never add key handlers to a `<button>` ..."
- `project-rules.md#Resolved conflicts` C10: "Copy is neutral, in the second person, with no apologies. A message says what happened and how to fix it."
- `refactoring-ui.md#1. Visual hierarchy`: "Ethical boundary: don't use hierarchy tricks to hide important information such as terms, deletions or cancellation options."
  - How this change meets it (proposal decision 11): the warning stays the muted body `Text`, as in the 7 existing destructive dialogs. The paragraph is the only body content of the dialog, so hierarchy does not hide the deletion; no token changes. Undo: one prop on the body `Text`.
- `refactoring-ui-patterns.md#Dialogs`: "Put the safe choice first: focus moves to the first button. A destructive action is confirmed in a dialog or has an undo window (checklist)."
- `critique-rubric.md#4. Consistency and standards`: "the same words for the same things throughout; the same actions giving the same results everywhere"
- `critique-rubric.md#5. Error prevention`: "confirmation or undo before destructive actions"
- `frontend-design-copy.md#Writing in the interface`: "Name things by what users understand ... A button says exactly what happens when it is used ... An action keeps the same name through the whole flow"
- `visual-passes.md#Distill` (Content): "Shorter copy: cut filler, not meaning." "Essential information only; cut marketing fluff and hedging."
- `checklist.md#Navigation & State`: "Destructive actions need a confirmation in a native `<dialog>` (`src/ui/Dialog`) or an undo window—never immediate"
- `checklist.md#Typography`: "`…` not `...`"; "Loading states end with `…`"
- `accessibility-patterns.md#Dialogs`: "Use `src/ui/Dialog`. ... Escape cancels it (`onCancel`); focus moves to the first button or field inside and goes back to `returnFocusTo` when it closes. Put the safe choice first. Do not write a focus trap by hand."
- `accessibility.md#Testing checklist`: "Reflow: No horizontal scroll at 360 px (the phone Playwright assertions and the live check, not a screenshot)"
- `index.md#Visual sources`: "In this project only desktop is shot (1280x800 and state crops)."

### Shot list

Desktop 1280x800, en. Folder `frontend/screenshots/ui-removal-warnings/`. Before shots from `main` into `before/`. ru and phone are not shot (role rule); they are covered by the live-check items above and by R15-S6 and R29-S6 Playwright.

Departure from the `openspec/config.yaml` rule "3-5 full screens plus crops" (proposal decision 8): 1 full screen and 1 crop. Reason: the change replaces one paragraph in one existing dialog; one full screen plus one crop show everything that changes, and more full screens would repeat the same page. Undo: add shots in the code phase.

Full screens:
1. `admin-deactivate-dialog-en-1280.png`: the deactivate dialog with the new warning. Before: `before/admin-deactivate-dialog-en-1280.png` (the text changes).

Crops:
2. `admin-deactivate-dialog-busy-en.png`: "Deactivating…" with the longer body. No before: the busy look differs from today only by the same body text as shot 1.
