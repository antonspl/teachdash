# Design

## Context

See proposal.md for the motivation and the decisions (E1-E7 the engineer's, M1-M32 the main agent's on the engineer's delegation). On `main` (c4f8a7ac) the editor pane of #118 is read-only (`ui/EditorPane.tsx`: head, then a sunken `Content` box in one `--reading-width` column); the types are hard-coded in `ui/ItemRows.tsx` (`TYPE_ICONS`, `itemTypeKey`, `firstLine`) and `ui/ItemPicker.tsx` (`PICKER_TYPES`); `api/items.ts` has list, create, move and delete; `pages/useItems.ts` cannot replace one item; `useFieldErrors` matches exact field names; the page keeps only the course's `instructionLanguage` (`LessonPage.tsx:259`); the router is `BrowserRouter` (`main.tsx`), so `useBlocker` is not available. The backend `PATCH` (items R4) takes `{version, title, payload}`, replaces the payload whole, clears the title when it is omitted or null, answers the full item with `version` + 1, and checks in the order of items R4-S8: the request envelope (400), then the item (404), then the payload (400), then the version (409), so a deleted item with a blank text answers 404, not 400; the 409 body is `{code}` only and there is no single-item `GET`.

## Goals / Non-Goals

- Goals: the registry and its contract, the Theory editor, the Title field, the footer and its states, the save request and every failure, the version conflict and gone flows, the unsaved-changes guard, the "How students see it" box, the two-column layout, the `lang` rule, the focus after a pick, strings in `en` and `ru`, the design-code update.
- Non-goals: #545, #578, #666, #135 (answer frame, `AnswerResult` use), other editors, editing "Other" items (M8), autosave, a teacher projection endpoint.

## Decisions

1. **Registry and contract (E3).** A new module `src/items/registry.ts` (with `src/items/theory/` for the entry) exports the entry type, the application's `ITEM_TYPES` (Theory only) and `entryFor(type)`; a React context `ItemTypesContext` defaults to `ITEM_TYPES`, so component tests pass a stub registry (R7-S1 to R7-S7). The picker lists the context's entries in order; the rows take icon, short name and outline text from `entryFor(item.type)`; a `undefined` entry keeps the "Other" fallback of #118 (empty icon slot, `items.types.other.*`, the first non-blank line of `payload.text` when it is a string). `PICKER_TYPES`, `TYPE_ICONS` and `itemTypeKey` go. The TypeScript shape:

   ```ts
   type Lang = string
   // Key: a backend field path "payload.<path>", indexes as numbers ("payload.items.0.text").
   type PayloadErrors = Readonly<Record<string, readonly string[]>>

   type EditorProps<P> = {
     payload: P
     onChange: (payload: P) => void
     errors: PayloadErrors
     lang: Lang
     onBusy: (busy: boolean) => void
   }
   type ViewProps<C, A> = {
     content: C
     lang: Lang
     answer?: A
     onAnswer?: (value: A) => void
     disabled?: boolean
   }
   type AnswerResultProps<C, A> = {
     content: C
     answer: A
     marks: unknown // the per-unit marks of a results entry (answers R8); typed by #135
     acceptedAnswers: unknown // the right answer per wrong unit; typed by #135
     lang: Lang
   }
   type EntryCommon<P, C, A> = {
     code: string
     // i18n keys, so #545 can move the texts into the catalogue; a `group` can be added later.
     names: { short: string; full: string; description: string }
     icon: IconName
     outlineText: (payload: P) => string
     Editor: ComponentType<EditorProps<P>>
     project: (payload: P) => C
     View: ComponentType<ViewProps<C, A>>
     answerBody?: (value: A) => unknown // default {answer: value}; voice and photo return value
     AnswerResult?: ComponentType<AnswerResultProps<C, A>> // answerable types only
   }
   type ItemTypeEntry<P = unknown, C = unknown, A = unknown> = EntryCommon<P, C, A> &
     (
       | { initialPayload: (lang: Lang) => P; draftPayload?: never }
       | { initialPayload: (lang: Lang) => P | null; draftPayload: (lang: Lang) => P } // #578
     )
   ```

   The Theory entry: `code` `theory`, names `items.types.theory.{short,full,description}` (unchanged keys), icon `t-theory`, `initialPayload` returns `{text: t('items.placeholder.theory')}` in the UI language and ignores `lang` (M7), `outlineText` the first non-blank line, `project` the payload unchanged (student-content R3), `View` renders `Content` with `lang` and `headingLevel={4}`, no `draftPayload`, `answerBody` or `AnswerResult`.

   Contract parts with no observable behaviour in this change, proven only by the type test of R7-S8: `initialPayload` returning `null` and `draftPayload` (#578 builds the flow); the `View` props `answer`, `onAnswer` and `disabled` (R7-S7 only asserts they are not passed by the preview); `answerBody` and its default `{answer: value}` (#135's frame calls it); `AnswerResult` and its props (#135). `onBusy` and `errors` are observable and proven by a stub entry (R7-S5, R7-S6, R7-S13).

   `onBusy` lifecycle (F13, R7-S5): the busy state belongs to one mounted `Editor` of one item. It resets to "not busy" when the item changes or the `Editor` unmounts (another item, a crossing of 64rem that remounts the pane, the gone path), and `onChange` and `onBusy` calls from an `Editor` that has unmounted are ignored, so a stale `onBusy(true)` never holds the next item's Save and a late `onChange` never brings back a dropped draft.

2. **Draft model (M19, M20).** A hook `pages/useItemDraft.ts` holds, keyed by item id, `base` (the saved `title`, `payload`, `version`) and `draft` (`title` string, `payload`). Unsaved means `normalise(draft.title) !== base.title` (an empty field is `null`; no trimming, the backend normalises) or the payloads differ by a deep JSON comparison. A list reload (move, "Try again") never resets a draft: while unsaved, the draft and its `base` are kept, so the next Save carries the version the typed text was based on, while the head and the row show the listed item (M20); a newer listed version (another tab saved meanwhile) therefore shows in the head and the row, and the next Save answers 409 and goes through the conflict of decision 5 instead of replacing the other change unseen (R8-S8, third run). While saved, the editor follows the listed item (title, payload and version), and focus stays where it is (R8-S8, fourth run). Choosing another item (after the guard) or a confirmed Discard drops the draft. `useItems` gets `replaceItem(partId, item)` so a save answer updates the row and the head (M20) without a list request.

3. **Save (M11, M17, M19).** `updateItem(courseId, lessonId, partId, itemId, {version, title, payload})` in `api/items.ts`; `title` is the field's value, or `null` when the field is empty (the backend clears an omitted title, so the client always sends it). Save runs under the page's one item-request guard (R3-S26): pressed while another item request runs it sends nothing; while it runs, the head buttons and "Add item" are ignored. The editor is a `<form>` whose submit button is "Save" (`type="submit"`, so the opt-in restore finds it); Enter in the Title field submits it, and implicit submission does nothing while "Save" is disabled (R7-S12) and in the `gone` state of decision 5, where "Save" is not shown, so the form has no submit button and the submit handler returns without a request (F26, R8-S19). "Save" is a `Button` with `busyLabel` (`items.editor.saving`), natively disabled while busy and while the `Editor` reported `onBusy(true)`. While a Save runs only "Save" shows "Saving…": the status note keeps its text (no second "Saving…", M29), and "Discard" is natively disabled (M23; R8-S3, R8-S6). On 200: `base` becomes the answered item; when the draft equals what was sent, the draft becomes the answered values (the normalised title), else it stays (still unsaved); `replaceItem`; `LiveStatus` "Changes saved."; focus is restored to Save by the opt-in restore of `useFieldErrors` (`rememberFocus`/`endRequest`), which leaves focus where the teacher moved it during the request.

   The draft counts as unsaved until a Save answers 200, so every guarded way of leaving during a Save in flight asks (decision 6, M25). Every Save answer is checked against the item open when it arrives: when the teacher has left that item (or the page stayed but another item, or the outline on phones, is shown), a 200 only runs `replaceItem` (the row and the stored version of that item) and announces, shows and focuses nothing; any other answer is dropped (no banner, no field error, no conflict list request), and a 401 still runs the session-ended flow through the API client as every request does (R8-S35). The list request after a 409 follows the same rule: when the item was left, its answer only updates the rows. When the answer arrives while the "Discard changes?" dialog of that leave is still open, the item is still open, so the answer acts on it (decision 4, decision 5, R8-S5) but moves no focus while the dialog is open (the `useFieldErrors` restore and the gone or conflict focus wait or are skipped); the dialog stays open, and "Keep editing" and "Discard changes" then act as usual (F27, R8-S35).

4. **Errors (M13, M18, web-client R17).** The `ApiError.fieldErrors` are placed only when every entry names a shown field, as R17 does: `title` goes to the Title field (messages `items.editor.titleErrors.<code>`, else `fieldErrors.<code>`), `payload.<path>` entries go into the `Editor`'s `errors` map (the Theory editor shows `items.theory.errors.<code>` for `REQUIRED` and `TOO_LONG`, else `fieldErrors.<code>`). Otherwise (bare `payload`, `version`) the footer banner shows `errors.VALIDATION_FAILED`; `MALFORMED_REQUEST` shows `errors.MALFORMED_REQUEST`; 5xx, network and other codes show `errors.generic`; 401 runs the session-ended flow. After field errors render, focus goes to the first `[aria-invalid="true"]` inside the editor form in document order (the Title field is first; the backend never reports `title` and payload errors together, items R4-S14). When, after that render, no control in the form is `aria-invalid` (an `Editor` that shows no control for a reported path), the footer banner shows `errors.VALIDATION_FAILED` and focus goes to Save (F7, R7-S13). Errors and the banner clear when the next Save starts. No client blank or length check.

5. **Conflict and gone (M14, M15).** A 409 `VERSION_CONFLICT` sets the editor state `conflict` and requests the part's list once (an item request under the guard). When the list holds the item: `base` becomes the listed item (so the head and the row show the saved state and the next Save carries the fresh version), the draft stays, and the banner shows "Save again" (the same save as the footer's Save) and "Load saved version" (opens the discard dialog; on confirm the draft becomes `base`). When the list request fails: the banner adds `items.editor.conflict.reloadFailed` and a "Try again" in place of the two actions; on success focus moves from "Try again" to "Save again". When the list lacks the item, and on a 404 `NOT_FOUND` from the `PATCH`: the state `gone` hides Save and Discard, shows the gone banner with "Close item" and focuses it; the row stays; the Title field and the `Editor` stay editable (the contract has no read-only state), the note keeps "Unsaved changes", and the guarded ways of leaving still ask (F17, R8-S19); "Close item" runs the existing gone path of #118 (`items.errors.gone`, row removed, list reload, selection cleared, the focus rule of R3-S13, the phone rule of R3-S23 and the part rule of R3-S28) without the guard.

   "Save again" (F18, R8-S16) is the same submit as "Save": the banner clears as it starts (decision 4), the footer's "Save" shows "Saving…", and after any answer focus goes to "Save" by the restore's fallback to the submit button, since "Save again" has left the page (after a 404 to "Close item").

   The page's own gone paths enter the same state when the selected item has unsaved changes (M27, M33): a move answered 404 (R3-S13, and on phones R3-S23's second run, where the editor view stays open), a part found gone after a move (R3-S28, first run) and a part found gone by a create or an items request (R1-S39). The outline updates as today (alert, row or part removed, list requested again), but the selection and `?item` are kept and the editor shows the gone state with "Close item" focused; "Close item" then only clears the selection and `?item` (on phones it shows the outline, replacing the history entry, as R3-S23 says) and moves focus by that scenario's rule: the next row, else the previous row, else "Add item" (R3-S13, R3-S23), or the head of the next part, else the previous part's head, else "Add part" (R3-S28, R1-S39). It shows no second alert, removes nothing and sends no request, since those already happened (F4 c, R8-S20); the gone state therefore records whether it came from a Save answer or from a page gone path. A deleted lesson (the not-found state of web-content-structure R9-S6) replaces the page, and the typed text goes with it. A part the teacher deletes takes the draft with it, with no question (R8-S36, R1-S34 unchanged).

