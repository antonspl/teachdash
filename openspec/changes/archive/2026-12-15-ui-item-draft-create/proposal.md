# Add an item whose type has no valid starting payload as a local draft

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #578 to the main agent. Marks: **E** is the engineer's decision (from the issue body: Scope, Contract, Decisions and the two follow-up comments); **D** is "decided by the main agent on the engineer's delegation"; "stop-list decision" marks a decision that departs from written text (the issue, a spec or web-client R17), each with its undo. Sources: `.agents/reports/ui-item-draft-create/clarify.md`, `.agents/reports/ui-item-draft-create/frontend-researcher-1.md` (the Q ids are the researcher's) and `.agents/reports/ui-item-draft-create/decisions.md`.

### Engineer's decisions (issue #578)

- **E1** A draft before create, not a placeholder: a placeholder payload would be stored and shown to students (a link to a made-up address, an image that does not exist), and an image or audio item cannot have one at all, since `mediaId` must be a real uploaded file. The backend is not changed.
- **E2** A draft lives only in the page state and is never stored; a reload or leaving the lesson drops it (after the question when it was edited). One draft at a time. `?item=new` is its selection; on phones it pushes a history entry like a created item.
- **E3** The first Save holds the one in-flight guard of #118. Strings are added in `en` and `ru`, in a neutral tone; the draft works at 360 px and by keyboard.
- **E4** The registry contract of #119 changes only here: `initialPayload(lang)` returns the payload or `null`; an entry that returns `null` also has `draftPayload(lang)`; `createItem` gets an optional `title`. Types that have a valid starting payload keep the create-at-once flow.
- **E5** The comment from the #119 spec critique (F28): the spec of this issue states the mixed case of a payload error that some controls show and others do not. The comment from the #119 bug hunt (F5): `pickType` branches on `null`.

### Decisions by the main agent on the engineer's delegation (unattended run)

Each is "decided by the main agent on the engineer's delegation". D1, D2, D5, D9, D14, D15 and D17 are also stop-list decisions (as are D20 and the D15 update below).

