# Lesson preview: the teacher sees a lesson as the student does

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #136 to the main agent. The decisions D1-D24 were decided by the orchestrator in the unattended run (D14-D18 in critic round 1); the answer to Q1 and the acceptance of D1-D13 are "decided by the main agent on the engineer's delegation". Sources: the issue #136 (Scope, Depends on, Decisions), `.agents/reports/ui-lesson-preview/clarify.md` (the facts checked on main, the code-facts research, D1-D18 and the answers) and `.agents/reports/ui-lesson-preview/frontend-researcher-1.md` (the Q numbers are the researcher's).

- **Q1 MODIFIED requirements the issue does not list (decided by the main agent on the engineer's delegation; stop-list decision: a contract change not listed in the issue).** `web-content-items` R1 and R14 and `web-content-structure` R9 are MODIFIED (R20 too, D14), each copied whole from main and changed only in its tab-order clause: the order now reads "Rename, then Preview, then ..." (R1-S27, R14-S1, R14-S9, R9-S15 and R20-S24). The existing tests that tab from "Rename" get one more Tab: a run decision, logged, checked by a fresh test-diff `reviewer` in the code phase, with no assertion or THEN dropped. Undo: restore the clauses and move Preview out of the outline head.
- **D1 Page shell (decided by the orchestrator, unattended run).** `Page layout="lesson"` as the student lesson page (#135): a 40rem reading column, the back link above the `h1` from 64rem, the title bar with the back button below; no tree, side panel or progress.
- **D2 Teacher marker (decided by the orchestrator, unattended run).** One neutral info `StatusMessage` (`role="status"`) under the `h1`, which stays the lesson title; not shown on not-found. Copy en "Preview: this is how students see the lesson. What you enter here is not saved or sent.", ru «Предпросмотр: так урок видят ученики. Всё, что вы вводите здесь, не сохраняется и не отправляется.»
- **D3 No answer frame (decided by the orchestrator, unattended run).** Each registry `View` is mounted over `project(payload)` without `onAnswer` (`items/registry.ts`), with local state only: no Send control, no result, no live region. The student pieces `LessonItem`, `Section`, `ItemBoundary` and the unsupported line are reused through a shared `LessonItemView` extracted from `StudentLessonPage.renderItem`; the student DOM is unchanged, so no `web-student-content` requirement is modified. The issue's "per-item frames, result marks" is read as `LessonItem` (title and body), not `AnswerFrame`.
- **D4 The Preview control (decided by the orchestrator, unattended run).** A real link (`<a>`) in the quiet Button look with the `eye` icon, right of "Rename" in the outline head, shown exactly where "Rename" is (web-content-structure R20-S12 to R20-S14, outline view only on phones), named "Preview: <lesson title>". A new `src/ui` component (a link in the Button's look); no new token.
- **D5 Labels (decided by the orchestrator, unattended run, accepted by the main agent; see the log).** en "Preview"; ru «Посмотреть», the infinitive of design-code "Copy and languages" ("action buttons are verbs in the infinitive"; the noun «Предпросмотр» is not among its exceptions).
- **D6 The way back (decided by the orchestrator, unattended run).** "Back: <lesson title>" («Назад: …») to the lesson page without `?item`, the existing pattern; on phones the title-bar back button with the course title as the parent line. Focus on the `h1` on arrival and on return (web-client R36-S9).
- **D7 Unsaved changes (decided by the orchestrator, unattended run, accepted by the main agent; see the log).** A plain click on "Preview" goes through the lesson page's leave guard (`leaveItem`): the existing "Discard changes?" dialog with the same copy, "Keep editing" returning focus to "Preview"; Cmd, Ctrl, Shift, Alt and middle clicks pass through to the browser. The preview shows saved data only.
- **D8 Data (decided by the orchestrator, unattended run).** The course (for the content language), the lesson list (the lesson missing from it is not found), the parts list and one items request per part, in an own loader hook (`useItems` is editor-specific); no paging (parts at most 20, items at most 50 per part, unpaginated lists); no backend change.
- **D9 States (decided by the orchestrator, unattended run).** They reuse existing components and strings: loading `h1` and "Loading…"; a page load failure with `ErrorWithRetry`; a part whose items fail with its own retry; a 404 with the teacher's `parts.lessonNotFound` and "Go to the course"; a 401 with the app's session-ended flow; an empty lesson `studentLesson.empty`, an empty part `studentLesson.partEmpty`; an unregistered type or a throwing `project` or `View` with `studentLesson.unsupported`, `project()` running inside the boundary.
- **D10 Title, headings and `lang` (decided by the orchestrator, unattended run).** `document.title` stays as on every page (an existing gap, not this change); one `main`, `h1` lesson, `h2` parts, `h3` items; `View` gets the course's target language, else its instruction language.
- **D11 Phone head row (decided by the orchestrator, unattended run).** The wrapping row with both labels shown; the ru 360 px wrap is a live-check item and a fit scenario (R21-S10).
- **D12 No shuffle copy and no seed (decided by the orchestrator, unattended run).** No frontend type shuffles today; a later one does it in its own `project` or `View`.
- **D13 Return loses `?item` (decided by the orchestrator, unattended run).** The way back drops `?item` and any discarded draft (the guard asked first); the browser's Back restores the previous address.
- **D14 The R20 extension of Q1 (decided by the orchestrator, unattended run; extends the main agent's Q1 answer, same class).** `web-content-structure` R20 is also MODIFIED, copied whole from main and changed only in the tab-order runs of R20-S24 ("Rename", then "Preview", then ...) and in the R20-S12 wording that said "one quiet button" and "a later head button (Preview, #136)", which now says "the quiet button" and names "Preview" on Rename's right. `e2e/lessonMarks.spec.ts` R20-S24 gets one more Tab, same rule as Q1 (no assertion or THEN dropped, fresh test-diff `reviewer`); `e2e/itemsPhone.spec.ts` has no tab-order step from "Rename" and does not change. Undo: as Q1.
- **D15 Focus of a part's retry (decided by the orchestrator, unattended run).** After a successful per-part "Try again" focus goes to that part's `h2` (`tabindex="-1"`); a pending part retry keeps its label, is `aria-disabled` and keeps focus, as the page-level retry of R22-S8.
- **D16 A course-only failure (decided by the orchestrator, unattended run).** As the lesson page: a failure of the course request other than 404 is tolerated (the lesson shows, the parent line falls back to the generic course name "Course"/«Курс», the content carries no `lang` of its own and inherits the document's UI language; no hard-coded language, constitution section 9); a course 404 is the not-found state.
- **D17 A 404 on one part's items (decided by the orchestrator, unattended run).** As the lesson page: the parts list is read again; if the lesson is gone the page shows the not-found state, else that part is dropped.
- **D18 `.agents/design/` stays unedited (decided by the orchestrator, unattended run; Engineer must look).** Per the run's standing engineer decision, although `.agents/design/index.md` Precedence asks for a same-PR edit; the stale lines (`design-code.md` 358, 396, 442) are listed in design.md and in "Decisions to check".
- **D19 Task 4.4 live-check items (decided by the orchestrator, unattended run, code phase).** Task 4.4 says live-check items 1 to 11 (critic F12).
- **D20 Focus when the retried part is gone (decided by the orchestrator, unattended run, code phase).** A per-part "Try again" that ends with its part gone from the re-read parts list focuses the page `h1` (R22-S10): the pressed control and its part are gone; a named target, never `<body>`.
- **D21 A part retry answered 404 with the part still listed (decided by the orchestrator, unattended run, code phase).** The part stays failed with no focus move; its "Try again" stays and keeps focus (R22-S10).
- **D22 The fourth run of R21-S5 removed (decided by the orchestrator, unattended run, code phase; Engineer must look: an approved scenario changed).** At 360 px the outline view never holds unsaved changes (R8-S26, R8-S28), so the run cannot exist; R21-S5 gets an AND line saying so, and design.md live-check item 5 becomes a plain click at 1280 px, `ru`. The THEN lines stay.
- **D23 Three more existing e2e tests edited (decided by the orchestrator, unattended run, code phase; Engineer must look: changed existing tests).** `e2e/items.spec.ts` R14-S2, R14-S6 and R14-S7 got the same one-more-Tab edit; listed in design.md "Existing tests this change edits". No assertion or THEN dropped.
- **D24 Task group 2 ran as two slices (decided by the orchestrator, unattended run, code phase).** 2.1 with 2.2, then 2.3, for agent context.
- **Spec-writer notes (no decision taken; the brief left no choice open, these fill details the decisions imply).** (a) A 404 of one part's items request follows the lesson page (D17). (b) A failure of the course request other than 404 follows the lesson page (D16); the content language is not read in a second, silent lookup. (c) The "Preview" link passes the router state `{title, courseTitle}` as the student lesson link does (R21-S4).

### Decision log

Engineer must look:

| Id | Question | Options | Choice | Reason | Undo |
|---|---|---|---|---|---|
| Q1 | Are MODIFIED requirements the issue does not list allowed? Preview sits between "Rename" and the skip link, which makes the tab-order clauses of `web-content-items` R1-S27, R14-S1, R14-S9 and `web-content-structure` R9-S15 false | (a) MODIFY R1, R14 and R9 (tab-order clauses only); (b) place Preview after the skip link or state the order in R21 only | (a) | The clauses are in scenarios that stay true otherwise; (b) leaves three scenarios false or moves the control away from "Rename" where web-content-structure R20-S12 already puts it. The existing tests that tab from "Rename" get one more Tab, checked by a fresh test-diff `reviewer` | Restore the clauses, drop the Tab in the tests, move Preview out of the outline head |
| D5 | ru label of the link | «Предпросмотр» (the established noun, 12 letters); «Посмотреть» (infinitive) | «Посмотреть» | design-code "Copy and languages" says action buttons are infinitives and lists three noun exceptions; «Предпросмотр» is not one, and `.agents/design/` is not edited | Change the ru string to «Предпросмотр» and add it to the noun exceptions of design-code (the notice keeps the word «Предпросмотр» in either case) |
| D14 | `web-content-structure` R20-S24 (tab order) and R20-S12 ("a later head button") would be false with "Preview" right of "Rename" | MODIFY R20 (tab-order runs and the S12 wording only); leave R20 false | MODIFY R20 | The scenarios stay true otherwise; its test `e2e/lessonMarks.spec.ts` R20-S24 gets one more Tab, checked by a fresh test-diff `reviewer`. Extends the answer to Q1 | As Q1: restore the clauses, drop the Tab, move Preview out of the outline head |
| D18 | Edit `.agents/design/` in this PR? | edit `design-code.md` lines 358, 396, 442 now (as `index.md` Precedence asks); leave it unedited and list the lines | Leave unedited | The run's standing engineer decision says `.agents/design/` is not edited; the stale lines are only listed | The engineer edits those lines (design.md "Stale design-source lines") |
| D7 | What a click on "Preview" does with unsaved changes | a plain link that skips the guard; the existing leave guard | The guard | The editor keeps changes only on Save (R8) and the preview shows saved data: a silent leave would lose them | Render "Preview" as a plain link with no guard (drop R21-S5) |
| D22 | The fourth run of R21-S5 (360 px, `ru`, outline view with an unsaved change by the browser's Back) | drop the run; invent a reachable phone state | Drop the run; AND line added; live-check item 5 moved to 1280 px | R8-S28 says the browser's Back loses the change with no question and R8-S26 asks first, so the outline view has no unsaved changes | Restore the run if #666 adds a question to the browser's Back |
| D23 | Three existing e2e tests not named in design.md (`items.spec.ts` R14-S2, R14-S6, R14-S7) | leave them failing; the one-more-Tab edit | The one-more-Tab edit | they walk from "Rename", so "Preview" adds a stop; no assertion or THEN dropped | Revert the edit as for Q1 |

Routine:

| Id | Question | Options | Choice | Reason | Undo |
|---|---|---|---|---|---|
| D1 | Page shell | the student layout; an own layout | the student layout `Page layout="lesson"` | follows #135; one reading body for #136 and #378 | an own layout in `src/ui` |
| D2 | What marks a teacher preview | a banner under the `h1`; "Preview:" in the `h1`; a badge beside the `h1` | one neutral banner | the `h1` stays the lesson title; a badge wraps badly beside a long title | change the marker |
| D3 | The answer frame | no frame; a disabled "Send"; a local-only check | no frame, `View` bare | the issue says nothing is sent and no result is shown; a dead "Send" tells the teacher nothing | mount `AnswerFrame` |
| D4 | Preview control | a link in the Button look; a `button` that navigates | a link | checklist: `<a>` for navigation, new-tab clicks work | a `button` calling `navigate` |
| D6 | Focus on return | the `h1`; the "Preview" link | the `h1` | web-client R36-S9; the link needs a router-state flag and a wait for the head row | focus "Preview" on return |
| D8 | Data source | one loader hook; reuse `useItems` | an own hook | `useItems` is editor-specific | merge into `useItems` |
| D9 | The failed items of one part | whole-page error; the part's own retry | the part's own retry | one failing part must not hide the lesson | a page error |
| D10 | `document.title` | set a title per page; leave as is | as is | an existing gap of every page | a later issue |
| D11 | The ru 360 px head row | reserve two control heights; accept a wrap | accept a wrap | a measured jump is a live-check item first | reserve the height below 64rem |
| D12 | Shuffle copy | a sentence about the order; none | none | no type shuffles today | add a sentence |
| D13 | Return keeps `?item` | lose it; carry it in router state | lose it | extra scope; the guard asked first | carry the id in router state |
| D15 | Focus after a successful per-part "Try again" | the part's `h2`; the page `h1`; the first item | the part's `h2` (`tabindex="-1"`) | the pressed button disappears; the part is where the teacher was | the `h1` |
| D16 | Course request fails with a non-404 error | page load failure; tolerate as the lesson page does | tolerate | one blip must not hide a lesson that can be shown; follows `LessonPage` | page load failure |
| D17 | An items request of one part answers 404 | not-found at once; re-read the parts list as the lesson page does | re-read the parts list | a part deleted in another tab must not hide the rest | not-found at once |
| D19 | Which live-check items task 4.4 names | items 1 to 10; items 1 to 11 | items 1 to 11 | design.md lists 11 items (critic F12) | items 1 to 10 |
| D20 | Focus after a part retry whose part is then gone from the re-read list | the page `h1`; the next part's `h2` | the page `h1` | the pressed control and its part are gone; a named target, never `<body>` | the next part's `h2` |
| D21 | A part retry answering 404 while the re-read list still holds the part | stay failed; drop the part | stay failed, no focus move | its "Try again" stays and keeps focus | drop the part |
| D24 | How task group 2 ran | one slice; two slices | two slices (2.1 with 2.2, then 2.3) | agent context | one slice |

Follow-up issues: none filed at proposal time.

## Research

Two angles. The code-facts `researcher` (conclusions in `.agents/reports/ui-lesson-preview/clarify.md`): `StudentLessonPage` is coupled to the student endpoints, so the shared piece is a `LessonItemView` extracted from its `renderItem`; there is no single-lesson teacher GET, so the preview reads the lesson list, the parts and one items request per part; a bare `View` keeps local state; the leave guard is a ref registry with no router blocker, so a plain `Link` would skip it; the tab-order clauses of R1, R14 and R9 name "Rename" as the stop before the skip link. `frontend-researcher-1` (`.agents/reports/ui-lesson-preview/frontend-researcher-1.md`) read all 18 design sources and ran searches in the design catalogue: the student layout with one notice, a bare `View`, a link in the quiet Button look with the `eye` icon, no new token, radius, shadow or dependency, one new `src/ui` component; ten design questions, all decided above.

## Why

A teacher can build a lesson (#115-#120) and a student can read one (#135), but the teacher cannot see what the student sees. This change adds the page that shows the saved lesson through the same registry views with local state only, and the "Preview" link in the lesson page's outline head (moved here from #386) with the way back. The shared `LessonItemView` is reused later by #378 (ui-share-preview).

## What Changes

- The route `/teacher/courses/:courseId/lessons/:lessonId/preview` behind the teacher guard and its page: back link or title bar, the `h1`, one notice, parts as sections, items through their registry `View` over `project(payload)` without `onAnswer`, the unregistered line, a per-item boundary, the loading, load-error, per-part, not-found and empty states, the reading column.
- The "Preview" link in the lesson page's outline head, right of "Rename", through the existing leave guard; a new `src/ui` link in the quiet Button look.
- A shared `LessonItemView` extracted from `StudentLessonPage.renderItem`; the student DOM is unchanged.
- A loader hook for the preview (course, lesson list, parts, items per part).
- The tab-order clauses of `web-content-items` R1-S27, R14-S1, R14-S9 and `web-content-structure` R9-S15 and R20-S24 now read "Rename, then Preview"; the wording of R20-S12 names "Preview" on Rename's right.
- Strings in `en` and `ru` (4 keys: the link label, its accessible name, the back label, the notice).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-items`: ADDED R21 (the Preview link, the leave guard, the route guard, the way back) and R22 (the preview page: registry views with local state, states, content language, fit); MODIFIED R1 and R14 (tab-order clauses only).
- `web-content-structure`: MODIFIED R9 (the tab-order clause of R9-S15 only) and R20 (the tab-order runs of R20-S24 and the R20-S12 wording, D14).

`web-content-items` and `web-content-structure` are already in `FRONTEND_CAPABILITIES`; nothing is added. This is a frontend change with 2 ADDED requirements, one page.

## Impact

Frontend only, no backend, migration or dependency: a new preview page and its loader hook in `frontend/src/pages/` (and a small `frontend/src/api` reader if the existing ones do not fit), `ui/` (the link in the Button look, `LessonItemView`), `pages/StudentLessonPage.tsx` (uses `LessonItemView`, DOM unchanged), `pages/LessonPage.tsx` (the link in the head and the guard call), `App.tsx` (the route), the `en` and `ru` bundles, the existing tests named in design.md, Vitest and Playwright tests.

## Out of scope

- The share-link preview for other teachers: #378 (it reuses `LessonItemView`).
- An answer frame, a Send control or a check in the preview; a shuffle seed or any copy about the order (D3, D12).
- Preview of an unsaved draft or of the editor's typed values (D7).
- A per-page `document.title` (D10); the stale lines of the design sources (listed in design.md; `.agents/design/` is not edited, D18).
- Restoring `?item` on return (D13); any backend change.