6. **Unsaved-changes guard (M4, M12, M22, M24 to M27).** One `DiscardChangesDialog` (`pages/ItemDialogs.tsx`, built like `DeleteItemDialog`: `src/ui/Dialog`, "Keep editing" first and focused, danger "Discard changes") serves Discard, "Load saved version" and every guarded leave. A small context `ui/LeaveGuard.tsx` (provider in the app frame) lets the lesson page register `{unsaved, ask(proceed, opener)}`; `Rail.tsx` (rail links and the menu's "Profile" and "Log out"), `LessonTree.tsx` (links to another lesson or a part of another lesson) call it on a plain click only: a click with Cmd, Ctrl, Shift or Alt, or with the middle button, passes through to the browser with no dialog and no `preventDefault`, as `LessonTree.tsx` already lets it (F16; R8-S24, R8-S25). On a plain click with unsaved changes they `preventDefault` and the dialog opens; "Discard changes" runs `proceed` (the navigation the link would have made); "Keep editing" and Escape return focus to `opener` (the profile menu button for a menu item, since the menu has closed), and when `opener` has left the page meanwhile (the window crossed 64rem, so the pane remounted or the rail became the tab bar) to the Title field, else the editor heading, never `<body>` (F15; R8-S11, R8-S25). For "Log out", `proceed` runs the existing logout of web-auth R4; the draft is dropped only when the page actually leaves, so a failed logout (web-auth R4-S3) keeps the draft and the guard (M22, R8-S37). The page's own controls (row press, "Add item" before its picker opens, the phone back button) ask through the same function. "Add item" asks before the picker opens, so no dialog ever sits over an open picker and the picker's close rules (R2-S9, R2-S10) stay as they are; "Keep editing" returns focus to that "Add item", "Discard changes" drops the draft and opens the picker (M24, R8-S23). A Save in flight does not end "unsaved" (decision 3), so these ways ask during a Save too (M25, R8-S35); "Add item" and the head buttons are ignored by the item request guard first (R8-S7). A create that answers 201 while the open item has unsaved changes places the new item last and announces it but does not select it, so the dirty item stays open (M26, R2-S26). A same-lesson part link only scrolls (`onPickPart`), so it asks nothing. `beforeunload` is listened to only while there are unsaved changes (`preventDefault()` plus `returnValue`, MDN). Browser Back and Forward are not intercepted (no data router; #666); the draft is keyed by item id and dropped when the selection changes, so no item shows another item's draft.

7. **Preview (E5, M16).** The box renders `entry.View` with `content = entry.project(previewPayload)` and `lang`, no answer props. `previewPayload` follows the draft through `useDebouncedCallback` at 300 ms (a new exported constant `PREVIEW_DEBOUNCE_MS` beside `SEARCH_DEBOUNCE_MS`, the hook unchanged); on opening an item, on Discard and on "Load saved version" it is set at once. When the Theory text is blank the Theory `View` shows the muted line `items.editor.preview.empty` instead of an empty `Content`. Not a live region.

8. **`lang` (E6, M6).** The page keeps `targetLanguage ?? instructionLanguage` of the course (`api/courses.ts` already returns both); the UI language stands in only when the course request failed (as on `main`). It goes to `Editor`, `View`, `initialPayload` and the `lang` attribute of the Title input, the textarea and the box root.

9. **Layout (M3, M9, M28).** The pane's inner wrapper gets `container: editor / inline-size`; below `@container editor (min-width: 50rem)` one column capped at `--reading-width` (as #118); from it a grid `minmax(var(--editor-column-min), 1fr)` twice, gap `--space-section`, the head across both, the form left, the preview section `position: sticky; top: 0` right, no cap. The footer is `position: sticky; inset-block-end: 0` inside the pane (desktop) and `inset-block-end: var(--tabbar-occupied-height)` on phones; the scroll containers reserve its height with `scroll-padding-bottom` from tokens, no measuring and no new token: from 64rem the pane reserves `--action-bar-height` (one row); below 64rem the document reserves the tab bar plus the two-line footer, `calc(var(--tabbar-occupied-height) + var(--action-bar-height) + var(--text-small) * var(--line-height-small) + var(--space-inline))` (the note line, its gap and the button row). Footer banners (M13, M28): from 64rem the banner sits at the top of the sticky footer region; below 64rem it is not part of the sticky footer but sits in the page flow directly above it (after the type's `Editor`), and the page scrolls it into view when it appears (`scrollIntoView({block: "nearest"})`, which honours the scroll padding), so the phone footer keeps its two lines and the reserve stays right (R8-S32).

