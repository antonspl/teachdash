# Gap-fill editor: gap markup to structured segments

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #120 to the main agent. Each decision below is "decided by the main agent on the engineer's delegation"; D11 to D13 and D14 to D25 were decided by the orchestrator or the main agent under the same delegation, following main. "Stop-list decision" marks a contract change or a departure from written text, each with its undo. Sources: the issue #120 and its comment (the real-backend draft test from #578 decision D15), `.agents/reports/ui-item-gap-fill/clarify.md`, `.agents/reports/ui-item-gap-fill/frontend-researcher-1.md` (the Q ids are the researcher's) and `.agents/reports/ui-item-gap-fill/decisions.md`.

- **D1 Parser scope [Q1].** Options: A the gap-fill form only; B one tokenizer with the three forms (gap fill, dropdown, word box). Choice: B. The dropdown and word-box forms live in the parser module only (no editor, registry entry or copy for #464 and #472); the scenarios and shots cover only the gap-fill editor; one unit scenario (R9-S1) states the module, the three forms and a grammar table. Reason: the issue Scope names three forms. Undo: drop the two forms from the module.
- **D2 Client against backend checks [Q2].** Options: A the client finds only syntax errors (unclosed `[`, stray `]`, `[` inside a gap) and every other rule comes from the backend 400; B the client checks limits too. Choice: A. Reason: M18, no JS and Java drift. Undo: add client limit checks.
- **D3 Pre-Save check [Q3] (stop-list decision: changes the #119 Editor contract; MODIFIED R7 and the R8-S3 and R16-S1 wording, not listed in the issue).** Options: A no contract change, the parser emits an empty-answer gap at the fault so that the backend refuses it; B the Editor registers a check that `ItemForm` runs on submit before `onSave`, its errors go through the same `errors` prop, focus rule and banner count as a 400, and no request is sent. Choice: B. Reason: #464 and #472 already assume "before Save the editor stops". Undo: variant A, drop the hook.
- **D4 Errors under the text area [Q4].** Choice: one `FieldErrors` list under the text area (the existing field-error look), each message naming "Gap n" and quoting the gap's markup; `TextArea` gets `hint`, `invalid` and `describedBy`; focus goes to the text area by the first-invalid rule, no `role="alert"`; the messages clear when the next Save starts; no new token. Undo: the messages as one plain field error.
- **D5 Preview View [Q6].** Choice: the plain text and one shared `InlineAnswerInput` per gap (`--answer-width`, label "Gap n" / «Пропуск n», spellcheck and autocorrect off), local state only; the controlled mode and `AnswerResult` stay with #135. Undo: a text-only preview with `___`.
- **D6 Copy [Q8].** Choice: the en and ru copy as written in Q8 of the report (label, hint, gap label, entry names from #545's table with a full stop on the description as Theory, 11 error messages (`textTooLongLast` added by D16), the snippet as plain interpolation). Undo: new strings.
- **D7 Tests [Q9].** Choice: a Vitest parser table and a seeded round-trip loop (no new library), Editor and View component tests, and the real-backend Playwright draft flow of the #120 comment on `desktop-chromium` and the two phone projects, specified as scenarios (R9-S7, R9-S8, R10-S3). Existing tests that use `gap-fill` as the unregistered "Other" type get another unregistered code: a code-phase task, noted as a run decision and checked by a test-diff reviewer (no assertion dropped, no THEN changed). Undo: revert the swap.
- **D8 MODIFIED requirements not in the issue [Q10] (stop-list decision).** Choice: MODIFIED `web-content-items` R1 (S4), R2 (S2, S4 and the scenarios of the picker's keyboard and Russian run that speak of one entry: S8, S9, S19, S20, S21), R7 (statement, S1, S3, S4, S6, S8, the new S15 and S16 for the D3 contract), R8 (S3 wording) and R16 (S1 wording). A MODIFIED delta copies the whole requirement from main, and the new scenario IDs continue after the last `S<n>` of that requirement on main. R2-S5 has no wording about one entry and is copied unchanged. Undo: per requirement, restore it from main and move the rule into R9 to R11.
- **D9 Stale design-source lines [Q11].** Choice: list only (design.md "Stale design-source lines"); `.agents/design/` and `product-brief.md` are not edited (see D18). Undo: edit the lines.
- **D10 Follow-up candidates [5b.4].** Choice: file none now; design.md "Goals / Non-Goals" lists them as non-goals (an insert-gap button, a gaps counter, a caret move to the first error, a spoken substitute for `___`). Undo: file them.
- **D11 Mixed-case banner [Q3] (decided by the orchestrator, follows R7-S14 on main).** The banner shows from two distinct payload keys, as R7-S14 says (R10-S6). Undo: count distinct marked controls.
- **D12 Round trip [Q5] (decided by the orchestrator, follows main).** No emit on mount; "unsaved" is a payload `jsonEqual` compare; the text area is rewritten only when the payload differs from `parse(text)` (R9-S5, R9-S6). Undo: a text compare.
- **D13 Outline text [Q7] (decided by the orchestrator, follows design-code "Builder").** Gaps shown as `___`, the first non-blank line, no clamp (R11-S6). Undo: another gap marker.
- **D14 D8 consequences (decided by the main agent on the engineer's delegation).** R2-S8, S9, S19, S20 and S21 reworded for two picker entries (Tab from the first entry moves to the second; R2-S20 now says Tab twice); R7-S4 and S8 list the `registerCheck` prop. Undo: as D8.
- **D15 Snippet extent of a syntax error (decided by the main agent on the engineer's delegation).** Line-based (R10-S2): an unclosed or nested `[` quotes from the opening `[` to the end of its line; a stray `]` quotes the trimmed text before it on its line. Undo: a fixed character count.
- **D16 Copy completed by analogy (decided by the main agent on the engineer's delegation).** `textTooLongLast` en and ru completed after `textTooLong`; messages name the gap only (no "answer j"). Undo: new strings.
- **D17 Shot S3 content (decided by the main agent on the engineer's delegation).** A syntax error stops Save before any request, so S3 shows three backend errors and crop C1 two syntax errors. Undo: the research's S3.
- **D18 Design files stay list-only (decided by the main agent on the engineer's delegation, from critique F6).** `.agents/design/index.md` says a change that alters behaviour in a design file updates it in the same PR. Options: A edit the stale lines in this PR; B list them for the engineer. Choice: B, by the run rule (`.agents/design/` is not edited in these runs; as #578 D18). Undo: edit the lines listed in design.md.
- **D19 Limit numbers in messages (decided by the main agent on the engineer's delegation, F5).** The client checks no limit (R10-S8); the numbers in `tooManyGaps`, `tooManyAnswers`, `answerTooLong`, `textTooLong` and `textTooLongLast` come from one constants module that mirrors item-gap-fill R2 and is used only for message text, formatted with `Intl.NumberFormat`. Undo: literal numbers in the strings.
- **D20 Edge spaces in a stored answer (decided by the main agent on the engineer's delegation, F7).** An answer stored with edge spaces (item-gap-fill R1-S3) opens unchanged and untouched (no emit); the first edit trims it, so "Unsaved changes" stays until Save or Discard (R9-S9); `toMarkup`, `project` and `outlineText` are total over `null` or unknown segments. Undo: keep edge spaces in the parser.
- **D21 Closed grammar (decided by the main agent on the engineer's delegation, F8).** A newline inside a gap stays part of the alternative (edges trimmed; the backend decides); `\/` and `\*` outside a gap give a literal `/` and `*`; a gap first, last or alone gives no empty text segment (R9-S1). Undo: other rows.
- **D22 Preview reset (decided by the main agent on the engineer's delegation, F11).** The preview's typed values clear on Discard, "Load saved version" and a change of item (keyed by item id, as main's preview; R11-S3). Undo: keep values per item.
- **D23 Guard before the check (decided by the main agent on the engineer's delegation, R7-S15).** While another item request is held, a press of "Save" or "Save again" is ignored and the check does not run (follows R8-S7). Undo: run the check first.
- **D24 Conflict banner when the check stops "Save again" (decided by the main agent on the engineer's delegation, R7-S15, fourth run).** The R8-S15 banner stays with its buttons, because no Save started (R8-S14). Undo: clear the banner when the check stops.
- **D25 Mapping snapshot (decided by the main agent on the engineer's delegation, from critique F13).** The Editor snapshots its text and parsed payload when the check runs at the Save press; 400 paths are mapped and snippets quoted against that snapshot, not the text held when the answer arrives (R8-S6, typing during a held request). Undo: map against the current text.
- **Run decision: existing tests edited in slice 1 (decided by the orchestrator on the engineer's delegation, code phase).** `ItemEditor.test.tsx` R7-S4 gains one assertion (`registerCheck` is a function); `registry.test.tsx` R7-S8 exact `EditorProps` type gains `registerCheck`, as the THEN lists it. No assertion dropped, no THEN changed; a fresh test-diff reviewer checks it after the last slice. Undo: revert the two edits with the contract (D3).
- **Run decision: existing tests edited in slice 2 (decided by the orchestrator on the engineer's delegation, task 3.4).** The files listed in design.md "Existing tests this change edits", plus `src/auth/sessionEnded.test.tsx` (R2-S18, the picker click takes the first entry) and `src/ruPages.test.tsx` (R2-S19, the second entry asserted too), which registering `gap-fill` broke. No assertion dropped, no THEN changed; a fresh test-diff reviewer checks it. Undo: revert with the registration.
- **Run decision: existing tests edited in slice 4 (decided by the orchestrator on the engineer's delegation, task 4.2).** `e2e/itemsPhone.spec.ts` (the `pickerEntry` helper, R2-S7 and R2-S8) and `e2e/focusRing.spec.ts` R1-S12 take `.first()` on the picker entry, the entry they checked before, because the picker holds two entries. No assertion dropped, no THEN changed; a fresh test-diff reviewer checks it. Undo: revert with the registration.
- **Flaky CI test #691 (code phase).** `e2e/itemDraft.spec.ts:243` R17-S6 (from #578) failed once on the spec push; filed as #691, the test is not changed in this PR.

## Research

One angle, `frontend-researcher-1` (`.agents/reports/ui-item-gap-fill/frontend-researcher-1.md`), read all 18 design sources and ran 10 searches in the design catalogue. Conclusions: the gap-fill Editor is one text area with local markup text and a shared total parser; its `View` is the plain text with one inline input per gap; it reuses the Theory text area look, the footer, the draft flow of #578 and the preview box; no new token or dependency; new components `FieldErrors` and `InlineAnswerInput`; `TextArea` gets `hint`, `invalid` and `describedBy`. The one real decision is how a syntax error stops Save (D3). No second angle was needed (the code-side look at `ItemForm` and `LessonPage` is in the report's evidence list).

## Why

Gap fill is the first item type that needs a local draft (#578 made the draft flow, tested with a stub registry), and the first one with a payload the teacher cannot type as plain text: the stored form is segments and gaps, so the editor must turn a markup text into the payload and back. #464 (dropdown) and #472 (word box) need the same tokenizer with their own form, so it is built once here. The backend (`item-gap-fill`) is done.

## What Changes

- The registry entry `gap-fill`: names, icon `tType`, `initialPayload` `null`, `draftPayload` `{segments: []}`, `outlineText`, `project`, `Editor` and `View`. The picker now lists two entries.
- The module `parseGapMarkup(text, form)` and `toMarkup(segments, form)` for the forms gap fill, dropdown and word box, with one escape table.
- The Editor: one text area of markup with a hint; it emits the parsed segments on each change, never on mount.
- The check contract (D3): an `Editor` may register a check; `ItemForm` runs it on submit before `onSave`; its errors use the same prop, focus rule and banner count as a backend 400; no request is sent.
- Errors: syntax errors from the client, every other rule from the backend 400, shown as a list under the text area that names the gap.
- The `View`: text with one input per gap, local state; the outline row shows `___` for each gap.
- New UI pieces: `FieldErrors`, `InlineAnswerInput`, `TextArea` props. Strings in `en` and `ru`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-items`: ADDED R9 (gap markup, the `gap-fill` type and its editor), R10 (markup errors) and R11 (the student preview and the outline row). MODIFIED R1 (R1-S4: another unregistered code), R2 (the picker has two entries: R2-S2, S4, S8, S9, S19, S20, S21), R7 (the check contract, the entries, the real field path; new R7-S15 and R7-S16), R8 (R8-S3 wording) and R16 (R16-S1 wording). `web-content-items` is already in `FRONTEND_CAPABILITIES`; nothing is added.

## Impact

Frontend only: `frontend/src/items/gapFill/` (new: the parser module, the entry, Editor, View), `items/registry.ts` (`registerCheck` in `EditorProps`, the new entry), `ui/EditorPane.tsx` and `pages/LessonPage.tsx` (the check run before `onSave`, the first Save of a draft too), `ui/TextArea.tsx`, new `ui/FieldErrors.tsx` and `ui/InlineAnswerInput.tsx`, the `en` and `ru` bundles, existing tests that name `gap-fill` as the unregistered type, Vitest tests, and a real-backend Playwright spec. No backend, API, migration, dependency or token change.

## Out of scope

- The dropdown editor (#464) and the word-box editor (#472): only their forms in the parser module; no editor, registry entry, copy or shot for them.
- The student side of gap fill: the controlled `View` mode, `AnswerResult`, marks (#135).
- Edits to `.agents/design/` and `product-brief.md` (D9, D18: the stale lines are listed in design.md for the engineer, whom `.agents/design/index.md` asks for the same-PR edit).
- The follow-up candidates of D10; a limit check in the client (D2); any backend change.
