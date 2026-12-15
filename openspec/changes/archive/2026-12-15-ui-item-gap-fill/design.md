# Design

## Context

See proposal.md for the motivation and the decisions (D1-D28, decided by the main agent on the engineer's delegation). On `main` the registry holds Theory only (`ITEM_TYPES = [theoryEntry]` in `frontend/src/items/registry.ts`); `EditorProps` has `payload`, `onChange`, `errors`, `lang` and `onBusy`; `ItemForm` in `ui/EditorPane.tsx` submits to `onSave`, which sends `draft.payload` as it is, and no client check exists (`pages/saveErrors.ts`). #578 added the draft flow (R15-R17) and the count rule for a payload error that fewer controls show than keys (R7-S14). The backend type `gap-fill` is done (`item-gap-fill`): payload `{segments: [{type: "text", text} | {type: "gap", answers}]}`, limits 51 segments, 25 gaps, text 500, answer 100, 5 answers, errors at `payload.segments[i]...` (brackets for indexes).

## Goals / Non-Goals

- Goals: register `gap-fill` with a markup editor, one shared parser module for #464 and #472, errors at the text area, a student preview with local state, and the real-backend Playwright test of the draft flow (the #120 comment).
- Non-goals: an editor, entry or copy for the dropdown and word-box forms; the controlled `View` and `AnswerResult` (#135); a limit check on the client (D2); edits to `.agents/design/` (D9). Follow-up candidates, none filed (D10): an "insert gap" button that wraps the selection in `[ ]` (phone keyboards), a live "gaps n of 25" counter shared with #464 and #472, a caret move to the first error, and a spoken substitute for `___` in the row's accessible name (the outline text is a plain string by contract).

## Decisions

1. **One tokenizer, three forms (D1).** `frontend/src/items/gapFill/markup.ts` exports `parseGapMarkup(text, form)` returning `{segments, errors}` and `toMarkup(segments, form)`, `form` being `gap-fill`, `dropdown` or `word-box`. One escape table everywhere: `\\ \[ \] \/ \*`; a backslash before any other character, or at the end, is a literal backslash, and `toMarkup` always writes `\\`, so `parse(toMarkup(p))` equals `p`. The parser is total: it never throws, `toMarkup`, `project` and `outlineText` do not throw over a `null` or unknown-type segment (D20), and a faulty input returns best-effort segments with errors `{code, gap, index}` (`UNCLOSED`, `STRAY`, `NESTED`; dropdown also `NO_CORRECT`, `TWO_CORRECT`). Text between gaps is kept exactly; the parser never emits an empty text segment (a gap first, last or alone gives none); answers are trimmed, a newline inside a gap stays part of its alternative, and `\/` and `\*` outside a gap are a literal `/` and `*` (D21). An answer stored with edge spaces is therefore trimmed by the first edit (D20, R9-S9). Alternative: a gap-fill-only parser with the other forms added by #464 and #472, rejected: the issue Scope names three forms and "add only their form" holds only with a shared tokenizer.
2. **Client checks syntax only (D2).** Empty, repeated, more than 5 answers, lengths, no gap and more than 25 gaps come from the backend 400 (M18, no JS and Java drift on `trim` or UTF-16 length). The client compares nothing with a limit; the numbers of the messages (25 gaps, 500 and 100 characters, 5 answers) come from one constants module in `items/gapFill/` that mirrors item-gap-fill R2 and is used only for message text, formatted with `Intl.NumberFormat` (D19). The Editor maps `payload.segments[i]...` to a gap number against the snapshot taken when the check runs at the Save press (the text and the parsed payload, D25): the 1-based count of gap segments up to segment `i` in the snapshot payload, so typing during the held request (R8-S6) does not move the numbers; `segments[i].text` is "before gap k" (k the next gap) or "after the last gap"; `segments` alone maps by code; keys the parser cannot produce (`.type`, `.text` `UNKNOWN_FIELD`, adjacent texts) are not shown, so the count rule gives the banner (R10-S5); so is a path whose segment index the snapshot payload does not have (R10-S10).
3. **The check hook (D3, stop-list).** `EditorProps` gains `registerCheck(check | null)`; the check returns `PayloadErrors` or `null`/`{}`. `ItemForm` runs the registered check on submit, before `onSave`, for a saved item, for the first Save of a draft, for Enter in the Title field and for "Save again" of the conflict banner (R8-S16); the in-flight guard is tested first, so while another item request is held the press is ignored and the check does not run (R8-S7); when it returns errors they become the `errors` the Editor receives (the same effect as a 400: first marked control focused, banner by the count rule, R7-S14), no request is sent and the in-flight guard is not taken. The errors are cleared when the next Save starts. The registration is removed when the Editor unmounts (R7-S16). The gap-fill check parses the Editor's text and returns the syntax errors under the key `payload.segments` with the codes `UNCLOSED`, `NESTED` and `STRAY`; the Editor takes the snapshot (its text and parsed payload) when this check runs at the Save press, for every Save (also when the check finds nothing and the request is sent), and builds the message list once, when the errors arrive (from the check or from the 400), from that snapshot and not from the text held when the answer arrives (R10-S10, D25). Alternative A (the parser emits an empty-answer gap at the fault so the backend refuses it) is the undo.
4. **Round trip (D12).** The Editor holds the markup text in local state, emits `parse(text).segments` on each change and never on mount, and re-derives the text from the payload only when `!jsonEqual(payload.segments, parse(text).segments)` (`payload` being `{segments}` and `parse(text).segments` the array; Discard, "Load saved version"). That keeps the caret and the spacing; "Unsaved changes" stays the existing payload comparison. A remount at the 64rem crossing re-derives the text from the payload.
5. **Errors under the text area (D4).** A `FieldErrors` list (one row per message, the existing `FieldError` look) under the hint; the text area is `aria-invalid` only while a message is shown and `aria-describedby` names the hint and the list; no `role="alert"`; focus by the page's first-invalid rule. The messages quote the gap's normalized markup, `toMarkup` of the snapshot segment (so `[kitty / cat]` is quoted as `[kitty/cat]`, D26; a plain string interpolation, D6) so the list stays readable after an edit; the list is not recomputed while the teacher types (R10-S7, R10-S10) and lives until the next Save.
6. **The `View` (D5).** `project` drops the answers (`{type: "gap"}`); the `View` renders the text segments as plain text (`white-space: pre-wrap`, `overflow-wrap: anywhere`; no Markdown, the backend stores plain text) and one `InlineAnswerInput` per gap (local state by gap index). The controlled mode (`answer ?? own`) is the one-line addition of #135.
7. **`outlineText` (D13).** The segments joined with each gap as `___`, then the first non-blank line, defensive for any payload shape; no clamp.
8. **Tests (D7).** Vitest: the parser table and a seeded loop (no new library), Editor and View component tests over `ItemTypesContext` and the application registry, the check contract with a stub entry. Playwright on the real backend (`desktop-chromium`, `phone-chrome`, `phone-safari`): R9-S7, R9-S8, R10-S3; the layout claims (R9-S4 hint, R10-S9, R11-S4, R11-S7 and the sizes of R11-S1) are Playwright tests, since jsdom cannot prove them. Existing tests that name `gap-fill` as the unregistered type get another unregistered code (below).

## Risks / Trade-offs

- **The check hook shapes #464 and #472.** A wrong shape costs two later issues; the main agent comments on both issues after a search (the decision of the run).
- **Stale gap numbers.** The list is built once from the snapshot of the Save press and stays as built until the next Save: a teacher who inserts a gap before gap 3, or types during the held request, sees the numbers of the text as it was at Save until the next Save; the quoted normalized markup (D26) keeps it findable.
- **Phone keyboards.** `[ ] / \` sit on the second symbol page; typing markup is slower; not testable by Playwright (live check L4); follow-up candidate (D10).
- **Remount at 64rem** loses the local text and re-derives it from the payload: broken markup changes shape after a resize (rare).
- **The preview holds fields.** R8-S29 ("holds no field") is a Theory scenario and stays true for Theory; the gap-fill preview is the first with inputs.
- **Number of preview inputs by index.** Adding a gap before a typed one shifts the typed values (R11-S3); preview only.
- **The snippet of a syntax error** is line-based (R10-S2): a very long line gives a long quote; it wraps, never truncated.

## Migration Plan

No Flyway migration, no new dependency, no new token, no new icon (`tType` exists). No endpoint is added or changed. No rollback beyond reverting the change.

## Existing tests this change edits

Named at the spec stage; an existing test file not listed here is named in the slice report and the PR before it is edited. Each swap is a run decision of the code phase, checked by a fresh `reviewer` against the scenarios (no assertion dropped, no THEN changed):

- Tests that use `gap-fill` as the unregistered "Other" type get another unregistered code (`unregistered-type`): `frontend/src/ui/ItemRows.test.tsx` (about :145-146), `frontend/src/ui/EditorPane.test.tsx` (about :164, :263), `frontend/src/items/registry.test.tsx` (about :172), `frontend/src/pages/LessonPage.test.tsx` (about :1216-1227), `frontend/src/pages/ItemEditor.test.tsx` (about :340-342), `frontend/e2e/items.spec.ts` (about :1999).
- Tests that count picker entries or assume one entry (R2-S2, S4, S8, S9, S19, S20, S21, R7-S1); the R2-S20 test in `frontend/e2e/items.spec.ts` presses Tab once from the first entry and expects the panel closed, and with two entries it presses Tab twice (or Tab from the last entry): `frontend/src/ui/ItemPicker.test.tsx`, `frontend/src/items/registry.test.tsx`, `frontend/e2e/items.spec.ts`, `frontend/e2e/russianFit.spec.ts`; not read in full at the research stage, read first and named in the slice report.
- Tests of the `Editor` props and of Save (R7-S4, R7-S8, R8-S3, R16-S1): `frontend/src/pages/ItemEditor.test.tsx`, `frontend/src/items/registry.test.tsx` (`registerCheck` joins the props; no existing expectation changes).
- Must not change: `frontend/src/frame.test.tsx`, `frontend/e2e/focusRing.spec.ts` unless a new run is added.

## Stale design-source lines

List only (D9, D18). `.agents/design/index.md` (Precedence) says a change that alters a behaviour stated in a design file updates that file in the same PR; by the run rule `.agents/design/` is not edited in these runs (D18, as #578 D18), so the lines are listed for the engineer to decide, and `product-brief.md` is not edited either. They go into the PR block "Decisions to check", each with the proposed wording of frontend-researcher-1:

- `.agents/design/design-code.md:244` (icon table): `t-type` is "a text cursor, not a pencil" for "Type the answer"; it now stands for gap fill. Proposed: add "item type gap fill (#120)".
- `.agents/design/design-code.md:277-281` (Fields): add that a textarea may carry a hint and a list of messages (new `TextArea` props).
- `.agents/design/design-code.md:345` (Item row): R11-S6 contradicts it: "the answer options in bold" cannot be shown, since `outlineText` is a plain string. Proposed: "(the first line, a gap shown as `___`)".
- `.agents/design/design-code.md:358` (Homework): "inline answers are ... a short input (`--answer-width`)" now has a component, `InlineAnswerInput`.
- `.agents/design/design-code.md:377` and `:418` (Copy and languages, Deferred): the item type names are decided in #545. Proposed: "Item type names are decided in #545 (the catalogue); gap fill is "Gap fill" / short "Gaps" (Пропуски)".
- `.agents/design/product-brief.md:43`: "only gap fill is scheduled so far, #120, #135". Proposed: "gap fill: editor and preview built (#120), student side #135".

## UI design

### Screens touched

The lesson page, `/teacher/courses/<courseId>/lessons/<lessonId>`: the item picker (two entries), the outline row of a gap-fill item, and the editor pane for a gap-fill item (saved or a draft, `?item=new`): the Title field, the markup text area with its hint and error list, the footer, and the "How students see it" box. The same pane on a phone (editor view). No new page or dialog.

### Layout (desktop and 360 px)

The editor has the layout of the Theory editor: a single column at 1280 (editor pane about 37rem, under the 50rem two-column condition) and two columns with a sticky preview from a 50rem editor; at 360 one column, the footer above the tab bar. Order in the pane: head, Title field, text area, hint, error list, footer, "How students see it". The hint wraps (up to about 5 lines at 360 in Russian). A 25-error list grows the form; the sticky footer stays in view (R8-S32). The preview text wraps anywhere; inputs wrap with the text and a line with an input is `--control-height` high.

```
+-- Item 2 of 3 in "Vocabulary" ----------------------+
| Gap fill                                             |
| Title (optional)                                     |
| [__________________________________________]         |
| Text with gaps                                       |
| +--------------------------------------------------+ |
| | I have a [kitty/cat. Go now.                      | |
| |                                                   | |
| +--------------------------------------------------+ |
| Write each gap in square brackets and separate ...   |
| (!) Gap 1 "[kitty/cat. Go now." is not closed. ...   |
| [ Save ] [ Discard ]              Unsaved changes    |
| How students see it                                  |
| +--------------------------------------------------+ |
| | I have a [Gap 1____] ...                          | |
| +--------------------------------------------------+ |
+------------------------------------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Empty (draft, untouched): the empty text area, the hint, the note "Not saved yet", the preview heading with the muted line and no box (R15-S2). A saved item with `{segments: []}`: the box shows the muted line "The text appears here as students will see it." (R11-S2).
- Error: the text area takes the danger border, the hint stays, the list of messages is under it (alert icon plus danger text, no `role="alert"`); the banner only from two payload keys (R10-S6); focus on the text area (R10-S1, R10-S4).
- Loading and disabled: as the Theory editor: "Saving…" with `aria-busy`, "Discard" disabled, the fields stay editable. A syntax error never reaches the request, so "Save" keeps its idle label (R7-S15).
- Success: after a Save the row, the note "Saved", the preview with inputs; after the first Save of a draft focus is on the editor heading (R9-S7).
- Preview inputs: a typed value stays; nothing is sent or marked (R11-S1).

### Copy (i18n keys and text)

All new copy is neutral, sentence case, without "please"; the ru strings use the formal «вы» form, «» quotes and ё. Keys: `items.types.gapFill.short`, `.full`, `.description`; `items.gapFill.label`, `.hint`, `.gapLabel`; `items.gapFill.errors.*`.

| Key | en | ru |
|---|---|---|
| `items.types.gapFill.short` | Gaps | Пропуски |
| `items.types.gapFill.full` | Gap fill | Пропуски |
| `items.types.gapFill.description` | The student types the missing words. | Ученик вписывает пропущенные слова. |
| `items.gapFill.label` | Text with gaps | Текст с пропусками |
| `items.gapFill.hint` | Write each gap in square brackets and separate its accepted answers with a slash, for example: I have a [kitty/cat]. To use [ ] / or \ as plain text, put a backslash before it. | Пропуск пишите в квадратных скобках, допустимые ответы разделяйте косой чертой, например: У меня есть [котёнок/кот]. Чтобы использовать [ ] / или \ как обычный текст, поставьте перед ним обратную косую черту. |
| `items.gapFill.gapLabel` | Gap {{number}} | Пропуск {{number}} |
| `errors.noGap` | Add at least one gap, for example [kitty/cat]. | Добавьте хотя бы один пропуск, например [котёнок/кот]. |
| `errors.tooManyGaps` | Use at most {{max}} gaps. | Допускается не больше {{max}} пропусков. |
| `errors.unclosed` | Gap {{number}} “{{snippet}}” is not closed. Add ] after it. | Пропуск {{number}} «{{snippet}}» не закрыт. Добавьте ] после него. |
| `errors.nested` | Gap {{number}} “{{snippet}}” has a second [. Write \[ to use it as text. | В пропуске {{number}} «{{snippet}}» есть вторая [. Напишите \[, чтобы использовать её как текст. |
| `errors.stray` | A ] after “{{snippet}}” has no [ before it. Write \] to use it as text. | После «{{snippet}}» стоит ] без парной [. Напишите \], чтобы использовать её как текст. |
| `errors.emptyAnswer` | Gap {{number}} “{{snippet}}” has an empty answer. Write the answer or remove the extra slash. | В пропуске {{number}} «{{snippet}}» есть пустой ответ. Напишите ответ или уберите лишнюю косую черту. |
| `errors.duplicate` | Gap {{number}} “{{snippet}}” lists an answer twice. List each answer once. | В пропуске {{number}} «{{snippet}}» ответ указан дважды. Укажите каждый ответ один раз. |
| `errors.tooManyAnswers` | Gap {{number}} “{{snippet}}” has more than {{max}} answers. | В пропуске {{number}} «{{snippet}}» больше {{max}} ответов. |
| `errors.answerTooLong` | An answer in gap {{number}} “{{snippet}}” is longer than {{max}} characters. | Ответ в пропуске {{number}} «{{snippet}}» длиннее {{max}} символов. |
| `errors.textTooLong` | The text before gap {{number}} is longer than {{max}} characters. Add a gap or shorten it. | Текст перед пропуском {{number}} длиннее {{max}} символов. Добавьте пропуск или сократите текст. |
| `errors.textTooLongLast` | The text after the last gap is longer than {{max}} characters. Add a gap or shorten it. | Текст после последнего пропуска длиннее {{max}} символов. Добавьте пропуск или сократите текст. |
| `errors.textTooLongNoGap` | The text is longer than {{max}} characters. Add a gap or shorten it. | Текст длиннее {{max}} символов. Добавьте пропуск или сократите текст. |

The `errors.*` keys sit under `items.gapFill.errors`. A code with no message falls back to `fieldErrors.<code>` as Theory does. In ru a number goes through `Intl.NumberFormat` and U+00A0 stands before a unit. The snippet is the teacher's text in a UI sentence, a plain interpolation (no own `lang` span). Reused: `items.editor.preview.empty`, `items.draft.*`, the footer notes and the Discard dialog.

### A11y (focus order, keyboard, aria-*)

- Tab order: the Title field, the text area, "Save", "Discard" (when enabled), then the preview inputs in text order (R11-S5). The text area has no key handler; Enter and Escape in a preview input do nothing (the preview is outside the form).
- The text area has a programmatic label, `aria-describedby` naming the hint and, while shown, the error list; `aria-invalid="true"` only while a message is shown; no `role="alert"` (a second alert would announce twice). Focus after a failed Save: the text area (first-invalid rule, web-client R17, C12), once; no error summary takes focus.
- Each preview input has `aria-label` "Gap n" («Пропуск n»), `lang` from the box, autocomplete, autocapitalize and autocorrect off and `spellcheck` false (a red squiggle would reveal answers; a gap answer is not personal data, so C8 does not apply). Text is 17 px, so no iOS focus zoom.
- The row's accessible name is "Gaps, " plus the text; a screen reader may read `___` as "underscore" or skip it (D10, a follow-up candidate).

### Components and tokens (reused or new)

- Reused: `TextArea` (extended), `FieldError`'s look, `Field.module.css` (`.invalid`, `.hint`, `.error`), the editor footer, the preview box, the picker, `ItemRows`, the icon `tType`, `--answer-width` (defined and unused until now), `--control-height`, `--text-reading`, `--line-height-reading`, `--space-*`, `--color-*`.
- New components (not tokens): `FieldErrors` and `InlineAnswerInput` in `frontend/src/ui/`; `TextArea` gets the props `hint`, `invalid` and `describedBy`. The entry's CSS module `items/gapFill/entry.module.css` uses tokens only.
- New tokens: none. Reason: `--answer-width`, `--control-height`, `--text-reading`, `--space-*` and `--color-*` cover every value. No new dependency (a hand-written tokenizer, no fast-check, no icon package, C16).

### Visual plan per screen and state

Hierarchy everywhere: the text area and, below it, the preview box are the content; the footer's "Save" is the one primary; the hint and the notes are muted `--text-small`. Tokens: all existing. New tokens: none.

1. **Editor, draft or saved, no error (desktop and 360).** Primary the text area (label 600 "Text with gaps", 12 rows, `--text-base`, content `lang`); secondary the Title field above it and the footer below; tertiary the hint (`--text-small`, `--color-text-muted`) directly under the control, `--space-adjacent`. Layout: as the Theory editor. Density: fields `--space-block` apart. Draft: the note "Not saved yet", the preview heading and the muted line, no box.
2. **Editor with errors.** The text area takes `.invalid` (strong danger border, padding compensated); under the hint a list: alert icon `--icon-size-small` plus danger text `--text-small`, one row per message, `--space-adjacent` between rows, no `role="alert"`. Focus on the text area; the banner "Some of the entered values are not valid." only from two payload keys. Messages wrap, never truncate (ru is longer); a 25-error list grows the form and the sticky footer stays in view.
3. **Student preview box ("How students see it", the existing sunken box, `--space-group` padding).** Text in `--text-reading` on `--line-height-reading`, `pre-wrap`, wrapping anywhere; each gap an `InlineAnswerInput`: `--color-surface` fill, `--color-control-border` edge, `--radius`, `--answer-width` wide, `--control-height` high, the global focus ring. States: empty projection, the muted line; text only, the text with no input; with gaps, the inputs; typed values stay. Not a live region; no result mark, no check button. At 360 the inputs wrap with the text; no side scroll.
4. **Outline row.** The icon `tType` (muted), the short name "Gaps" in the `--type-label-width` column (3rem; 5.5rem in ru), the text `I have a ___ to school.` wrapping and never clamped; the selected row from 64rem as the other rows.
5. **Picker with two entries.** "Theory", then "Gap fill" (600), each with a muted `--text-small` description; the panel `--picker-width`, about 130 px high; the first entry is focused as before; the same on phones (the inline panel).

Left out of the plan: ru variants of all states (L2, L3), a phone shot of the editor view (L9, and the 360 Playwright runs), the limit banner and the gone and conflict banners (reused unchanged), the flipped popover, dark mode.

### Live-check items

Route for all: `/teacher/courses/<courseId>/lessons/<lessonId>` (add `?item=new` for a draft), a teacher account, a course with target language `en` unless noted.

| # | State | Why not a shot |
|---|---|---|
| L1 | en, 360 px, the real dev stack (from PR #687): "Add item", pick "Gap fill", no `POST`, type markup, Save once, one row with the new id, focus on the editor heading; the first Save of an untouched draft shows the `payload.segments` message at the text area with no banner (the look of field errors on a real draft type) | needs the real backend and a phone width |
| L2 | ru UI, ru course, 360 and 1280: the hint and all messages wrap, quotes «», no side scroll; an error list with a long snippet | locale not shot |
| L3 | ru, 360 and 1280: the row «Пропуски» fits `--type-label-width` 5.5rem; en "Gaps" at 3rem | other locale |
| L4 | a real phone, ru keyboard, then en: typing `[ ] / \` and an answer after `[`; iOS auto-capitalisation or autocorrect changing "cat" to "Cat" | a keyboard, not Playwright |
| L5 | en, 360 and 1024-1100: 25 gaps and a 500-character text with no spaces in the preview: inputs wrap, no side scroll; focus into a preview input is not hidden by the sticky footer or the tab bar (2.4.11) | extreme content beyond the shots |
| L6 | en, 360 and 1280: 25 empty gaps `[]`, then Save: 25 messages; the footer and "Save" stay reachable, the banner appears in place | overflow case |
| L7 | en, 1920: the editor wide enough for two columns with the sticky preview holding inputs; typing in the preview does not move the form | width not shot |
| L8 | en, desktop and phone, keyboard only: Tab order Title, text area, Save, Discard, preview inputs; Escape and Enter in a preview input do nothing; a screen reader reads the hint, the error list and "Gap n" | needs a reader |
| L9 | en and ru, 360 px, the editor view of a gap-fill item: the hint wraps (up to 5 lines in ru), the focused text area and the preview input are not hidden by the sticky footer or the tab bar, the text area focus ring is whole | the phone editor view is not in the shot list (no phone shots); the Playwright runs check the layout numbers, not the look |

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `project-rules.md#Base rules`: "All colours, fonts, sizes, spacing, radii and shadows are tokens ... CSS has no raw colours and no raw px or rem lengths ... `.ts` and `.tsx` files have no inline styles; pages ... set no `className`". "UI copy goes through i18n ... sentence case, neutral tone." "Buttons never touch fields, cards or each other."
- `project-rules.md#C3`: "Reuse an existing token first; add a new token only when none fits, as a role-named token". `#C16`: "Icon sets are not added ... a new dependency is an engineer decision". `#C9`/`#C18`: touch floor 24 CSS px; "A new control is not made smaller than `--control-height`". `#C12`: "Focus on error follows the specs: web-client R14 (R14-S12) and R17 (R17-S3)". `#C7`: native elements first, no key handlers on a `<button>`. `#C8`: "Personal-data fields get their autocomplete tokens" (a gap answer is not one).
- `design-code.md#Components/Fields`: "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart." "Input, textarea and select: height `--control-height` (textarea: padding `--space-inline` and `--space-group`, vertical resize) ... `--border-width` `--color-control-border`, `--radius`, surface fill."
- `design-code.md#States` (Error): "an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner." (Focus): "`:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`, on every interactive element". (Disabled): `--opacity-disabled`, native `disabled`.
- `design-code.md#Components/Builder` (Item row): "the item text (the first line, a gap shown as `___` ...)... The text wraps and is never clamped." (Editor): "The student preview is 'How students see it', a `--color-surface-sunken` box in `--text-reading` ... A phone shows the item type's name on a small muted line above the preview." (Editor footer): "'Save' (primary), 'Discard' (secondary) and a status note". Homework: "inline answers are an inline select or a short input (`--answer-width`)".
- `design-code.md#Type`: "Never below `--text-small` ... Student reading text (lesson, homework, builder preview): `--text-reading` with `--line-height-reading`." Labels 600 at base size; "Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`".
- `design-code.md#Space and shape`: "Parents lay children out with `gap`; components do not carry outer margins." "Shadow only on overlays."
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies"; ru "formal «вы» ..., «» quotes; `…` for the ellipsis ... a non-breaking space (U+00A0) between a number and its unit ... text wraps and is never truncated"; "Always write ё"; "Labels are not shortened to fit: a long Russian label wraps". `#Layout and screens`: "At 360 every page fits without horizontal scroll."
- `design-code.md#Accessibility`: "Focus after actions ... a field error keeps the focus on that field (web-client R17)"; "Every sticky or fixed bottom bar ... reserves its height ... `scroll-padding-bottom`"; "Content blocks in a lesson carry the course's `lang`".
- `accessibility-patterns.md#Error handling`: "Focus moves once, to that field, which reads its description; no error summary takes the focus after it." `accessibility-wcag22.md#Error states`: "a `role="alert"` on the message as well would announce it twice."
- `accessibility.md#Understandable` (Form labels, Error handling): "Every input needs a programmatically associated label"; "Show each error under its field, set `aria-invalid="true"` ... link the message with `aria-describedby`; the message says what happened and how to fix it (C10)".
- `checklist.md#Forms`: "Placeholders end with `…`"; "Disable spellcheck on emails, codes, usernames"; "Errors inline next to fields"; "Prefer uncontrolled inputs; controlled inputs must be cheap per keystroke"; `#Content Handling`: "User-generated content: anticipate short, average, and very long inputs"; `#Typography`: "Quotes follow each language's typography in the i18n files".
- `refactoring-ui.md#2. Spacing and sizing` and `#1. Visual hierarchy`: "Spacing between groups must exceed spacing within groups"; "one primary action per view"; labels secondary, never all-caps. `visual-criteria.md#1-7`: one primary per screen, token spacing, role colours, no decoration without meaning.
- `critique-rubric.md#Nielsen 9`: "the error shown next to its source ... the user's input kept"; `#Nielsen 10`: "hints in context, at the point of decision".
- `frontend-design-copy.md#Writing in the interface`: "Say what went wrong and how to fix it (C10). Errors don't apologise and are never vague."

### Shot list

Desktop-chromium 1280x800, `en`, the real stack or a fixture build, whichever the implementer finds easier, one capture method, by `.agents/zshots.md`. No phone or ru shots: the phone editor view and ru are covered by the 360 Playwright runs (numbers) and the live-check items L2, L3 and L9 (look); a phone shot would repeat the desktop states at another width. Full screens (3):

1. S1 `gap-fill-draft-open`: the lesson page with an empty gap-fill draft (the draft row "Gaps, Not saved yet", head, Title, the text area with the hint, the footer note, the preview muted line). Shows the new type and the hint on a full screen.
2. S2 `gap-fill-saved-preview`: a saved item with two gaps selected (the outline row, the text area text, the preview with two inputs, one typed). Shows the main saved state and the row next to a Theory row.
3. S3 `gap-fill-errors`: after a Save whose 400 holds three errors (an empty answer, a repeated answer and more than five answers, three payload keys): the danger border, the error list and the mixed-case banner. The one full screen for the error look of a real draft type (PR #687). (The research listed an unclosed gap among the three; a syntax error stops the Save before any request, so it never comes together with backend errors, and C1 shows it instead.)

Element crops (9, 1x):

4. C1 `error-list`: the text area, the hint and a list of two syntax errors (an unclosed gap and a stray `]`, one payload key, so no banner): the look of field errors (border, icon, text).
5. C2 `preview-inputs`: the preview box with a focused input and a typed one (the focus ring on the sunken fill, the input edge).
6. C3 `outline-rows`: a Theory row and a gap-fill row, one selected (the `___` text and the type column).
7. C4 `picker-two-entries` and a before crop `before/picker-one-entry`: the picker changes from one entry to two.
8. C5 `preview-empty`: the box with the muted line "The text appears here as students will see it." (a saved item with `{segments: []}`, R11-S2).
9. C6 `preview-no-gap`: the box with a text that has no gap and so no input (R11-S2).
10. C7 `textarea-focus`: the text area with the global focus ring (`--focus-offset`) and the hint under it, no error.
11. C8 `preview-gap-edges`: the box of a text that starts with a gap and ends with a gap (R9-S1, a gap first and last).
12. C9 `preview-inputs-hover`: the preview box with an input under the pointer (the hover border step, added in fix round 1, 8e6d3d01).