- **D1 Draft row text [Q1] (stop-list decision: departs from the issue's Scope wording).** Options: A the type column as any row plus the muted text "Not saved yet" / «Ещё не сохранено»; B the issue's "New <short name>, not saved". Choice: A. Reason: B repeats the type name next to the type column and breaks Russian gender agreement. Undo: use B's string.
- **D2 Draft heading [Q2] (stop-list decision: departs from the issue's Scope wording).** Options: A the type's full name until the first Save; B the typed title, live. Choice: A. Reason: R8-S2 (the head shows the saved state); a live heading changes on every key for assistive technology. Undo: B.
- **D3 Focus after the pick [Q3].** Options: A the Title field; B the type Editor's first control (needs an Editor contract change). Choice: A. Reason: as R2-S14; no contract change. Undo: add a focus handle to the Editor contract.
- **D4 Draft footer [Q4].** Choice: the note "Not saved yet" with no icon; Discard always enabled on a draft (untouched: dropped silently; edited: "Discard changes?" first). Reason: "Saved" or "Unsaved changes" would be false on a draft. Undo: the R8-S1 rule for drafts too.
- **D5 Preview area [Q5] (stop-list decision: departs from the issue's Scope wording).** Options: A keep the "How students see it" heading, with a muted line under it and no box: "Appears here after you save the item." / «Появится здесь после сохранения элемента.»; B the issue's line alone, "Save the item to see how students see it.". Choice: A. Reason: an empty box could pass for an input (R1-S4); B repeats "see" and has no heading. Undo: B.
- **D6 Phone and Back [Q6].** Choice: a draft lives only while `?item=new`; the guarded phone back button drops it (after the question if it was edited); the outline never shows a draft row. Undo: keep the draft row in the outline.
- **D7 Announcement after 201 [Q7].** Options: A "Item added." (`items.created`); B "Changes saved.". Choice: A. Reason: a new row is added, as R2-S14. Undo: B.
- **D8 Failed first Save [Q8].** Choice: a 400 goes to the fields as for a PATCH; a 409 ITEM_LIMIT_REACHED shows the footer banner `errors.ITEM_LIMIT_REACHED` (new mapping, `saveErrorsFor` gives the generic message today); 5xx and network errors show `errors.generic`; the draft stays. Undo: generic message for every 409.
- **D9 404 on the first Save [Q9] (stop-list decision: departs from the issue's Scope wording).** Options: A as R2-S27: reload the parts, and if the part is gone the draft takes the existing gone state with the typed text kept; B a footer banner with the draft kept, though Save can never succeed. Choice: A. Reason: #119 has no 404 footer message, and B leaves a Save that cannot succeed. Undo: B.
- **D10 Skip links on a draft [Q10].** Choice: yes, R14 MODIFIED. Undo: restore R14 and exclude the draft row.
- **D11 Where "Discard changes?" is asked [Q11].** Choice: when "Add item" is pressed (R8-S23, M24), not at the pick. With an untouched draft the pick drops it silently. Undo: ask at the pick.
- **D12 Phone 201 [Q12].** Choice: replace `?item=new` with the id and keep the `itemEntry` marker, so Back goes back one entry (R1-S25). Undo: a plain replace.
- **D13 `createItem` title [Q13].** Choice: an optional `title`, sent only when not null, so Theory's POST body stays `{type, payload}` (R2-S13). Undo: always send `title`.
- **D14 Mixed 400 case, #119 F28 [Q14/O1] (stop-list decision: departs from web-client R17 on purpose).** Options: A a count rule in a MODIFIED R7: when fewer controls are marked than payload keys are given, the banner `errors.VALIDATION_FAILED` is added to the field marks (only in the mixed case) and focus stays on the first marked field; B a contract change so the Editor reports the keys it shows; C a banner only. Choice: A. Reason: the page cannot know an Editor's controls; no contract change for #120-#479. Undo: C, or B in a follow-up. Note: web-client R17 names the forms it governs (login, set-password, "Add teacher", profile, password, "Add course", "Rename course"), not the item editor, and is not modified; R7-S14 states that its normal case, all errors at the fields, is untouched.
- **D15 Tests [Q15/O2].** Choice: Vitest component tests with a stub registry through `ItemTypesContext` for R15-R17, plus one Playwright spec on a fixture build under `e2e/fixtures/` for the shots and 360 px; no test-only entry in the production registry. The issue's real-backend Playwright test waits for the first draft type: one comment on #120 (https://github.com/teachdash-org/teachdash/issues/120#issuecomment-7721193214). Stop-list decision: it departs from the issue's real-backend Playwright test. Undo: delete the fixture folder and run the issue's test when #120 lands. Update (spec critique round 1, F10): if the fixture build cannot mount `App`, the frontend-implementer stops and reports (tasks 5.1).
- **D16 Browser Back/Forward [Q16].** Choice: R17 states the gap as a scenario (R17-S8), like R8-S28; no comment on #666, whose body already says #578 reuses its guard. Undo: none needed; #666 closes the gap.
- **D17 MODIFIED requirements the issue does not list [Q5 of the brief] (stop-list decision).** Choice: MODIFIED web-content-items R1 (rows and selection with a draft), R2 (a pick of a null type), R7 (registry contract and D14), R8 (its R8-S1 Discard rule applies to saved items), R14 (D10). Undo: move each rule into R15-R17 and restore the requirement.

To keep each MODIFIED requirement under 500 characters, a sentence that the scenarios already carry was dropped from R1 (the loading, failed and empty states and the two views below 64rem: R1-S5 to R1-S7, R1-S23, R1-S24), R2 (the popover and panel placement, the unsaved-changes exception: R2-S2, R2-S7, R2-S26, and "409 `ITEM_LIMIT_REACHED` too": R2-S17), R7 (the "Other" fallback: R7-S3) and R8 (the `PATCH` body: R8-S3). No behaviour changes and every scenario ID is kept.

### Decisions after the spec critique, round 1 (`frontend-spec-critic-1`)

Each is "decided by the main agent on the engineer's delegation". D20 is also a stop-list decision.

- **D18 Stale design-source lines [F3].** Options: A edit `.agents/design/design-code.md` in this PR; B list them for the engineer. Choice: B, list only (the run rule; as #386, #119, #490). The list-only route is stated in "Out of scope" and in design.md "Non-goals" and "Decisions to check". Undo: an edit of the 5 lines.
- **D19 Text typed during the first Save [F1].** Choice: it stays as unsaved changes on the saved item (as R8-S6), so the next Save is a `PATCH` with version 1; focus goes to the editor heading only when it is on "Save" or the body at the 201, else it stays (as R8-S5). R16-S12. Undo: make the fields read-only during the first Save.
- **D20 Count scope of the mixed 400 case [F2] (stop-list decision: changes what R7-S13 on main says).** Choice: only the marked controls inside the Editor's own region are counted against the payload keys, in R7-S14 and in R7-S13 of the MODIFIED R7; a title error plus an unshown payload key gives the banner (R7-S14, fourth run). Undo: restore the whole-form count.
- **D21 404 on the first Save while the part still exists [F4].** Choice: the footer banner `errors.generic`, the draft stays (R16-S13). Undo: the gone state.
- **D22 Draft whose part is found gone [F5].** Choice: the R8-S19 gone state with the typed text kept (R17-S10, as R16-S8); the teacher's own part delete (204) drops the draft with no question (R17-S9, as R8-S36). Undo: ask before the part delete.
- **D23 Gone banner text for a draft [F8].** Choice: reuse "This item no longer exists" with no new copy (R16-S8). Undo: a new en and ru string.
- **D24 Tree marker for a draft's part [Q1, F6].** Choice: no marker; a draft is no resolved item, so web-content-structure R19 is not modified (R15-S6, R17-S1). Undo: a MODIFIED R19.
- **D25 Focus after a Discard of a draft [spec-writer open point 1].** Choice: the part's "Add item" button (R17-S1, R17-S7, as R3-S19). Undo: the pane prompt heading.
- **D26 Part head after a Discard of a draft [D24 wording].** Choice: the part head stays shown after a Discard, as after a delete (R9-S25), in R17-S1. Reason: follows main's existing behaviour; no new copy (standing rule). Undo: hide the head again as R9 does after a selection change.
- **D27 Draft pick while the open saved item has unsaved changes [frontend-implementer-2 doubt; code phase, decided by the main agent on the engineer's delegation].** Options: A the pick closes the picker, then the "Discard changes?" dialog of R8-S10 opens; "Discard changes" opens the draft, "Keep editing" keeps the item open with its typed values and focus on that part's "Add item", no draft; B no draft opens and the item stays open, as the ready-type create keeps it (R2); C open the draft and lose the typed values. Choice: A (no silent loss, no dialog over an open picker, R8-S23). Undo: B.
- **D28 Empty text of a part with only a draft [frontend-implementer-2 doubt; code phase].** Choice: the draft row replaces "No items yet", since the part shows a row. Undo: show both.
- **D29 A row press while the first Save runs [frontend-implementer-3 doubt; code phase, decided by the main agent on the engineer's delegation].** R16-S10 (first run) says a row of another part opens no dialog; R16-S11 says a row press while the `POST` is held asks "Discard changes?". Choice: R16-S11 governs every row press (the draft counts as unsaved until the 201); R16-S10's "no dialog or picker" holds for "Add item", "Up" and "Delete" of a part head. The R16-S10 wording is listed in "Decisions to check", not edited after the spec gate. Undo: no dialog on a row of another part.
- **D30 Head and preview of a draft in the gone state [bug hunt F4, Q1; code phase, decided by the main agent on the engineer's delegation].** Options: A the draft head (the type's full name, "New item in <part>", no Up, Down or Delete) and the draft preview line stay, with the gone banner of R8-S19; B the saved-item head "Item N of N" and the empty preview. Choice: A (what the pane showed before; a draft has no position). Undo: B.

- **D31 Added wait in the existing R16-S2 test [code phase, bug-hunt F3 fix, run decision on the engineer's delegation].** The F3 fix removes the draft row one render earlier, so `LessonPage.test.tsx` R16-S2 gains one `waitFor` that the address is `?item=n1` before the existing draft-row wait; no assertion is dropped and the THEN is unchanged. A fresh `reviewer` checked the test diff against the scenario. Undo: remove the added wait.

- **D32 Footer note of a draft in the gone state [code phase, visual-reviewer-1 F2, decided by the main agent on the engineer's delegation].** R16-S8 and R17-S10 point to R8-S19, whose note reads "Unsaved changes"; a draft in the gone state keeps its own note "Not saved yet" (it never was saved, as with D30's draft head). Options: A keep "Not saved yet"; B switch to "Unsaved changes". Choice: A, asserted in the D30 test. Undo: B.

- **D33 R16-S10 run 2 unreachable as written [code phase, code-gate-reviewer-1 F2, decided by the main agent on the engineer's delegation].** The literal run 2 of R16-S10 cannot happen (reason in `frontend-implementer-3.md`); the same guard is tested instead through a held "Try again" of another part's items blocking the draft's Save. Undo: drop the added test.

Open points left: none. A draft whose part is deleted by the part's own delete dialog goes with it with no question (D22).

## Research

Agreed angles and conclusions (`frontend-researcher-1`, round 1):

- Where the draft hooks into the lesson page: a synthetic item with id `new` run through `useItemDraft`, so the unsaved-changes guard, the footer and the error mapping are reused; the 201 path, the 404 and 409 mapping of a first Save, the mixed-case payload error and the test route are not free.
- The unsaved-changes guard on main covers another row, "Add item", the phone back button, links, log out and `beforeunload`; browser Back and Forward are not covered (R8-S28, #666).
- The F28 mixed case belongs in the registry contract (R7), not in R16.
- Testing: no draft type exists yet (`ITEM_TYPES = [theoryEntry]`), so Vitest with a stub registry plus a fixture build (D15).
- Requirements: R15-R17 as the issue splits them; MODIFIED R1, R2, R7, R8, R14 (D17).
- Visual and design questions Q1-Q8: answered by D1-D7 and the sources named in design.md "UI design".

## Why

#118 lists items and creates a Theory item at once, with a placeholder text. Most item types have no valid starting payload: the backend needs a `mediaId`, a `url`, pictures, or at least one complete gap, question, pair or entry with its right answer, so a `POST` with an empty payload is a 400 and a made-up valid one would show a fake exercise to students. Every type issue after #119 (gap-fill #120 and the others) needs a way to start such an item. This change adds it once, as a local draft that is created on the first Save, so each type issue only supplies its entry.

## What Changes

- A pick of a type whose `initialPayload(lang)` returns `null` sends no request and opens a draft: a row last in its part ("Not saved yet"), `?item=new`, and an editor pane with the type's `Editor` over `draftPayload(lang)`, the Title field, a footer (Save, Discard, the note "Not saved yet") and a muted preview line. A part of 50 items shows the picker's limit banner at once instead.
- The first Save sends `POST` `{type, payload, title}` under the one in-flight guard; on 201 the item is appended, `?item` is replaced by its id, focus goes to the editor heading and "Item added." is announced. A 400 is placed at the fields, a 409 limit, a 5xx and a network failure show a footer banner and keep the draft, a 404 where the part has left takes the draft to the gone state, and a 404 where it still exists shows the generic banner.
- Discard drops an untouched draft at once and asks "Discard changes?" for an edited one; every way out the page controls asks as for a saved item; a reload or a lost selection drops the draft.
- The registry contract: `initialPayload` returns the payload or `null`; an entry returning `null` has `draftPayload`. `createItem` gets an optional `title`. `saveErrorsFor` maps 409 `ITEM_LIMIT_REACHED`. A payload error shown by fewer controls of the Editor's region than keys also shows the footer banner (R7-S14).
- Strings `items.draft.notSaved`, `items.draft.preview` and `items.editor.positionDraft` in `en` and `ru`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-items`: ADDED R15 (a pick of a draft type opens the draft), R16 (the first Save creates the item) and R17 (discarding and leaving a draft). MODIFIED R1 (an open draft is a row and the selection `new`; new scenarios R1-S40 and R1-S41), R2 (the pick branches on `null`; new scenario R2-S29), R7 (the registry contract and the mixed 400 case; new scenario R7-S14; R7-S13 counts the Editor's own region too, D20), R8 (R8-S1 gains a clause: its Discard rule is that of a saved item) and R14 (the skip links serve a draft; new scenario R14-S9). `web-content-items` is already in `FRONTEND_CAPABILITIES`; nothing is added. web-client R17 is not modified.

## Impact

Frontend only: `frontend/src/pages/LessonPage.tsx` (the `pickType` branch, the draft state and the first-Save path), `pages/useItemDraft.ts` and `pages/useItems.ts` (a synthetic draft item, the append on 201), `pages/saveErrors.ts` (409), `api/items.ts` (`createItem` title), `items/registry.ts` (the `null` contract is already typed), `ui/ItemRows.tsx`, `ui/EditorPane.tsx` (the draft head, preview line and the mixed-case banner in its form's error effect) and `ui/EditorFooter.tsx` (the draft note and Discard), the `en` and `ru` bundles, Vitest component tests, one Playwright spec on a fixture build. No backend, API, migration, dependency or token change. No test-only entry in the production registry.

The issue's real-backend Playwright test (pick a draft type, no `POST`, upload or type the required value, save once, one row with the new id; a second spec discards an edited draft) cannot run until the first draft type exists: it waits for #120, which carries the comment of D15.

## Out of scope

- Any draft type: gap-fill #120, dropdown #464, matching #465, test #466, numeric #467, true / false #469, reorder #470, sort #471, word box #472, image #477, audio #478, link #474, video #475, embed #547, label pictures #473. Each adds its entry.
- A question for browser Back and Forward (#666); a focus handle for the Editor's first control (D3); an Editor contract change for the mixed case (D14 option B).
- A stored draft, several drafts, and any backend change (E1, E2).
- Edits to `.agents/design/` (D18: the five stale lines are listed in design.md "Decisions to check" and go into the PR block; the file is not edited).
- The label width `--type-label-width` for long short names of draft types (design-code already lists it).
