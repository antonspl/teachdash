# Proposal

## Clarifications

Issue #386 (`ui-lesson-builder-marks`). Unattended run: the engineer delegated every question of #386 to the main agent. No engineer answers exist beyond the issue text; every answer below is marked "decided by the main agent on the engineer's delegation". Sources: `.agents/reports/ui-lesson-builder-marks/clarify.md` and `.agents/reports/ui-lesson-builder-marks/frontend-researcher-1.md` (question numbers Q1-Q16 and O1-O4 below are that report's design questions D1-D16 and open questions O1-O4).

Stop-list decisions (each departs from the issue's written text):

1. Q (stop-list decision; departs from the issue's Scope): the issue asks for counts on the tree's lesson rows (its R21), "computed from data the page already loads; no backend change". The page loads parts and items only for the open lesson: other lessons' parts load when their chevron opens, their items never, and `LessonResponse` has no counts. Options: (A) a count on the open lesson's row only; (B) counts wherever data is loaded; (C) per-lesson requests (up to about 2,100); (D) backend count fields; (E) take R21 out of this change and file follow-ups. A: E. Reason: A ships something the backend fields later replace; E is the easiest to undo. The code researcher recommended A, the frontend-researcher E. Closing #386 leaves the counts to the follow-ups #656 ([BE] lessons-list-counts: `partCount` and `itemCount` on the teacher's lessons list) and #657 ([FE] ui-lesson-tree-counts, depends on #656 and #386, keeps `web-content-structure` R21). This change has 2 ADDED requirements, R19 (the current-part marker) and R20 (the tree "Add lesson" and the head "Rename" buttons); R21 is not used here. R16-R18 are reserved by #484 (R16, R18) and #595 (R17, R24), so the gap stays. [decided by the main agent on the engineer's delegation]
2. Q (stop-list decision; the issue lists only ADDED requirements): `web-content-structure` R9 on `main` contradicts the issue: R9-S8 says the tree has no "Add lesson" button, R9-S12 says no bar or `aria-current` marks the part, and R9-S15's tab order has no new buttons. Options: (A) MODIFIED R9; (B) leave the spec contradicting itself. A: A. R9 is copied whole from `main` (heading, text, every scenario, IDs kept), and only what this change makes false is reworded: R9-S8 keeps "the lesson rows show no count" and loses only "the tree has no 'Add lesson' button" (pointing to R20); R9-S12 keeps that a tree pick marks nothing by itself and says the marker follows the selected item (pointing to R19); R9-S15 gets the new tab order with "Add lesson" and "Rename". The other R9 scenarios were checked and stay as on `main` (design.md "Context"). #136 (the head's "Preview" button) and #568 touch the same head and tree files (`BuilderHeader.tsx`, `LessonTree.tsx`, `LessonPage.tsx`); whichever lands second rebases. [decided by the main agent on the engineer's delegation]
3. Q (stop-list decision; the design file disagrees with itself and with the issue): `.agents/design/design-code.md` line 349 says the tree has no "Add lesson", line 331 says "Below the lessons: a quiet 'Add lesson'", and the issue says the tree gets it. A: follow the issue and line 331. Nobody in this run edits `.agents/design/`. Lines 349, 286 (the sentence "'Students send it' (homework part, `send`) is a neutral badge in the part heading.") and 344 (the clause "and, for a homework part, the 'Students send it' badge") are superseded by the issue and listed "for people" below: the engineer edits the design file. The "Students send it" badge is not built. [decided by the main agent on the engineer's delegation]

Ordinary decisions (each takes the frontend-researcher's recommendation; "how to undo" is in design.md "Decisions"):

4. Q (Q1, marker look): `aria-current="true"` on the tree's part link; text colour, weight 600 and the 3px accent bar over the guide line, existing tokens only; the lesson link keeps `aria-current="page"`. Not by colour alone. [decided by the main agent on the engineer's delegation]
5. Q (Q2, marker behaviour): only a resolved `?item` marks its part. No marker with no selection, while the selection is loading or failed, after the item or its part is deleted (the selection is dropped), or for an unknown `?item`. It follows a renamed part and a part moved Up or Down, and returns after a reload once the items answered. Picking a part in the tree marks nothing by itself. The marker shows in the in-place tree (from 80rem) and in the drawer (64-80rem). [decided by the main agent on the engineer's delegation]
6. Q (phones): on `main` there is no lesson tree below 64rem, so there is no marker and no "Add lesson" there; the scenarios say so explicitly at 360 px. [decided by the main agent on the engineer's delegation]
7. Q (O4, cross-part item move): no cross-part item move exists on `main` (#595 and #432 are open), so no scenario covers it; design.md notes that #595 must move the marker with the item (the marker derives from the selected item's part, so it follows by construction). [decided by the main agent on the engineer's delegation]
8. Q (Q3, Q4, drawer focus and tree scrolling): opening the drawer keeps focus on the current lesson link (R9-S10 and R9-S11 unchanged). A selection change neither expands a lesson nor scrolls the tree. [decided by the main agent on the engineer's delegation]
9. Q (Q5, O3, "Add lesson"): below the lessons in the tree, a quiet button with the plus icon and the word, shown once the lessons have loaded, not touching the last row (the tree's `--space-group` gap). It opens the existing `CreateLessonDialog`. After a create the page stays on the open lesson: the new row appears at its position (last), the page's hidden status region says "Lesson “X” added." (`lessons.created`), and focus returns to "Add lesson". Cancel and Escape return focus to "Add lesson". A create answered 404 (the course is gone) shows the page's existing lesson not-found state (O3 a). Other failures keep the dialog's existing error behaviour, as on the course page (R6). [decided by the main agent on the engineer's delegation]
10. Q (Q6, "Add lesson" in the drawer): the create dialog opens over the drawer (stacked). After it closes focus returns to the drawer's "Add lesson"; if that button is no longer in the page (the drawer closed, or the width crossed 64 or 80rem while the dialog was open), focus goes to a defined fallback, never `<body>`: the in-place tree's "Add lesson" at 80rem and wider, else the "Show lessons" button. Below 64rem (D10): Q: where does focus go when the width dropped below 64rem while the dialog was open, where neither "Add lesson" nor "Show lessons" exists? Options: (a) the `h1`, as the page already does when the width leaves the drawer band; (b) the head's "Rename"; (c) the create dialog closes together with the drawer. A: (a). Reason: it matches the page's existing behaviour and is the easiest to undo. How to undo: change the fallback target in one place. Live-check item: a double Escape in Chrome (the dialog, then the drawer). Alternative logged: close the drawer first. [decided by the main agent on the engineer's delegation]
11. Q (Q7-Q10, "Rename"): a quiet button with the pencil icon and the word; on desktop on its own row under the `h1` in the outline head, leaving room on its right for #136's "Preview" at `--space-button-gap`, wrapping; at 360 px under the title bar, in the outline view only (not in the editor view), never icon-only. Its accessible name is "Rename: <lesson title>", reusing `lessons.rename.actionFor`. It opens the existing `RenameLessonDialog`. [decided by the main agent on the engineer's delegation]
12. Q (Q11, Q12, rename states): while the page loads the row's height is reserved and the button is not shown (R9-S3 holds); it is hidden on a load error and on not-found. After a save the `h1` (on phones the title bar's), the tree row and the document title, if the page sets one from the lesson, show the new title (the page sets none today; design.md "Context"); a visible status "Lesson renamed to “X”." (`lessons.renamed`) replaces any part status; focus returns to "Rename". Cancel and Escape return focus to "Rename" with nothing changed. A rename answered 404 shows the lesson not-found state. Other failures behave as the dialog does on the course page. [decided by the main agent on the engineer's delegation]
13. Q (copy, tokens, dependencies): neutral tone in `en` and `ru`; existing keys are reused where the researcher names them, and this change needs no new key (design.md "Copy"). No new dependency and no new or changed token, radius or shadow. [decided by the main agent on the engineer's delegation]
14. Q (keyboard order): "Rename" comes right after the head's existing controls and before the parts; "Add lesson" is the tree's last stop, after the last lesson's rows. R9-S15 and R20-S24 give the exact order for the in-place tree, the drawer and 360 px. Buttons never touch fields, cards or each other; design.md "UI design" names the gap tokens. [decided by the main agent on the engineer's delegation]

Research angles (agreed by the main agent on the engineer's delegation) and conclusions:

- Code (researcher, returned in the session, summarised in `clarify.md`): the tree (`LessonTree.tsx`) lists every lesson with a chevron and a link (the current one `aria-current="page"`) and the parts of expanded lessons as links without `aria-current`; it is in place from 80rem, a drawer from 64rem and absent below. The selection is `?item` only and is dropped on an item delete, a part delete and an unknown id. The create and rename lesson dialogs (`LessonDialogs.tsx`) are reusable with callbacks. Counts: only the open lesson's are known (decision 1). R9-S8, R9-S12 and R9-S15 contradict the issue (decision 2). Tests at risk are listed in tasks.md.
- UI (frontend-researcher-1, `.agents/reports/ui-lesson-builder-marks/frontend-researcher-1.md`): the look, place, behaviour and copy options decided above (decisions 4-14), the visual plan, the shot list, the live-check items and the design-rule excerpt used in design.md "UI design".

## Why

The lesson tree does not show which part the teacher is working in, and a lesson can be added or renamed only from the course page. The builder should mark the current part and offer these two lesson actions where the teacher works.

## What Changes

- The tree marks the part that holds the selected item with `aria-current="true"` and the current-part look (R19), in place and in the drawer.
- The tree gets a quiet "Add lesson" button below the lessons, which opens the existing create dialog and keeps the page on the open lesson (R20).
- The outline head gets a quiet "Rename" button under the lesson title (on phones under the title bar, in the outline view), which opens the existing rename dialog (R20).
- R9-S8, R9-S12 and R9-S15 are reworded where this change makes them false (decision 2).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-structure`: ADDED R19 (the current-part marker) and R20 ("Add lesson" in the tree and "Rename" in the head); MODIFIED R9 (R9-S8, R9-S12 and R9-S15 wording).

## Impact

- Frontend only, one page (the lesson builder). Changed: `frontend/src/ui/LessonTree.tsx` and `LessonTree.module.css` (the marker and the "Add lesson" slot), `frontend/src/ui/BuilderHeader.tsx` and `BuilderHeader.module.css` (the action row), `frontend/src/pages/LessonPage.tsx` (the marked part, the dialogs, statuses and focus). Reused unchanged: `CreateLessonDialog` and `RenameLessonDialog` in `frontend/src/pages/LessonDialogs.tsx`, `Button`, the `plus` and `pencil` icons, the existing i18n keys.
- No backend change, no API change, no dependency, no Flyway migration, no token.
- Size: 2 ADDED frontend requirements (limit 4), 1 MODIFIED, one page.
- Existing test files edited (each with its reason): listed in tasks.md.
- #136 and #568 touch the same files (decision 2): whichever lands second rebases.

## Out of scope

- Counts on the tree's lesson rows (the issue's R21): #656 and #657 (decision 1).
- The head's "Preview" button: #136.
- The "Students send it" part badge (the issue's Decisions; decision 3).
- Moving an item across parts and the marker that follows it: #595 (decision 7).
- Any change to the create and rename dialogs themselves, the course page, the drawer's focus on open, and tree auto-expand or auto-scroll on a selection change (decision 8).

## For people

The engineer edits `.agents/design/design-code.md` (nobody in this run does): line 349 ("so the tree has no empty-course state and no 'Add lesson'") is superseded by R20 and line 331; the sentence on line 286 ("'Students send it' (homework part, `send`) is a neutral badge in the part heading.") and the clause on line 344 ("and, for a homework part, the 'Students send it' badge") are superseded by the issue's Decisions (decision 3).
