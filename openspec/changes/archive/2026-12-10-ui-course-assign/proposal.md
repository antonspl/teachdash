# Assign and unassign students on the course page (issue #132)

## Clarifications

Source: issue #132. The engineer delegated every gate and question of #132 to the main agent (unattended run). The full log is `.agents/reports/ui-course-assign/clarify.md`; options and reasons are in `.agents/reports/ui-course-assign/decisions.md`.

Engineer's decisions:

1. Scope: assign and unassign students on a course page; nothing else.
2. The page follows the design code on phones too; "desktop-only" in the issue is superseded by design code #171 (`.agents/design/design-code.md`).
3. Neutral tone in both UI languages; strings are added in `en` and `ru`.
4. The change uses the pre-registered FE capability `web-course-students`, R1-R2.
5. Standing UI rules: buttons never touch fields, cards or each other; the arrow of a native select and other native parts are inset like text; controls are placed exactly where the design says.

Decided by the main agent on the engineer's delegation (reason for each: the option easiest to undo or consistent with existing pages; none is a stop-list item):

6. (D1) A "Students" section (h2) under the lessons table, one column on phones too. Undo: move the section into a tab or dialog.
7. (D2) Assign is a `Dialog` with a native `Select`, one student at a time. No bulk assign. Undo: replace the dialog body with a multi-select.
8. (D3) A quiet plus "Assign student" button under the h2 at every width. Undo: move the button into a header row.
9. (D4) Unassign asks in a confirmation dialog: the safe "Keep student" first, the danger "Unassign student" second; the body says the opened lessons close again (lesson-access R3: assigning again starts with all lessons closed). The UI only calls the existing backend unassign of #122; no backend change. Undo: drop the dialog and call `DELETE` directly.
10. (D5) A muted line "Assigned <date>" (Russian «Дата прикрепления: <date>», see 23) under the student's name. Undo: remove the line.
11. (D6) Russian verbs «Прикрепить ученика» and «Открепить», neutral tone. Undo: change the `ru` strings.
12. (D7) The student list loads when the dialog opens: the existing `listStudents()` (all pages) minus the assigned ids on the client; focus moves to the select only if it is on Cancel or on the removed "Try again" button. Undo: load with the page.
13. (D8) Empty states: in the dialog a neutral `role="status"` banner, with a "Go to students" link when the teacher has no students and a line when all students are already assigned, and a "Close" button; in the section plain text like `lessons.empty` when no student is assigned. Undo: change the copy or the banner.
14. (D9) `.agents/design/design-code.md` is updated in this PR, only the two stale places (the course screen line, "The course screen ... is the lesson list", and the Data table shapes list), by the smallest edit that makes them true; no token, radius or shadow change. This change's task 3.1 requires this edit of `.agents/design/`, so the reviewer sees it is intended. Undo: revert the lines.
15. (D10) A 404 from `GET /api/teacher/courses/{id}/students` gives the page's not-found state, stated in `web-course-students` R1 (R1-S5); web-content-structure R5-S6 is not modified. Undo: show an inline error instead.
16. (D11) After an unassign the row is removed locally; a `DELETE` 404 counts as already removed. Undo: add a reload.
17. (D12) The section shows only after the course and the lessons have loaded (web-content-structure R5-S3 and R5-S5 stay true). Undo: render it independently.
18. (D13) The select label adds the email only for students whose name is repeated. Undo: drop the email.
19. (D14) A `PUT` 404: reload the student list in the dialog and check the course; a second 404 for the course opens the page's not-found state. Undo: show a generic error.
20. (D15) R1 is assign and unassign (list, dialog, confirmation, errors); R2 is Russian, phones, keyboard and 200% zoom, modelled on web-content-structure R8 (S1-S4). Undo: merge into one requirement.
21. (D16, decided by the main agent on the engineer's delegation) The students list is a separate request with its own state, started after the course and the lessons answer (not in their `Promise.allSettled`); a 404 on it flips the page to not-found after the lessons were shown (R1-S5). Lesson reloads do not request the students. Undo: merge the request back into `allSettled`.
22. (D17, decided by the main agent on the engineer's delegation) The assigned date is `Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long' })` in the browser zone, as `JoinLinkPanel`; tests fix the zone to UTC. Undo: change the `dateStyle` option.
23. (D18, decided by the main agent on the engineer's delegation) The Russian date line is «Дата прикрепления: {{date}}», neutral for a student of any gender; the English line stays "Assigned {{date}}". Undo: change the `ru` string.
24. (D19, decided by the main agent on the engineer's delegation) The single «Открепить» button follows the written `primary-fit` rule as it is: under the name in Russian when the main container is 72rem or less; no shape change. Undo: change the shape rule.
25. (D20, decided by the main agent on the engineer's delegation) After the assign `PUT` answers 204, the dialog stays open with its busy "Assign" button and the shared `actionLock` stays held until the re-`GET` of the assigned list settles (success, 500 or 404, R1-S7), so no other action can start in that window (R1-S18). Undo: close the dialog on the 204 and specify the window.
26. (D21, decided by the main agent on the engineer's delegation) A students `GET` 404 that arrives while a lesson dialog is open or a lesson move runs replaces the page with the not-found state at once, as for the lessons request: the dialog goes with it, the late lesson answer is ignored, focus goes to the `h1` (R1-S5). Undo: defer the not-found state until the lesson action ends.
27. (D22, decided by the main agent on the engineer's delegation, code phase) Code-gate review round 1 F7: the `design-code.md` Data table lines "In Russian the four buttons sit under the title..." and "Narrow" still name only the lesson list. Options: (a) keep the smallest edit task 3.1 asked for and generalise the two lines in follow-up issue #364; (b) generalise them in this PR. Choice (a): task 3.1 limits the edit to two places and the written `primary-fit` rule already gives the students rows' placement (D19). Undo: edit the two lines. Report: `.agents/reports/ui-course-assign/code-gate-reviewer-1.md`.
28. (D23, decided by the main agent on the engineer's delegation, code phase) Visual review round 1 F3: "Assign" grows to "Assigning…" and moves "Cancel"; does R1-S9 "keeps its width" mean the exact width? Options: (a) read it as the existing design-code States rule ("its minimum width is kept"), which the shared `Button` implements for every dialog, and track the exact-width reserve in follow-up issue #357; (b) reserve the busy label in `src/ui/Button` in this PR and retake every dialog shot. Choice (a): the shared rule is unchanged and (b) changes every dialog of the app. Undo: implement #357. Report: `.agents/reports/ui-course-assign/visual-reviewer-1.md`.

## Research angles

- A, backend contract and data source (`researcher`, 2026-12-10): no backend change. `PUT` and `DELETE /api/teacher/courses/{id}/students/{sid}` return 204 with no body; `GET` is unpaginated `{id, name, assignedAt}` by name then id; 404 `NOT_FOUND` for a removed student (`PUT`), a second unassign (`DELETE`) and a bad course; 401 goes through the global session-ended handler; 403 `CSRF_INVALID` on `PUT` and `DELETE`. `GET /api/teacher/students` is paged but `listStudents()` already loads every page; there is no "unassigned students" endpoint, so the picker is a client-side difference. The course page, the `DeleteLessonDialog` confirmation pattern and the shared `Select`, `Dialog`, `StatusMessage` and `DataTable` are reused.
- B, UI (`frontend-researcher-1`, `.agents/reports/ui-course-assign/frontend-researcher-1.md`): a section under the lessons table, a dialog with a native select, a confirmation dialog for unassign; no new token, component or dependency; the section is gated on the same condition as "Add lesson".

## Why

A teacher can create courses and lessons but cannot say which students take a course in the web client. The backend (course-assignment R1-R3, closed #122) already assigns, lists and unassigns.

## What changes

- New capability `web-course-students` (R1, R2): the "Students" section of the course page, the assign dialog and the unassign confirmation, in English and Russian, on phones and by keyboard.
- Frontend only: an API module for the three endpoints, the section and two dialogs on `CoursePage`, i18n (`courseStudents` namespace), `scripts/check-scenario-coverage.sh` (add the capability), `.agents/design/design-code.md` (two lines).
- Flyway migrations: none. New dependencies: none.

## Out of scope

Bulk assign; a search or a pager in the picker; an undo of an unassign; opening or closing single lessons for a student (lesson-access); the student's own view of assigned courses; any backend change; a count of students in the section header; a "Lessons" `h2` above the lessons table.

## Impact

Specs: new `web-course-students` (2 requirements); web-content-structure R5-R8 and web-client are referenced and not modified. `scripts/check-scenario-coverage.sh`: add `web-course-students` to `FRONTEND_CAPABILITIES`. Design docs: `.agents/design/design-code.md` (the course screen bullet under "Components/Builder" and the Data table shapes, the fifth shape with an optional position slot), which the task list requires. No phase `tests` (frontend only).