10. **Focus after a pick (M2).** After a successful create the page focuses the new item's Title input (desktop pane and phone editor view) in place of the heading; the `h2` keeps `tabindex="-1"` for the other focus rules.

11. **Specs.** ADDED R7, R8; MODIFIED R1 (statement, R1-S19, R1-S22, and a clause in R1-S39 for an item with unsaved changes, M27), R2 (statement's focus phrase, R2-S14, R2-S15, and a clause in R2-S26 for a 201 while the open item has unsaved changes, M26), R3 (R3-S27 rewritten for the one-column case, new R3-S31 for the two-column case, and a clause in R3-S13 and R3-S28 for an item with unsaved changes, M27, and in R3-S23's second run for the phone, M33). The R2 statement also says "unless the open item has unsaved changes" (F3, M26), with other words shortened to stay under 500 characters. Every other scenario of R1-R6 is byte-identical to `main`. OpenSpec 1.15 matches a MODIFIED scenario by its whole header, so every changed scenario keeps its main-spec title and changes its body; the two-column case got its own R3-S31 so the kept R3-S27 title stays true.

12. **Design code.** `.agents/design/index.md` asks a change that alters a behaviour stated in `.agents/design/` to update that file: task 8.1 rewrites the lines of `design-code.md#Components/Builder` that say "decided in #119" (the footer, the preview, the two columns), the autosave line ("Open, decided in #118: autosave"), the focus line of `#Accessibility` ("built by #119; until then ... the editor's item heading") and the #119 line of the open list. By the same rule (`index.md`: "A change which alters a behaviour stated in a `.agents/design/` file updates that file in the same PR"), task 8.1 also updates these lines (F10): in `design-code.md#Components/Builder` "Until #119 the body is the text read-only in a sunken `Content` box…" and the phone back focus line ("the back button of the editor (editor to outline) focuses the item row that was open"; the back button now asks "Discard changes?" first while there are unsaved changes); in `#Components/Menu` "a plain click navigates client-side" for Profile (it asks first while there are unsaved changes); in `#Accessibility` "Profile opens the Profile page…", the Log out line (it asks first, M22) and the opt-in restore list ("the two profile forms, web-profile R5"; the item editor joins it); and in `product-brief.md` line 43 "showing it is planned, #13, #119".

## Risks / Trade-offs

