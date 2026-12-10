# Student's teachers and the admin's view of a teacher's students (issue #36)

## Clarifications

Source: issue #36 (part 6 of the split of #6). The engineer delegated every gate and question of #36 to the main agent ("Ок. Делай 36 в режиме оркестратора unattended"); the run is unattended. The full log is `.agents/reports/ui-student-cabinet/clarify.md`.

Decided by the main agent on the engineer's delegation:

1. Student view: a separate page `/student/teachers` with a "Teachers" item in the rail and the phone tab bar (#57 plans it; #35 added Students the same way). Undo: move the content into a section of `/student`.
2. Admin entry point: a teacher page `/admin/teachers/:id`, opened from the teacher's row, with a title bar, a back button and a data table. Undo: replace the page with a dialog from a row action.
3. The admin's list of a teacher's students is read-only; no admin action on a student. Undo: add a row action later.
4. Out: the admin's email search of a student (student-enrolment R6) and the admin view of one student's teacher; follow-up issue #348. Undo: fold #348 into a later change.
5. Out: removing a student (stays with #121, decision 2 of #35).
6. Out: the #144 remainder (changing a student's language from the student details) stays in #144.

Decided by the orchestrator on the engineer's delegation (unattended run); each takes the option easiest to undo:

7. Title and state of `/admin/teachers/:id` with no backend change: the row's link state, then a lookup in the teachers list when the state is missing. Refined by decision 11, so the spec has one rule: the students 404 is the only not-found signal; the lookup only fills the title and the active flag.
8. Admin entry (Q7): the teacher's name in the row becomes a link (its accessible name is the visible name; it also opens in a new tab, which takes the lookup path). Undo: replace the link with a row action.
9. Students table (Q9): a new DataTable shape `primary-secondary-secondary` (revised by 21: no badge). Columns: Name with the email under it, Native language, Time zone; table label "Students", reusing `students.table` and `students.columns.*`. No actions column, follow row, search or pager (the list is not paged). Undo: a status column.
10. Back on phones: the row link carries the `/admin` query string in its state and back returns to `/admin${from}`, keeping search and page. No back button at 64rem and wider. Focus is not restored to the row link; the frame focuses the h1 (web-client R36). Undo: go back to plain `/admin`.
11. Direct open and reload (refines 7): the lookup runs in parallel with the students request; the students 404 is the only not-found signal; the lookup only fills the title and the active flag (refined by 24: the flag comes from the lookup only); on a miss the title is "Teacher" / «Учитель». Undo: make the page wait for the lookup.
12. Student page body (Q3): the teacher's name (weight 600) under a reading `TitleBar` (revised by 22: a plain line, not a `ListItem` card); no count, no back button, no teacher details. Undo: a section on `/student`.
13. Student empty, loading and error (Q4, Q5): empty "You do not have a teacher. To join one, open the link the teacher gave you." / «У вас нет учителя. Чтобы присоединиться, откройте ссылку, которую вам дал учитель.», no action and no "yet" (`[]` also means a released student); loading `ui.loading`; error `ErrorWithRetry` "Your teacher could not be loaded." / «Не удалось загрузить учителя.». Undo: copy change.
14. Teacher page title and count (Q8): the title is the teacher's name; the count is a phrase with plurals ("3 students"; ru ученик/ученика/учеников), deliberately unlike the bare number of the Teachers page; below 64rem the parent line "Teachers" and a back button. Undo: the bare number.
15. Teacher page states (Q10): empty "This teacher has no students yet." / «У учителя пока нет учеников.»; deactivated teacher "This teacher is deactivated and has no students." / «Учитель деактивирован, учеников у него нет.»; error `ErrorWithRetry` with `students.loadFailed` and no count; not found an inline danger `StatusMessage` "This teacher could not be found." / «Учитель не найден.» with a `TextLink` "Back to Teachers" / «К списку учителей» to `/admin` and the title fallback. Undo: render `NotFoundPage`.
16. Focus and live region (Q6): the h1 takes focus on arrival (as the frame does) and after a successful "Try again"; a `LiveStatus` announces each load or retry (student "Teacher: {{name}}" or the empty text; admin the count text or the empty text). Undo: drop the h1 focus after a retry.
17. Rail (Q1, Q2): `people` icon, existing key `rail.teachers`; order cabinet, Teachers, Profile; the cabinet item is current on `/student` only (`end: true`); `/student` is otherwise unchanged. Undo: remove the item.
18. Routes (Q11): `/student/teachers` under `RequireRole STUDENT`, `/admin/teachers/:teacherId` under `RequireRole ADMIN`, both in `AppFrame`; the id goes through `encodeURIComponent`.
19. `.agents/design/design-code.md` is edited in the same PR: the rail section (student items), the tab-bar column count and the DataTable shapes. No token, radius or shadow changes. Undo: revert those lines.
20. Spec placement: new capability `web-student-teachers` (R1); `web-admin-teachers` R7 (new) and R1 (modified: the name is a link); `web-client` R36 (modified: student items, current match, three columns) and R38 (modified: the no-actions shape, needed for its scenarios; R39 stays). Five requirements. Undo: move the requirements into other capabilities.

Decided by the orchestrator on the engineer's delegation (unattended run), after spec critique round 1 (`.agents/reports/ui-student-cabinet/frontend-spec-critic-1.md`); full text in `clarify.md`:

21. Q1 / F4 (revises 9): drop the student "Deactivated" badge, its key `adminTeacher.deactivated`, scenario and live-check item: no backend path deactivates an enrolled student. The table keeps Name (email under), Native language, Time zone and the no-actions shape. Undo: add the badge with the feature that can deactivate a student.
22. Q2 / F7 (revises 12): the student page shows the teacher's name as a plain line on the page background, with no bordered `ListItem` card. Undo: wrap it in `ListItem`.
23. F3 / F5c, retry paths on both pages: while a retry is pending the error and its "Try again" stay, the button busy (web-client R29), focus on the same button; a failed retry leaves focus on "Try again"; a retry answering 404 shows the not-found state and focuses the h1; a successful retry focuses the h1 and shows the table or the empty text; a retry also resends the `listTeachers()` lookup when the title or the active flag is still needed and unknown; a 200 whose body is not a list is a load error (a scenario on both pages). Revised by 27.
24. F2 / F8 (refines 11): navigation state supplies only the title and the back target, never the active flag. The lookup runs when there is no state or when the students list is empty. While the list is empty and the lookup is pending the page shows the loading text and announces nothing; when the lookup settles (found, missing or failed) it shows the sentence and announces it once; an unknown flag says "no students yet". With state and a non-empty list no lookup request goes out. The back target `from` is used only when it starts with `?`; otherwise back goes to `/admin`. Undo: take the flag from the state.
25. F6: the count joins the number and the word with U+00A0 in en and ru (design-code "Copy and languages"); R7-S3 compares the exact text. The `adminTeachers.search.found_*` precedent with a plain space is outside this change. Undo: a plain space.
26. F9b: the live-check items go to the PR "Live check" block, which the orchestrator writes after the final shot set; a person does them before or at the final review, and the visual-reviewer covers the shots. Under a delegated code gate the live check is not done before the final review (workflow.md).
27. Code-phase fix round (revises 23; code-gate-reviewer-1 F1, F2, visual-reviewer-1 F5): while a retry is pending, "Try again" is not a web-client R29 busy button (R29 excludes "Try again" and stays unchanged; no MODIFIED R29). The button keeps its label, stays focusable and in the tab order, is `aria-disabled="true"` (not natively `disabled`), presses are ignored and focus stays on it. Reason: a natively disabled button drops focus to `<body>` in Chromium and WebKit. Undo: make it natively disabled with a busy label under a MODIFIED R29 and move focus to the h1 while pending.
28. Code-phase fix round (code-gate-reviewer-1 F7, visual-reviewer-1 F3, F4): the student empty text uses the muted `Text` default, as the neighbouring pages' empty and loading texts, not `--color-text`; the gap between the error banner and "Try again" is `--space-block`, as the shared `ErrorWithRetry` has everywhere. Reason: the plan, not the built page, was out of line with the shared components. Undo: a body-colour empty text and an inline gap.
29. Code-phase fix round 2 (code-gate-reviewer-2 F16, refines 27): the pending "Try again" has `aria-disabled="true"` only, no `aria-busy` (web-client R29's `aria-busy` is for busy buttons, which "Try again" is not). Undo: add `aria-busy` and name it in the scenarios.
30. Code-phase fix round 2 (visual-reviewer-2 F7, F8, code-gate-reviewer-2 F13, F15, F17): the look of the pending "Try again": its label and edge are dimmed with the existing `--opacity-disabled` token while its focus ring stays at full contrast (WCAG 1.4.11, 3:1), the cursor is `not-allowed`, it shows no hover or press fill, and it still takes pointer events so a second click keeps focus on it. Undo: dim the whole button.

## Research angles

- A, backend contract (`researcher`, 2026-12-10): `GET /api/student/teachers` returns a plain array `[{id,name}]`, at most one, `[]` for none, a deactivated teacher or a removal. `GET /api/admin/teachers/{id}/students` returns a plain array (not `{items,total}`), no paging, no cap, sorted by name then id; items `{id,name,email,timeZone,active,nativeLanguage?}`; a deactivated teacher gives 200 `[]`; a non-teacher, unknown or malformed id gives 404 `NOT_FOUND`; 403 for teacher and student callers. There is no `GET /api/admin/teachers/{id}`, so the title comes from the row's state or a lookup through `listTeachers()` (decisions 7, 11). Everything is served already (student-enrolment R3, R5); no backend change.
- B, UI (`frontend-researcher-1`, `.agents/reports/ui-student-cabinet/frontend-researcher-1.md`): both screens are built from existing `src/ui` parts with no new token, radius, shadow or dependency. The cabinet item needs `end: true`; `data-columns` becomes 3 without CSS change; a visible status last column would break the Russian actions rule at 64-72rem, hence the new DataTable shape; the CoursesPage and CoursePage pattern (name link with state, title fallback, back button below 64rem, inline not-found) is reused.

## Why

A student cannot see who their teacher is, and an admin cannot see which students a teacher has. The backend endpoints exist (student-enrolment R3, R5).

## What changes

- New capability `web-student-teachers` (R1): the page `/student/teachers`.
- `web-admin-teachers`: R7 (new) the teacher page `/admin/teachers/<id>`; R1 (modified) the teacher's name is a link.
- `web-client`: R36 (modified) the student's rail and tab-bar items, their current match and three tab-bar columns; R38 (modified) the DataTable shape with no fit or actions column.
- Frontend only: `StudentTeachersPage`, `AdminTeacherPage`, two API modules, routes, the rail item, one DataTable shape, i18n, `.agents/design/design-code.md`.

## Out of scope

Removing a student (#121); the #144 remainder; the admin's email search of a student and the admin view of one student's teacher (#348); an admin action on a student; paging, search or a status column of the teacher's students; teacher details on the student's page; a backend `GET /api/admin/teachers/{id}`; follow-ups #340-#347 and #322-#324.

## Impact

Specs: new `web-student-teachers`; modified `web-admin-teachers` R1 and new R7; modified `web-client` R36 and R38 (5 requirements). Tests that name the student's single item or two tab-bar columns change (`frame.test.tsx`, `e2e/rail.spec.ts`, `App.test.tsx`, `ruPages.test.tsx`; the web-client R36 scenarios named above). `scripts/check-scenario-coverage.sh`: add `web-student-teachers` to `FRONTEND_CAPABILITIES`. Design docs: `.agents/design/design-code.md` (rail, tab bar, data table shapes).
