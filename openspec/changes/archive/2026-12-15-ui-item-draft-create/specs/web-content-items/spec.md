## ADDED Requirements

### Requirement: R15 A pick of a type with no starting payload opens a local draft

A pick in the type picker of a type whose `initialPayload(lang)` returns `null` SHALL send no request and open a local draft: one row, last in its part and selected, with `?item=new` in the address, and in the editor pane the type's `Editor` over `draftPayload(lang)`, the Title field and a footer. At most one draft exists. In a part of 50 items the pick shows the picker's limit banner at once and opens no draft.

#### Scenario: web-content-items/R15-S1 A pick opens the draft, sends no request and focuses the Title field
- **GIVEN** a test registry (a component test) with the entries "Stub ready" (`initialPayload` returns a payload) and "Stub draft" (short name "Stub", full name "Stub draft", `initialPayload` returns `null`, `draftPayload` returns `{"value": ""}`, an `Editor` with one text input "Value"), the part "Vocabulary" with two theory items, the picker open at 80rem and wider, and the course language `en`
- **WHEN** the teacher activates the entry "Stub draft"
- **THEN** no request of any kind is sent and the entry shows no busy state, the panel closes, and a third row is placed last in "Vocabulary" as web-content-items/R1-S40 says, selected, with `?item=new` set by replacing the history entry (the history length does not grow)
- **AND** the editor pane shows the draft as R15-S2 says, the `Editor` having received `draftPayload("en")` as its payload (the content language, R1-S22), and focus is on the Title field
- **AND** the part's count still reads "2 items", and no status is announced

#### Scenario: web-content-items/R15-S2 The pane of a draft shows its head, its fields and its footer
- **GIVEN** the draft of R15-S1 open and untouched at 80rem and wider, UI language `en`
- **WHEN** the editor pane is shown
- **THEN** the head shows the muted type icon, the heading (`h2`, `tabindex="-1"`) "Stub draft", the type's full name, which stays as it is while the teacher types a title, and the muted line "New item in “Vocabulary”", and it shows no "Up", "Down" or "Delete"
- **AND** below the head, in this order, the pane shows the empty field "Title (optional)", the type's `Editor`, and a footer with the primary "Save", the secondary "Discard", enabled, and the muted note "Not saved yet" with no icon, so it shows neither "Saved" nor "Unsaved changes", whatever is typed
- **AND** the heading "How students see it" (`h3`) is followed by the muted line "Appears here after you save the item." and no box, since an empty box could pass for an input (R1-S4); the head, the form and this area are laid out as R3-S27 and R3-S31 say for the editor's width
- **AND** the pane is named "Item" and the tab order after the head is the Title field, the `Editor`'s controls, "Save" and "Discard"

#### Scenario: web-content-items/R15-S3 On phones a draft opens the editor view
- **GIVEN** the picker open at 360 CSS px with the test registry of R15-S1
- **WHEN** the teacher activates "Stub draft"
- **THEN** no request is sent, `?item=new` is set by adding a history entry that carries the page's marker in its state (as R1-S24 says for a row), and the editor view of the draft replaces the outline with the title bar's back button named "Back: " followed by the lesson title
- **AND** focus is on the Title field in the editor view, the pane shows the draft as R15-S2 says with the type's name on the muted line above the "How students see it" heading as R8-S33 says, and no draft row is shown, since the outline is not shown
- **AND** the page has no horizontal scroll

#### Scenario: web-content-items/R15-S4 A pick in a part of 50 items shows the limit banner and opens no draft
- **GIVEN** the part "Vocabulary" with 50 loaded items, the picker open at 80rem and wider, and an item of another part open and untouched
- **WHEN** the teacher activates "Stub draft"
- **THEN** no request is sent, the panel stays open and shows the danger banner with `role="alert"` and the text "You have reached the item limit for this part." (the `errors.ITEM_LIMIT_REACHED` of R2-S17), the entries stay enabled, and focus is on the pressed entry
- **AND** no draft row is added, `?item` and the open item are unchanged, and in a second run a pick of "Stub ready" in the same part still sends its `POST` (R2-S17: the backend answers 409)
- **AND** the count of 50 is the page's loaded count: when another tab has filled a part that shows 49 items, the pick opens the draft and the first Save answers 409 (R16-S6)

#### Scenario: web-content-items/R15-S5 A second draft replaces the first and at most one draft exists
- **GIVEN** a draft of "Stub draft" open in "Vocabulary" at 80rem and wider and untouched, and a second part "Dialogues"; in a second run the draft with its Title field typed in
- **WHEN** the teacher presses "Add item" of "Dialogues" and picks "Stub draft", and in a further run picks "Stub ready"
- **THEN** in the first run the picker opens at once with no dialog, and the pick drops the untouched draft silently and opens a new one, last in "Dialogues", so the page holds one draft row, with `?item=new` unchanged, an empty Title field and focus on it
- **AND** in the further run the pick of "Stub ready" drops the untouched draft silently and creates that item as R2-S14 says
- **AND** in the second run the press of "Add item" asks "Discard changes?" first as R17-S4 says, and the picker does not open before the answer

#### Scenario: web-content-items/R15-S6 An open draft keeps its part's head actions shown
- **GIVEN** three parts with items, the heads hidden, no item selected, at 80rem and wider
- **WHEN** the teacher opens a draft in the second part
- **THEN** the head of the second part shows both lines as for a selected item and the part of the last action (web-content-structure/R9-S24), and the other heads stay hidden
- **AND** the draft's part is the part that holds the draft row
- **AND** the lesson tree marks no part: a draft is no resolved item (`?item=new` resolves to no item), so web-content-structure/R19 and its "no part is marked while no item is resolved" apply as written, and R19 is not modified

#### Scenario: web-content-items/R15-S7 A draft in Russian fits a phone and a wide pane
- **GIVEN** the UI language `ru` and the course language `ru`, a part named with a 40-letter word, and the draft of R15-S1, at 360 CSS px and in a second run at 80rem and wider
- **WHEN** the draft is open
- **THEN** the draft row, where one is shown, reads the short name and «Ещё не сохранено», the head line reads «Новый элемент в части «» followed by the part name and «»», the footer note «Ещё не сохранено», the muted line «Появится здесь после сохранения элемента.» and the heading «Как это увидят ученики», each wrapping and never clipped or truncated
- **AND** the page has no horizontal scroll at 360 CSS px, and the row's accessible name is the short name, a comma and «Ещё не сохранено»

#### Scenario: web-content-items/R15-S8 The draft strings exist in both languages
- **GIVEN** `en.json` and `ru.json`, read by a bundle test
- **WHEN** the keys `items.draft.notSaved`, `items.draft.preview` and `items.editor.positionDraft` are read
- **THEN** each exists in both bundles with a non-empty text, the English texts being "Not saved yet", "Appears here after you save the item." and "New item in “{{part}}”", and the Russian texts «Ещё не сохранено», «Появится здесь после сохранения элемента.» and «Новый элемент в части «{{part}}»», with ё written as ё
- **AND** `items.created`, `items.editor.saved` and `errors.ITEM_LIMIT_REACHED` keep their texts, and no other message for the draft is added

### Requirement: R16 The first Save of a draft creates the item

The first Save of a draft SHALL send one `POST` with the type, the payload and the title (the title only when it is not null) under the one in-flight guard. On 201 the item is appended last, the draft is cleared, `?item` is replaced by the new id and focus goes to the editor heading. A 400 is placed at the fields as for a `PATCH`; a 409 `ITEM_LIMIT_REACHED`, a 5xx and a network failure show a footer banner and keep the draft; a 404 where the part has left takes it to the gone state.

#### Scenario: web-content-items/R16-S1 Save sends one POST and shows its busy state
- **GIVEN** the draft of R15-S1 open in "Vocabulary" at 80rem and wider, the Title field typed as "Intro" and the `Editor`'s input "Value" typed as "x", the `POST` held, and in a second run the Title field left empty
- **WHEN** the teacher presses "Save", and presses it again while the request is held
- **THEN** exactly one `POST /api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items` is sent, with the body `{"type": "stub-draft", "payload": {"value": "x"}, "title": "Intro"}`, and in the second run the body `{"type": "stub-draft", "payload": {"value": "x"}}` with no `title` key (a Theory create keeps its body of R2-S13)
- **AND** while it is held "Save" reads "Saving…" with `aria-busy="true"`, is natively disabled and keeps its width, "Discard" is natively disabled, the note keeps "Not saved yet", the fields stay editable, and the draft row and `?item=new` are unchanged
- **AND** an untouched draft is saved the same way: the press sends its `draftPayload` as it is

