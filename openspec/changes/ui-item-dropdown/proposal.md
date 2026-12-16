# List choice (dropdown) editor and interactive view

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #464 to the main agent. D1 to D11 are "decided by the main agent on the engineer's delegation"; D12 is "decided by the orchestrator on the engineer's delegation (follows precedent)". "Stop-list decision" marks a contract change or a departure from written text, each with its undo; "Engineer must look" marks the decisions the engineer should read first (D1, D2, D4, D5, D6, D10). Sources: the issue #464 and its comment (the hook `registerCheck` of #120), `.agents/reports/ui-item-dropdown/clarify.md` (the questions and the code-facts research) and `.agents/reports/ui-item-dropdown/frontend-researcher-1.md` (the Q ids are the researcher's).

- **D1 MODIFIED requirements not in the issue [Q-batch 1] (stop-list decision; engineer must look).** `web-content-items` R2, R7, R12 and R13, each copied whole from main and changed only where a third registry entry makes the text wrong (the picker with three entries, "Theory and gap fill are the entries", the registry holding three codes, "the other 16 types"). The existing tests that count entries are edited as a run decision (no assertion dropped, no THEN changed), checked by a fresh test-diff `reviewer` in the code phase (design.md "Existing tests this change edits"). Undo: restore the four requirements from main.
- **D2 A student sees the live select with no Send until #531 [2] (engineer must look).** Registered without `AnswerResult`, the type is shown on the student page through its `View` with no "Send" button (web-student-content R3-S3 on main; today the page shows "cannot be shown yet" for an unregistered type). Stated as scenario R4-S6 so that the code phase does not treat it as a bug. Undo: hide the type on the student page until #531 (needs a spec rule).
- **D3 Client check scope [3, Q3].** The check covers the per-gap rules (2 to 5 options, no or two stars, blank option, repeated option) and the markup syntax, with the real backend paths (`payload.segments[i].options`, `.options[j]`); one mapper serves the check and the backend 400. Text 500, option 100 and 25 gaps stay with the backend (as gap fill D2, no limit comparison for them). Undo: a syntax-only check (gap fill D2).
- **D4 Where a message stands [4, Q4] (stop-list decision, issue wording; engineer must look).** The issue says "message at the gap, focus moves to it"; a gap is not a control in one text area. Choice: the gap-fill model, one list under the text area naming "Gap n" and quoting the gap, focus on the text area by the page's first-invalid rule, no `role="alert"`. Undo: also select the gap's characters in the text area.
- **D5 The select and its width [5, Q7] (stop-list decision, issue wording "width `--answer-width`", "wraps"; engineer must look).** A closed native select does not wrap a long option (it clips; confirmed in Chromium 156 and WebKit 27.2). Choice: a native select, `appearance: none`, the inset chevron of `Select`, intrinsic width (its widest option) of at least `--answer-width` and at most the line, the closed select shows a long option with an ellipsis and the open list shows it whole, no horizontal scroll at 360 px; no new token. The shots show the long option at 360 px in `en` and `ru`. Undo: `appearance: base-select` where supported (two code paths), or a fixed `--answer-width`.
- **D6 Limits at the control [6, Q1] (stop-list kind, issue wording; engineer must look).** One muted line under the hint, "Gaps: n of 25. Each gap has 2 to 5 options of up to 100 characters. Text between gaps: up to 500 characters.", the text area described by it; the count is the parsed gaps and follows the typing; no live region; no special look past 25; "51 segments" is not shown (25 gaps and at most 26 texts make exactly 51, so the limit cannot be hit alone). Undo: add the 51 segments, a tone past 25 or a live region.
- **D7 Quote of a message [7, Q5].** `NO_CORRECT` and `TWO_CORRECT` quote the gap as typed (the source slice from its `[` to its `]`), since `toMarkup` would show a star the teacher did not type or hide one; all other codes quote the normalized `toMarkup` of the snapshot's segment (gap fill D26). Undo: quote the source slice everywhere.
- **D8 Copy [8, Q2, Q6, Q9].** The researcher's en and ru copy table (design.md "Copy"); the seven gap-fill error keys (`unclosed`, `nested`, `stray`, `tooManyGaps`, `textTooLong`, `textTooLongLast`, `textTooLongNoGap`), `items.gapFill.gapLabel` and the catalogue names are reused by key reference; a code with no message falls back to `fieldErrors.<code>`; `payload.segments` `TOO_LONG` reads "Use at most 25 gaps." Undo: copy the keys.
- **D9 New and shared parts [9, Q8, Q12].** A new `ui/InlineSelect`; `Editor.tsx` and `messages.ts` are copy-adapted into `items/dropdown/` (no shared editor shell); `segmentsOf`, `typeOf` and `outlineText` move to a shared module of `items/` with no behaviour change (the gap-fill tests pass unchanged); design.md names the reuse points for #465-#472. Undo: copy the helpers, or build a shared shell.
- **D10 Option order [10] (stop-list kind: the issue contradicts itself; engineer must look).** Scope says "options in the stored order", Decisions say "the shuffle in the preview may differ from the student's seeded order". Choice: the stored order, no shuffle, in the preview and in the View for students (the backend dropdown has no shuffle and #531 sends the option index). Undo: a seeded shuffle in the View (needs a seed contract).
- **D11 Parser [11].** No change to the parser module and no MODIFIED R9: R9-S1 on main already specifies the dropdown form; the per-gap rules (count, blank, repeat) live in the dropdown check, not in `markup.ts`. Undo: add them to the parser.
- **D12 Routine, follows precedent (decided by the orchestrator on the engineer's delegation).** The accessible name is "Gap n" (`items.gapFill.gapLabel`), the select carries the content language and the "Choose" option the UI language, the keyboard is the native one; the preview state clears as gap fill D22 (Discard, "Load saved version", another item); the layout is that of the Theory and gap-fill editors; the CSP is untouched and no console check is added; the real-backend Playwright draft flow is as gap fill D7 (pick, no request, Save once, discard); `web-item-dropdown` is added to `FRONTEND_CAPABILITIES`.

## Research

Two angles. The code-facts angle (a `researcher`, read-only) found: the parser's dropdown form exists and reports `NO_CORRECT` and `TWO_CORRECT` but checks no count, blank or repeat; the registry contract and the gap-fill pieces that are generic (the Editor skeleton, `segmentsOf`, `typeOf`, the message mapper's shape) against the specific ones; the backend paths and codes of `item-dropdown` R2; the catalogue keys that exist on main; that the preview and the student page already render a registered type without `AnswerResult`; the tests that count entries; and which requirements of `web-content-items` a third entry makes wrong (R2, R7, R12, R13). The UI angle (`frontend-researcher-1`, all 18 design sources read, 7 catalogue queries, a probe of a long option in Chromium 156 and WebKit 27.2) concluded: the gap-fill editor model with the dropdown form, a limits line with a live gap counter, a per-gap pre-Save check with the backend paths, a new `InlineSelect`; and three sentences of the issue cannot be met as written (a closed native select does not wrap, `--answer-width` is too narrow for "Choose", a gap is not a control to focus), which are D4 and D5.

## Why

The backend type `dropdown` (#218) is done and the catalogue (#545), the draft flow (#578) and the markup module with the dropdown form (#120) exist, but no teacher can add a "List choice" item. #464 is the first of the nine item-type editors (#464 to #472) after gap fill, so its pieces that others will reuse (the inline select, the check-and-400 mapper, the shared helpers) are named in design.md.

## What Changes

- The registry entry `dropdown` (names and icon from the catalogue, `initialPayload` `null`, `draftPayload` `{segments: []}`, `outlineText`, `project`, `Editor`, `View`), registered after gap fill. The picker now lists three entries.
- The Editor: one text area of markup in the dropdown form with a hint and a limits line with a gap counter; it emits the parsed segments on each change, never on mount.
- The check: the markup syntax and the per-gap rules stop Save before any request; one mapper maps the check and the backend 400 to a list of messages under the text area, with the real paths `payload.segments[i].options`, `.options[j]`, `.correct`; `payload.segments` `TOO_LONG` reads "too many gaps".
- The `View`: the text with a new `InlineSelect` for each gap, "Choose" first, stored order, local state; `project` drops `correct`.
- The preview box, the lesson preview page and the outline row (`___` for each gap) use them; a student sees the same `View` with no Send button until #531.
- New UI piece: `ui/InlineSelect`; `TextArea` takes the limits line. Strings in `en` and `ru`.

## Capabilities

### New Capabilities

- `web-item-dropdown`: R1 the type and its editor, R2 the errors, R3 the interactive view, R4 the preview, the student page and the outline row. R5 and R6 (the student's answer and result) are #531.

### Modified Capabilities

- `web-content-items`: MODIFIED R2 (the picker has three entries: R2-S2, S4, S9, S19, S20, S21), R7 (statement and R7-S1: three entries), R12 (R12-S6 and R12-S9: the registry holds three codes) and R13 (R13-S4: the production codes). No other requirement is changed; no new scenario is added to them.

## Impact

Frontend only: new `frontend/src/items/dropdown/` (entry, Editor, messages, limits, CSS module), new `ui/InlineSelect.tsx` (+ CSS module), `ui/TextArea.tsx` (the limits line), the shared `frontend/src/items/` helper module (`segmentsOf`, `typeOf`, `outlineText`) used by gap fill and dropdown, `items/registry.ts` (the third entry), the `en` and `ru` bundles, existing tests that count picker entries (design.md "Existing tests this change edits"), Vitest tests, a real-backend Playwright spec `frontend/e2e/itemDropdown.spec.ts`, and `scripts/check-scenario-coverage.sh` (`web-item-dropdown` joins `FRONTEND_CAPABILITIES`). No backend, API, migration, dependency or token change.

## Out of scope

- The student's answer and its result: the controlled `View` (`answer`, `onAnswer`, `disabled`, `errors`) and `AnswerResult` are #531 (R5 and R6 of this capability); the backend answer check is #541.
- A change to the markup parser (D11); a client check of the text length, the option length or the gap count (D3); a shuffle of the options (D10); a structured per-gap form.
- Edits to `.agents/design/` and `product-brief.md` (the stale lines are listed in design.md for the engineer).
- A shared editor shell for the markup types, and a shared console-noise helper for WebKit's two CSP messages (design.md "Parts meant for reuse").
- Follow-up candidates, none filed: an "insert gap" button for phone keyboards, a caret move to the first error, a selection of the faulty gap's characters (the undo of D4), a tone on the counter past 25.