- **Browser Back and Forward lose unsaved text without a question** (M4). On desktop the selection replaces the history entry, so Back leaves the lesson page. Mitigation: `beforeunload` covers close and reload; #666 adds a data router and `useBlocker`.
- **Typing cost on long texts.** `Content` re-parses the whole text and redraws KaTeX; with 20000 characters and many formulas an immediate preview lags. Mitigation: the 300 ms debounce; the textarea is a plain native control; live-check item 9.
- **Native `disabled` on Save drops focus to `<body>`** while busy. Mitigation: the opt-in restore of `useFieldErrors` returns it to Save (or leaves it where the teacher moved it).
- **Sticky footer and the phone keyboard.** iOS and Android keep sticky bars on the layout viewport; the footer may cover the caret line. Live-check item 2.
- **From 64rem a banner grows the sticky footer** past the scroll-padding reserve; the focused field is never hidden entirely (2.4.11 minimum), but its last lines can be. Accepted; live-check item 10. Below 64rem the banner sits in the flow above the footer (M28), so the phone footer keeps its two lines; live-check item 12.
- **A deleted lesson loses the draft.** When a 404 shows the lesson not-found state (R3-S28 third run, R1-S38, R2-S27), the page is replaced and the typed text goes with it; an ended session (R8-S21) does the same. Every other failure keeps it (R8).
- **A late Save answer after a confirmed leave** (M25) updates only that item's row and stored version; a late failure is dropped silently, so a teacher who left during a Save that then failed is not told. Accepted: the teacher confirmed "Discard changes" for that text.
- **"Save again" overwrites another change.** The banner says so before any choice; the other change is not merged.
- **The preview's empty line is Theory-specific**: another type's `View` decides its own empty state.
- **Spec-writer copy.** The Russian strings and the English texts the researcher did not give (the textarea label "Text", the dialog body, the field messages, the conflict and gone texts, the re-list failure line) are written here; the engineer may reword.

## Migration Plan

No Flyway migration, no new dependency, no new token, no new icon (`check` and `t-theory` exist). Requests go through the application's own domain only (constitution §10).

## Existing tests this change edits

Each is named at the spec stage; an existing test file not listed here is named in the slice report and the PR before it is edited.

- `frontend/src/ui/EditorPane.test.tsx`: the R1-S19 tests (:56, :76, :136) assert no input, no footer and headings from level 3; the R1-S22 test (:117) asserts the instruction language and "nothing can be typed". Rewritten to the new R1-S19 and R1-S22. The R1-S4 test (:143, head alone) stays.
- `frontend/e2e/items.spec.ts`: R1-S19 (:1197, one column with the box), R1-S22 (:1280, the instruction language), R3-S27 (:1666, its 1920 run moves to the new R3-S31 test), R2-S14 (:2173, focus on the heading becomes focus on the Title field); the R2-S26 test (:2480) counts `getByText('Theory text goes here.')` as 2 (row and box): checked, and edited only if the preview or the textarea changes the count; R1-S4 (:1433) stays. Also edited (F9): R2-S28 (:3502), whose check at :3545 ("focused as in R2-S14") asserts focus on the editor's heading and becomes focus on the Title field (M2). Extra runs for the new clauses (M26, M27), added to the existing tests: R2-S26 (:2450, "While a create runs every other request is ignored, a row press only selects, and the new item wins over it when the create succeeds") gets a run in which the teacher types in the row's item before the 201, so the new item is appended and announced but not selected; R3-S13 (:2754) and R3-S28 (:3433) each get a run with unsaved changes in the moved item, which shows the gone state with "Close item" and then closes it. The R2-S26 tests at :2485, in `itemsPhone.spec.ts` (:567) and in `ItemPicker.test.tsx` (:436) are unchanged.
- `frontend/e2e/itemsPhone.spec.ts`: R2-S15 (:603), focus on the heading becomes focus on the Title field. Extra run for the R3-S23 clause (M33), added to the existing test at :775 ("On a phone an item that is gone when it is moved returns to the outline with the entry replaced and focus on the next row"): the teacher types in the item before pressing "Down", so the editor view stays in the gone state with "Close item" focused, and "Close item" then shows the outline with the entry replaced and focus on the next row. The R3-S23 delete test at :758 is unchanged.
- `frontend/src/ui/ItemPicker.test.tsx`: the picker reads the registry, not `PICKER_TYPES`; its fixtures and type imports change, the behaviour assertions stay.
- `frontend/src/pages/LessonPage.test.tsx`: the course mocks gain `targetLanguage` where the `lang` is asserted; R1-S4 (:1158) is checked against the registry fallback. The two R1-S39 tests (:1995 "A create that finds the part gone drops the selection of its item although another part failed" and :2037 "A move whose list request finds the part gone drops the selection of an item chosen meanwhile") each get a run with unsaved changes in X (M27).
- `frontend/src/pages/PartDialogs.test.tsx`: the R1-S34 tests (:1330, :1354) stay unchanged; R8-S36 gets its own new test.
- `frontend/src/api/items.test.ts`: new tests of `updateItem` (method, URL, body, errors).
- `frontend/src/i18n/busyLabels.test.ts`: a new test titled `[web-content-items/R8-S34]` checks `items.editor.saving`; the `BUSY_KEYS` list of the `[web-client/R29-S5]` test is not changed, so web-client R29-S5 (whose closed list names the form submits) needs no MODIFIED requirement, as the course-students busy labels did (`[web-course-students/R1-S16]` in the same file).
- `frontend/src/i18n/copyRules.test.ts`: the closed list of Russian keys holding a number and a unit (`символов`) gains `items.theory.errors.TOO_LONG` and `items.editor.titleErrors.TOO_LONG`.
- Must not change (the `items.types.theory.*` keys keep their names): `frontend/e2e/russianFit.spec.ts`, `frontend/e2e/focusRing.spec.ts`, `frontend/src/auth/sessionEnded.test.tsx`. New tests for the new scenarios go into new files or new tests (R8-S21 may add a test to `sessionEnded.test.tsx` only as a new test; if so the slice names it).
- Checked and not expected to change: `frontend/src/ruPages.test.tsx`, `frontend/src/pages/pages.test.tsx`, `frontend/src/frame.test.tsx`, `frontend/e2e/rail.spec.ts` (the guard context is idle without unsaved changes), `frontend/src/ui/useDebouncedCallback.test.tsx` (the hook is unchanged), `frontend/src/ui/Dialog.test.tsx`, `frontend/src/ui/Field.test.tsx`, `frontend/src/ui/icons.test.tsx`.

## UI design

### Screens touched

- `/teacher/courses/:courseId/lessons/:lessonId?item=<id>` (teacher): the editor pane (desktop) and the phone editor view gain the Title field, the type's editor, the footer, the "How students see it" section and, on phones, the type-name line; the "Discard changes?" dialog.
- The outline rows and the picker: visually unchanged (D11); their names, icons and outline text come from the registry.
- The rail, the profile menu and the lesson tree: no visual change; they ask "Discard changes?" while there are unsaved changes.
- `.agents/design/design-code.md` is updated (task 8.1).

