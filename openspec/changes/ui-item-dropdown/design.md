# Design

## Context

See proposal.md for the motivation and the decisions (D1-D12, decided on the engineer's delegation). On `main` the registry holds Theory and gap fill (`ITEM_TYPES = [theoryEntry, gapFillEntry]` in `frontend/src/items/registry.ts`); the `Editor` contract has `payload`, `onChange`, `errors`, `lang`, `onBusy` and `registerCheck` (#120); the draft flow (R15-R17) opens a type whose `initialPayload` returns `null` as a local draft. The shared parser `frontend/src/items/gapFill/markup.ts` already has the dropdown form (`parseGapMarkup(text, 'dropdown')` gives a gap `{type: 'gap', options, correct}` and the errors `UNCLOSED`, `STRAY`, `NESTED`, `NO_CORRECT`, `TWO_CORRECT` with the 1-based gap number and the offset; options are trimmed at the edges; the star is the last non-blank, unescaped character of an option; `correct` is `starred[0] ?? 0`; `toMarkup` writes no star for a `correct` outside the options). The backend type `dropdown` (#218, `item-dropdown`) is done: payload `{segments: [{type: "text", text} | {type: "gap", options, correct}]}`; limits 51 segments, 25 gaps (`TOO_LONG` at `segments`), text 500, 2 to 5 options (`TOO_SHORT`, `TOO_LONG` at `.options`), option 100 (`TOO_LONG` at `.options[j]`); a blank option `REQUIRED` at `.options[j]`; a repeated option `INVALID_FORMAT` at the later `.options[j]` (exact match, case-sensitive); `correct` missing `REQUIRED` and out of range `INVALID_FORMAT` at `.correct`; no gap `REQUIRED` at `segments`; limits are checked first and the structure rules are skipped when a limit fails; the student's shape has no `correct`, the stored order and no shuffle. The catalogue (#545) already holds the names, description and icon `tPick` of `dropdown`, group `gaps`.

## Goals / Non-Goals

- Goals: register `dropdown` with a markup editor in the dropdown form, a limits line with a gap counter, a pre-Save check and one mapper for the check and the backend 400, a `View` with an inline native select, the preview and the outline row, and the real-backend Playwright test of the draft flow (the #120 comment and #578 D15). Name the parts the later item types reuse.
- Non-goals: the controlled `View` (`answer`, `onAnswer`, `disabled`, `errors`) and `AnswerResult`, which are #531 (R5 and R6 of this capability); a change to the parser module (D11); a client check of the text length, the option length or the gap count (D3: they come from the backend 400); a shuffle (D10); a shared editor shell, a shared limits-line component and a shared WebKit console helper (named under "Parts meant for reuse"); edits to `.agents/design/` and `product-brief.md`. Follow-up candidates, none filed: an "insert gap" button for phone keyboards, a caret move to the first error, the selection of the faulty gap's characters (the undo of D4), a tone on the counter past 25 (the undo of D6).

## Decisions

1. **The entry (D9).** `frontend/src/items/dropdown/entry.tsx`: `code` `dropdown` from `catalogueRowOf('dropdown')` (names, icon `tPick`), `initialPayload: () => null`, `draftPayload: () => ({segments: []})`, `outlineText`, `project`, `Editor`, `View`; no `answerBody`, no `AnswerResult` (#531). It is the third item of `ITEM_TYPES`, after gap fill, which gives the catalogue order in the picker's "Gaps" group.
2. **The Editor is the gap-fill Editor with the dropdown form (D9).** `items/dropdown/Editor.tsx` is copy-adapted from `items/gapFill/Editor.tsx`: local markup text (`toMarkup(payload, 'dropdown')` at mount), `parseGapMarkup(text, 'dropdown')` on each change, `onChange({segments})` never on mount, the text re-derived from the payload only when `!jsonEqual(payload.segments, parse(text).segments)`, the check registered through `registerCheck`, the snapshot (text and parsed payload) taken when the check runs at the Save press, and the message list built once when the errors arrive. A `[is/was/are]` with no star parses to `correct` 0 with the error `NO_CORRECT`; the payload equals what the text parses to, so the text is not rewritten and the teacher's text stays (R1-S4). Alternative: one shared `GapMarkupEditor` shell, rejected (D9): it edits shipped, tested code of #120 in a change that does not list it, and the word box (#472) has a different payload and one answer per gap, so the real overlap is not known before #472.
3. **The limits line (D6).** The text area gets one more optional prop, `limits`: a muted `--text-small` paragraph under the hint (`--space-adjacent` between them) whose id joins the text area's `aria-describedby` always. The Editor passes "Gaps: {n} of 25. ..." with `n` the number of gap segments of the parsed text (an unclosed `[` is not counted), formatted by `Intl.NumberFormat`, the counter in `font-variant-numeric: tabular-nums`. It is not a live region (a live count would announce on every closed bracket while typing) and has no special look past 25 (the backend's 400 says the rule; a tone would be the first live client limit check of the app, which R2 and D3 do not have). "51 segments" is not shown: 25 gaps with at most 26 texts is exactly 51, so that limit is never hit alone (the parser never emits an empty or an adjacent text).
4. **The check and the mapper (D3, D7).** `items/dropdown/messages.ts` exports `dropdownMessages(errors, snapshot)`, used for the errors of the registered check and for a backend 400 alike. The registered check parses the Editor's text and returns, from the snapshot at the Save press:
   - under the key `payload.segments`, the parser codes found (`UNCLOSED`, `NESTED`, `STRAY`, `NO_CORRECT`, `TWO_CORRECT`, each once);
   - for each gap segment `i` of the parsed payload, under `payload.segments[i].options` the code `TOO_SHORT` (fewer than 2 options) or `TOO_LONG` (more than 5); and, only when the count is right, under `payload.segments[i].options[j]` the code `REQUIRED` for each blank option (empty after the parser's trim) and `INVALID_FORMAT` for an option equal (exact, after the trim) to an earlier one of the same gap, reported at the later `j`. Skipping blank and repeat when the count is wrong follows the backend (limits first, the structure rules skipped when a limit fails), so the same text gets the same message before and after Save.
   It returns `null` when it finds nothing. The mapper reads only the `errors` object and the snapshot (R2-S7). Messages: the 1-based gap number is the count of gap segments up to the path's segment in the snapshot payload; `payload.segments` by code (`REQUIRED` the no-gap message, `TOO_LONG` the too-many-gaps message, a parser code its syntax or star message: syntax messages quote as web-content-items R10-S2, the star messages the typed source slice from the gap's `[` to its `]`, D7); `.options` `TOO_SHORT` and `TOO_LONG`, `.options[j]` `REQUIRED`, `INVALID_FORMAT` and `TOO_LONG`, quoting the normalized `toMarkup` of the snapshot segment; `.correct` (`REQUIRED`, `INVALID_FORMAT`; only a backend response can carry it, since the parser always gives a `correct` inside the options) the no-correct message; `[i].text` `TOO_LONG` the three gap-fill text messages (before gap n, after the last gap, no gap); any other code at a known path `fieldErrors.<code>`; keys it cannot place (`.type`, `.text` `UNKNOWN_FIELD`, adjacent texts, a segment index the snapshot payload does not have) give no message, so the count rule gives the banner (R2-S9). Order: by position in the text, a parser error at its own offset and a per-gap error at the offset of its gap's `[` (found from the snapshot text, so the two kinds of error mix in one text order, which gap fill's two kinds never did); two keys for one control add the banner (R7-S14) as in gap fill. The limit numbers (25 gaps, 500, 100, 5 and 2) come from `items/dropdown/limits.ts`, which mirrors item-dropdown R2 and serves the message text, the limits line and the option-count check only.
5. **Copy and keys (D8).** See "Copy" under "UI design". New keys sit under `items.dropdown.*`; the seven reused keys keep their gap-fill path (`items.gapFill.errors.*`); a code with no message and no `fieldErrors` entry shows nothing and the banner covers it. The text area's label is a new key with the same words as gap fill's (the hint and the limits line differ, and the label belongs with them).
6. **`ui/InlineSelect` (D5, D9).** Beside `InlineAnswerInput`: a `<span>` wrapper (valid inside the `<p>` of the text; `Select`'s `div` is not) around a native `<select>` with `appearance: none`, the app's `ChevDownIcon` inset by `--border-width` plus `--space-group` and `padding-inline-end` for it, `--text-reading`, `min-block-size: var(--control-height)`, explicit `background: var(--color-surface)` and `color: var(--color-text)` (native selects ignore them in Windows contrast themes otherwise), `--border-width` `--color-control-border`, `--radius`, the hover border `--color-text-muted` under `@media (hover: hover)`, the global focus ring. Width: intrinsic (the widest option, so the select does not change width when a value is picked) with `min-inline-size: var(--answer-width)` and `max-inline-size: 100%`; `text-overflow: ellipsis` and `overflow: hidden` clip a long option in the closed select, the open list shows it whole. Props now: `label` (the accessible name), `value`, `onChange`, `options`, `placeholder` (the empty "Choose" option), `lang` (content) and `placeholderLang` (UI); `disabled`, `invalid` and `describedBy` are added by #531 when it needs them. `margin-inline: var(--space-adjacent)` on the wrapper (as gap fill's `.text input`) so the focus ring does not touch the words. Why not `Select`: it is a block field with a label, a hint and an error; an inline mode would switch all of that off. Why not `appearance: base-select`: two code paths and two looks, `::picker(select)` is a new overlay surface, not tested on Firefox, and the WebKit CSP behaviour is not known; why not a custom listbox: native elements first (C7).
7. **The `View` (D10, D12).** `items/dropdown/entry.tsx` (or `View.tsx`): the text segments as plain `pre-wrap` text (`overflow-wrap: anywhere`, `text-wrap: pretty`; the backend stores plain text) and one `InlineSelect` per gap, `aria-label` `items.gapFill.gapLabel` ("Gap n"), `lang` the content language, the empty first option `items.dropdown.choose` with the UI `lang`, the options in the stored order with the 0-based index as `value`. The state is an array of the picked indexes by gap index (as gap fill's `values`), local; an index that no option of that gap has counts as "" (so the select shows "Choose", never a different option). `project` returns `{segments}` with gaps as `{type: 'gap', options}`, total over `null`, a non-object payload and unknown or null segments. A `View` with no gap and no visible text shows the muted line `items.editor.preview.empty` (as gap fill). The `View` ignores `answer`, `onAnswer` and `disabled` until #531 (it does not render a controlled mode).
8. **Shared helpers move (D9).** `segmentsOf`, `typeOf` and `outlineText` (`firstLine` of the segments joined, each gap `___`) move from `items/gapFill/` to one shared module of `items/` (`items/segments.ts`), exported, with no behaviour change; gap fill imports them and its tests pass unchanged. The dropdown entry imports them. `MarkupError`, `jsonEqual` and the parser stay where they are.
9. **Preview, lesson preview, student page (D2, D12).** `ItemPreview` (editor) and `LessonItemView` (lesson preview) mount `entry.View` with no answer props and reset by item id and draft reset, so the dropdown needs no new code there. The student page renders a registered entry with no `AnswerResult` through its `View` with no Send button (web-student-content R3-S3): until #531 the student's select is live and unsent (R4-S6, D2).
10. **Tests (D12).** Vitest: the entry, the Editor and the mapper in en and ru (component tests over the application registry and a stubbed save), `InlineSelect`, the dropdown form table of `toMarkup` and the parser, the shared helpers; Playwright on the real backend (`desktop-chromium`, `phone-chrome`, `phone-safari`): R1-S7, R1-S8, R2-S4, R2-S6, R2-S10 and the layout claims jsdom cannot prove (R3-S4, R3-S5, R4-S4 at 360 and in ru). The ru picker fit (web-content-items R2-S19) and the picker's Tab runs (R2-S9, R2-S20) are edited in the existing specs.

## Risks / Trade-offs

- **A closed select clips a long option (D5).** The open list shows it whole, and a teacher who reads the preview at 360 sees the ellipsis. Not tested on iOS Safari, Android Chrome and Firefox (live-check L2, L3).
- **Two or more faulty gaps give several payload keys for one marked control, so the banner shows beside the list** (R2-S1, R2-S10). With a client check this is the common case, not a backend edge; accepted by the existing rule (R7-S14) as gap fill R10-S6.
- **A star the teacher did not type must not appear in a quote.** Hence D7: the star messages quote the typed slice; a gap with `NO_CORRECT` plus a wrong option count gets two messages, one per fault.
- **Remount at 64rem** loses the local text and re-derives it from the payload (as gap fill): broken markup changes shape after a resize (rare).
- **The preview keeps picks by gap index**: adding a gap before a picked one shifts the pick (R4-S1); preview only.
- **WebKit logs two CSP messages when the select appears** (memory note on the native select and the CSP; `web-client` R8-S1 ignores exactly those on the login page). No new e2e check of this change collects console errors; if a later one does, the `webkitSelectNoise` set of `e2e/skeleton.spec.ts` moves to a shared helper. The CSP is not loosened.
- **A newline typed inside a gap** stays part of its option (the parser keeps it; gap fill D21) and shows as a line break only in the open list (live-check L9).

## Migration Plan

No Flyway migration, no new dependency, no new token, no new icon (`tPick` exists and the keys of the catalogue exist). No endpoint is added or changed. No rollback beyond reverting the change.

## Existing tests this change edits

Named at the spec stage from the code; an existing test file not listed here is named in the slice report and the PR before it is edited. Each edit is a run decision of the code phase (a third registry entry), checked by a fresh test-diff `reviewer` against the scenarios: no assertion dropped, no THEN changed.

- `frontend/src/ui/ItemPicker.test.tsx`: `:149-163` (R2-S2, `toHaveLength(2)` and the entry texts: three entries, "List choice" third); `:237` (R2-S9, the last entry is now "List choice"); `:345-356` (R2-S20, `controls.slice(0, 4)` and the entry list gain the third entry); the Russian picker run near `:484-495` (R2-S19, destructures two buttons); `:649` and `:737` (`ITEM_TYPES` codes: `['theory', 'gap-fill', 'dropdown']`).
- `frontend/src/items/testOnlySetup.test.ts:21` (R13-S4, the production codes); `frontend/src/items/registry.test.tsx:145` (R7-S9, the codes) and the R12-S6 test (`:205`, the entry list gains `dropdown`).
- `frontend/src/pages/ItemEditor.test.tsx:264` (R7-S1, the application registry's picker run: the "Gaps" group holds two entries); `StudentLessonPage.test.tsx` and `LessonPreviewPage.test.tsx` spread `ITEM_TYPES` (`:363`, `:559`): read first, no edit expected.
- `frontend/e2e/items.spec.ts:2563` (R2-S2, `toHaveCount(2)` becomes 3 and the third entry is asserted); `:2631` (R2-S9) and `:2712` (R2-S20): the Tab runs press one more Tab from the second entry before the panel closes.
- `frontend/e2e/russianFit.spec.ts:504-537` (R2-S19): asserts the first two entries and measures `[entry, entries.nth(1), banner]`; the third entry is added to both. `typeCatalogueFit.spec.ts:137` counts the fixture registry's entries (`CATALOGUE.length`, all 19), `itemsPhone.spec.ts` (`pickerEntry` is `.first()`, rows are counted, not entries) and `focusRing.spec.ts:268` (`.first()`): read first, no edit expected.
- Must not change: the gap-fill tests (the helper move, D9); `frontend/src/frame.test.tsx`.

## Parts meant for reuse by #465-#472

Kept small, named here so the next item types do not search; nothing beyond this list is built for them.

- `ui/InlineSelect`: an inline native select for any later type that puts a choice inside a line of text (the controlled mode of #531 adds `disabled`, `invalid` and `describedBy`).
- `items/segments.ts`: `segmentsOf`, `typeOf` and `outlineText` for every type whose payload is `{segments}` (the word box, #472).
- `ui/FieldErrors` and the text area's `invalid`, `describedBy` and `limits` props, for any editor that lists its messages under one control.
- The `registerCheck` hook (web-content-items R7-S15) and the pattern of this change: the check returns real backend paths and one mapper (`xMessages(errors, snapshot)`) serves the check and the 400, with the snapshot taken at the Save press and the list built once.
- Deliberately not shared yet (D9): the Editor shell (text state, resync, check registration, snapshot, list), `messages.ts` and `limits.ts` stay in `items/dropdown/` and in `items/gapFill/`, because the word box (#472) has a different payload and one answer per gap; the second copy of the shell is the evidence for a shared one, so extract it when #472 shows the real overlap. The gap-fill error keys reused here by reference are the only cross-type text.

## Stale design-source lines

List only (as gap fill D9 and D18): `.agents/design/` is not edited in these runs, so the lines go into the PR block "Decisions to check" for the engineer, each with the proposed wording of `frontend-researcher-1`:

- `.agents/design/design-code.md:120` (`--answer-width` row): "inline answer input" is now also the minimum width of an inline select (D5).
- `.agents/design/design-code.md:293` (Fields, Select): "An inline select inside a question uses `--text-reading`" now has a component, `InlineSelect`; add that its width is intrinsic with the minimum `--answer-width`, and that a long option is clipped with an ellipsis in the closed select.
- `.agents/design/design-code.md:372` (Homework): "inline answers are an inline select or a short input (`--answer-width`)": the select is not `--answer-width` wide (D5).
- `.agents/design/design-code.md:289-296` (Fields): a textarea carries a hint, a limits line with a counter and a message list (the `#120` entry for the list is still open).
- `.agents/design/design-code.md:432` (Deferred) "Item type names ... #118, #120": decided in #545 (already stale after #120, not new).
- `.agents/design/product-brief.md:43`: "Exercise types, planned and not built (only gap fill is scheduled so far ...): gap fill, dropdown ...": gap fill and the dropdown editor are built.
- `.agents/design/design-code.md:362` (Item row "answer options in bold") stays stale as #120 listed it; not repeated.

## UI design

### Screens touched

The lesson page, `/teacher/courses/<courseId>/lessons/<lessonId>`: the item picker (three entries), the outline row of a `dropdown` item, and the editor pane for a `dropdown` item (saved or a draft, `?item=new`): the Title field, the markup text area with its hint, limits line and error list, the footer, and the "How students see it" box. The same pane on a phone (editor view). The lesson preview page for the select only. The student lesson page shows the same `View` with no change of its own (D2). No new page or dialog.

### Layout (desktop and 360 px)

The editor has the layout of the Theory and gap-fill editors: a single column at 1280 (editor pane about 37rem, under the 50rem two-column condition) and two columns with a sticky preview from a 50rem editor; at 360 one column, the footer above the tab bar. Order in the pane: head, Title field, text area, hint, limits line, error list, footer, "How students see it". The hint and the limits line wrap (the limits line about 4 lines in Russian at 360). A 25-error list grows the form; the sticky footer stays in view. The preview text wraps anywhere; the selects wrap with the text and a line with a select is `--control-height` high.

```
+-- Item 2 of 3 in "Vocabulary" ----------------------+
| List choice                                          |
| Title (optional)                                     |
| [__________________________________________]         |
| Text with gaps                                       |
| +--------------------------------------------------+ |
| | The cat [is*/was/are] here and [a*] [b*/c*/d]     | |
| |                                                   | |
| +--------------------------------------------------+ |
| Write each gap in square brackets, separate its ...  |
| Gaps: 3 of 25. Each gap has 2 to 5 options of up ... |
| (!) Gap 1 "[is/was]" has no correct option. Put ...  |
| (!) Gap 2 "[a*]" has fewer than 2 options. Add ...   |
| [ Save ] [ Discard ]              Unsaved changes    |
| How students see it                                  |
| +--------------------------------------------------+ |
| | The cat [Choose v] here and [Choose v] ...        | |
| +--------------------------------------------------+ |
+------------------------------------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Empty (draft, untouched): the empty text area, the hint, the limits line "Gaps: 0 of 25", the note "Not saved yet", the preview heading with the muted line and no box (R15-S2). A saved item with `{segments: []}`: the box shows the muted line "The text appears here as students will see it." (R4-S2).
- Error: the text area takes the danger border, the hint and the limits line stay, the list of messages is under them (alert icon plus danger text, no `role="alert"`); the banner only from two payload keys (R2-S1, R2-S8); focus on the text area. A check error never reaches the request, so "Save" keeps its idle label.
- Loading and disabled: as the Theory editor: "Saving…" with `aria-busy`, "Discard" disabled, the fields stay editable.
- Success: after a Save the row, the note "Saved", the preview with selects; after the first Save of a draft focus is on the editor heading (R1-S7).
- Preview selects: a pick stays; nothing is sent or marked (R3-S2). A select with a long option shows it clipped with an ellipsis (R3-S4).

### Copy (i18n keys and text)

All new copy is neutral, sentence case, without "please"; the ru strings use the formal «вы» form, «» quotes and ё; every message says what happened and how to fix it (C10). The names, description and icon are the catalogue's (`items.types.dropdown.short`, `.full`, `.description`: "List", "List choice", "The student picks the word for each gap from a list."; «Выбор», «Выбор из списка», «Ученик выбирает слово для каждого пропуска из списка.»). New keys under `items.dropdown`:

| Key | en | ru |
|---|---|---|
| `items.dropdown.label` | Text with gaps | Текст с пропусками |
| `items.dropdown.hint` | Write each gap in square brackets, separate its options with a slash and put a star after the correct one, for example: The cat [is*/was/are] here. To use [ ] / * or \ as plain text, put a backslash before it. | Пропуск пишите в квадратных скобках, варианты разделяйте косой чертой, а после правильного поставьте *, например: Кошка [спит*/спят/спать] дома. Чтобы использовать [ ] / * или \ как обычный текст, поставьте перед ним обратную косую черту. |
| `items.dropdown.limits` | Gaps: {{count}} of {{max}}. Each gap has {{min}} to {{maxOptions}} options of up to {{length}} characters. Text between gaps: up to {{text}} characters. | Пропусков: {{count}} из {{max}}. В каждом пропуске от {{min}} до {{maxOptions}} вариантов, каждый не длиннее {{length}} символов. Текст между пропусками: не больше {{text}} символов. |
| `items.dropdown.choose` | Choose | Выберите |
| `items.dropdown.errors.noGap` | Add at least one gap, for example [is*/was/are]. | Добавьте хотя бы один пропуск, например [идут*/идёт/иду]. |
| `items.dropdown.errors.tooFewOptions` | Gap {{number}} “{{snippet}}” has fewer than {{min}} options. Add another option after a slash. | В пропуске {{number}} «{{snippet}}» меньше {{min}} вариантов. Добавьте ещё один вариант через косую черту. |
| `items.dropdown.errors.tooManyOptions` | Gap {{number}} “{{snippet}}” has more than {{max}} options. Remove the extra ones. | В пропуске {{number}} «{{snippet}}» больше {{max}} вариантов. Уберите лишние. |
| `items.dropdown.errors.noCorrect` | Gap {{number}} “{{snippet}}” has no correct option. Put a star after the correct one, for example is*. | В пропуске {{number}} «{{snippet}}» не отмечен правильный вариант. Поставьте * после правильного, например идут*. |
| `items.dropdown.errors.twoCorrect` | Gap {{number}} “{{snippet}}” has more than one correct option. Keep the star on one option only. | В пропуске {{number}} «{{snippet}}» отмечено несколько правильных вариантов. Оставьте * только у одного. |
| `items.dropdown.errors.emptyOption` | Gap {{number}} “{{snippet}}” has an empty option. Write the option or remove the extra slash. | В пропуске {{number}} «{{snippet}}» есть пустой вариант. Напишите вариант или уберите лишнюю косую черту. |
| `items.dropdown.errors.duplicate` | Gap {{number}} “{{snippet}}” lists an option twice. List each option once. | В пропуске {{number}} «{{snippet}}» вариант указан дважды. Укажите каждый вариант один раз. |
| `items.dropdown.errors.optionTooLong` | An option in gap {{number}} “{{snippet}}” is longer than {{max}} characters. Shorten it. | Вариант в пропуске {{number}} «{{snippet}}» длиннее {{max}} символов. Сократите его. |

Reused by key reference: `items.gapFill.gapLabel` ("Gap {{number}}" / «Пропуск {{number}}»), `items.gapFill.errors.unclosed`, `.nested`, `.stray`, `.tooManyGaps` ("Use at most {{max}} gaps." / «Допускается не больше {{max}} пропусков.», the message for `payload.segments` `TOO_LONG`), `.textTooLong`, `.textTooLongLast` and `.textTooLongNoGap`, `items.editor.preview.empty` and the draft keys `items.draft.*`. A code with no message falls back to `fieldErrors.<code>`. In ru a number goes through `Intl.NumberFormat` and U+00A0 stands before a unit («из 25», «100 символов»). The snippet is the teacher's text in a UI sentence, a plain interpolation (no own `lang` span). The ru texts are drafts of the researcher, not reviewed by a Russian speaker (live-check L1).

### A11y (focus order, keyboard, aria-*)

- Tab order: the Title field, the text area, "Save", "Discard" (when enabled), then the preview selects in text order (R3-S6). The text area has no key handler; Enter and Escape in a preview select do nothing (the preview is outside the form).
- The text area has a programmatic label; `aria-describedby` names the hint and the limits line always (so the count is read on focus) and the list while it is shown; `aria-invalid="true"` only while a message is shown; no `role="alert"` (a second alert would announce twice); the limits line is not a live region. Focus after a failed Save: the text area (first-invalid rule, web-client R17, C12), once; no error summary takes focus.
- Each preview select has `aria-label` "Gap n" («Пропуск n»), `lang` of the content on the `<select>`, the UI `lang` on the "Choose" option (WCAG 3.1.2), and the native keyboard (Tab, arrows, type-ahead, Enter or Space opens). No `autocomplete` token (not personal data). The empty option is selectable so a student can take a choice back. A text 17 px high or more, so no iOS focus zoom.
- The row's accessible name is "List, " plus the text; a screen reader may read `___` as "underscore" or skip it (a follow-up candidate of gap fill D10, not new).

### Components and tokens (reused or new)

- Reused: `TextArea` (extended with `limits`), `FieldErrors`, `FieldError`'s look, `Field.module.css` (`.invalid`, `.hint`, `.error`), `Select`'s chevron (`ChevDownIcon`) and its field look, the editor footer, the preview box, the picker, `ItemRows`, the icon `tPick`, `--answer-width`, `--control-height`, `--text-reading`, `--line-height-reading`, `--space-*`, `--color-*`.
- New components (not tokens): `ui/InlineSelect.tsx` with its CSS module; `items/dropdown/` with its CSS module (tokens only); the shared `items/segments.ts`. `TextArea` gets the prop `limits`.
- New tokens: none. Reason: `--answer-width` (the minimum), `--control-height`, `--text-reading`, `--icon-size`, `--space-*` and `--color-*` cover every value. No new radius, shadow or dependency (a native select, no listbox library, C16).

### Visual plan per screen and state

Hierarchy everywhere: the text area and, below it, the preview box are the content; the footer's "Save" is the one primary; the hint, the limits line and the notes are muted `--text-small`. Tokens: all existing. New tokens: none.

1. **Editor, draft or saved, no error (1280 and 360).** Primary: the text area (label 600 "Text with gaps", 12 rows, `--text-base`, content `lang`); secondary: the Title field above and the footer below with "Save" the one primary; tertiary: the how-to hint and the limits line (`--text-small`, `--color-text-muted`, `--line-height-small`), `--space-adjacent` between the control, the hint and the limits line. Layout as Theory and gap fill. Density: fields `--space-block` apart. Draft: the note "Not saved yet", the preview heading and the muted line, no box; the counter reads "Gaps: 0 of 25".
2. **Editor with errors.** The text area takes `.invalid` (strong `--color-danger-text` border, padding compensated); the list under the limits line: `AlertIcon` (`--icon-size-small`) plus danger text `--text-small`, one row per message, `--space-adjacent` apart, no `role="alert"`. Focus on the text area; the banner only from two payload keys. The hint and the counter stay above the list. Messages wrap, never truncate.
3. **Limits line.** One paragraph, muted; counter digits tabular; no tone change past 25 (D6). Described by id from the text area's `aria-describedby`. At 360 it wraps (about 4 lines in ru).
4. **Preview box with gaps (the existing sunken box, `--space-group` padding).** Text `--text-reading`, `--line-height-reading`, `pre-wrap`, `overflow-wrap: anywhere`; each gap an `InlineSelect`: `--color-surface` fill, `--border-width` `--color-control-border` edge, `--radius`, `min-block-size: var(--control-height)`, `padding-inline` `--space-group` and the chevron space (`--space-group + --icon-size + --space-inline`), chevron `--icon-size` muted inset `--border-width + --space-group`, text `--color-text` in `--text-reading`; `margin-inline: var(--space-adjacent)`. Width: intrinsic, at least `--answer-width`, at most the line. States: empty ("Choose"), picked, hover (border `--color-text-muted`, `@media (hover: hover)`), focus (global ring), long option (ellipsis, no scroll).
5. **Preview, empty or no gap.** `{segments: []}`: the muted line "The text appears here as students will see it."; a text with no gap: the text only.
6. **Outline row.** Icon `tPick` muted, short name "List" («Выбор») in the `--type-label-width` column, the text with `___` for each gap wrapping, never clamped; accessible name "List, The cat ___ here".
7. **Picker.** Group "Gaps" holds "Gap fill" and "List choice" (600) with their muted descriptions; same look, one more entry.
8. **Lesson preview page.** `LessonItemView` shows the same select paragraph in the reading column; no live region, no form.

Left out of the plan by name: ru variants of every state (L1), the phone editor view (L1), the flipped picker, the native open list (not capturable), dark mode.

### Live-check items

Route for all: `/teacher/courses/<courseId>/lessons/<lessonId>` (add `?item=new` for a draft), a teacher account, a course with target language `en` unless noted.

| # | State | Why not a shot |
|---|---|---|
| L1 | ru UI and ru course, 360 and 1280: the hint, the limits line, the 8 messages and the quotes «» wrap with no side scroll; the counter reads «Пропусков: n из 25»; the row «Выбор» fits `--type-label-width` 5.5rem; the "Выберите" option fits; the ru texts read by a Russian speaker | other locale |
| L2 | A real iPhone (Safari) and an Android phone (Chrome): open the preview select with a 100-character option: the native picker shows it readably, the closed select clips with an ellipsis, no page scroll | the OS list is not capturable and not Playwright |
| L3 | Firefox desktop: the chevron inset, `text-overflow: ellipsis` on the closed select, the focus ring, the list; WebKit desktop: the two CSP console messages appear and nothing else | engine not in the shot set |
| L4 | en, 360: 25 gaps with long options and a 500-character word with no spaces in the preview: the selects wrap with the text, no side scroll, a focused select is not hidden by the sticky footer or the tab bar (2.4.11) | extreme content |
| L5 | en, 360 and 1280: 25 faulty gaps then Save: 25 messages, the banner, the footer reachable | overflow case |
| L6 | en and ru, desktop and phone keyboard only; VoiceOver or NVDA: the text area reads the hint, the limits line with the count and the list; each select reads "Gap n", the empty option "Choose" in the UI language, the options in the course language | needs a reader |
| L7 | A real phone keyboard: typing `[ ] / * \` and the star after an option; autocorrect or auto-capitalisation changing "is" to "Is" | a keyboard, not Playwright |
| L8 | en, 1920 and 1100: the two-column editor with the sticky preview holding selects; picking a value does not move the form | width not shot |
| L9 | en: an option with a newline typed inside a gap; the open list and the closed select | edge input |
| L10 | The real draft flow on the dev stack at 360 (phone-chrome, phone-safari): pick "List choice", type `The cat [is*/was/are] here.`, Save once, one `POST`, one row "List, The cat ___ here." with the new id; the first Save of an untouched draft shows the `payload.segments` message | needs the real backend and a phone width |
| L11 | The lesson preview page, en, 360 and 1280, a lesson with a dropdown item: the select works, nothing sent (request log empty), no answer in the DOM | not a shot |
| L12 | The student lesson page (a student account of the teacher's course), en, 360 and 1280: the dropdown item shows live selects and no Send (D2) | needs a student account; the interim state of D2 |

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `project-rules.md#Base rules`: "All colours, fonts, sizes, spacing, radii and shadows are tokens ... CSS has no raw colours and no raw px or rem lengths ... `.ts` and `.tsx` files have no inline styles; pages ... set no `className`". "UI copy goes through i18n ... sentence case, neutral tone." "Buttons never touch fields, cards or each other. Native parts such as the select arrow are inset like text."
- `project-rules.md#C3`: "Reuse an existing token first; add a new token only when none fits". `#C5`: "Changing, renaming or deleting [`--radius`, `--shadow-overlay`], or any other existing token, is an engineer decision." `#C7`: "Native elements first (`<button>`, `<a>`, `<input>`, `<select>`, `<dialog>`)." `#C9`/`#C18`: touch floor 24 CSS px; "A new control is not made smaller than `--control-height`". `#C10`: "A message says what happened and how to fix it." `#C11`: ru uses «». `#C12`: "Focus on error follows the specs: `web-client` R14 (R14-S12) and R17 (R17-S3)." `#C16`: "a new dependency is an engineer decision".
- `design-code.md#Components/Fields`: "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them." "Select: native `<select>` with `appearance: none` and an inset chevron icon (`--icon-size`, muted, `--space-group` from the right, `padding-right` for it) ... An inline select inside a question uses `--text-reading`." "Input, textarea and select: height `--control-height` ... `--border-width` `--color-control-border`, `--radius`, surface fill, text colour."
- `design-code.md#States`: Error: "`--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner." Focus: "`:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`". Hover: "Input borders go to `--color-text-muted`. Hover is applied only under `@media (hover: hover)`". Disabled: `--opacity-disabled`.
- `design-code.md#Type`: "Student reading text (lesson, homework, builder preview): `--text-reading` with `--line-height-reading`." "Never below `--text-small`." "Numbers in columns and counters use `font-variant-numeric: tabular-nums`."
- `design-code.md#Components/Builder` (Item row): "the item text (the first line, a gap shown as `___` ...) ... The text wraps and is never clamped." (Editor): "The student preview is 'How students see it', a `--color-surface-sunken` box in `--text-reading`." "Save (primary), Discard (secondary) and a status note."
- `design-code.md#Components/Lesson and homework (student)`: "inline answers are an inline select or a short input (`--answer-width`)".
- `design-code.md#Space and shape`: "Parents lay children out with `gap`; components do not carry outer margins." "Shadow only on overlays."
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll (`specs/web-client` R7)." `#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies"; ru "formal «вы» ... «» quotes ... a non-breaking space (U+00A0) between a number and its unit ... text wraps and is never truncated"; "Always write ё".
- `design-code.md#Accessibility`: "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language." "a field error keeps the focus on that field (web-client R17)."
- `accessibility-patterns.md#Error handling`: "Focus moves once, to that field, which reads its description; no error summary takes the focus after it." `accessibility-wcag22.md#Error states`: "a `role="alert"` on the message as well would announce it twice." `accessibility.md#Understandable`: "Every input needs a programmatically associated label"; "Show each error under its field, set `aria-invalid="true"` ... link the message with `aria-describedby`".
- `checklist.md#Forms`: "Native `<select>`: explicit `background-color` and `color` from `--color-` tokens (Windows contrast themes)"; "Errors inline next to fields". `#Content Handling`: "Text containers handle long content"; "User-generated content: anticipate short, average, and very long inputs". `#Typography`: "Quotes follow each language's typography in the i18n files". `#Content & Copy`: "Numerals for counts".
- `refactoring-ui-patterns.md#Dropdowns and menus`: "Prefer a native `<select>` (`src/ui/` Select) for choosing one value." `#Form design/Input sizing`: "a select is as wide as its longest option needs, not wider."
- `refactoring-ui.md#2. Spacing and sizing`: "Spacing between groups must exceed spacing within groups"; `#1. Visual hierarchy`: labels and hints secondary, one primary per view. `critique-rubric.md#Nielsen 9`, `#10`: "the error shown next to its source ... the user's input kept"; "hints in context, at the point of decision". `frontend-design-copy.md#Writing in the interface`: "Say what went wrong and how to fix it (C10). Errors don't apologise".
- `visual-criteria.md#1-7`: one primary per screen, token spacing, role colours, no decoration with no meaning.
- Departures decided (D4, D5; the engineer should look): the select is at least `--answer-width` wide, not fixed; a long option is clipped with an ellipsis, not wrapped; the message stands at the text area, not at the gap.

### Shot list

Desktop-chromium 1280x800, `en`, one capture method (`.agents/zshots.md`), the real stack or a fixture build, whichever the implementer finds easier. The two crops at 360 px (C9, C10) are the long option of D5 in `en` and `ru`; no other phone or ru shot (the phone Playwright runs and L1, L4, L5, L10 cover them). Every state below is reachable by typing and pressing Save (the check stops it before any request) or by picking an option; S3 and C1 need no stubbed response.

Full screens (4):

1. S1 `dropdown-draft-open`: the empty draft: the row "List, Not saved yet", head, Title, the text area with the hint and the limits line "Gaps: 0 of 25", the preview muted line. Why: the new type, hint and limits on a full screen.
2. S2 `dropdown-saved-preview`: a saved item with two gaps beside a Theory row; the text area, the limits line "Gaps: 2 of 25", the preview with two selects, one picked, one "Choose". Why: the main saved state and the row.
3. S3 `dropdown-errors`: the text `The cat [is/was] here and [a*] [b*/c*/d]` after Save: three messages (no star, one option, two stars), the danger border, the banner (two payload keys, one control). Why: the error look of the new check.
4. S4 `dropdown-long-option`: the preview with a gap whose option is 100 characters, picked: the select as wide as the box, an ellipsis. Why: the one layout decision of this change (D5).

Element crops (1x):

5. C1 `error-list-syntax`: two syntax errors (an unclosed gap and a stray `]`), one key, no banner.
6. C2 `preview-select-states`: closed "Choose", picked, focused (ring) side by side in one box.
7. C3 `preview-select-hover`: a select under the pointer (the border step).
8. C4 `limits-line`: the text area foot with the hint, the limits line and "Gaps: 25 of 25" (and "Gaps: 26 of 25", the same look).
9. C5 `picker-three-entries` and a before crop `before/picker-two-entries`: the picker changes.
10. C6 `outline-rows`: Theory, Gaps and List rows, one selected (`___`, the type column).
11. C7 `preview-empty-and-no-gap`: the muted line and a text with no gap.
12. C8 `textarea-focus-with-limits`: the focused text area, the global ring, the hint and the limits line under it.
13. C9 `preview-long-option-360-en` (viewport 360 px, `en`): the preview box with a 100-letter option picked, the ellipsis, no side scroll.
14. C10 `preview-long-option-360-ru` (viewport 360 px, `ru` UI and course): the same with a Russian 100-letter option and «Выберите».

The native open list is not capturable (L2, L9).
