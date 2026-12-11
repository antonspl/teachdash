# Open and close lessons per student (issue #133)

## Clarifications

Source: issue #133 and `.agents/reports/ui-lesson-access/clarify.md` (the full log with options and reasons). The engineer delegated every gate and question of #133 to the main agent (unattended run).

Engineer's brief (issue #133):

1. Scope: on the page where a teacher sees a course's students, the teacher sees which lessons of the course are open or closed to one student and opens or closes a lesson for that student. The backend (`lesson-access` R1, R2) exists; this change is frontend only.
2. UI copy in `en` and `ru`, neutral tone.
3. The change uses the pre-registered FE capability `web-course-students`, R3-R4.

Decided by the main agent on the engineer's delegation (unattended run; the option easiest to undo after research; none is a stop-list item). Q numbers are `frontend-researcher-1`'s design questions, O numbers its open questions:

4. (Q1) Page or dialog: a page, new route `/teacher/courses/:courseId/students/:studentId` (options: page / dialog from a row button / expanding row). Reason: it reuses `DataTable` and touches no shared component; a dialog needs a new list component and a wider Dialog. Undo: move the list into a dialog later.
5. (Q2) Entry and title: the student's name in the course Students table becomes a `TextLink` with state `{title, courseTitle}` (precedent: Courses and admin teacher names, `design-code.md#Data table`); h1 "Lessons for <name>". Name fallback when the state is missing (pasted URL, reload): look the name up with `listCourseStudents`, as `AdminTeacherPage` does; a student not found gives the "no longer assigned" state. Options: state only (h1 falls back to "Lessons") / lookup. Reason: precedent in the code, and the teacher must see which student's access they change. Undo: drop the lookup. (Amended by 23: without state the page waits for the lookup.)
6. (Q3) Badges: closed rows show the neutral badge "Closed" with the `lock` icon (fixed meaning "a closed lesson", `design-code.md#Icons`); open rows show no badge, and the row's button reads "Close". Options: an Open success badge with `check` (widens `check`'s fixed meaning, needs a `design-code.md` edit) / a new `unlock` icon (design-code edit, new icon) / lock badge on closed rows only. Reason: no edit of `.agents/design/` and no change to a fixed icon meaning; adding an Open badge later is additive. Undo: add the Open badge with a design-code line.
7. (Q4) Control: a muted word button per row whose label flips Open / Close (Button roles: row actions are muted words); accessible name "Open lesson: <title>" / "Close lesson: <title>" (WCAG 2.5.3 label in name); no `aria-pressed`, no switch or checkbox. Undo: swap the control.
8. (Q5) Way back on desktop: nothing extra on wide; the title-bar back button below 64rem leads to the course page (focus to its h1); on wide the rail. Options: a wide-only `TextLink` to the course / nothing. Reason: same as `AdminTeacherPage` (back button only on narrow), easiest to undo. Undo: add the link.
9. (Q6) Concurrency: one request at a time on the page; pessimistic update (the row changes after the 204); one `role="status"` line above the table, cleared on the next press; after the answer focus returns to the same row's button. Undo: per-row locks. (Amended by 22: the busy button is `aria-disabled`, not natively disabled.)
10. (Q7) Copy: i18n namespace `lessonAccess`, `en` and `ru`, neutral tone, `ru` formal «вы»; it reuses `lessons.errors.gone`, `ui.loading`, `ui.tryAgain` and `errors.generic`. Keys and text in design.md "Copy".
11. (Q8) Focus walk as the sources decide: h1 on arrival; a failed press gives a danger `role="alert"` banner and focus stays on the row button; a 404 reloads the list and shows the "lesson gone" banner or the "no longer assigned" state; a load error is `ErrorWithRetry` and the retry keeps focus while pending; the phone back button leads to the course page h1.
12. (O1) No per-student "n of m open" summary in the course Students table (it would need one request per student).
13. (O2) No bulk "Open all" / "Close all" (no backend endpoint, not in the issue); follow-up issue #365.
14. (O3) Requirement split: `web-course-students` R3 = the per-student lessons page, its states and open/close; R4 = Russian, phones (360 px), keyboard, 200% zoom (the same split as R1/R2).
15. The students table rows otherwise keep their look (follow-ups #360 and #364 own their styling); only the name becomes a link.
16. #117 (`ui-parts`) is not needed: access is per (student, course, lesson), the endpoint returns lessons only, and #116 built a flat `DataTable`, not a tree.

Spec critique round 1 (`frontend-spec-critic-1.md`, F1-F8, Q1). All decided by the main agent on the engineer's delegation (unattended run); the numbers in brackets are the items of `clarify.md` "Spec critique round 1 decisions":

17. (14) The earlier spec-writer open questions 1-4 are accepted as drafted: focus after "lesson gone" goes to the next row's button, else the previous, else the `h1`; a non-404 reload failure after a 404 shows the generic error and keeps the rows with focus on the pressed button; after a successful "Try again" focus goes to the `h1`; the back label without link state is `lessons.pageTitleFallback` "Course". Question 5 is item 24.
18. (15, F1) `web-course-students` R2 is MODIFIED: R2-S3 now says each student row's name link, then its "Unassign" (the name is a link since R3-S2). The R2-S3 test changes with it (task 1.4). Undo: none needed; it follows the link.
19. (16, F2) No new `DataTable` shape and no `.agents/design/` edit. The page uses the fifth shape (the course screen's lesson list: optional muted position slot, Title, Actions; one muted word button, as in the Students section). The "Closed" badge (neutral, `lock`) sits on the title line after the title, as "Just added" sits on the name line (`design-code.md#Components/Data table`). No Access column (this amends 6 and 7: columns Lesson and Actions). Options: a badge column plus a design-code line / the badge on the title line in the existing shape. Reason: stays inside the design code, easiest to undo. The shape wording in design.md is corrected.
20. (17, F3 and Q1) Decision 8 stands: no extra way back to the course on wide screens (precedent `AdminTeacherPage`; the browser back button and the rail work). Undo: add a wide-only `TextLink` to the course.
21. (18, F4) The unpaged lessons list renders all rows (up to 100) and departs from `checklist.md` "Large lists (>50 items)", as the course page's lesson list already does; follow-up #367 applies `content-visibility` to long `DataTable` lists. The `refactoring-ui.md` reference in design.md now names its heading "1. Visual hierarchy".
22. (19, F5) The pressed row button keeps focus: `aria-disabled="true"` while its request runs (the focus-keeping pattern the design uses for "Try again"; not natively disabled, no busy label), a repeated press is ignored, the status line announces the pending action ("Opening <title>…", "Closing <title>…"), and the other row buttons are `aria-disabled` too (one request at a time). Reason: the accessibility sources prefer keeping focus. Undo: native `disabled` with focus restored after the answer.
23. (20, F6) The page shows the list only when the student's name is known: without link state it loads the lessons and the `listCourseStudents` lookup together and stays in the loading state until both answered; a failed lookup (not 404) is the load error with "Try again"; a student not in the list, or a 404 on the lookup, is the "no longer assigned" state. So the `h1` names the student whenever the buttons are live. Undo: show the list at once and keep "Lessons" as the title.
24. (22, F8) Open rows carry a visually hidden word "Open" (ru «Открыт») after the title, so the row states its access without a badge; closed rows show the visible "Closed" badge. Reason: screen-reader parity, no design-code edit. Undo: drop the hidden word.
25. (21, F7) Scenarios added or widened: `DELETE` (close) answered 404 and a 404 whose reload still lists the lesson (R3-S10), a route-guard scenario for other roles and a signed-out visitor (R3-S14, following web-auth R2). The "layout space is kept" claim of the loading state is not a spec assertion (web-content-structure R5-S3 has none); it stays a design rule in design.md and is checked in shot 7.
26. (fix-round questions) Decided by the main agent on the engineer's delegation, as drafted: the pressed button keeps its word and shows no busy label, because `Button`'s `busy` forces native `disabled`; the status line carries the pending text (copy keys `opening`, `closing`); no `src/ui` edit (undo: extend `Button` with an `aria-disabled` busy mode). The visually hidden word uses the existing visually-hidden rule, placed by the implementer, no new token. A failed name lookup (not 404) reuses the "The lessons could not be loaded." key.
27. (F9) Decided by the main agent on the engineer's delegation: no `src/ui` edit (decisions 22 and 26 stand). The row buttons do not use `reserveLabel`, so the `ariaDisabled` branch of `Button` renders the dimmed look while a request runs; the "keeps its width through `reserveLabel`" claim goes. Reason: Open/Close are close in width in en and ru (Open/Close, «Открыть»/«Закрыть»), and the dimmed look shows the one-request-at-a-time lock. Undo: a `Button` edit that lets `reserveLabel` and `ariaDisabled` combine.
28. (F10) Decided by the main agent on the engineer's delegation: design.md "UI design" records that `design-code.md#States` names "Try again" as the one `aria-disabled` exception and this page applies the same focus-keeping pattern to its row buttons while a request runs (decision 22), because focus stays on the pressed button (WCAG 2.4.3, accessibility sources); no `design-code.md` edit. Undo: native `disabled` with focus restore.

## Research angles

- A, backend contract and frontend facts (`researcher-1`): no backend change. `PUT` and `DELETE /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/access` return 204 and are idempotent (closing a closed lesson is 204); `GET /api/teacher/courses/{courseId}/students/{studentId}/lessons` returns an unpaged array `{id, title, position, open, openedAt}` in position order; a foreign course, an unassigned student, a lesson of another course or a deleted lesson give 404 `NOT_FOUND`; there is no bulk endpoint; a re-assigned student starts with all lessons closed.
- B, UI (`frontend-researcher-1`, `.agents/reports/ui-lesson-access/frontend-researcher-1.md`): a per-student page from the student's name, the course's lessons in the existing `DataTable` with a state badge and a muted Open/Close word button per row; no new token, dependency or `src/ui` component.

## Why

A teacher can assign a student to a course, but a newly assigned student sees no lesson: every lesson is closed by default. Without a screen to open lessons the teacher cannot give a student any content in the web client. The backend (lesson-access R1-R3) already opens, closes and lists.

## What changes

- `web-course-students` gains R3 (the per-student lessons page: list, open, close, states) and R4 (Russian, phones, keyboard, 200% zoom).
- `web-course-students` R2 is modified for one sentence: R2-S3's keyboard order now has each student row's name link before its "Unassign".
- Frontend only: an API module for the three endpoints, a page `/teacher/courses/:courseId/students/:studentId`, a route in `App.tsx`, the student's name in the course Students table as a link, i18n (`lessonAccess` namespace).
- Flyway migrations: none. New dependencies: none. New tokens: none. New `src/ui` components: none. `.agents/design/` is not edited.

## Out of scope

Bulk open and close of lessons (follow-up #365); a count of open lessons in the Students table; an "Open" success badge, an Access column or an `unlock` icon; a `.agents/design/` edit; per-row concurrent requests; the student's own view of lessons; any backend change; the tree of parts (#117).

## Impact

Specs: `web-course-students` gets 2 new requirements (R3, R4) and 1 modified requirement (R2, whose R2-S3 keyboard order changes because each student's name is now a link before "Unassign"; R2-S1, R2-S2 and R2-S4 are copied unchanged, R2-S2's long name still wraps and is now also a link). R1 is not modified: R1-S1 checks the name text, the date line and the "Unassign" button, which R3-S2 keeps. `lesson-access`, `web-content-structure` and `web-client` are referenced and not modified. `scripts/check-scenario-coverage.sh` already lists `web-course-students`.