### Layout (desktop and 360 px)

New order in both layouts: head, Title field, editor, footer, then (phones only) the type-name line, then the "How students see it" heading and box. Below an editor container of `50rem`: one column capped at `--reading-width`, items `--space-block` apart. From `50rem`: the head spans two columns, the form column (Title, editor, sticky footer) left, the sticky preview right. Phones: one column at `--space-group` gutters, the footer sticky above the tab bar.

```text
1280 (pane about 592px, one column)          1920, tree hidden (two columns from 50rem)
+----------------------------------+        +-----------------------------------------------------+
| (I) Greetings      [Up Down Del] |        | (I) Greetings                      [Up Down Delete] |
|     Item 2 of 3 in "Vocabulary"  |        |     Item 2 of 3 in "Vocabulary"                     |
| Title (optional)                 |        | Title (optional)          | How students see it     |
| [Greetings                     ] |        | [Greetings              ] | +---------------------+ |
| Text                             |        | Text                      | | Greetings           | |
| +------------------------------+ |        | +-----------------------+ | | - item  x^2         | |
| | # Greetings                  | |        | | # Greetings           | | | (sunken, sticky)    | |
| | - item $x^2$                 | |        | | - item $x^2$          | | +---------------------+ |
| |  (12 rows, resize vertical)  | |        | +-----------------------+ |                         |
| +------------------------------+ |        | ------------------------- |                         |
| -------------------------------- |        | [Save] [Discard]  Saved   |                         |
| [Save] [Discard]  (v) Saved      |        +-----------------------------------------------------+
| How students see it              |
| +------------------------------+ |        360 editor view
| | Greetings  (sunken box)      | |        +---------------------------+
| +------------------------------+ |        | < Back: Lesson            |
+----------------------------------+        | (I) Greetings      Delete |
                                            |   Item 2 of 3 ...         |
                                            | Up Down                   |
                                            | Title (optional) [      ] |
                                            | Text [                  ] |
                                            | Theory   (muted, small)   |
                                            | How students see it       |
                                            | [ sunken box            ] |
                                            |---------------------------|
                                            | Unsaved changes           |
                                            | [  Save   ] [ Discard   ] |  (sticky above the tab bar)
                                            +---------------------------+
```

### States per screen (empty, error, loading, disabled, success)

| Surface | States |
| --- | --- |
| Footer | Saved (note "Saved" with `check`, Discard disabled, R8-S1); unsaved ("Unsaved changes", Discard enabled, R8-S2); saving (Save "Saving…" busy, width kept, the note keeps its text, Discard disabled, R8-S3, M29, M23); editor busy (Save disabled, note "Wait for the upload to finish", R7-S5); success (back to Saved, hidden status "Changes saved.", R8-S5); failed (danger banner at the top of the footer region from 64rem, in the flow directly above the footer below 64rem, R8-S14, R8-S32); conflict (banner with "Save again" and "Load saved version", R8-S15); conflict, list failed (banner with the extra line and "Try again", R8-S18); gone (banner with "Close item", Save and Discard hidden, the fields still editable, the note "Unsaved changes", R8-S19). |
| Title field | Empty, filled, invalid (TOO_LONG, INVALID_FORMAT, INVALID_TYPE; R8-S13). |
| Theory textarea | Filled, empty, invalid (REQUIRED, TOO_LONG, INVALID_TYPE; R7-S11). |
| Preview box | Rendered text (R8-S29), updating after the pause (R8-S30), blank text: the muted line (R8-S30), a formula KaTeX cannot draw: the error node of R5-S9. |
| Discard dialog | Idle ("Keep editing" focused); no busy state (no request). |
| "Other" item | Head alone, no form (R7-S3, R1-S4). |

### Copy (i18n keys and text)

| Key | en | ru |
| --- | --- | --- |
| `items.editor.titleLabel` | Title (optional) | Название (необязательно) |
| `items.editor.titleErrors.TOO_LONG` | The title is too long: at most 200 characters. | Название слишком длинное: не больше 200 символов. (U+00A0 before «символов») |
| `items.editor.titleErrors.INVALID_FORMAT` | Use at least one letter or digit in the title. | Добавьте в название хотя бы одну букву или цифру. |
| `items.theory.textLabel` | Text | Текст |
| `items.theory.errors.REQUIRED` | Enter the text. | Введите текст. |
| `items.theory.errors.TOO_LONG` | The text is too long: at most 20,000 characters. | Текст слишком длинный: не больше 20 000 символов. (U+00A0 in «20 000» and before «символов») |
| `items.editor.save` | Save | Сохранить |
| `items.editor.saving` (busy) | Saving… | Сохранение… |
| `items.editor.discard` | Discard | Сбросить |
| `items.editor.note.saved` | Saved | Сохранено |
| `items.editor.note.unsaved` | Unsaved changes | Есть несохранённые изменения |
| `items.editor.note.busy` | Wait for the upload to finish | Дождитесь окончания загрузки |
| `items.editor.saved` (hidden status) | Changes saved. | Изменения сохранены. |
| `items.editor.preview.heading` | How students see it | Как это увидят ученики |
| `items.editor.preview.empty` | The text appears here as students will see it. | Здесь появится текст так, как его увидят ученики. |
| `items.editor.conflict.message` | This item was changed after you opened it, for example in another tab or on another device. Save again to replace that change with your text, or load the saved version. | Этот элемент изменили после того, как вы его открыли, например в другой вкладке или на другом устройстве. Сохраните ещё раз, чтобы заменить те изменения вашим текстом, или загрузите сохранённую версию. |
| `items.editor.conflict.saveAgain` | Save again | Сохранить ещё раз |
| `items.editor.conflict.load` | Load saved version | Загрузить сохранённую версию |
| `items.editor.conflict.reloadFailed` | The saved version could not be loaded. | Не удалось загрузить сохранённую версию. |
| `items.editor.gone.message` | This item no longer exists, so the changes cannot be saved. Copy the text if you need it. | Этого элемента больше нет, поэтому изменения нельзя сохранить. Скопируйте текст, если он вам нужен. |
| `items.editor.gone.close` | Close item | Закрыть элемент |
| `items.discard.title` | Discard changes? | Сбросить изменения? |
| `items.discard.body` | The unsaved changes to this item will be lost. | Несохранённые изменения этого элемента будут потеряны. |
| `items.discard.cancel` | Keep editing | Продолжить редактирование |
| `items.discard.confirm` | Discard changes | Сбросить изменения |

