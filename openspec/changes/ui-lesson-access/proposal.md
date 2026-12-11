# Open and close lessons per student (issue #133)

## Clarifications

Source: issue #133 and `.agents/reports/ui-lesson-access/clarify.md` (the full log with options and reasons). The engineer delegated every gate and question of #133 to the main agent (unattended run).

Engineer's brief (issue #133):

1. Scope: on the page where a teacher sees a course's students, the teacher sees which lessons of the course are open or closed to one student and opens or closes a lesson for that student. The backend (`lesson-access` R1, R2) exists; this change is frontend only.
2. UI copy in `en` and `ru`, neutral tone.
3. The change uses the pre-registered FE capability `web-course-students`, R3-R4.

Decided by the main agent on the engineer's delegation (unattended run; the option easiest to undo after research; none is a stop-list item). Q numbers are `frontend-researcher-1`'s design questions, O numbers its open questions:

4. (Q1) Page or dialog: a page, new route `/teacher/courses/:courseId/students/:studentId` (options: page / dialog from a row button / expanding row). Reason: it reuses `DataTable` and touches no shared component; a dialog needs a new list component and a wider Dialog. Undo: move the list into a dialog later.
5. (Q2) Entry and title: the student's name in the course Students table becomes a `TextLink` with state `{title, courseTitle}` (precedent: Courses and admin teacher names, `design-code.md#Data table`); h1 "Lessons for <name>". Name fallback when the state is missing (pasted URL, reload): look the name up with `listCourseStudents`, as `AdminTeacherPage` does; a student not found gives the "no longer assigned" state. Options: state only (h1 falls back to "Lessons") / lookup. Reason: precedent in the code, and the teacher must see which student's access they change. Undo: drop the lookup.
6. (Q3) Badges: closed rows show the neutral badge "Closed" with the `lock` icon (fixed meaning "a closed lesson", `design-code.md#Icons`); open rows show no badge, and the row's button reads "Close". Options: an Open success badge with `check` (widens `check`'s fixed meaning, needs a `design-code.md` edit) / a new `unlock` icon (design-code edit, new icon) / lock badge on closed rows only. Reason: no edit of `.agents/design/` and no change to a fixed icon meaning; adding an Open badge later is additive. Undo: add the Open badge with a design-code line.
7. (Q4) Control: a muted word button per row whose label flips Open / Close (Button roles: row actions are muted words); accessible name "Open lesson: <title>" / "Close lesson: <title>" (WCAG 2.5.3 label in name); no `aria-pressed`, no switch or checkbox. Undo: swap the control.
8. (Q5) Way back on desktop: nothing extra on wide; the title-bar back button below 64rem leads to the course page (focus to its h1); on wide the rail. Options: a wide-only `TextLink` to the course / nothing. Reason: same as `AdminTeacherPage` (back button only on narrow), easiest to undo. Undo: add the link.
9. (Q6) Concurrency: one request at a time on the page; pessimistic update (the row changes after the 204); one `role="status"` line above the table, cleared on the next press; after the answer focus returns to the same row's button. Undo: per-row locks.
10. (Q7) Copy: i18n namespace `lessonAccess`, `en` and `ru`, neutral tone, `ru` formal «вы»; it reuses `lessons.errors.gone`, `ui.loading`, `ui.tryAgain` and `errors.generic`. Keys and text in design.md "Copy".
11. (Q8) Focus walk as the sources decide: h1 on arrival; a failed press gives a danger `role="alert"` banner and focus stays on the row button; a 404 reloads the list and shows the "lesson gone" banner or the "no longer assigned" state; a load error is `ErrorWithRetry` and the retry keeps focus while pending; the phone back button leads to the course page h1.
12. (O1) No per-student "n of m open" summary in the course Students table (it would need one request per student).
13. (O2) No bulk "Open all" / "Close all" (no backend endpoint, not in the issue); follow-up issue #365.
14. (O3) Requirement split: `web-course-students` R3 = the per-student lessons page, its states and open/close; R4 = Russian, phones (360 px), keyboard, 200% zoom (the same split as R1/R2).
15. The students table rows otherwise keep their look (follow-ups #360 and #364 own their styling); only the name becomes a link.
16. #117 (`ui-parts`) is not needed: access is per (student, course, lesson), the endpoint returns lessons only, and #116 built a flat `DataTable`, not a tree.

## Research angles

- A, backend contract and frontend facts (`researcher-1`): no backend change. `PUT` and `DELETE /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/access` return 204 and are idempotent (closing a closed lesson is 204); `GET /api/teacher/courses/{courseId}/students/{studentId}/lessons` returns an unpaged array `{id, title, position, open, openedAt}` in position order; a foreign course, an unassigned student, a lesson of another course or a deleted lesson give 404 `NOT_FOUND`; there is no bulk endpoint; a re-assigned student starts with all lessons closed.
- B, UI (`frontend-researcher-1`, `.agents/reports/ui-lesson-access/frontend-researcher-1.md`): a per-student page from the student's name, the course's lessons in the existing `DataTable` with a state badge and a muted Open/Close word button per row; no new token, dependency or `src/ui` component.

## Why

A teacher can assign a student to a course, but a newly assigned student sees no lesson: every lesson is closed by default. Without a screen to open lessons the teacher cannot give a student any content in the web client. The backend (lesson-access R1-R3) already opens, closes and lists.

## What changes

- `web-course-students` gains R3 (the per-student lessons page: list, open, close, states) and R4 (Russian, phones, keyboard, 200% zoom).
- Frontend only: an API module for the three endpoints, a page `/teacher/courses/:courseId/students/:studentId`, a route in `App.tsx`, the student's name in the course Students table as a link, i18n (`lessonAccess` namespace).
- Flyway migrations: none. New dependencies: none. New tokens: none. New `src/ui` components: none. `.agents/design/` is not edited.

## Out of scope

Bulk open and close of lessons (follow-up #365); a count of open lessons in the Students table; an "Open" success badge or an `unlock` icon; per-row concurrent requests; the student's own view of lessons; any backend change; the tree of parts (#117).

## Impact

Specs: `web-course-students` gets 2 new requirements (R3, R4); R1-R2 are not modified except that the student's name in R1-S1's rows is now a link, which the new R3-S1 states and R1's scenarios do not contradict (R1-S1 checks the name text, the date line and the "Unassign" button). `lesson-access`, `web-content-structure` and `web-client` are referenced and not modified. `scripts/check-scenario-coverage.sh` already lists `web-course-students`.
