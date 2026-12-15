# Lesson preview: the teacher sees a lesson as the student does

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #136 to the main agent. The decisions D1-D13 were decided by the orchestrator in the unattended run; the answer to Q1 and the acceptance of D1-D13 are "decided by the main agent on the engineer's delegation". Sources: the issue #136 (Scope, Depends on, Decisions), `.agents/reports/ui-lesson-preview/clarify.md` (the facts checked on main, the code-facts research, D1-D13 and the answers) and `.agents/reports/ui-lesson-preview/frontend-researcher-1.md` (the Q numbers are the researcher's).

- **Q1 MODIFIED requirements the issue does not list (decided by the main agent on the engineer's delegation; stop-list decision: a contract change not listed in the issue).** `web-content-items` R1 and R14 and `web-content-structure` R9 are MODIFIED, each copied whole from main and changed only in its tab-order clause: the order now reads "Rename, then Preview, then ..." (R1-S27, R14-S1, R14-S9, and R9-S15). The existing tests that tab from "Rename" get one more Tab: a run decision, logged, checked by a fresh test-diff `reviewer` in the code phase, with no assertion or THEN dropped. Undo: restore the clauses and move Preview out of the outline head.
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
- **Spec-writer notes (no decision taken; the brief left no choice open, these fill details the decisions imply).** (a) A 404 of one part's items request is read as the not-found state of D9 (R22-S10), as the lesson page does when the lesson is gone. (b) A failure of the course request other than 404 is a page load failure, as on the lesson page (`Promise.allSettled` of course, lessons and parts); the content language is not read in a second, silent lookup. (c) The "Preview" link passes the router state `{title, courseTitle}` as the student lesson link does (R21-S4).

### Decision log

Engineer must look:

| Id | Question | Options | Choice | Reason | Undo |
|---|---|---|---|---|---|
| Q1 | Are MODIFIED requirements the issue does not list allowed? Preview sits between "Rename" and the skip link, which makes the tab-order clauses of `web-content-items` R1-S27, R14-S1, R14-S9 and `web-content-structure` R9-S15 false | (a) MODIFY R1, R14 and R9 (tab-order clauses only); (b) place Preview after the skip link or state the order in R21 only | (a) | The clauses are in scenarios that stay true otherwise; (b) leaves three scenarios false or moves the control away from "Rename" where web-content-structure R20-S12 already puts it. The existing tests that tab from "Rename" get one more Tab, checked by a fresh test-diff `reviewer` | Restore the clauses, drop the Tab in the tests, move Preview out of the outline head |
| D5 | ru label of the link | «Предпросмотр» (the established noun, 12 letters); «Посмотреть» (infinitive) | «Посмотреть» | design-code "Copy and languages" says action buttons are infinitives and lists three noun exceptions; «Предпросмотр» is not one, and `.agents/design/` is not edited | Change the ru string to «Предпросмотр» and add it to the noun exceptions of design-code (the notice keeps the word «Предпросмотр» in either case) |
| D7 | What a click on "Preview" does with unsaved changes | a plain link that skips the guard; the existing leave guard | The guard | The editor keeps changes only on Save (R8) and the preview shows saved data: a silent leave would lose them | Render "Preview" as a plain link with no guard (drop R21-S5) |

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
- The tab-order clauses of `web-content-items` R1-S27, R14-S1, R14-S9 and `web-content-structure` R9-S15 now read "Rename, then Preview".
- Strings in `en` and `ru` (4 keys: the link label, its accessible name, the back label, the notice).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-items`: ADDED R21 (the Preview link, the leave guard, the route guard, the way back) and R22 (the preview page: registry views with local state, states, content language, fit); MODIFIED R1 and R14 (tab-order clauses only).
- `web-content-structure`: MODIFIED R9 (the tab-order clause of R9-S15 only). R20 is not modified: R20-S12 already says that "Preview" joins "Rename" on its right.

`web-content-items` and `web-content-structure` are already in `FRONTEND_CAPABILITIES`; nothing is added. This is a frontend change with 2 ADDED requirements, one page.

## Impact

Frontend only, no backend, migration or dependency: a new preview page and its loader hook in `frontend/src/pages/` (and a small `frontend/src/api` reader if the existing ones do not fit), `ui/` (the link in the Button look, `LessonItemView`), `pages/StudentLessonPage.tsx` (uses `LessonItemView`, DOM unchanged), `pages/LessonPage.tsx` (the link in the head and the guard call), `App.tsx` (the route), the `en` and `ru` bundles, the existing tests named in design.md, Vitest and Playwright tests.

## Out of scope

- The share-link preview for other teachers: #378 (it reuses `LessonItemView`).
- An answer frame, a Send control or a check in the preview; a shuffle seed or any copy about the order (D3, D12).
- Preview of an unsaved draft or of the editor's typed values (D7).
- A per-page `document.title` (D10); the stale lines of the design sources (listed in design.md; `.agents/design/` is not edited).
- Restoring `?item` on return (D13); any backend change.