Reused: `items.types.theory.full` (the phone type-name line), `ui.tryAgain`, `errors.generic`, `errors.VALIDATION_FAILED`, `errors.MALFORMED_REQUEST`, `fieldErrors.INVALID_TYPE`, `errors.ITEM_LIMIT_REACHED` (unchanged, picker only). Checks: neutral tone, sentence case, «» in ru, no «пожалуйста», `ё`, one `…`, U+00A0 between a number and its unit; the busy label is a noun in ru («Сохранение…»); "Discard" in the footer and "Discard changes" in the dialog keep the action's name (`frontend-design-copy.md`). The Russian texts and the English texts the researcher did not give are the spec-writer's (Risks).

### A11y (focus order, keyboard, aria-*)

- Tab order in the pane: head buttons (R3), the Title input, the textarea (the `Editor`'s controls), Save, Discard (skipped while disabled), then the links and scroll regions inside the preview box. On phones: the title bar's back button, Delete, Up, Down, then the same. The type-name line and the preview heading are not focusable.
- Labels: visible `<label>` for the Title input and the textarea; `lang` = the content language on both and on the box root; the UI around carries the UI language.
- Keys: native only (C7); the textarea keeps Enter and Tab native; Escape in the dialog is "Keep editing".
- Roles: the banner `role="alert"`; the note has no role and is not live; the success goes to the existing `LiveStatus` (`role="status"`, hidden); invalid fields `aria-invalid="true"` and `aria-describedby`, no `role="alert"` on field messages; Save `aria-busy="true"` while busy; the dialog is a native `<dialog>`.
- Focus per case (never `<body>`): pick a type, the new item's Title input (R2-S14, R2-S15); Save success, Save, or where the teacher moved it (R8-S5); field error, the first invalid field (R7-S6, R7-S11, R8-S13); a payload error no control shows, Save (R7-S13); banner error and conflict, Save (R8-S14, R8-S15); "Save again", Save after any answer (after a 404 "Close item"; R8-S16); re-list "Try again" success, "Save again" (R8-S18); gone, "Close item" (R8-S19, and from the page's own gone paths R1-S39, R3-S13, R3-S23, R3-S28); "Close item", the next row, else the previous, else "Add item" (R8-S20, R3-S13, R3-S23), or after a part found gone the head of the next part, else the previous part's head, else "Add part" (R3-S28, R1-S39); Discard dialog: first focus "Keep editing", "Keep editing" and Escape back to the opener ("Add item" for R8-S23, the profile menu button for a menu item), or to the Title input, else the editor heading, when the opener has left the page (R8-S11, R8-S25), confirmed Discard and "Load saved version" to the Title input (R8-S11, R8-S12, R8-S17); confirmed leave, where that navigation puts it today (R8-S22 to R8-S26; "Add item" opens the picker with focus on its entry, R8-S23); a failed Log out, the profile menu button (R8-S37); a late Save answer after a leave moves nothing, and an answer arriving while the leave's dialog is open moves no focus out of the dialog (R8-S35); a 201 while the open item has unsaved changes moves nothing (R2-S26).
- Keys: Enter in the Title field submits the editor form (Save), and does nothing while Save is disabled (R7-S12) or in the gone state, where Save is not shown (R8-S19). A Cmd, Ctrl or middle click on a guarded link opens a new tab with no dialog (R8-S24, R8-S25).
- Sticky footer and tab bar reserve their height with `scroll-padding-bottom` (WCAG 2.4.11).

### Components and tokens (reused or new)

- Reused: `Button` (primary, secondary, danger; `busyLabel`), `TextInput`, `FieldError`, `StatusMessage`, `Dialog`, `LiveStatus`, `Content`, `useDebouncedCallback`, `useFieldErrors` (restore), `Text`, icons `check`, `t-theory`.
- New: `src/ui/TextArea.tsx` (plain `<textarea>`, the `Field.module.css` look, `rows={12}`, `resize: vertical`), `src/items/registry.ts` and the Theory entry (`Editor`, `View`), `ui/EditorFooter.tsx`, `ui/LeaveGuard.tsx`, `pages/useItemDraft.ts`, `DiscardChangesDialog` in `pages/ItemDialogs.tsx`, `updateItem` in `api/items.ts`, `replaceItem` in `pages/useItems.ts`.
- Changed: `ui/EditorPane.tsx` and its CSS (container, columns, form), `ui/ItemRows.tsx`, `ui/ItemPicker.tsx`, `pages/LessonPage.tsx`, `ui/Rail.tsx`, `ui/LessonTree.tsx`, `ui/AppFrame.tsx` (the guard provider).
- Tokens: none new. Used: `--editor-column-min`, `--action-bar-height`, `--reading-width`, `--tabbar-occupied-height`, `--space-section`, `--space-block`, `--space-group`, `--space-inline`, `--space-adjacent`, `--space-button-gap`, `--color-surface`, `--color-surface-sunken`, `--color-divider`, `--color-control-border`, `--color-text-muted`, `--color-danger-text`, `--border-width`, `--border-width-strong`, `--radius`, `--font-body`, `--text-base`, `--text-small`, `--text-reading`, `--line-height`, `--line-height-small`, `--line-height-reading`, `--icon-size-small`, `--opacity-disabled`, `--dialog-width`. No new dependency.

### Visual plan per screen and state

From `.agents/reports/ui-item-theory/frontend-researcher-1.md`, "Visual plan":

Editor pane, desktop, one column (pane below an editor container of `50rem`, e.g. 1280 with the tree: pane about 592px):
- Primary: the Editor's textarea (content being edited) and Save. Secondary: the Title field and the preview. Tertiary: the status note, the head's muted Up/Down/Delete, the position line.
- Order and gap: head, then Title `TextInput`, then the Editor, then the footer, then the preview section, each `--space-block` apart in the existing `.column` (max `--reading-width`).
- Textarea: `--font-body`, `--text-base`, `--line-height`; padding `--space-inline` by `--space-group`; `--border-width` `--color-control-border`; `--radius`; surface; `resize: vertical`; `rows` 12; `lang` = content language.
- Preview section: `h3` "How students see it" (`--text-base` 600), `--space-adjacent`/`--space-inline` to the box. The box is `--color-surface-sunken`, padding `--space-group`, `--radius`, `Content` at `--text-reading`/`--line-height-reading`, `headingLevel` 4.
- Density: the same as the #118 pane. No card around the form, and no shadow (C21).