#### Scenario: web-content-items/R16-S2 A 201 appends the item, selects it and focuses the heading
- **GIVEN** the Save of R16-S1 answered 201 with the item (the title "Intro", the version 1) in "Vocabulary" with two items, at 80rem and wider, UI language `en`
- **WHEN** the answer arrives
- **THEN** the draft row has become the saved row of the item, so "Vocabulary" shows three rows, the third selected with the entry's short name and its outline text, and no row reads "Not saved yet"; the count reads "3 items"
- **AND** `?item` is replaced by the new id (the history length does not grow), the pane shows the head "Item 3 of 3 in “Vocabulary”" with "Up", "Down" and "Delete", the heading "Intro", the footer note "Saved" with the `check` icon, "Discard" disabled, and the "How students see it" box with the `View` in place of the muted line, and focus is on the editor heading (R14's target), not on `<body>`, when it was on "Save" or the body at the answer (a field keeps it, R16-S12)
- **AND** the hidden status "Item added." («Элемент добавлен.») is announced, with no visible success banner, and the next Save is a `PATCH` with `"version": 1`

#### Scenario: web-content-items/R16-S3 On phones the 201 keeps the history entry of the draft
- **GIVEN** the draft of R15-S3 opened at 360 CSS px by a pick that pushed an entry with the marker, and the Save answering 201
- **WHEN** the answer arrives, and then the teacher presses the title bar's back button
- **THEN** `?item=new` was replaced by the new id with the marker kept, the editor view shows the saved item, and focus is on its heading
- **AND** the back button goes back one history entry to the outline (the history length does not grow), where the new row is shown and focus is on it, as R1-S25 says

#### Scenario: web-content-items/R16-S4 The 201 selects the new item once and drops no id
- **GIVEN** the Save of R16-S1 held at 80rem and wider, and in a second run the teacher having pressed the item row of another part before the answer
- **WHEN** the 201 arrives
- **THEN** the page makes exactly one history replace, from `?item=new` to the new id, and no other replace: the unknown-id rule of R1-S17 does not remove `?item` in between, so the new item is selected and the editor pane shows it, not the prompt
- **AND** in the second run the press of the other row had asked "Discard changes?" first (R16-S11), so the case is that answer: with "Keep editing" the 201 acts as above

#### Scenario: web-content-items/R16-S5 A 400 is placed at the fields as for a PATCH
- **GIVEN** the draft of R15-S1 with the Title field typed, the `POST` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.value", "code": "REQUIRED"}, {"field": "title", "code": "TOO_LONG"}]`, and in a second run the same with the UI language `ru`
- **WHEN** the teacher presses "Save"
- **THEN** the Title field shows the message of R8-S13 for `TOO_LONG`, the `Editor` receives `errors` `{"payload.value": ["REQUIRED"]}` and shows its own message, as R7-S6 says, and focus is on the first marked control in document order, the Title field
- **AND** no footer banner is shown, the typed title and the payload stay, the row and the note still read "Not saved yet", "Save" is enabled with its idle label, and the draft stays open
- **AND** the next press of "Save" starts with `errors` `{}` again; a payload error that the `Editor` shows only in part follows R7-S14, and one it shows at no control follows R7-S13, both with the banner of R8-S14

#### Scenario: web-content-items/R16-S6 A 409 limit answer shows the limit message in the footer
- **GIVEN** the part "Vocabulary" shown with 49 items while another tab has filled it to 50, the draft of R15-S1 with a filled payload, and the `POST` answered 409 `ITEM_LIMIT_REACHED`; in a second run the UI language `ru`
- **WHEN** the teacher presses "Save"
- **THEN** a danger banner with `role="alert"`, placed as R8-S14 says, reads "You have reached the item limit for this part." («Достигнут предел числа элементов в этой части.»), the typed title and payload stay, the row and the note read "Not saved yet", "Save" is enabled with focus on it, and no row is added
- **AND** the banner is the `errors.ITEM_LIMIT_REACHED` text, not the generic one, and a 400 for the same request would have been answered first (the backend checks the input before the limit)

#### Scenario: web-content-items/R16-S7 A server error or a network failure keeps the draft
- **GIVEN** the draft with a filled payload and the `POST` answered 500, and in a second run a network error
- **WHEN** the teacher presses "Save"
- **THEN** in both runs a danger banner with `role="alert"` reads "Something went wrong. Please try again." above the note and the buttons (below 64rem in the page flow above the sticky footer, R8-S32), the typed title and payload stay, no row is added, and "Save" is enabled with its idle label and focus on it
- **AND** the next press of "Save" removes the banner as the request starts and sends the request again

#### Scenario: web-content-items/R16-S8 A 404 takes the draft to the gone state
- **GIVEN** the parts "Vocabulary", "Words" and "Dialogues" at 80rem and wider, a draft open in "Words" with its title and payload typed, "Words" deleted in another tab so the `POST` answers 404 `NOT_FOUND`; in a second run the whole lesson deleted in another tab, so the parts request after the 404 answers 404 too
- **WHEN** the teacher presses "Save"
- **THEN** the parts list is requested again and no longer holds "Words", so "Words" leaves the outline with its draft row, the message "This part no longer exists. The list has been updated." is shown above the list as an alert, and the editor pane shows the state of R8-S19 with the typed title and payload kept, `?item=new` kept, the banner of R8-S19 and the button "Close item" with focus on it
- **AND** "Close item" drops the draft, the selection and `?item`, shows no second alert and sends no request, and moves focus to the head of the part after "Words" (else the previous part's head, else "Add part"), as R1-S39 and R3-S28 say, never to `<body>`
- **AND** in the second run the page shows the lesson not-found state of web-content-structure/R9-S6 with focus on its `h1`, and in neither run is a "Save" left that can never succeed
- **AND** the banner of R8-S19 is reused as it is, "This item no longer exists, so the changes cannot be saved. Copy the text if you need it.", though a draft never existed as an item: no new string is added, and the bundle test of R15-S8 counts none

#### Scenario: web-content-items/R16-S9 The session ends during the first Save
- **GIVEN** a logged-in teacher with an edited draft
- **WHEN** the `POST` is answered with 401
- **THEN** the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-items/R16-S10 The first Save and the other requests exclude each other
- **GIVEN** the draft open at 80rem and wider and the `POST` held; in a second run a move or a create of another item held and the draft open
- **WHEN** in the first run the teacher presses "Add item" of any part, a row of another part, "Up" or "Delete" of a part head, and in the second run presses "Save"
- **THEN** in the first run no request besides the held `POST` is sent and no dialog or picker opens, and in the second run no `POST` is sent and the draft stays; the buttons are not disabled by the guard, so focus is not lost
- **AND** the guard is the one of R2-S26 and R3-S26: it covers every item request of any part and excludes part actions

#### Scenario: web-content-items/R16-S11 Leaving while the first Save runs asks, and a late answer only appends the row
- **GIVEN** the draft open at 80rem and wider with "Save" pressed and the `POST` held; in a second run at 360 CSS px with the same Save held
- **WHEN** the teacher presses the row of another item (in the second run the title bar's back button) and activates "Discard changes", and the `POST` then answers 201
- **THEN** the press opens the "Discard changes?" dialog of R8-S10, since the draft counts as unsaved until its Save answers 201, and "Discard changes" leaves as R17-S3 (the other item selected) or R17-S7 (the outline) says
- **AND** the draft does not return and the pane is not reopened: the 201 only appends the item last in its part and the part's count grows, "Item added." is announced, `?item` and focus stay where the leave put them, and no row is selected by the answer
- **AND** the draft's row shown before the answer leaves with the draft, and the appended row is the saved one
- **AND** a 400, 409, 404 or 500 after the leave is dropped: no banner, no field error, no list request and no focus change; a 401 still runs the session-ended flow
- **AND** "Keep editing" in place of "Discard changes" keeps the draft open, and the answer then acts as R16-S2 and R16-S5 to R16-S8 say; while the dialog is open the answer moves no focus

#### Scenario: web-content-items/R16-S12 Text typed while the first Save runs is kept as unsaved changes
- **GIVEN** the draft of R16-S1 at 80rem and wider with the `POST` held and the teacher typing "!" at the end of the Editor's input "Value" (typed "x") while it is held, with focus in that input; in a second run the teacher typing in the Title field; in a third run focus left on "Save" and nothing typed
- **WHEN** the `POST` answers 201 with the item (the title "Intro", the version 1, the payload `{"value": "x"}`)
- **THEN** the row and the head show the saved item, the input holds "x!" (in the second run the Title field holds the typed title), the note reads "Unsaved changes", and the next Save is a `PATCH` with `"version": 1` and the typed values, as R8-S6 says for a saved item
- **AND** focus stays in the field the teacher was typing in, as R8-S5 says, and moves to the editor heading only when it was on "Save" or the body (the third run)
- **AND** `?item` is replaced by the new id once, as R16-S4 says

#### Scenario: web-content-items/R16-S13 A 404 where the part still exists shows the generic banner
- **GIVEN** the draft of R15-S1 open in "Words" with a filled payload, the `POST` answered 404 `NOT_FOUND`, and the parts list requested again still holding "Words"
- **WHEN** the teacher presses "Save"
- **THEN** a danger banner with `role="alert"` reads "Something went wrong. Please try again." above the note and the buttons, the typed title and payload stay, the draft and `?item=new` stay, no row is added, and "Save" is enabled with its idle label and focus on it, as R16-S7 says
- **AND** no gone state is shown and "Close item" does not appear, and the next press of "Save" removes the banner and sends the request again

### Requirement: R17 Discarding a draft and leaving it

Discard on a draft SHALL drop it at once when it is untouched and after "Discard changes?" when it is edited, and return the pane to its prompt. An edited draft asks the same question before the teacher chooses another row, presses "Add item", follows a guarded link, logs out or uses the phone back button, and the browser asks before the tab closes. A draft lives only in the page: a reload or a lost selection drops it, and browser Back and Forward are not asked.

#### Scenario: web-content-items/R17-S1 Discard drops an untouched draft at once
- **GIVEN** the draft of R15-S1 open and untouched at 80rem and wider, and in a second run at 360 CSS px in the editor view
- **WHEN** the teacher presses "Discard"
- **THEN** no dialog opens and no request is sent, the draft and its row are gone, `?item` is removed by replacing the history entry (in the second run by going back to the outline, R17-S7), and the pane shows the prompt of R1-S18
- **AND** focus is on the "Add item" of the draft's part, a named target since the pressed control left the page, as R3-S19 does for the last item (in the second run the outline is shown with focus on that "Add item")
- **AND** the head of the draft's part stays shown as the part of the last action, as after a delete (web-content-structure/R9-S25), and the tree marks no part
- **AND** "Discard" was enabled all along: an untouched draft has no unsaved changes, and its note read "Not saved yet"

#### Scenario: web-content-items/R17-S2 Discard of an edited draft asks first
- **GIVEN** the draft with its Title field typed as "Intro" (in a second run only the `Editor`'s input typed, in a third run the title typed and then emptied again), UI language `en`, and in a fourth run `ru`
- **WHEN** the teacher presses "Discard", activates "Keep editing", presses "Discard" again and activates "Discard changes"
- **THEN** the first press opens the "Discard changes?" dialog of R8-S10 with no request sent, and "Keep editing" (and Escape) close it with the typed title and payload kept, the note reading "Not saved yet", and focus on "Discard", as R8-S11 says
- **AND** "Discard changes" removes the draft and its row as R17-S1 says, with focus on the part's "Add item"
- **AND** in the third run the draft counts as untouched, since its title and payload equal the starting ones (an empty Title field equals no title): "Discard" drops it at once

#### Scenario: web-content-items/R17-S3 Choosing another row asks first when the draft is edited
- **GIVEN** at 80rem and wider the rows A and B of "Vocabulary" and an edited draft open in it; in a second run an untouched draft
- **WHEN** the teacher presses the row of B, activates "Keep editing", presses the row of B again and activates "Discard changes"; in a further run presses the draft's own row
- **THEN** the first press opens the "Discard changes?" dialog with `?item` still `new`, and "Keep editing" closes it with the draft kept and focus on the row of B
- **AND** after "Discard changes" B is selected as R1-S15 says with focus on its row, and the draft and its row are gone
- **AND** in the second run the press selects B at once with no dialog and the untouched draft is dropped, and a press on the draft's own row opens no dialog and keeps the draft

#### Scenario: web-content-items/R17-S4 "Add item" asks first when the draft is edited, as for a saved item
- **GIVEN** at 80rem and wider an edited draft open in "Vocabulary" and no picker open; in a second run an untouched draft
- **WHEN** the teacher presses "Add item", activates "Keep editing", presses it again, activates "Discard changes" and then picks "Stub draft"
- **THEN** the first press opens the "Discard changes?" dialog and no picker, `aria-expanded` stays `false` and nothing is sent, so no dialog sits over an open picker (R8-S23): the question is asked at "Add item", not at the pick, and "Keep editing" closes it with the draft kept and focus on that "Add item"
- **AND** "Discard changes" drops the draft and its row, removes `?item` by replacing the entry and opens the picker as R2-S2 says, and the pick opens a new draft as R15-S1 says
- **AND** in the second run the picker opens at once with the untouched draft still open, Escape closes the picker with the draft kept, and the pick of a type drops the draft silently (R15-S5)

#### Scenario: web-content-items/R17-S5 Links, the profile menu and "Log out" ask first when the draft is edited
- **GIVEN** an edited draft open at 80rem and wider with the tree shown, and in a further run at 360 CSS px with the tab bar; in another run an untouched draft
- **WHEN** the teacher activates the tree link of another lesson, a rail link, "Profile" in the profile menu or "Log out", then "Keep editing", then the same again and "Discard changes"
- **THEN** each activation opens the "Discard changes?" dialog of R8-S10 with the address unchanged and no logout request, "Keep editing" closes it with the draft kept and focus where R8-S24, R8-S25 and R8-S37 put it, and "Discard changes" lets the link, the page or the logout go on as those scenarios say
- **AND** a Cmd-click, Ctrl-click or middle click on a link, a language choice in the profile menu and a tree link of a part of the same lesson open no dialog and keep the draft
- **AND** with an untouched draft none of these asks

#### Scenario: web-content-items/R17-S6 Closing or reloading the tab asks when the draft is edited, and a reload loses the draft
- **GIVEN** an edited draft open at 80rem and wider after the teacher typed in it; in a second run an untouched draft; in a third run a draft whose Save answered 201
- **WHEN** the browser tab is closed or reloaded, and in the first run the teacher confirms the reload
- **THEN** in the first run the page cancels the `beforeunload` event, so the browser shows its own leave prompt and the page shows no dialog of its own, and in the second and third runs nothing is asked
- **AND** after the confirmed reload the address is `?item=new` with no draft, so the id is unknown and is dropped as R1-S41 says: the outline is shown with no row selected, no message and no question, and the typed values are lost

#### Scenario: web-content-items/R17-S7 The phone back button asks when the draft is edited and drops the draft
- **GIVEN** at 360 CSS px the editor view of a draft opened by a pick (R15-S3), edited; in a second run untouched
- **WHEN** the teacher presses the title bar's back button, activates "Keep editing", presses it again and activates "Discard changes"
- **THEN** the first press opens the "Discard changes?" dialog and the editor view stays, "Keep editing" closes it with the draft kept and focus on the back button, and "Discard changes" shows the outline, as R8-S26 says
- **AND** the outline shows no draft row (a draft is open only while `?item=new` and the page holds it), `?item` is gone, and focus is on the "Add item" of the draft's part, there being no row of an opened item
- **AND** in the second run the back button goes back one entry at once with no dialog, and the outline is shown as above

#### Scenario: web-content-items/R17-S8 Browser Back and Forward are not asked
- **GIVEN** at 80rem and wider an edited draft opened by a pick (the entry was replaced), after the teacher came from the course page; in a second run at 360 CSS px the editor view of an edited draft
- **WHEN** the teacher uses the browser's Back (on phones the same as the system back), and in the second run then the browser's Forward
- **THEN** no "Discard changes?" dialog opens and the typed values are lost without a question: in the first run the browser leaves the lesson page for the course page; in the second run the outline is shown as R1-S25 says and the draft is gone
- **AND** Forward gives `?item=new` with no draft, which is an unknown id and is dropped as R1-S41 says, so the outline is shown, and no item is ever shown with the typed values of a draft (follow-up issue #666 adds a question for these ways, as R8-S28 says)

#### Scenario: web-content-items/R17-S9 Deleting the draft's part takes the draft with it
- **GIVEN** at 80rem and wider an edited draft open in "Vocabulary"
- **WHEN** the teacher deletes "Vocabulary" through its delete dialog (web-content-structure/R12) and the delete answers 204
- **THEN** no "Discard changes?" dialog opens, as R8-S36 says for an open item, the draft and its row leave with the part, `?item` is removed by replacing the history entry, and the pane shows the prompt of R1-S18, as R1-S34 says

#### Scenario: web-content-items/R17-S10 A draft whose part is found gone shows the gone state
- **GIVEN** at 80rem and wider an edited draft open in "Words" of "Vocabulary", "Words" and "Dialogues", and in a second run the items reload of "Words" answered 404
- **WHEN** a rename or a move of "Words" is answered 404 `NOT_FOUND` in the first run, and the reload answers 404 in the second
- **THEN** "Words" leaves the outline with its draft row and the part-gone alert of that path (R1-S39, R3-S28, web-content-structure/R11-S11) is shown, and the editor pane shows the state of R8-S19 with the typed title and payload kept, `?item=new` kept and focus on "Close item", as R16-S8 and R1-S39 say for a selected item
- **AND** "Close item" drops the draft and `?item`, shows no second alert and sends no request, and moves focus to the head of the part after "Words" (else the previous part's head, else "Add part")
- **AND** only the teacher's own delete of the part through its dialog (R17-S9, 204) drops an edited draft with no question, since that dialog already warns (R8-S36); a part found gone by another path keeps the typed text in the gone state

## MODIFIED Requirements

### Requirement: R1 Items in a part, selection and the editor pane

The lesson page SHALL show each part's items as rows under its head with the part's item count beside its name, keep the selected item in the address as `?item=<id>` (`new` for an open draft, R15), and from 64rem show an editor pane with the item's head and, for a registered type, its editor (R7, R8). A row is one button with no button inside, showing the type's short name and outline text (R7), wrapping and never truncated; an open draft is one more row, last in its part.

#### Scenario: web-content-items/R1-S1 Each part lists its items as rows
- **GIVEN** the lesson "Greetings" with the parts "Vocabulary" (items "Hello, my name is Anna." and "Goodbye!", both theory) and "Dialogues" (no items), and the course language `en`
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** under the head of "Vocabulary" a list named "Items in “Vocabulary”" holds two rows in the order returned, each a `button` with the type icon, the short type name "Theory" and the item text, and the accessible name "Theory, " followed by the text
- **AND** no row contains a button, and each row is one tab stop
- **AND** one items request per part is sent

#### Scenario: web-content-items/R1-S2 The part head shows the item count beside the name
- **GIVEN** the parts "Vocabulary" with 12 items, "Dialogues" with 1 item and "Quiz" with none, and in a second run the UI language `ru`
- **WHEN** the teacher opens the lesson page
- **THEN** each head shows its count as muted plain text beside the name, in a sibling of the `h2`, so the heading's text is still the part title: "12 items", "1 item" and "0 items" (the space between the number and the word is U+00A0 in both languages, as in the existing count strings)
- **AND** in Russian the counts read «12 элементов», «1 элемент» and «0 элементов», and 2 reads «2 элемента»
- **AND** the count is not a live region and the head shows no badge

#### Scenario: web-content-items/R1-S3 A row shows the first non-blank line and wraps it
- **GIVEN** a part with an item whose text is "\n\nЙогурт и ёмкость: Съешьте ещё этих мягких французских булок\nSecond line" and an item whose text is one 200-letter Cyrillic word, at 360 CSS px and at 80rem and wider
- **WHEN** the teacher opens the lesson page
- **THEN** the first row shows only "Йогурт и ёмкость: Съешьте ещё этих мягких французских булок", shown as written (no Markdown) and wrapped over as many lines as it needs, never clamped or ended with an ellipsis, and the icon and the type name sit on its first line
- **AND** the second row shows the whole 200-letter word wrapped, and the page has no horizontal scroll at 360 CSS px

#### Scenario: web-content-items/R1-S4 An item of another type is shown as "Other"
- **GIVEN** a part whose items include one of the type `gap-fill`, and in a second run the UI language `ru`
- **WHEN** the teacher opens the lesson page
- **THEN** the row has an empty icon slot and the short type name "Other" («Другое»), and no text line when its payload holds no `text`
- **AND** choosing it opens the editor with the heading "Other item" («Другой элемент») and no body: no sunken box is drawn, since an empty box could pass for an input, and the pane shows the head alone

#### Scenario: web-content-items/R1-S5 A part whose items are loading shows "Loading…"
- **GIVEN** the items request of "Vocabulary" is held and the one of "Dialogues" answers
- **WHEN** the teacher opens the lesson page
- **THEN** the body of "Vocabulary" shows the muted text "Loading…" with `aria-busy="true"` and no rows, no count and no "Add item" button, and its head shows its actions
- **AND** "Dialogues" shows its rows and its count at once, and the page is not disabled as a whole

#### Scenario: web-content-items/R1-S6 A part whose items could not be loaded can retry
- **GIVEN** the items request of "Vocabulary" fails with a server error and the one of "Dialogues" answers
- **WHEN** the teacher opens the lesson page, and then presses "Try again" after the backend recovers
- **THEN** the body of "Vocabulary" shows an alert "The items could not be loaded." (Russian «Не удалось загрузить элементы.») with a secondary "Try again" button, no rows, no count and no "Add item", and its head shows its actions
- **AND** "Dialogues" is unaffected
- **AND** after "Try again" the rows, the count and "Add item" of "Vocabulary" are shown, and when focus was on "Try again" it moves to that part's "Add item"

#### Scenario: web-content-items/R1-S7 An empty part shows its text and "Add item"
- **GIVEN** the items request of "Dialogues" answers an empty list
- **WHEN** the teacher opens the lesson page
- **THEN** the part shows the text "No items yet. Use the button below to add the first one." (Russian «Элементов пока нет. Добавьте первый элемент кнопкой ниже.») and then the quiet button "Add item", with no list
- **AND** its count reads "0 items" and its head shows its actions

#### Scenario: web-content-items/R1-S8 A row in its default state
- **GIVEN** a part with three items and no item selected
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** each row has the surface fill, a divider edge and no `aria-current`, the rows are the same distance apart, and the type names line up in one column

#### Scenario: web-content-items/R1-S9 A row under the pointer turns sunken
- **GIVEN** a device that can hover and a row that is not selected
- **WHEN** the pointer is over the row
- **THEN** its fill is the sunken surface, and the selected row's fill does not change on hover (R1-S11)

#### Scenario: web-content-items/R1-S10 A row being pressed shows the pressed fill
- **GIVEN** a row that is not selected
- **WHEN** the mouse button is held down on it
- **THEN** its fill is the neutral background colour, and after the button is released off the row (a release on the row chooses it, R1-S15) the row shows the hover fill again when hovered

#### Scenario: web-content-items/R1-S11 The selected row at 64rem and wider
- **GIVEN** the lesson page at 64rem and wider with a row selected
- **WHEN** the page is shown
- **THEN** that row alone has `aria-current="true"`, the accent-subtle fill, a 3px accent bar over its left edge and an accent type icon
- **AND** no other row has any of these

#### Scenario: web-content-items/R1-S12 A focused row shows the focus ring
- **GIVEN** a row that is not selected
- **WHEN** it receives keyboard focus
- **THEN** it shows the outer focus ring (`:focus-visible`), clear of the row's edge
- **AND** the ring reaches out 4px and the rows are `--space-inline` (8px) apart, so the ring clears the neighbouring row by 4px and touches nothing

#### Scenario: web-content-items/R1-S13 A focused selected row keeps its ring clear of the bar
- **GIVEN** the selected row at 64rem and wider
- **WHEN** it receives keyboard focus
- **THEN** the outer ring is shown beside the 3px bar without covering it, and the fill is unchanged

#### Scenario: web-content-items/R1-S14 Phones have no selected row
- **GIVEN** the lesson page at 360 CSS px, an item chosen and then the back button pressed (R1-S25)
- **WHEN** the outline is shown again
- **THEN** no row has `aria-current`, the accent-subtle fill, the bar or an accent icon, and no row has a hover fill

#### Scenario: web-content-items/R1-S15 Choosing a row at 64rem and wider selects it and keeps focus
- **GIVEN** the lesson page at 80rem and wider with no item selected, and the address `/teacher/courses/c1/lessons/l1`
- **WHEN** the teacher activates a row with a click, and in a second run with Enter, and in a third run with Space
- **THEN** in every run the address gets `?item=` and the item's id by replacing the history entry (the history length does not grow), the row is selected (R1-S11) and the editor pane shows the item (R1-S19)
- **AND** focus is on the row: the page focuses it after the activation (programmatic, so a click shows no ring and is not a keyboard focus source for web-content-structure/R9-S23), because Safari and Firefox on macOS do not focus a clicked button

#### Scenario: web-content-items/R1-S16 A deep link selects the item after the items load
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2`, where `i2` is an item of "Dialogues", and the items request of "Dialogues" is held
- **WHEN** the teacher opens the page at 80rem and wider, and then the request answers
- **THEN** while held (the id is found in no loaded part and a part is loading), the editor pane shows the muted text "Loading…" and no head
- **AND** once answered, the row is selected and the editor pane shows its head and body

#### Scenario: web-content-items/R1-S17 An unknown item id is dropped
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=nope`, in a second run an id that belongs to another lesson, and every items request has answered
- **WHEN** the page is shown at 80rem and wider
- **THEN** the search string is removed by replacing the history entry, no row is selected and the editor pane shows the prompt of R1-S18, with no message
- **AND** while the items of any part are still loading or have failed, the id is kept in the address, since it may belong to that part

#### Scenario: web-content-items/R1-S18 With no selection the editor pane shows a prompt
- **GIVEN** the lesson page at 64rem and wider with no item selected
- **WHEN** the page is shown
- **THEN** the editor pane shows the muted text "Select an item to open it here." (Russian «Выберите элемент в списке, чтобы открыть его здесь.») at the top of the pane, not centred, and no head
- **AND** the pane has the surface fill and a divider on its left edge

#### Scenario: web-content-items/R1-S19 A selected item shows its head and its text read-only
- **GIVEN** the second of three theory items of "Vocabulary", untitled, with the text "Hello, my name is Anna.", selected at 80rem and wider, in a course whose language is `en`
- **WHEN** the editor pane is shown
- **THEN** the head shows the muted type icon, the heading (`h2`, `tabindex="-1"`) "Theory", and the muted line "Item 2 of 3 in “Vocabulary”" (Russian «Элемент 2 из 3 в части «Лексика»»)
- **AND** below the head, in this order, the pane shows the empty field "Title (optional)", the Theory editor (web-content-items/R7) whose textarea "Text" holds "Hello, my name is Anna.", the footer of web-content-items/R8 with "Save", "Discard" and the note "Saved", and the heading "How students see it" (`h3`) over a read-only sunken box that shows the text through the shared content renderer with `lang="en"` and headings placed from level 4
- **AND** the head, the form and the box are laid out as R3-S27 and R3-S31 say for the editor's width
- **AND** the pane is named "Item" and its Up, Down and Delete buttons are specified in web-content-items/R3

#### Scenario: web-content-items/R1-S20 An item with no title is headed by its type name
- **GIVEN** an item whose `title` is null, of the type `theory`, and in a second run of an unknown type, UI language `en`, and in a third run `ru`
- **WHEN** it is selected
- **THEN** the heading reads "Theory" in the first run, "Other item" in the second and «Теория» in the third, and the same string is the name used in the button names and the delete dialog

#### Scenario: web-content-items/R1-S21 A long title wraps and is never truncated
- **GIVEN** an item with a 200-letter Cyrillic title and in a second run a 40-letter word with no spaces, at 80rem and wider
- **WHEN** the item is selected
- **THEN** the heading wraps over as many lines as it needs, the position line follows below it, and neither is truncated or ended with an ellipsis
- **AND** the editor head has no horizontal scroll, and the placement of the buttons is R3-S1 or R3-S2 by the width

#### Scenario: web-content-items/R1-S22 The item text is shown in the course language and as safe content
- **GIVEN** the UI language `en` and a theory item whose text holds `**bold**` and a formula, in a course with the instruction language `ru` and the target language `en`; in a second run a course with the instruction language `ru` and no target language; in a third run the UI language `ru` and the course request failed
- **WHEN** the item is selected
- **THEN** in the first run the Title field, the textarea and the root of the "How students see it" box carry `lang="en"` (the target language), and the type's `Editor` and `View` receive `en` as `lang`
- **AND** in the second run they carry `lang="ru"` and receive `ru` (the instruction language), and in the third run they carry the UI language `ru`
- **AND** the box renders the text as in web-content-items/R4 and R5 and holds nothing that can be typed into, and the labels, the footer and the other UI text carry the UI language

#### Scenario: web-content-items/R1-S23 The lesson page has three panes from 64rem
- **GIVEN** the lesson page at 1280 CSS px, then at 1024 CSS px
- **WHEN** the page is shown with an item selected
- **THEN** at 1280 the tree, the outline and the editor pane sit side by side, the editor pane has the rest of the width and stays in view while the outline scrolls (sticky, the height of the viewport, scrolling its own content)
- **AND** at 1024 the tree is the drawer of web-content-structure/R9-S11, and the outline and the editor pane sit side by side, with no horizontal scroll

#### Scenario: web-content-items/R1-S24 On phones a row opens the editor view
- **GIVEN** the lesson page at 360 CSS px with the outline shown
- **WHEN** the teacher taps a row
- **THEN** the address gets `?item=` and the item's id by adding a history entry, the outline is replaced by the editor view, the title bar keeps the lesson `h1` and the course parent line, and its back button is named "Back: " followed by the lesson title
- **AND** the editor view shows the head and the text (R3-S3 gives the head's placement) and focus is on the item's heading
- **AND** the editor pane and the outline are never shown together below 64rem

#### Scenario: web-content-items/R1-S25 On phones back returns to the outline and the open row
- **GIVEN** the editor view of an item opened from the outline by a tap at 360 CSS px, the tap having pushed an entry that carries the page's marker in its state
- **WHEN** the teacher presses the title bar's back button, and in a second run the browser's Back
- **THEN** in both runs the outline is shown, the `?item` search string is gone, and focus is on the row of the item that was open
- **AND** the back button goes back one history entry because the current entry carries the marker (the history length does not grow), so the browser's Forward would reopen the item

#### Scenario: web-content-items/R1-S26 A deep link on phones opens the editor view and back reaches the outline
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2` opened directly at 360 CSS px, in a second run with an item that has been deleted in another tab
- **WHEN** the items have loaded, and the teacher presses the title bar's back button
- **THEN** the editor view of the item is shown, and the back button shows the outline with `?item` removed by replacing the history entry (the entry carries no marker: a deep link has no previous entry of the page to go back to), and focus is on the row of the item that was open
- **AND** in the second run, once every part has answered, the id is unknown, so the outline is shown (R1-S17) with no message; before that the editor view shows "Loading…" (R1-S31)

#### Scenario: web-content-items/R1-S27 Items load in Russian, fit a phone and are reachable by keyboard
- **GIVEN** the UI language `ru`, a part with eight items including a 200-letter Cyrillic text and a 40-letter word, at 360 CSS px, and in a second run at 80rem and wider
- **WHEN** the teacher opens the lesson page and tabs from the top of the outline
- **THEN** the list is named «Элементы части «Лексика»», each row reads «Теория, » and its text, the short name «Теория» fits its column without clipping, and the page has no horizontal scroll at 360 CSS px
- **AND** the tab order at 80rem and wider, with the item `i2` selected as in this run, has as the first stop of the part list (after the outline head's "Rename") the skip link "Go to the item editor", then each part's revealed actions, then its rows in order with a second such link right after the selected row (R14), then its "Add item", then the next part, and after "Add part" the editor pane's controls; with no item selected the order is the same without the two links

#### Scenario: web-content-items/R1-S28 The session ends during an items request
- **GIVEN** a logged-in teacher
- **WHEN** an items request of a part is answered with 401, and in a second run the list request after an action is
- **THEN** in every run the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-items/R1-S29 A found item is shown while another part is still loading
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2`, where `i2` is an item of "Vocabulary", the items request of "Vocabulary" answered and the one of "Dialogues" held, at 80rem and wider
- **WHEN** the page is shown
- **THEN** the row of `i2` is selected and the editor pane shows its head and body, not "Loading…"
- **AND** "Dialogues" shows its own "Loading…" and the id stays in the address

#### Scenario: web-content-items/R1-S30 An id that cannot be resolved while a part failed is kept
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i9`, where `i9` is in no loaded part, every items request answered and the one of "Dialogues" failed, at 80rem and wider, and in a second run at 360 CSS px
- **WHEN** the page is shown
- **THEN** at 80rem and wider the editor pane shows the prompt of R1-S18 and the id stays in the address, with no row selected
- **AND** at 360 CSS px the editor view is shown with the title bar's back button named "Back: " followed by the lesson title and the same prompt text as its body, and the back button leads to the outline (replacing the entry, as in R1-S26)
- **AND** after "Try again" of "Dialogues" brings its items, an `i9` found there is selected, and one not found is dropped (R1-S17)

#### Scenario: web-content-items/R1-S31 The phone editor view shows "Loading…" while the id is unresolved and a part loads
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2` opened at 360 CSS px with the items request of the part holding `i2` held
- **WHEN** the page is shown
- **THEN** the editor view shows the title bar with the back button named "Back: " followed by the lesson title and the muted text "Loading…" as its body, no head
- **AND** once the request answers, the head and the body of the item are shown, and the back button works while loading

#### Scenario: web-content-items/R1-S32 A part created after the page loaded shows no items and "Add item"
- **GIVEN** the lesson page with a loaded part and the teacher adds a part "Quiz" (web-content-structure/R10), the exact-URL mock answering 500 for any items request of the new part
- **WHEN** the new part appears
- **THEN** it shows the empty text of R1-S7, the count "0 items", its actions (web-content-structure/R9-S18) and "Add item", and no items request is sent for it

#### Scenario: web-content-items/R1-S33 A renamed or moved part keeps its items and its selected item
- **GIVEN** the item B of "Vocabulary" selected at 80rem and wider
- **WHEN** the teacher renames "Vocabulary" to "Words" (web-content-structure/R11), and in a second run moves it down
- **THEN** its rows, count and the selection are unchanged, the position line reads "Item 2 of 3 in “Words”" after the rename, and no items request is sent for the part
- **AND** `?item` is unchanged

#### Scenario: web-content-items/R1-S34 Deleting the part that holds the selected item clears the selection
- **GIVEN** the item B of "Vocabulary" selected at 80rem and wider, and the part delete dialog of "Vocabulary" (web-content-structure/R12) confirmed with 204
- **WHEN** the part leaves the list
- **THEN** `?item` is removed by replacing the history entry, no row is selected and the editor pane shows the prompt of R1-S18
- **AND** the delete dialog's text "The part and everything in it are deleted. This cannot be undone." stays true, the items of the part being deleted with it

#### Scenario: web-content-items/R1-S35 A selected row pressed keeps its fill, a hovered focused row shows the ring
- **GIVEN** the selected row at 80rem and wider on a device that can hover, and a second row that is not selected
- **WHEN** the mouse button is held down on the selected row, and in a second run the second row is focused by keyboard with the pointer over it
- **THEN** in the first run the selected row keeps the accent-subtle fill and the bar (as under hover, R1-S11)
- **AND** in the second run the row shows the outer focus ring on the sunken hover fill

#### Scenario: web-content-items/R1-S36 Back after the window was narrowed decides by the entry's marker
- **GIVEN** the lesson page at 1024 CSS px with an item chosen by a row (the entry replaced, no marker, R1-S15), and in a second run an item chosen by a tap at 360 (the entry pushed, with the marker), then the window widened to 1100 and narrowed again
- **WHEN** the window is narrowed below 64rem (1024 to 768 in the first run) so that the editor view is shown, and the teacher presses the title bar's back button
- **THEN** in the first run the entry has no marker, so the back button replaces it with the outline address (the history length does not grow), the outline is shown, `?item` is gone, focus is on the row that was open, and the page does not leave the lesson page for the course page
- **AND** in the second run the entry still carries the marker, so the back button goes back one entry to the outline, as in R1-S25
- **AND** an entry replaced by a later choice of a row at 64rem and wider carries no marker

#### Scenario: web-content-items/R1-S37 On phones a tapped row focuses the item heading after a picker or a move alert
- **GIVEN** the lesson page at 360 CSS px with the outline shown and a part with items whose "Add item" was pressed, so its inline panel is open (R2-S7); in a second run a failed move (R3-S11) whose alert was shown in the editor view, and the back button then pressed to the outline
- **WHEN** the teacher taps a row of that part
- **THEN** in both runs the editor view of the tapped item is shown as in R1-S24 and focus is on the item's heading, not on `<body>`

#### Scenario: web-content-items/R1-S38 An items request answered 404 reloads the parts list
- **GIVEN** the parts "Vocabulary", "Words" and "Dialogues" at 80rem and wider, and "Words" deleted in another tab after the parts list answered, so the first items request of "Words" answers 404 `NOT_FOUND`; in a second run the items of "Words" failed with 500, so its alert "The items could not be loaded." with "Try again" is shown (R1-S6), and "Words" then deleted in another tab; in a third run the same with the alert of R3-S12 left by a failed list request after a move; in a fourth run the second run with the whole lesson deleted in another tab, so the parts request answers 404 as well
- **WHEN** the teacher opens the lesson page, and in the second to fourth runs presses "Try again" of "Words", which answers 404 `NOT_FOUND`
- **THEN** in the first three runs the parts list is requested again and no longer holds "Words", so "Words" leaves the outline with its alert, and the message "This part no longer exists. The list has been updated." is shown above the list as an alert, as in R3-S28
- **AND** in the second and third runs focus, which was on "Try again", is on the head of "Dialogues", the next part (else the previous part's head, else "Add part")
- **AND** in the fourth run the page shows the lesson not-found state of web-content-structure/R9-S6 with focus on its `h1`
- **AND** in no run is a "Try again" left that can never succeed

#### Scenario: web-content-items/R1-S39 A part found gone by a create or an items request drops the selection of its item
- **GIVEN** at 80rem and wider the items of "Dialogues" failed (so an id found in no part would be kept, R1-S30), "Words" deleted in another tab, and the item X of "Words" selected with `?item` naming X; in a second run the items A and X of "Words" with A selected, the move of A held, and X then chosen by a row press (R3-S29)
- **WHEN** the teacher picks "Theory" in the picker of "Words", so the create answers 404 and the parts list no longer holds "Words" (R2-S27), and in the second run the move of A answers 404 and the items request of "Words" after it answers 404 too (R3-S28)
- **THEN** in both runs `?item` is removed by replacing the history entry, no row is selected and the editor pane shows the prompt of R1-S18, as when a part action finds the part gone (R1-S34)
- **AND** the id is dropped although "Dialogues" failed, since X belonged to the part that left
- **AND** when X has unsaved changes (web-content-items/R8; typed after the row press, or during the create), "Words" leaves the outline as above, but the editor pane shows the state of web-content-items/R8-S19 with the typed title and text kept, `?item` still naming X and focus on "Close item", and "Close item" then drops the selection and the id as above and moves focus to the head of the part after "Words", as in web-content-items/R3-S28 (else the previous part's head, else "Add part"), never to `<body>`

#### Scenario: web-content-items/R1-S40 An open draft is one more row, last in its part, and is not counted
- **GIVEN** the part "Vocabulary" with two theory items and a draft open in it (R15-S1) at 80rem and wider, and the course language `en`
- **WHEN** the lesson page is shown
- **THEN** the list "Items in “Vocabulary”" holds three rows, the two saved rows in the order returned and the draft's row last, and no other draft row exists on the page
- **AND** the draft's row is a `button` with no button inside, showing the type icon, the entry's short name "Stub" as any row does, and the muted text "Not saved yet" in place of an outline text, wrapped and never truncated, with the accessible name "Stub, Not saved yet"
- **AND** the draft's row alone has `aria-current="true"` and the selected look of R1-S11 (the accent-subtle fill, the 3px bar, the accent icon), and no saved row is selected
- **AND** the part's count reads "2 items": it counts saved items only, and the head's count is not a live region

#### Scenario: web-content-items/R1-S41 `?item=new` with no draft is an unknown id
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=new` opened directly at 80rem and wider, in a second run after a reload with a draft open, in a third run reached by the browser's Forward, and in a fourth run opened at 360 CSS px; every items request has answered
- **WHEN** the page is shown
- **THEN** the id is dropped as R1-S17 says: the search string is removed by replacing the history entry, no row is selected and the pane shows the prompt of R1-S18 (at 360 CSS px the outline is shown), with no message and no question
- **AND** the word `new` is no item id, since item ids are UUIDs, so it never selects an item

### Requirement: R2 Add an item with the type picker

Each part SHALL offer the quiet button "Add item", opening the type picker: a popover right of it from 64rem, an inline panel under it below. A pick of a type with a starting payload (today only "Theory") creates it at once, appends it last, selects it and focuses its Title field (unless unsaved, R2-S26); a type with none opens a draft (R15). A failed create shows a banner in the picker; a 404 reloads the parts list; while a create runs the panel is locked and other requests ignored.

#### Scenario: web-content-items/R2-S1 "Add item" is shown once a part's items have loaded
- **GIVEN** the parts "Vocabulary" (loaded), "Dialogues" (items held) and "Quiz" (items failed)
- **WHEN** the teacher opens the lesson page
- **THEN** "Vocabulary" shows the quiet button "Add item" with the `plus` icon after its last row, with `aria-expanded="false"` and `aria-controls` naming the picker panel, and the panel is not rendered
- **AND** "Dialogues" and "Quiz" show no "Add item" until their items have loaded

#### Scenario: web-content-items/R2-S2 The popover opens right of the button
- **GIVEN** the lesson page at 80rem and wider, "Add item" of a part high enough in the viewport that the panel fits below its top edge
- **WHEN** the teacher presses "Add item"
- **THEN** the button has `aria-expanded="true"`, and a panel named "Item type" opens with its left edge one `--space-adjacent` right of the button and its top edge level with the button's top edge, over the editor pane, with the overlay shadow
- **AND** it holds one entry, "Theory" (600) with the muted line "Text for students to read." (Russian «Теория», «Текст для чтения учениками.»), each a native button with the type icon
- **AND** focus is on that first entry, shown with the inset focus ring

#### Scenario: web-content-items/R2-S3 The popover flips up when there is no room below
- **GIVEN** the lesson page at 80rem and wider scrolled so that "Add item" is within one panel height of the bottom edge of the viewport
- **WHEN** the teacher presses "Add item"
- **THEN** the panel's bottom edge is level with the button's bottom edge, its left edge is as in R2-S2, and the panel is inside the viewport with the viewport inset `--space-inline` kept

#### Scenario: web-content-items/R2-S4 A panel taller than the viewport scrolls inside
- **GIVEN** the placement function for the popover, given a panel height greater than the viewport height minus twice the viewport inset (the one-entry panel is about 65 CSS px, so a browser reaches this only with a viewport under about 80px)
- **WHEN** it places the panel
- **THEN** the panel's height is limited to the viewport height minus twice the viewport inset with an inner scroll (`overflow-y: auto`, `overscroll-behavior: contain`), and its top edge is held inside the viewport (proven by a unit test of `placePicker`, as R2-S5: the state is unreachable with one entry)

#### Scenario: web-content-items/R2-S5 A panel that would pass the right edge is clamped
- **GIVEN** the placement function for the popover, given an anchor rectangle, the panel size and a viewport width in which the panel placed right of the anchor would end past the viewport's right edge minus the inset
- **WHEN** it places the panel
- **THEN** the panel's right edge is the viewport's right edge minus the viewport inset `--space-inline`, and its top edge follows R2-S2 or R2-S3 (proven by a unit test of the function: the state is not reachable by resizing a browser from 64rem)

#### Scenario: web-content-items/R2-S6 The popover closes when "Add item" scrolls out of the scroll area
- **GIVEN** the popover open at 80rem and wider and no create running
- **WHEN** the outline is scrolled until "Add item" is outside the visible area
- **THEN** the panel closes, `aria-expanded` is `false`, and focus stays on "Add item" without scrolling it back into view
- **AND** while a create runs the panel does not close (R2-S23)

#### Scenario: web-content-items/R2-S7 On phones the picker is an inline panel
- **GIVEN** the lesson page at 360 CSS px
- **WHEN** the teacher presses "Add item"
- **THEN** the panel is in the page flow directly after the button, one `--space-inline` below it, left-aligned, at most the picker width and the full width of the part on a narrower screen, with no shadow and no flip
- **AND** the content below moves down; focus is on the first entry, and the part, the last element of the outline and the panel clear the fixed tab bar when scrolled to

#### Scenario: web-content-items/R2-S8 Escape closes the picker and returns focus to "Add item"
- **GIVEN** the picker open with focus on its entry, at 80rem and wider and in a second run at 360 CSS px
- **WHEN** the teacher presses Escape
- **THEN** the panel closes, `aria-expanded` is `false`, and focus is on "Add item", in both runs

#### Scenario: web-content-items/R2-S9 Tab out of the picker closes it
- **GIVEN** the picker open with focus on its only entry
- **WHEN** the teacher presses Tab, and in a second run Shift+Tab
- **THEN** the panel closes and focus continues from where the key leads (the next control after the panel, and "Add item" for Shift+Tab), never to `<body>`

#### Scenario: web-content-items/R2-S10 A click outside the picker closes it
- **GIVEN** the picker open
- **WHEN** the teacher presses the pointer on a row outside the panel, and in a second run on blank page space
- **THEN** the panel closes, no request is sent for the entry, and the press is not consumed: the same click selects the row (web-content-items/R1-S15) in the first run
- **AND** focus is where the press put it (on the row, which the page focuses; the page for blank space), and Safari and Firefox on macOS focus no clicked button themselves

#### Scenario: web-content-items/R2-S11 Pressing "Add item" again closes the picker
- **GIVEN** the picker open
- **WHEN** the teacher presses "Add item"
- **THEN** the panel closes, `aria-expanded` is `false` and focus stays on "Add item"

#### Scenario: web-content-items/R2-S12 Only one picker is open at a time
- **GIVEN** the picker of "Vocabulary" open and idle and a second part "Dialogues" with its "Add item"
- **WHEN** the teacher presses "Add item" of "Dialogues"
- **THEN** the first panel closes, only the second is open, and focus is on the second panel's first entry
- **AND** while a create runs the press on another part's "Add item" is ignored (R2-S26)

#### Scenario: web-content-items/R2-S13 Picking Theory sends the placeholder and shows the busy state
- **GIVEN** the picker open in an English UI, the create request held, and in a second run the UI language `ru`
- **WHEN** the teacher activates the entry "Theory"
- **THEN** one `POST` is sent with the body `{"type":"theory","payload":{"text":"Theory text goes here."}}` and no `title` (Russian «Здесь будет текст теории.»)
- **AND** while held the pressed entry reads "Adding…" (Russian «Добавление…») with `aria-busy="true"` and its width kept, every entry is natively disabled, and the panel stays open

#### Scenario: web-content-items/R2-S14 A created item is appended, selected and focused
- **GIVEN** the part "Vocabulary" with two items and the create answering 201 with the new item, at 80rem and wider
- **WHEN** the teacher picks "Theory"
- **THEN** the panel closes, a third row is appended last, the part's count reads "3 items", and the new row is selected with `?item=` set by replacing the history entry
- **AND** the editor pane shows the head "Item 3 of 3 in “Vocabulary”", the empty field "Title (optional)", the placeholder text in the textarea and the footer note "Saved", and focus is on the Title field
- **AND** a hidden status "Item added." (Russian «Элемент добавлен.») is announced, with no visible success banner, and the part is the part of the last action (web-content-structure/R9-S24)

#### Scenario: web-content-items/R2-S15 On phones a created item opens the editor view
- **GIVEN** the picker open at 360 CSS px and the create answering 201
- **WHEN** the teacher picks "Theory"
- **THEN** `?item=` is set by adding a history entry, the editor view replaces the outline, and focus is on the item's Title field in the editor view
- **AND** the browser's Back returns to the outline with focus on the new item's row

#### Scenario: web-content-items/R2-S16 A failed create keeps the picker open with a banner
- **GIVEN** the picker open and the create answering 500, and in a second run a network error (a create answered 404 is R2-S27)
- **WHEN** the teacher activates "Theory"
- **THEN** in every run the panel stays open, a danger banner with `role="alert"` and the text "Something went wrong. Please try again." is shown under the entries, the entries are enabled again, and focus is on the pressed entry
- **AND** no row is added and the count is unchanged

#### Scenario: web-content-items/R2-S17 The item limit is shown as a banner, against the real backend
- **GIVEN** a part that already holds 50 items, created through the backend
- **WHEN** the teacher picks "Theory"
- **THEN** the backend answers 409 `ITEM_LIMIT_REACHED` and the banner in the picker reads "You have reached the item limit for this part." (Russian «Достигнут предел числа элементов в этой части.»), the panel stays open and focus is on the pressed entry
- **AND** in the same state a second press of the entry sends a request again, and the part still shows 50 items

#### Scenario: web-content-items/R2-S18 The session ends during a create
- **GIVEN** a logged-in teacher and the picker open
- **WHEN** the create request is answered with 401
- **THEN** the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-items/R2-S19 The picker in Russian and on a phone fits
- **GIVEN** the UI language `ru` at 360 CSS px, and in a second run at 80rem and wider
- **WHEN** the teacher opens the picker
- **THEN** "Add item" reads «Добавить элемент», the panel is named «Тип элемента», and the entry shows «Теория» and «Текст для чтения учениками.» without clipping or horizontal scroll
- **AND** the banner of R2-S16 and R2-S17 wraps inside the panel

#### Scenario: web-content-items/R2-S20 Keyboard order around the picker
- **GIVEN** the lesson page at 80rem and wider with focus on the last row of a part
- **WHEN** the teacher presses Tab, then Enter, then Tab, and so on
- **THEN** focus goes to "Add item", Enter opens the picker with focus on its entry (the panel follows the button in the DOM), and the next Tab closes the panel and moves on to the next control after the panel: the next part's first row when its head is hidden (web-content-structure/R9-S33), its "Delete" when the head is revealed, and "Add part" after the last part
- **AND** no key handler other than Escape exists on the entries: Enter and Space activate the native button

#### Scenario: web-content-items/R2-S21 A panel that fits neither below nor above is clamped to the top inset
- **GIVEN** the placement function for the popover, given an anchor in the middle of a 200 CSS px high viewport and a panel 150 CSS px high
- **WHEN** it places the panel
- **THEN** the panel is flipped up and its top edge is then held at the viewport inset `--space-inline`, so it is inside the viewport (proven by a unit test of `placePicker`: a browser cannot reach it, the panel being about 65 CSS px)

#### Scenario: web-content-items/R2-S22 The popover follows its button while the page scrolls
- **GIVEN** the popover open at 80rem and wider with "Add item" still in view
- **WHEN** the page scrolls by 40 CSS px, and in a second run the window is resized
- **THEN** the panel stays beside the button as in R2-S2 or R2-S3 (placed again), and it closes only when the button leaves the visible area (R2-S6)

#### Scenario: web-content-items/R2-S23 While a create runs the panel is locked
- **GIVEN** the picker open and the create request held (R2-S13)
- **WHEN** the teacher presses Escape, then presses the pointer on blank page space, then presses "Add item", then presses Tab, and in further runs scrolls the outline until "Add item" is outside the visible area, and resizes the window across 64rem
- **THEN** in every run the panel stays open with `aria-expanded="true"` and no second request is sent; after the crossing it is shown in the placement of the new width (popover or inline panel) and still busy
- **AND** the panel closes only when the create succeeds (R2-S14); a press outside on a row or a button acts only as R2-S26 allows
- **AND** when it fails the panel is still there with the banner of R2-S16 and focus on the pressed entry, not on `<body>` (the focus brings a panel whose button had scrolled out back into view)

#### Scenario: web-content-items/R2-S24 A reopened panel after a failure is clean
- **GIVEN** a failed create (R2-S16) and the panel then closed with Escape
- **WHEN** the teacher presses "Add item" again
- **THEN** the panel opens with no banner and with every entry idle and enabled, and focus on the first entry

#### Scenario: web-content-items/R2-S25 Crossing 64rem with the panel open closes it
- **GIVEN** the popover open and idle at 1100 CSS px, and in a second run the inline panel open and idle at 1000
- **WHEN** the window is resized across 64rem
- **THEN** the panel closes in both runs, `aria-expanded` is `false` and focus is on "Add item"
- **AND** while a create runs it does not close (R2-S23)

#### Scenario: web-content-items/R2-S26 While a create runs, every other request is ignored
- **GIVEN** the parts "Vocabulary" (items A and B, B selected) and "Dialogues", the picker of "Vocabulary" busy with the create held, at 80rem and wider
- **WHEN** the teacher presses "Down", "Up" and "Delete" in the editor head, "Add item" of "Dialogues", "Rename", "Up", "Down" and "Delete" of a part head and "Add part", and then presses a row of "Dialogues"
- **THEN** no request besides the held create is sent and no dialog or second picker opens; the buttons are not disabled, so focus is not lost
- **AND** the row press only selects its item (a selection is not a request)
- **AND** when the create answers 201 the new item is placed last and selected, so the new item wins over the row chosen meanwhile, and no item appears twice; but when the item open in the editor has unsaved changes at the 201 (web-content-items/R8), the new item is placed last and announced as added and is not selected, and the item with unsaved changes stays open with its draft and focus where it was; when it fails the chosen row stays selected and the banner of R2-S16 shows
- **AND** on phones (below 64rem) a row press is ignored while a create runs, so the view stays on the outline and a failure shows its banner and focus there
- **AND** the guard is the one of R3-S10 and R3-S26: it covers every item request of any part and excludes part actions

#### Scenario: web-content-items/R2-S27 A create answered 404 reloads the parts list
- **GIVEN** the parts "Vocabulary", "Words" and "Dialogues" at 80rem and wider, the picker of "Words" open and idle, and "Words" deleted in another tab, so the create answers 404 `NOT_FOUND`; in a second run the whole lesson deleted in another tab, so the parts request after the create answers 404 too
- **WHEN** the teacher picks "Theory"
- **THEN** the parts list is requested again and no longer holds "Words", so "Words" leaves the outline with its rows and its picker, the message "This part no longer exists. The list has been updated." is shown above the list as an alert, and focus is on the head of "Dialogues", the next part (else the previous part's head, else "Add part"), as in web-content-structure/R11-S11
- **AND** in the second run the page shows the lesson not-found state of web-content-structure/R9-S6 with focus on its `h1`
- **AND** in neither run is a banner or a "Try again" left that can never succeed

#### Scenario: web-content-items/R2-S28 A create under the stale-list alert keeps the alert
- **GIVEN** the part "Vocabulary" with the items A, B, C at 80rem and wider, and B moved down with the move answered 200 and the list request after it failing, so the rows still read A, B, C under the alert "The items could not be loaded." with "Try again" (R3-S12) while the backend holds A, C, B
- **WHEN** the teacher picks "Theory" in the picker of "Vocabulary" and the create answers 201 with the item D
- **THEN** the alert and its "Try again" stay above the rows, and the row of D is added last under them, so the rows read A, B, C, D, the count reads "4 items", and D is selected and focused as in R2-S14
- **AND** pressing "Try again" requests the list again and shows the backend's order A, C, B, D, as in R3-S12

#### Scenario: web-content-items/R2-S29 The pick branches on the entry's `initialPayload`
- **GIVEN** the test registry of web-content-items/R15-S1, with "Stub ready" returning a payload and "Stub draft" returning `null`, the picker open at 80rem and wider, and the create held
- **WHEN** the teacher activates "Stub ready", and in a second run "Stub draft"
- **THEN** in the first run one `POST` is sent with the entry's `code` and `initialPayload(lang)` and no `title`, and the busy state of R2-S13 is shown
- **AND** in the second run no request is sent, the entry shows no busy state, and the draft opens as R15-S1 says
- **AND** the page never sends a `null` payload

### Requirement: R7 Item type registry, editor contract and the Theory editor

The client SHALL keep a registry of item types, one entry per type with `code`, names, icon, `initialPayload(lang)` (the payload a new item is created with, or `null` when the type has no valid one; then the entry has `draftPayload(lang)`, sent only by the first Save), `outlineText`, `Editor`, `project`, `View`, an optional `answerBody` and, for answerable types, `AnswerResult`. A payload error shown by fewer controls than keys also shows the footer banner. Theory is the only entry.

#### Scenario: web-content-items/R7-S1 The picker lists the registered types
- **GIVEN** the picker rendered with a test registry of two entries, "Stub A" and "Stub B" in that order, each with an icon, a full name and a description (a component test), and in a second run the application's registry
- **WHEN** the teacher opens the picker, and in the first run picks "Stub B"
- **THEN** the first run shows two entries in the registry's order, each with its icon, its full name and its description, and the pick sends one `POST` whose `type` is the entry's `code` and whose `payload` is the entry's `initialPayload(lang)` called with the content language (R1-S22)
- **AND** in the second run the picker holds the one entry "Theory" of web-content-items/R2-S2

#### Scenario: web-content-items/R7-S2 A row takes its icon, short name and outline text from the entry
- **GIVEN** a part holding an item of the type `stub`, with a test registry entry `stub` whose icon is the Theory type icon, whose short name is "Stub" and whose `outlineText` returns "3 gaps" for the item's payload (a component test), and a theory item whose text is "\n\nFirst line\nSecond line"
- **WHEN** the rows are shown and the untitled `stub` item is chosen
- **THEN** the `stub` row shows the entry's icon, the short name "Stub" and the text "3 gaps", and its accessible name is "Stub, 3 gaps"
- **AND** the theory row shows the Theory icon, "Theory" and "First line" (R1-S3)
- **AND** the editor heading of the `stub` item is the entry's full name, as R1-S20 says for a type name

#### Scenario: web-content-items/R7-S3 A type with no entry keeps the "Other" fallback and is not editable
- **GIVEN** an item of the type `gap-fill`, which has no registry entry, with the payload `{"text": "Fill in"}`, and in a second run a payload with no `text`
- **WHEN** its row is shown and chosen
- **THEN** the row has an empty icon slot and the short name "Other" («Другое»), with the text line "Fill in" in the first run and none in the second, as R1-S4 says
- **AND** the editor pane shows the head alone with the heading "Other item": no Title field, no editor, no footer, no "How students see it" section and no box, and nothing in the pane sends a `PATCH`
- **AND** choosing another item or leaving the page from it never asks "Discard changes?"

#### Scenario: web-content-items/R7-S4 The pane renders the entry's Editor with the contract props
- **GIVEN** a test registry entry `stub` whose `Editor` records its props and offers a button "Change" that calls `onChange({"value": 2})`, and a selected untitled `stub` item with the payload `{"value": 1}` and the version 4, in a course whose target language is `en` (a component test)
- **WHEN** the pane is shown, the teacher presses "Change", and then presses "Save"
- **THEN** the `Editor` first receives `payload` `{"value": 1}`, `errors` `{}`, `lang` `"en"` and an `onBusy` function, and after "Change" it receives `payload` `{"value": 2}`
- **AND** after "Change" the footer note reads "Unsaved changes" and the "How students see it" box shows the entry's `View` over `project({"value": 2})` once the preview delay has passed
- **AND** "Save" sends one `PATCH` with the body `{"version": 4, "title": null, "payload": {"value": 2}}`

#### Scenario: web-content-items/R7-S5 `onBusy` holds Save until the editor is ready
- **GIVEN** the `stub` entry of R7-S4 whose `Editor` also offers the buttons "Start upload", which calls `onBusy(true)`, and "End upload", which calls `onBusy(false)`, and the item with unsaved changes (a component test)
- **WHEN** the teacher presses "Start upload", then "Save", then "End upload", then "Save"
- **THEN** after "Start upload" "Save" is natively disabled with the disabled opacity, the note reads "Wait for the upload to finish" («Дождитесь окончания загрузки»), and the press of "Save" sends nothing
- **AND** after "End upload" "Save" is enabled, the note reads "Unsaved changes", and the second press sends one `PATCH`
- **AND** while the editor is busy its fields stay editable and "Discard" stays enabled, since there are unsaved changes
- **AND** in a second run, after "Start upload" the teacher chooses another item and confirms "Discard changes" (R8-S22), and the stub then calls the `onBusy(true)` and the `onChange({"value": 3})` it kept from before: the busy state ends when the item changes or the `Editor` unmounts, so the other item's "Save" is enabled, its note reads "Saved", and the late calls change nothing; choosing the `stub` item again shows its saved payload `{"value": 1}` with "Save" enabled

#### Scenario: web-content-items/R7-S6 The Editor receives the errors at its payload paths and shows them
- **GIVEN** the `stub` entry, whose `Editor` marks a control invalid for each key it receives, and the `PATCH` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.items.0.text", "code": "REQUIRED"}, {"field": "payload.items.1.text", "code": "TOO_LONG"}]` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** the `Editor` receives `errors` `{"payload.items.0.text": ["REQUIRED"], "payload.items.1.text": ["TOO_LONG"]}`, the backend field path being the key with indexes as numbers, and focus is on the first control in document order that the `Editor` marks invalid (`aria-invalid="true"`)
- **AND** no banner is shown in the footer and the Title field is not marked invalid
- **AND** when the next Save starts the `Editor` receives `errors` `{}` again

#### Scenario: web-content-items/R7-S7 The preview gives the View the projected content and no answer props
- **GIVEN** the `stub` entry whose `project` returns `{"shown": 1}` for the payload `{"value": 1}`, and whose `View` records its props, shows the projected value and offers a button "Pick" that changes the `View`'s own state (a component test)
- **WHEN** the "How students see it" box is shown and the teacher presses "Pick"
- **THEN** the `View` receives `content` `{"shown": 1}` and the content language as `lang`, and no `onAnswer`, `answer` or `disabled` prop
- **AND** the press changes only the `View`'s own state: no request is sent, no result or mark is shown, and the draft and the footer note do not change

#### Scenario: web-content-items/R7-S8 The entry type accepts every part of the contract
- **GIVEN** the registry entry type, checked by a type test (`expectTypeOf` and `@ts-expect-error` in Vitest)
- **WHEN** test entries are type-checked
- **THEN** an entry whose `initialPayload` returns a payload, an entry whose `initialPayload` may return `null` and that has a `draftPayload`, an entry with an `answerBody` and an `AnswerResult`, and the Theory entry are accepted
- **AND** an entry whose `initialPayload` may return `null` and that has no `draftPayload` is rejected
- **AND** the `View` props take `content` and `lang` and the optional `answer`, `onAnswer` and `disabled`; the `Editor` props are `payload`, `onChange`, `errors`, `lang` and `onBusy`; the `AnswerResult` props are `content`, `answer`, `marks`, `acceptedAnswers` and `lang`

#### Scenario: web-content-items/R7-S9 The Theory entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the Theory entry is read and its functions are called
- **THEN** its `code` is `theory`, its names are the keys `items.types.theory.short`, `items.types.theory.full` and `items.types.theory.description` ("Theory", "Theory", "Text for students to read."; «Теория», «Теория», «Текст для чтения учениками.»), and its icon is the Theory type icon
- **AND** `initialPayload("ru")` and `initialPayload("en")` both return `{"text": "Theory text goes here."}` in the first run and `{"text": "Здесь будет текст теории."}` in the second: the starting text is in the UI language whatever `lang` is (R2-S13)
- **AND** `outlineText({"text": "\n\nFirst line\nSecond line"})` returns "First line", and `project({"text": "a"})` returns `{"text": "a"}`, the student content of a theory item being its payload unchanged
- **AND** it has no `draftPayload`, no `answerBody` and no `AnswerResult`

#### Scenario: web-content-items/R7-S10 The Theory editor is a plain textarea of the Markdown text
- **GIVEN** a selected theory item with the text "Hello" at 80rem and wider, and in a second run at 360 CSS px, UI language `en`, and in a third run `ru`
- **WHEN** the editor is shown and the teacher types " world" at the end of the text, presses Enter, and pastes a text of 300 characters
- **THEN** the editor is a native `textarea` labelled "Text" («Текст») that held "Hello", with 12 visible rows, resizable vertically only, in the body font and size, with no `maxlength`
- **AND** the typed and pasted characters and the line break are in the textarea and in the draft, nothing is cut, and the note reads "Unsaved changes"
- **AND** the page adds no key handler to the textarea: Tab moves focus on to the next control

#### Scenario: web-content-items/R7-S11 Errors at the theory text are shown at the textarea per code
- **GIVEN** the `PATCH` of a theory item answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.text", "code": "REQUIRED"}]` after the teacher emptied the textarea; in a second run `TOO_LONG` after a text of 20001 characters; in a third run `INVALID_TYPE`; in a fourth and a fifth run the first two again with the UI language `ru`
- **WHEN** the teacher presses "Save"
- **THEN** the textarea is marked invalid as web-client R30 says (`aria-invalid="true"`, the danger border that moves no text, described by the message under it with the alert icon and no `role="alert"`), the message reading "Enter the text." in the first run, "The text is too long: at most 20,000 characters." in the second, "This value is not valid. Please check it." in the third, «Введите текст.» in the fourth and «Текст слишком длинный: не больше 20 000 символов.» in the fifth (both spaces of the Russian number and unit are U+00A0)
- **AND** focus is on the textarea, the typed text stays, no banner is shown and the note reads "Unsaved changes"
- **AND** the client sent the empty text and the 20001-character text as typed: it checks neither blankness nor length itself, so a text of only U+00A0 characters, which the backend accepts, is saved

#### Scenario: web-content-items/R7-S12 The Title field
- **GIVEN** a selected theory item titled "Greetings", in a second run an untitled one, UI language `en`, and in a third run `ru`
- **WHEN** the editor is shown and the teacher types "!" at the end of the title
- **THEN** above the type's editor a single-line text field labelled "Title (optional)" («Название (необязательно)») held "Greetings" in the first run and was empty in the second, with no `maxlength` and no placeholder standing in for the label
- **AND** after the typing the note reads "Unsaved changes", and the head's heading keeps the saved title (or the type's full name) until a Save succeeds (R8-S5)
- **AND** Enter in the Title field submits the editor form: it saves as a press of "Save" does (one `PATCH`, R8-S3), and while "Save" is disabled (a Save in flight, R8-S3, or an `Editor` busy, R7-S5) it sends nothing

#### Scenario: web-content-items/R7-S13 A payload error the Editor does not show falls back to the footer banner
- **GIVEN** the `stub` entry of R7-S6, whose `Editor` renders a control only for `payload.items.0.text`, with unsaved changes and the focus on "Save", and the `PATCH` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.items.5.text", "code": "REQUIRED"}]` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** the `Editor` receives `errors` `{"payload.items.5.text": ["REQUIRED"]}`, and since after that render no control inside the `Editor`'s own region (the Title field and the footer are outside it) is marked invalid (`aria-invalid="true"`), the footer banner of R8-S14 reads "Some of the entered values are not valid." with `role="alert"`
- **AND** focus is on "Save", not on `<body>`, the typed payload stays and the note reads "Unsaved changes"

#### Scenario: web-content-items/R7-S14 A payload error shown by some controls and not by others adds the footer banner
- **GIVEN** the `stub` entry of R7-S6, whose `Editor` renders controls for `payload.items.0.text` and `payload.items.1.text` only, a selected `stub` item with unsaved changes and focus on "Save", and the `PATCH` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.items.0.text", "code": "REQUIRED"}, {"field": "payload.items.5.text", "code": "REQUIRED"}]`; in a second run the same errors for the first Save of a draft; in a third run the errors `[{"field": "payload.items.0.text", "code": "REQUIRED"}, {"field": "payload.items.1.text", "code": "TOO_LONG"}]`; in a fourth run a draft's first Save answered 400 with `[{"field": "title", "code": "TOO_LONG"}, {"field": "payload.items.5.text", "code": "REQUIRED"}]` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** in the first and second runs the `Editor` receives both keys, one control inside the `Editor`'s own region is marked invalid (`aria-invalid="true"`) with its message, and the footer banner of R8-S14 "Some of the entered values are not valid." with `role="alert"` is added to that mark, since fewer controls of that region are marked than payload keys were given (the Title field is not counted and its error is not a payload key)
- **AND** focus is on the first marked control, not on the banner, the typed values stay and the note is unchanged
- **AND** in the third run both controls are marked and no banner is shown, as R7-S6 says: the banner is added only in the mixed case, and the marks of the normal case are the ones web-client/R17 describes for the forms it names, which this scenario does not change
- **AND** in the fourth run the Title field is marked and shows its message, the `Editor` marks no control for `payload.items.5.text`, so the count over the `Editor`'s region (0 marked against 1 key) gives the banner: a marked Title field does not hide the unshown payload error
- **AND** the rule is that of the page: it holds for a saved item's `PATCH`, for the first Save of a draft (R16) and for any `Editor`, and the count compares the controls of the `Editor`'s region with the payload keys; one control that shows two keys also gives the banner, true but redundant, while an `Editor` that marks two elements for one key (a control and its container) reaches or passes the key count and hides a missing one, a known limit that D14 accepts

### Requirement: R8 Saving an item, leaving with unsaved changes and the student preview

A registered type's editor SHALL keep changes only on Save: a footer with Save, Discard and a status note; Save of a saved item sends one `PATCH`; a draft's footer is R15 and R16. A failure keeps the typed title and text unless the session ended or the lesson is gone. Leaving unsaved changes in ways the page controls SHALL ask "Discard changes?" first unless the action confirms itself or the item is gone. A "How students see it" box SHALL show the type's `View` over `project(draft)`.

#### Scenario: web-content-items/R8-S1 The footer of an editor with no unsaved changes
- **GIVEN** a selected theory item with no unsaved changes at 80rem and wider, UI language `en`, and in a second run `ru`
- **WHEN** the editor is shown
- **THEN** after the type's editor a footer holds the primary button "Save" («Сохранить»), the secondary button "Discard" («Сбросить»), natively disabled, and the muted note "Saved" («Сохранено») with the `check` icon
- **AND** the note is not a live region and has no `role`
- **AND** the tab order in the pane after the head's buttons is the Title field, the textarea, "Save" (the disabled "Discard" is skipped), then the links and scroll regions inside the "How students see it" box
- **AND** this is the footer of a saved item: the footer of a draft keeps "Discard" enabled and the note "Not saved yet" (web-content-items/R15-S2, R17-S1)

#### Scenario: web-content-items/R8-S2 Typing makes the changes unsaved and the head keeps the saved state
- **GIVEN** a theory item saved with the title "Greetings" and the text "Hello", with no unsaved changes
- **WHEN** the teacher types "!" at the end of the text, in a second run changes the title to "Hi", and in a third run types "!" and deletes it again
- **THEN** in the first two runs the note reads "Unsaved changes" («Есть несохранённые изменения») with no icon, and "Discard" is enabled
- **AND** in the third run the note reads "Saved" again and "Discard" is disabled, since the title and the text equal the saved ones (an empty Title field equals a saved title that is null)
- **AND** in every run the head's heading reads "Greetings" and the item's row shows "Hello": the head and the row show the saved state, not the typed one

#### Scenario: web-content-items/R8-S3 Save sends one PATCH and shows its busy state
- **GIVEN** a theory item with the version 3, its title "Greetings" changed to "Hi" and its text "Hello" changed to "Hello!", and the `PATCH` held; in a second run the Title field emptied; in a third run the UI language `ru`, a course whose target language is `ru`, the title changed to «Немного теории» and the text to «Падежи: **ёж** и $x^2$»
- **WHEN** the teacher presses "Save", and presses it again while the request is held
- **THEN** exactly one `PATCH /api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items/{itemId}` is sent, with the body `{"version": 3, "title": "Hi", "payload": {"text": "Hello!"}}`, in the second run `"title": null`, and in the third run exactly `{"version": 3, "title": "Немного теории", "payload": {"text": "Падежи: **ёж** и $x^2$"}}`, every letter as typed (ё kept, nothing escaped or transliterated)
- **AND** while it is held "Save" reads "Saving…" («Сохранение…») with `aria-busy="true"`, is natively disabled and keeps its width, the note keeps its text "Unsaved changes" («Есть несохранённые изменения») with no second "Saving…", "Discard" is natively disabled, and no status is announced
- **AND** the Title field and the textarea stay editable while it is held

#### Scenario: web-content-items/R8-S4 Save with no unsaved changes still sends
- **GIVEN** a theory item with the version 3, no title, the text "Hello" and no unsaved changes
- **WHEN** the teacher presses "Save" and the `PATCH` answers 200 with the version 4
- **THEN** one `PATCH` with `{"version": 3, "title": null, "payload": {"text": "Hello"}}` was sent, the note reads "Saved", and the next Save sends `"version": 4`

#### Scenario: web-content-items/R8-S5 A successful Save
- **GIVEN** the Save of R8-S3 pressed with focus on "Save" and answered 200 with the item whose title is "Hi", text "Hello!" and version 4; in a second run the title typed as "  Hi  " and answered as "Hi"; in a third run the teacher moves focus to the textarea while the request is held; in a fourth run the third run of R8-S3 (UI language `ru`, course language `ru`) answered 200 with the title «Немного теории», the text «Падежи: **ёж** и $x^2$» and the version 4
- **WHEN** the answer arrives
- **THEN** the note reads "Saved" with the `check` icon, "Discard" is disabled, and "Save" reads "Save" and is enabled, with focus on it in the first two runs and in the fourth, and in the textarea in the third
- **AND** the hidden status "Changes saved." («Изменения сохранены.») is announced through the page's status region, with no visible success banner
- **AND** the head's heading reads "Hi", the item's row shows "Hello!", the next Save sends `"version": 4`, and in the second run the Title field shows "Hi" as answered
- **AND** in the fourth run the heading reads «Немного теории», the Title field and the textarea hold «Немного теории» and «Падежи: **ёж** и $x^2$» exactly, the row shows «Падежи: **ёж** и $x^2$» as written (no Markdown, R1-S3), and after the preview delay the box (`lang="ru"`) shows «Падежи: ёж и» with «ёж» in bold followed by the drawn formula

#### Scenario: web-content-items/R8-S6 Typing while a Save runs keeps the new text unsaved
- **GIVEN** a theory item with the version 3 whose text "Hello" was changed to "Hello!", the `PATCH` held, and the teacher typing "?" at the end of the text while it is held
- **WHEN** the `PATCH` answers 200 with the version 4 and the text "Hello!"
- **THEN** the textarea holds "Hello!?", the note reads "Unsaved changes", and the head and the row show the saved "Hello!"
- **AND** "Discard" was natively disabled while the `PATCH` was held, the typing included, and is enabled once the answer arrives
- **AND** the next Save sends `{"version": 4, "title": null, "payload": {"text": "Hello!?"}}`

#### Scenario: web-content-items/R8-S7 Save and the other item requests exclude each other
- **GIVEN** B of the items A, B and C of "Vocabulary" selected at 80rem and wider with unsaved changes; in a first run the `PATCH` of B held; in a second run a move of B held
- **WHEN** in the first run the teacher presses "Up", "Down" and "Delete" in the editor head and "Add item" of any part, and in the second run presses "Save"
- **THEN** in the first run no request besides the held `PATCH` is sent and no dialog or picker opens; in the second run no `PATCH` is sent and the draft stays
- **AND** the head's buttons are not disabled by the guard, so focus is not lost, as R3-S26 says

#### Scenario: web-content-items/R8-S8 Moves and list reloads keep the draft
- **GIVEN** B of the items A, B and C of "Vocabulary" with the version 3, the title "Greetings" and the unsaved text "Hello!"; in a second run the list request after a move failed, so the alert of R3-S12 with "Try again" is shown; in a third run B then saved in another tab with the title "Welcome" and the text "Hello there", so it holds the version 4; in a fourth run B with no unsaved changes, focus in the textarea, and B saved in another tab as in the third run
- **WHEN** the teacher presses "Down" and the move and the list request after it answer, B keeping its version; in the second run presses "Try again" and the list answers
- **THEN** in the first three runs the textarea still holds "Hello!", the note reads "Unsaved changes", no "Discard changes?" dialog opened, and after the move the head reads "Item 3 of 3 in “Vocabulary”"
- **AND** in the first two runs the next Save sends `"version": 3` and succeeds
- **AND** in the third run the head's heading reads "Welcome" and B's row shows "Hello there", the saved state (R8-S2), while the editor keeps "Hello!"; the next Save still sends `"version": 3`, the version the typed text was based on, so the other tab's change is not replaced unseen: it answers 409 and the conflict of R8-S15 follows
- **AND** in the fourth run the editor follows the listed item: the Title field holds "Welcome", the textarea "Hello there", the note reads "Saved", focus stays in the textarea, and the next Save sends `"version": 4`

#### Scenario: web-content-items/R8-S9 Delete with unsaved changes opens only its own dialog
- **GIVEN** B of the items A, B and C with unsaved changes
- **WHEN** the teacher presses "Delete", activates "Keep item", presses "Delete" again and confirms "Delete item"
- **THEN** each press of "Delete" opens the delete dialog of R3-S14 and no "Discard changes?" dialog, and "Keep item" closes it with the draft kept
- **AND** the confirmed delete removes the item as R3-S17 says, the unsaved changes going with it with no further question

#### Scenario: web-content-items/R8-S10 Discard asks before it drops the changes
- **GIVEN** a theory item saved with the title "Greetings" and the text "Hello", its title changed to "Hi" and its text to "Hello!", UI language `en`, in a second run `ru`, and in a third run at 360 CSS px
- **WHEN** the teacher presses "Discard"
- **THEN** a modal dialog "Discard changes?" («Сбросить изменения?») opens with the text "The unsaved changes to this item will be lost." («Несохранённые изменения этого элемента будут потеряны.») and the buttons "Keep editing" («Продолжить редактирование») first and the danger "Discard changes" («Сбросить изменения») second, stacked on phones
- **AND** focus is on "Keep editing" and no request is sent

#### Scenario: web-content-items/R8-S11 "Keep editing" and Escape keep the changes
- **GIVEN** the dialog of R8-S10 opened by "Discard"
- **WHEN** the teacher activates "Keep editing", and in a second run presses Escape
- **THEN** the dialog closes, the Title field holds "Hi" and the textarea "Hello!", the note reads "Unsaved changes", and focus is on "Discard"
- **AND** in a third run the window crosses 64rem while the dialog is open (1100 to 1000 CSS px), so the control that opened it has left the page: "Keep editing" and Escape put focus on the Title field, else on the editor's heading, never on `<body>`; the same fallback holds for every opener of the dialog (R8-S17, R8-S22 to R8-S26, R8-S37)

#### Scenario: web-content-items/R8-S12 "Discard changes" returns to the saved version
- **GIVEN** the dialog of R8-S10 opened by "Discard"
- **WHEN** the teacher activates "Discard changes"
- **THEN** the dialog closes, the Title field holds "Greetings" and the textarea "Hello", the preview shows "Hello", the note reads "Saved", "Discard" is disabled, and focus is on the Title field
- **AND** no request is sent and the next Save sends the same version as before

#### Scenario: web-content-items/R8-S13 Errors at the title are shown at the Title field per code
- **GIVEN** the `PATCH` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "title", "code": "TOO_LONG"}]` after a title of 201 characters; in a second run `INVALID_FORMAT` after the title "!!!"; in a third run `INVALID_TYPE`; in a fourth and a fifth run the first two again with the UI language `ru`
- **WHEN** the teacher presses "Save"
- **THEN** the Title field is marked invalid as web-client R30 says, the message reading "The title is too long: at most 200 characters." in the first run, "Use at least one letter or digit in the title." in the second, "This value is not valid. Please check it." in the third, «Название слишком длинное: не больше 200 символов.» in the fourth (the space between the number and the word is U+00A0) and «Добавьте в название хотя бы одну букву или цифру.» in the fifth
- **AND** focus is on the Title field, the typed title and text stay, no banner is shown, and the textarea is not marked invalid
- **AND** the client sent the 201-character title as typed: it checks no title length itself

#### Scenario: web-content-items/R8-S14 A failure that names no shown field is a banner in the footer
- **GIVEN** a theory item with unsaved changes and the `PATCH` answered 500; in a second run a network error; in a third run 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload", "code": "INVALID_FORMAT"}]`; in a fourth run `[{"field": "version", "code": "REQUIRED"}]`; in a fifth run 400 `MALFORMED_REQUEST` with no `errors`
- **WHEN** the teacher presses "Save"
- **THEN** a danger banner with `role="alert"` is shown at the top of the footer region, above the note and the buttons (below 64rem in the page flow directly above the sticky footer and scrolled into view, R8-S32), reading "Something went wrong. Please try again." in the first two runs, "Some of the entered values are not valid." in the third and the fourth, and "The request could not be understood." in the fifth
- **AND** the typed title and text stay, no field is marked invalid, the note reads "Unsaved changes", and "Save" is enabled with its idle label and focus on it
- **AND** the next press of "Save" removes the banner as the request starts and sends the request again

#### Scenario: web-content-items/R8-S15 A version conflict keeps the typed text and says what happened
- **GIVEN** the item B of "Vocabulary" opened at the version 3, its title "Greetings" changed to "Hi" and its text "Hello" changed to "Hello!", and B then saved in another tab with the title "Welcome" and the text "Hello there", so it holds the version 4
- **WHEN** the teacher presses "Save", the `PATCH` answers 409 `VERSION_CONFLICT`, and the list request of "Vocabulary" sent after it answers
- **THEN** one `GET .../parts/{partId}/items` is sent after the 409, and a danger banner with `role="alert"`, placed as R8-S14 says, reads "This item was changed after you opened it, for example in another tab or on another device. Save again to replace that change with your text, or load the saved version." («Этот элемент изменили после того, как вы его открыли, например в другой вкладке или на другом устройстве. Сохраните ещё раз, чтобы заменить те изменения вашим текстом, или загрузите сохранённую версию.»), followed by the secondary buttons "Save again" («Сохранить ещё раз») and "Load saved version" («Загрузить сохранённую версию»)
- **AND** the Title field still holds "Hi" and the textarea "Hello!", the note reads "Unsaved changes", and focus is on "Save"
- **AND** once the list has answered, the head's heading reads "Welcome" and B's row shows "Hello there", the saved state, while the editor keeps the typed title and text
- **AND** while the list request runs, "Save", "Save again" and "Load saved version" send nothing (the item request guard of R3-S26)

#### Scenario: web-content-items/R8-S16 "Save again" replaces the other change
- **GIVEN** the conflict of R8-S15 after the list answered with B at the version 4
- **WHEN** the teacher presses "Save again", and in a second run the footer's "Save"
- **THEN** in both runs one `PATCH` is sent with `{"version": 4, "title": "Hi", "payload": {"text": "Hello!"}}`, and on its 200 with the version 5 the banner is gone, the note reads "Saved", the head reads "Hi", the row shows "Hello!", "Changes saved." is announced and focus is on "Save"
- **AND** the change made in the other tab is replaced: a later list request holds B with the title "Hi", the text "Hello!" and the version 5
- **AND** when that `PATCH` answers 409 again (a third change meanwhile), the banner of R8-S15 is shown again and the list is requested again
- **AND** while that `PATCH` runs the banner is gone (it clears as a Save starts, R8-S14), the footer's "Save" reads "Saving…" with `aria-busy="true"`, and after any answer focus is on "Save" (after a 404 on "Close item", R8-S19), never on `<body>`, although the pressed "Save again" has left the page

#### Scenario: web-content-items/R8-S17 "Load saved version" asks first and then shows the stored version
- **GIVEN** the conflict of R8-S15 after the list answered with B at the version 4
- **WHEN** the teacher presses "Load saved version", activates "Keep editing", presses "Load saved version" again and activates "Discard changes"
- **THEN** the first press opens the "Discard changes?" dialog of R8-S10 and sends nothing, and "Keep editing" closes it with the banner and the typed title and text kept and focus on "Load saved version"
- **AND** "Discard changes" shows the stored title "Welcome" and text "Hello there" in the editor and the preview, the banner is gone, the note reads "Saved", focus is on the Title field, and the next Save sends `"version": 4`

#### Scenario: web-content-items/R8-S18 The list request after a conflict fails or no longer holds the item
- **GIVEN** the conflict of R8-S15 with the list request after the 409 answered 500; in a second run the list answering without B, B having been deleted in another tab
- **WHEN** the answer arrives, and in the first run the teacher then presses "Try again" and the list answers with B at the version 4
- **THEN** in the first run the banner keeps its text, adds "The saved version could not be loaded." («Не удалось загрузить сохранённую версию.») and shows the secondary button "Try again" («Повторить попытку») in place of "Save again" and "Load saved version", and the typed title and text stay
- **AND** after "Try again" answers, the banner is that of R8-S15 with "Save again" and "Load saved version", and focus, which was on "Try again", is on "Save again"
- **AND** in the second run the editor shows the state of R8-S19: the item no longer exists

#### Scenario: web-content-items/R8-S19 Saving an item that was deleted in another tab
- **GIVEN** the item B of "Vocabulary" with unsaved changes at 80rem and wider, B deleted in another tab, so the `PATCH` answers 404 `NOT_FOUND`
- **WHEN** the teacher presses "Save"
- **THEN** a danger banner with `role="alert"`, placed as R8-S14 says, reads "This item no longer exists, so the changes cannot be saved. Copy the text if you need it." («Этого элемента больше нет, поэтому изменения нельзя сохранить. Скопируйте текст, если он вам нужен.»), followed by the secondary button "Close item" («Закрыть элемент»), and "Save" and "Discard" are no longer shown
- **AND** the Title field and the textarea keep the typed title and text, which can be selected and copied, the row of B stays until the item is closed, and focus is on "Close item"
- **AND** the Title field and the textarea stay editable (the `Editor` contract has no read-only state), the note reads "Unsaved changes", and choosing another item, a guarded link or the phone back control from this state asks "Discard changes?" as R8-S22 to R8-S26 say, while "Close item" does not (R8-S20)
- **AND** while this state is shown, Enter in the Title field sends nothing: no `PATCH` is sent, the banner stays and focus stays in the Title field

#### Scenario: web-content-items/R8-S20 "Close item" leaves through the gone path
- **GIVEN** the banner of R8-S19 at 80rem and wider; in a second run at 360 CSS px in the editor view; in a third run with "Vocabulary" itself deleted in another tab
- **WHEN** the teacher presses "Close item"
- **THEN** no "Discard changes?" dialog opens, and the item leaves as web-content-items/R3-S13 says: the alert "This item no longer exists. The list has been updated." above the rows, the row removed, the selection and `?item` cleared, the list requested again, and focus on the next row, else the previous row, else that part's "Add item"
- **AND** in the second run the outline is shown as R3-S23 says, and in the third run the part leaves the outline as R3-S28 says
- **AND** when the state of R8-S19 was entered by one of the page's own gone paths with unsaved changes (the clauses of web-content-items/R1-S39, R3-S13, R3-S23 and R3-S28), where the alert, the row or part removal and the list request have already happened, "Close item" shows no second alert, removes nothing and sends no request: it only clears the selection and `?item` and places focus as that scenario says

#### Scenario: web-content-items/R8-S21 The session ends during a Save
- **GIVEN** a logged-in teacher with unsaved changes in an item
- **WHEN** the `PATCH`, and in a second run the list request after a 409, is answered with 401
- **THEN** in both runs the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-items/R8-S22 Choosing another item with unsaved changes asks first
- **GIVEN** at 80rem and wider the rows A, B and C of "Vocabulary" and B open with unsaved changes; in a second run B open with none
- **WHEN** the teacher presses the row of C, activates "Keep editing", presses the row of C again and activates "Discard changes"; in a further run presses the row of B itself
- **THEN** the first press opens the "Discard changes?" dialog of R8-S10 with `?item` still naming B, and "Keep editing" closes it with B open, its draft kept and focus on the row of C
- **AND** after "Discard changes" C is selected as R1-S15 says, with `?item` naming C and focus on the row of C, and choosing B again shows its saved title and text
- **AND** in the second run the press selects C at once with no dialog, and a press on the row of the open item B opens no dialog and keeps the draft

#### Scenario: web-content-items/R8-S23 "Add item" with unsaved changes asks before the picker opens
- **GIVEN** at 80rem and wider B of "Vocabulary" open with unsaved changes and no picker open; in a second run the create answering 500; in a third run the "Add item" of the part "Dialogues" pressed
- **WHEN** the teacher presses "Add item", activates "Keep editing", presses the same "Add item" again, activates "Discard changes" and then picks "Theory"
- **THEN** the first press opens the "Discard changes?" dialog of R8-S10 and no picker: "Add item" keeps `aria-expanded="false"` and nothing is sent, so no dialog ever sits over an open picker; "Keep editing" closes the dialog with B's draft kept and focus on that "Add item"
- **AND** "Discard changes" drops B's unsaved changes (B shows its saved title and text, the note reads "Saved") and the picker opens as R2-S2 says with focus on its entry, and its close rules are those of R2-S8 to R2-S11; picking "Theory" sends the `POST` of R2-S13, and on its 201 the new item is appended, selected and its Title field focused as R2-S14 says
- **AND** in the second run the banner of R2-S16 is shown in the panel with focus on "Theory", and B stays selected with its saved title and text
- **AND** a press of "Add item" while B has no unsaved changes opens the picker at once, as R2 says

#### Scenario: web-content-items/R8-S24 A tree link to another lesson asks first
- **GIVEN** B open with unsaved changes at 80rem and wider with the tree shown, and in a second run at 1024 CSS px with the tree in its drawer
- **WHEN** the teacher activates the tree link of another lesson, and in a third run the link of a part of another lesson; then "Keep editing"; then the same link again and "Discard changes"
- **THEN** each activation opens the "Discard changes?" dialog and the address does not change, and "Keep editing" closes it with B's draft kept and focus on the pressed link
- **AND** after "Discard changes" the other lesson opens as web-content-structure says today (its address and its focus), and the unsaved changes are gone
- **AND** the tree link of a part of the same lesson only brings that part's head into view, as today: no dialog, and B stays open with its draft
- **AND** a Cmd-click, Ctrl-click or middle click on the link of another lesson opens it in a new browser tab as today: no dialog opens, the link's default action is not prevented, and B stays open with its draft

#### Scenario: web-content-items/R8-S25 Rail links and the profile menu's "Profile" ask first
- **GIVEN** B open with unsaved changes at 80rem and wider, and in a second run at 360 CSS px with the tab bar
- **WHEN** the teacher activates a rail link to another page (the courses link), and in a third run the item "Profile" of the profile menu; then "Keep editing"; then the same link again and "Discard changes"
- **THEN** each activation opens the "Discard changes?" dialog and the address does not change, and "Keep editing" closes it with the draft kept and focus on the pressed rail link, or on the profile menu button when the menu item was chosen (the menu has closed)
- **AND** after "Discard changes" the link's page opens with focus where that page puts it today
- **AND** a language choice in the profile menu changes the UI language with no dialog and keeps the draft
- **AND** a Cmd-click, Ctrl-click or middle click on a rail link or on "Profile" opens the page in a new browser tab as today: no dialog opens, the link's default action is not prevented, and the draft stays
- **AND** when the window crosses 64rem while the dialog is open, so the rail and the tab bar swap and the pressed link has left the page, "Keep editing" and Escape put focus on the Title field, else the editor's heading (R8-S11)
- **AND** "Log out" in the profile menu asks as R8-S37 says

#### Scenario: web-content-items/R8-S26 The phone back control asks first
- **GIVEN** at 360 CSS px the editor view of B, opened by a tap from the outline, with unsaved changes
- **WHEN** the teacher presses the title bar's back button, activates "Keep editing", presses the back button again and activates "Discard changes"
- **THEN** the first press opens the "Discard changes?" dialog and the editor view stays, and "Keep editing" closes it with the draft kept and focus on the back button
- **AND** after "Discard changes" the outline is shown as R1-S25 says, with focus on the row of B

#### Scenario: web-content-items/R8-S27 Closing or reloading the tab with unsaved changes
- **GIVEN** B open with unsaved changes after the teacher typed in it; in a second run B with none; in a third run B after a successful Save
- **WHEN** the browser tab is closed or reloaded
- **THEN** in the first run the page cancels the `beforeunload` event, so the browser shows its own leave prompt and the page shows no dialog of its own
- **AND** in the second and third runs nothing is asked and the tab closes or reloads at once

#### Scenario: web-content-items/R8-S28 Browser Back and Forward are not asked
- **GIVEN** at 80rem and wider B open with unsaved changes, chosen by a row press after the teacher came from the course page (the entry was replaced); in a second run at 360 CSS px the editor view of B opened by a tap, with unsaved changes
- **WHEN** the teacher uses the browser's Back (on phones the same as the system back), and in the second run then the browser's Forward
- **THEN** no "Discard changes?" dialog opens and the unsaved title and text are lost without a question: in the first run the browser leaves the lesson page for the course page; in the second run the outline is shown as R1-S25 says, and Forward reopens B with its saved title and text and the note "Saved"
- **AND** no item is ever shown with the unsaved title or text of another item (follow-up issue #666 adds a question for these ways)

#### Scenario: web-content-items/R8-S29 The "How students see it" box
- **GIVEN** a selected theory item whose text holds a heading, a list and `$x^2$`, at 80rem and wider
- **WHEN** the editor is shown
- **THEN** the heading "How students see it" («Как это увидят ученики», an `h3`) is followed by a box with the sunken surface that shows the text through the Theory `View` (the shared content renderer of R4 and R5) in the reading size, with its headings from level 4 and the formula drawn
- **AND** the box is not a live region, holds no field, and sends no request

#### Scenario: web-content-items/R8-S30 The preview follows the typing after a short pause
- **GIVEN** the item of R8-S29 with the text "Hello" and focus in the textarea
- **WHEN** the teacher types " **bold**" with one key every 50 ms and then stops; in a second run types ` $\frac{1$`; in a third run empties the textarea
- **THEN** the box still shows "Hello" while the keys come, and about 300 ms after the last key it shows "Hello bold" with "bold" in bold, while focus stays in the textarea
- **AND** in the second run, after the pause, the unfinished formula is shown as web-content-items/R5-S9 shows a formula that cannot be drawn, and the page, the textarea and the footer keep working
- **AND** in the third run the box shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.»)

#### Scenario: web-content-items/R8-S31 Long input stays inside the editor and the preview
- **GIVEN** a theory text of 20000 characters holding a 300-letter word with no break and a code line of 400 characters, and a title of 200 letters with no space, at 360 CSS px and at 1280 CSS px
- **WHEN** the text and the title are pasted and the preview has updated
- **THEN** at both widths the page has no horizontal scroll: the Title field scrolls its own line, the textarea wraps the long word and scrolls its own content, and the preview box wraps the word and scrolls the code line inside itself as web-content-items/R6 says
- **AND** the footer stays in view (R8-S32) and "Save" can be reached and pressed

#### Scenario: web-content-items/R8-S32 The footer stays in view
- **GIVEN** a selected theory item whose textarea is taller than the visible part of the editor, at 1280x800, and in a second run at 360x800 with the tab bar
- **WHEN** the teacher scrolls the editor (the page on phones) through the form, and moves focus into the Title field and the textarea
- **THEN** at 1280 the footer stays at the bottom of the pane's visible area with a divider on its top edge while the form passes under it, takes its place in the flow at the form's end, and never covers the "How students see it" box
- **AND** at 360 the footer stays directly above the tab bar, with its note on its own line above "Save" and "Discard", which share the width
- **AND** a focused field is never entirely hidden behind the footer or the tab bar
- **AND** in a third run at 360x640 with the UI language `ru` the Save answers 409 (R8-S15), and in a fourth run 404 (R8-S19): the banner is not inside the sticky footer but in the page flow directly above it, after the type's editor, and it is scrolled into view when it appears; the sticky footer keeps its two lines (the note and the buttons), so it never grows with the banner, and the textarea can be scrolled to, focused and copied from
- **AND** from 64rem every footer banner sits at the top of the footer region, above the note and the buttons (R8-S14)

#### Scenario: web-content-items/R8-S33 On phones the type's name stands above the preview
- **GIVEN** at 360 CSS px the editor view of a theory item, UI language `en`, and in a second run `ru`
- **WHEN** the editor view is shown
- **THEN** below the head it shows, in one column, the Title field, the textarea, the footer, the muted small line "Theory" («Теория», the entry's full name), then the heading "How students see it" («Как это увидят ученики») and the box
- **AND** from 64rem there is no type-name line
- **AND** in the second run every text of the editor, the footer, the dialog and the banners is Russian and the page has no horizontal scroll

#### Scenario: web-content-items/R8-S34 The new strings exist in both languages and the limit message stays
- **GIVEN** `en.json` and `ru.json`, read by a bundle test
- **WHEN** the keys of the editor, the footer, the dialog, the banners and the field messages of design.md "Copy" are read
- **THEN** each exists in both bundles with a non-empty text, the busy label "Saving…" («Сохранение…») ends with the single character "…" and differs between the languages, and every Russian number and unit is joined by U+00A0
- **AND** `errors.ITEM_LIMIT_REACHED` keeps its text "You have reached the item limit for this part." («Достигнут предел числа элементов в этой части.») and its banner in the picker (R2-S17); no other message for it is added

#### Scenario: web-content-items/R8-S35 Leaving while a Save runs asks, and a late answer only updates the row
- **GIVEN** at 80rem and wider the items A, B and C of "Vocabulary", B open with the version 3 and its text "Hello" changed to "Hello!", "Save" pressed and the `PATCH` held; in a second run at 360 CSS px the editor view of B, opened by a tap, with the same Save held
- **WHEN** the teacher presses the row of C (in the second run the title bar's back button) and activates "Discard changes", and the `PATCH` then answers 200 with the version 4 and the text "Hello!"; in further runs it answers 409 `VERSION_CONFLICT`, 500, 400 `VALIDATION_FAILED` at `payload.text`, or 404 `NOT_FOUND`
- **THEN** the press opens the "Discard changes?" dialog of R8-S10, since the changes count as unsaved until the Save answers 200, and "Discard changes" leaves as R8-S22 (C selected, focus on the row of C) or R8-S26 (the outline, focus on the row of B) says
- **AND** on the 200 only B's row changes: it shows "Hello!", and choosing B again shows the title and text of the answer with the note "Saved" and a next Save sending `"version": 4`; nothing is announced, no banner is shown and focus stays where the leave put it
- **AND** in the further runs the answer is dropped: no banner, no field error, no list request and no focus change, and the open item or the outline is unchanged; a 401 still runs the session-ended flow of web-auth R6 (R8-S21)
- **AND** the same holds for the list request after a 409 when the teacher leaves while it runs: its answer only updates the rows
- **AND** "Keep editing" in place of "Discard changes" keeps B open, and the answer then acts on B as R8-S5 and R8-S14 to R8-S19 say
- **AND** in a further run the `PATCH` answers (200, 409, 500 or 404, one per run) while the "Discard changes?" dialog opened by the press is still open: the answer acts on B as R8-S5 and R8-S14 to R8-S19 say (its row, its version, its note, its banner) but moves no focus while the dialog is open, and neither does the answer of the list request that follows a 409 (R8-S15, R8-S18), so focus stays in the dialog; the dialog stays open, and "Keep editing" and "Discard changes" then act as R8-S11 and R8-S22 (R8-S26 in the second run) say

#### Scenario: web-content-items/R8-S36 Deleting the part that holds the open item takes its unsaved changes with it
- **GIVEN** at 80rem and wider B of "Vocabulary" open with unsaved changes
- **WHEN** the teacher deletes "Vocabulary" through its delete dialog (web-content-structure/R12) and the delete answers 204
- **THEN** no "Discard changes?" dialog opens, before or after the part's own dialog, whose text "The part and everything in it are deleted. This cannot be undone." already covers the item
- **AND** the selection is cleared as web-content-items/R1-S34 says, and the unsaved changes go with the part with no further question

#### Scenario: web-content-items/R8-S37 Log out with unsaved changes asks first
- **GIVEN** B open with unsaved changes at 80rem and wider, and in a second run at 360 CSS px with the tab bar; in a third run the logout request failing with 500 (web-auth/R4-S3)
- **WHEN** the teacher chooses "Log out" in the profile menu, activates "Keep editing", chooses "Log out" again and activates "Discard changes"
- **THEN** the first choice opens the "Discard changes?" dialog of R8-S10 and sends no logout request, and "Keep editing" closes it with the draft kept and focus on the profile menu button (the menu has closed)
- **AND** after "Discard changes" the logout of web-auth/R4 runs: one logout request is sent and the login page is shown as web-auth/R4-S1 says
- **AND** in the third run the page stays with the translated error of web-auth/R4-S3 and focus on the profile menu button, and the editor still holds the typed title and text with the note "Unsaved changes": the draft is dropped only when the page actually leaves, so the next guarded way out asks again

### Requirement: R14 Skip links from the item rows to the editor head

From 64rem, while an item or a draft is selected and the editor pane shows its head (also when the item is gone), the lesson page SHALL offer two skip links "Go to the item editor", each visible only while focused: one before the part list, one right after the selected row. Activating a link moves focus to the editor head's title and changes nothing else. With no selection, while the editor loads, when the item is not found and below 64rem there is none.

#### Scenario: web-content-items/R14-S1 The first link is the first stop of the part list and shows only while focused
- **GIVEN** the lesson page at 80rem and wider with the parts "Vocabulary" (three items, the second selected) and "Dialogues" (one item), the course language `en`
- **WHEN** the teacher tabs forward from the lesson title into the outline, and in a second run reads the page without focusing the link
- **THEN** the outline head's "Rename" comes first, and the first stop of the part list is a link named "Go to the item editor" that comes before the first part's head and its revealed actions, and it is the only skip link before the part list
- **AND** while the link is not focused it takes no space and shows nothing (the outline's layout and the position of every other element are the same with and without the link), and while it is focused it is shown with a focus ring over the top of the first part's head (its bounding box lies within the part list's top edge and the first head's box, and no other element's box changes), and no other element moves
- **AND** this scenario and R14-S3 carry the with-selection case of the tab-order clause of R1-S27

#### Scenario: web-content-items/R14-S2 Enter on the first link focuses the editor head's title and changes nothing else
- **GIVEN** the lesson page at 80rem and wider with an item selected (`?item=<id>`), unsaved text in the editor's field, and the focus on the first skip link
- **WHEN** the teacher presses Enter, and in a second run clicks the focused link
- **THEN** in the Enter run focus is on the editor head's title heading, which shows the focus ring, and in the click run focus is on the same heading (no ring is claimed, since programmatic focus after a click does not match `:focus-visible`), and in both runs the link is hidden again
- **AND** the address and the history length are unchanged (no `#` is added), the selected item and the unsaved text are unchanged, no "Discard changes?" dialog opens and no request is sent

#### Scenario: web-content-items/R14-S3 A second link follows the selected row and Tab from the row reaches it in one press
- **GIVEN** the lesson page at 80rem and wider with no item selected, and a part "Vocabulary" with three items
- **WHEN** the teacher activates the second row (R1-S15) and presses Tab, and in a second run presses Enter on the link
- **THEN** after the press on the row the focus is still on the row, and the first Tab moves focus to a link named "Go to the item editor" inside that row's list item, after the row's button, shown while it is focused over the start of what follows the row (its top is at or below the row button's bottom, it lies within the list item's inline extent, and its top is above the bottom edge of what follows the row, the next row or "Add item"), with no other element moving
- **AND** Enter on that link focuses the editor head's title, which shows the focus ring, with the selection, the address and the unsaved text unchanged and no dialog, and a Tab from the title goes to "Up"
- **AND** the other rows have no such link, so the list item of an unselected row holds only its button

#### Scenario: web-content-items/R14-S4 In a part with 50 items the editor controls are a few presses away
- **GIVEN** the lesson page at 80rem and wider with a part of 50 items, the item of row 30 selected through `?item=<id>` in one run and by pressing its row in a second run, and the part's rows 31 to 50 below it
- **WHEN** in the first run the teacher tabs from the top of the page, and in the second run presses Tab from the focused row 30
- **THEN** in the first run the first skip link is reached before any row, and after Enter on it "Up", "Down" and "Delete" are reached with one, two and three presses of Tab
- **AND** in the second run the second link is reached with one press of Tab (not 20), and after Enter on it "Up", "Down" and "Delete" are reached with one, two and three presses of Tab

#### Scenario: web-content-items/R14-S5 Choosing another row moves the second link
- **GIVEN** the lesson page at 80rem and wider with the second row of "Vocabulary" selected, so that a second link follows it, and the part "Dialogues" with two items
- **WHEN** the teacher selects the first row of "Dialogues", and in a second run the item is deleted elsewhere, the gone state shows and the teacher presses "Close item"
- **THEN** after the selection the second link follows the first row of "Dialogues" and the list item of the second row of "Vocabulary" holds only its button, and there is exactly one second link on the page and one first link
- **AND** after the item is closed no skip link is on the page

#### Scenario: web-content-items/R14-S6 No skip link without an editor head to go to
- **GIVEN** the lesson page at 80rem and wider in each of these runs: no item selected (the prompt is shown), an item selected while its request is still loading, `?item=` with an id no part holds once every part has answered, and a selected item shown at 1023 px wide and at 360 px wide
- **WHEN** the page is shown and the teacher tabs through the outline
- **THEN** in every run the page holds no link named "Go to the item editor" and the tab order is the one of R1-S27 without it
- **AND** in the run where the window is widened from 1000 px to 1100 px with the item selected both links appear, and when narrowed again both disappear

#### Scenario: web-content-items/R14-S7 The links stay while the selected item is gone
- **GIVEN** the lesson page at 80rem and wider with an item selected that another tab then deleted, so that the editor shows its "no longer exists" state and its head
- **WHEN** the teacher presses Tab from the top of the outline, and presses Enter on the first link
- **THEN** the first link is the first stop of the part list and focus goes to the head's title, and the head's own buttons and the banner are unchanged
- **AND** when the selected row is still listed the second link follows it, and when the row is no longer listed there is no second link

#### Scenario: web-content-items/R14-S8 The links read and fit in Russian
- **GIVEN** the UI language `ru`, the lesson page at 80rem and wider with an item selected, and a part whose name is a 40-letter word
- **WHEN** the teacher tabs to each of the two links
- **THEN** each link reads «Перейти к редактору элемента», wraps when the outline column is narrower than the text and is never clipped or truncated, and the page has no horizontal scroll
- **AND** Enter on either focuses the editor head's title

#### Scenario: web-content-items/R14-S9 The links serve a draft
- **GIVEN** the lesson page at 80rem and wider with the parts "Vocabulary" (three items) and "Dialogues" (one item) and a draft open in "Vocabulary" (R15-S1), in a second run at 360 CSS px
- **WHEN** the teacher tabs forward from the outline head's "Rename"
- **THEN** the first link "Go to the item editor" is the first stop of the part list, and a second link follows the draft's row, which is the last row of "Vocabulary", inside that row's list item after its button, shown only while focused
- **AND** Enter on either link focuses the editor head's heading "Stub draft" (the type's full name), with the draft, its typed values, the address (`?item=new`) and the history unchanged, no "Discard changes?" dialog and no request
- **AND** in the second run the page holds no link, as R14-S6 says