Editor pane, two columns (editor container 50rem or wider, e.g. 1920):
- Grid: head across both columns; left the form column (Title, Editor, footer); right the preview section, `position: sticky; top: 0`.
- Tracks `minmax(var(--editor-column-min), 1fr)` ×2, column gap `--space-section`. The `--reading-width` cap is lifted in this mode only; `Content` keeps its own `--reading-width` cap.
- The footer sticks to the bottom of the form column, so it never covers the preview.

Footer (both layouts):
- Surface fill, `--border-width` `--color-divider` on top, padding `--space-group` block. Desktop: one row, Save, Discard (`--space-button-gap`), then the note (`--space-inline`), start-aligned, at `--action-bar-height` minimum.
- Phone: the note on its own line above (`--space-inline`), Save and Discard `fullWidth` in a two-track grid with gap `--space-button-gap`. Sticky at `--tabbar-occupied-height`. Root scroll padding = the tab bar plus a `calc` of the footer from tokens.
- Note: `--text-small` / `--line-height-small`, `--color-text-muted`. "Saved" has the `check` icon at `--icon-size-small`, `aria-hidden`; "Unsaved changes" has no icon.
- Busy: Save "Saving…", width kept (`Button busyLabel`); the note keeps its text and Discard is disabled (M29, M23). `onBusy(true)`: Save native disabled at `--opacity-disabled`, note "Wait for the upload to finish".
- Failed, conflict and gone: a danger `StatusMessage` (`role="alert"`) at the top of the footer region from 64rem; below 64rem in the page flow directly above the sticky footer (after the `Editor`, `--space-block` above the footer), scrolled into view when it appears, so the sticky footer keeps its two lines (M28), with secondary buttons after it for conflict ("Save again" and "Load saved version", M14; "Try again" when the list request failed) and gone ("Close item"). For gone, Save and Discard are hidden.

Field errors:
- Title: `TextInput` `error`, the existing look.
- Textarea: the `.invalid` look plus padding cut by `--border-width` on the block sides and the start side, so the text does not move. The `FieldError` is under it.

Empty text:
- The preview box shows a muted `--text-base` line "The text appears here as students will see it." instead of a zero-height box (web-content-items R4-S10 renders nothing).

Phone editor view (below 64rem):
- Title bar (unchanged), head (EV1/EV2 unchanged), Title, Editor, sticky footer, then the type-name line (`--text-small` muted, above the heading), the preview heading and the box. One column at `--space-group` gutters.

"Discard changes?" dialog:
- `src/ui/Dialog`, `--dialog-width`. Body: one `Text` line. Actions: "Keep editing" (secondary, focused), "Discard changes" (danger); stacked when narrow.

Rows and picker: unchanged from #118 (icon, short name, outline text; the "Other" fallback with an empty icon slot).

New tokens: none. Reused tokens: `--editor-column-min`, `--action-bar-height`, `--reading-width`, `--tabbar-occupied-height`, and the colour, space, type and shape tokens named above.

### Live-check items

From the frontend-researcher's report. Shots are desktop only, so phone, tablet and Russian are live-check items. Route `/teacher/courses/:c/lessons/:l?item=:i`, role teacher.

1. 360 px, en and ru: the footer sits above the tab bar, the note wraps on its own line, and «Сохранить»/«Сбросить» share the row. The type-name line «Теория» sits above «Как это увидят ученики». No horizontal scroll with a 200-letter word in the title and the text. Reason: phone widths are not shot.
2. 360 px on a real iOS and Android device with the keyboard open: the sticky footer and tab bar against the caret line. Reason: soft-keyboard behaviour; no shot or emulation.
3. 360 px: the title-bar back with unsaved changes opens "Discard changes?"; both answers behave and focus is correct; the browser Back is not asked and loses the text (R8-S28). Reason: a behaviour check across history entries.
4. 1024 px (drawer), en: the one-column pane and the sticky footer inside the pane; a tree link in the drawer with unsaved changes asks. Reason: other width (tablet).
5. 1440 px with the tree, ru: the footer note «Есть несохранённые изменения» beside the buttons or wrapping, and the head EH2. Reason: other width and locale.
6. 1920 px with the tree hidden, en: the two-column layout with the sticky preview while scrolling a long text (shot S3 covers it with the tree). Reason: a width over 1280.
7. Any width: browser tab close or reload with unsaved changes shows the browser's own dialog; a clean editor shows none. Reason: browser UI is not shottable.
8. Two tabs with a real backend: save in tab A, then save in tab B gives the conflict banner. "Load saved version" and "Save again" both work. Delete in tab A, then save in B gives the gone banner. Reason: real backend, multi-tab.
9. A 20000-character text with 50 formulas: typing latency and debounce feel. Reason: performance is not shottable.
10. 200% zoom, desktop: the focused textarea and the Title field are not entirely hidden by the sticky footer (2.4.11), also with a banner in the footer. Reason: zoom.
11. Keyboard pass, desktop: Title, textarea, Save, Discard, then the preview's scroll regions and links. Escape in the dialog returns focus. Reason: the keyboard walk.
12. 360x640 px, ru, with a real backend or mocks: the conflict banner (R8-S15, with «Сохранить ещё раз» and «Загрузить сохранённую версию»), the conflict banner after a failed list request (R8-S18, «Повторить попытку») and the gone banner (R8-S19, «Закрыть элемент») sit in the page flow directly above the sticky footer, not inside it, and are scrolled into view when they appear; the footer keeps its two lines above the tab bar; the textarea can still be scrolled to, focused and copied from; no horizontal scroll (M28, R8-S32). Reason: phone widths and Russian are not shot.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

The excerpt of `.agents/reports/ui-item-theory/frontend-researcher-1.md`, "Design rules in play", as given:

- `design-code.md#Components/Builder`: "Below: the form fields. The student preview is "How students see it", a `--color-surface-sunken` box in `--text-reading`. … beside them with the preview sticky when the editor was `50rem` or wider (an `@container editor` condition on `--editor-column-min`)… A phone shows the item type's name on a small muted line above the preview, in every language."
- `design-code.md#Components/Builder`: "Editor footer: "Save" (primary), "Discard" (secondary) and a status note ("Saved" with `check`, or "Unsaved changes", `--text-small`, muted). … sticky at the bottom with a divider on top … on phones it sat above the tab bar, the buttons shared the width and the status note took its own line above them".
- `design-code.md#Tokens/Layout`: "`container: editor / inline-size` on the builder editor. Its query in the mockup: `@container editor (min-width: 50rem)` … `--editor-column-min` is used only in that condition's arithmetic and in the column tracks."
- `design-code.md#Components/Fields`: "Input, textarea and select: height `--control-height` (textarea: padding `--space-inline` and `--space-group`, vertical resize) … `--border-width` `--color-control-border`, `--radius`, surface fill"; "Optional fields get "(optional)" in the label".
- `design-code.md#Type`: "Body and field text: `--text-base`. Student reading text (lesson, homework, builder preview): `--text-reading` with `--line-height-reading`." "Hierarchy comes from size, weight and colour, never a second typeface (C4, C23)."
- `design-code.md#States`: "Loading … the button is disabled, its label becomes the progressive form ("Saving…") , `aria-busy="true"`, and its minimum width is kept"; "Error: an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon … `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner."
- `design-code.md#Components/Banner`: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#Components/Dialog`: "foot: buttons right-aligned, `--space-button-gap` apart, stacked in a column when narrow. The safe choice comes first … First focus … to the safe choice when there are no fields."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Primary: accent fill …; one primary per group. Secondary: surface fill, control border. … Danger: … only for the destructive confirmation inside a dialog." "Do not append arrows to button text."
- `design-code.md#Accessibility`: "Picking an item type moves focus to the new item's first field (built by #119…)"; "When the pressed control disappears, focus moves to a named target, never to `<body>`"; "After a form request ends, in the forms that opt in to the restore … focus returns to the control that had it when the request started".
- `design-code.md#Accessibility`: "Every sticky or fixed bottom bar (phone tab bar, homework action bar, builder editor footer) reserves its height on the scrolling container with `scroll-padding-bottom`, at every width and pointer type (WCAG 2.4.11)."
- `design-code.md#Accessibility`: "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language".
- `design-code.md#Direction`: "No dead space … the editor takes the remaining width".
- `design-code.md#Departures from the project rules`: "Inline style … The exceptions cover runtime geometry for overlays and phone tab bar clearance."
- `design-code.md#Copy and languages`: "action buttons are verbs in the infinitive («Сохранить»…); messages are in the imperative"; "A busy label on a button is a noun too («Сохранение…»)"; "No «пожалуйста»"; "a non-breaking space (U+00A0) between a number and its unit".
- `project-rules.md` C3: "Reuse an existing token first; add a new token only when none fits". C7: "Native elements first … Never add key handlers to a `<button>`". C10: "A message says what happened and how to fix it." C12: "Focus on error follows … R17 (R17-S3)". C16: icons are inline SVG in `src/ui/`; no new set.
- `checklist.md#Forms`: "Warn before navigation with unsaved changes (`beforeunload` or router guard)"; "Submit button stays enabled until request starts"; "Never block paste".
- `checklist.md#Navigation & State`: "Destructive actions need a confirmation in a native `<dialog>` (`src/ui/Dialog`) or an undo window—never immediate".
- `checklist.md#Performance`: "Prefer uncontrolled inputs; controlled inputs must be cheap per keystroke"; "No layout reads in render".
- `checklist.md#Content Handling`: "User-generated content: anticipate short, average, and very long inputs".
- `accessibility-wcag22.md#Error states`: "Focus moves to the field as the specs say (C12) … a `role="alert"` on the message as well would announce it twice."
- `accessibility-patterns.md#Live regions and notifications`: "Use live regions to announce dynamic content changes … without moving focus" (status messages only; the preview is content).
- `critique-rubric.md#5. Error prevention`: "work kept when something fails (no wiped form)". `critique-rubric.md#9. Help users recognise, diagnose and recover from errors`: "the user's input kept".
- `refactoring-ui-patterns.md#Placeholder and label`: "Never use a placeholder as the only label."
- `refactoring-ui.md#1. Visual hierarchy`: "one primary action per view". `refactoring-ui.md#7. Layout and composition`: "Left-align by default".
- `frontend-design-copy.md#Writing in the interface`: "An action keeps the same name through the whole flow" ("Discard" in the footer, "Discard changes" in the dialog).
- `frontend-design-principles.md#Process: plan, review against the brief, build, critique`: avoid "a monospace face for small data labels"; the source field uses `--font-body`.
- `visual-criteria.md#6. Density`: "Do empty, loading and error states keep the layout steady, with no jumps?"

### Shot list

From the frontend-researcher's report, desktop 1280x800, English, by `.agents/zshots.md`; output folder `frontend/screenshots/ui-item-theory/`.

- S0 before: the lesson page with a Theory item selected on `main` (the pane look changes). Full screen.
- S1: the lesson page, the Theory item selected, editor clean ("Saved"), with a title, text holding a heading, a list and `$x^2$`. Full screen; the main new screen.
- S2: the same after typing (a table and a `$$…$$` block added), dirty ("Unsaved changes"), preview updated. Full screen; the preview and dirty state.
- S3 (extra, reason: the two-column layout exists only with an editor container of `50rem` or wider, unreachable at 1280): 1920x1080 with the tree, two columns, preview sticky. Full screen.
- S4: the "Discard changes?" dialog over the page. Full screen; a new dialog with its backdrop.
- Crops:
  - C1 footer clean;
  - C2 footer dirty;
  - C3 footer saving ("Saving…" busy);
  - C4 footer with the save-failed banner;
  - C5 footer with the conflict banner, "Save again" and "Load saved version";
  - C6 footer with the gone banner and "Close item";
  - C7 Title field with TOO_LONG;
  - C8 empty textarea with the REQUIRED error, plus the empty-preview line;
  - C9 Save focused (ring) after a save;
  - C10 outline rows with the picker open, pixel-compared to `ui-item-list/items-picker-open.png` and `item-row-default.png` (proves no change; no before);
  - C11 the Theory textarea focused: the focus look of the new `src/ui` `TextArea` (a changed component state);
  - C12 the footer pinned over the form at 1280x800 with a text taller than the pane: the divider on top and the form passing under it (R8-S32);
  - C13 the Theory textarea hovered: the hover look of the new `src/ui` `TextArea` (the `--color-text-muted` border inputs take on hover, `design-code.md:195`, `Field.module.css:41`; a new component state, F22).
- Not shot:
  - `onBusy(true)` ("Wait for the upload to finish"): no upload editor exists. Covered by a component test with a stub registry entry calling `onBusy(true)` (R7-S5).
  - Phone, tablet and ru: Playwright phone assertions plus the live check.
  - The conflict banner after a failed list request (R8-S18): asserted by tests; it is C5 with one more line and "Try again".
