# Student course list and lesson list (issue #134)

## Clarifications

Source: issue #134 ("[FE] ui-student-courses: student course list and lesson list"), built on the backend of #124 (student-content R1, R2). The engineer delegated every gate and question of #134 to the main agent; the run is unattended. The engineer made no decision beyond the issue. The full log is `.agents/reports/ui-student-courses/clarify.md`.

Decided by the main agent on the engineer's delegation (each takes the option easiest to undo, or the researcher's recommendation where it is the pattern already in the code):

1. Routes: `/student` becomes the course list and the lesson list of one course is a separate route `/student/courses/:courseId`, under `RequireRole STUDENT` in `AppFrame`. Undo: expand the lessons in place on `/student`.
2. The h1 of `/student` stays `cabinet.student` ("Student cabinet"); the rail and tab-bar item becomes "Home" (`rail.home`, Russian «Главная»), current on `/student` (exact) and on `/student/courses/*`. Undo: keep the old item label.
3. An open lesson is a plain row, not a link, until #135 gives lessons a route; its text is regular weight at `--text-base` (see decision 15). Undo: make the row a link in #135.
4. The open mark is the word "Open" only (no new icon); a closed lesson is the `lock` icon, muted text and the word "Closed", not a link and not focusable. The words reuse `lessonAccess.state.open` and `.closed`. Undo: add an `unlock` icon.
5. Course link style: accent colour, weight 600, the underline offset of the Courses table link. Undo: text colour with a chevron.
6. Width: both pages are capped at `--home-width` (44rem, an existing token); the issue says "about 44rem".
7. A course row shows the title only, no language line.
8. No `LiveStatus`: the h1 takes focus on arrival and after a successful retry, and that is the only announcement. Checked: no web-client requirement or design-code rule demands a load announcement for list pages. Undo: add a count announcement.
9. The title of the lesson page comes from router state, else a parallel `GET /api/student/courses` lookup, else the fallback "Course" (`lessons.pageTitleFallback`, Russian «Курс»).
10. An empty course list shows a generic text with no link to Teachers, and the empty states of both pages have no `src/ui` action. This departs from C14 ("empty states are text plus a `src/ui` action"), which design-code `#States` allows "where there is one"; it is stated in the design.md "Design rules in play" excerpt, decided on the engineer's delegation (unattended run). A student with no teacher can only wait; accepted. Undo: add the link.
11. The lesson route for an open lesson is deferred to #135; the rail relabel and its test updates are in this change.
12. The "no student text at 13px" review item: the state word uses `--text-base`. In `.agents/design/design-code.md` the "Short link list" line changes (state at `--text-base`; the closed row regular weight, the open row a non-link plain row, name weight 600 only for a course link) and the rail lines that name the student's cabinet item change to Home (task 2.1); no token, radius or shadow value changes.
13. The "To-do icon size and alignment" review item belongs to homework status (#135, #56) and is out of scope here.
14. `web-student-content` is not in `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`, although the issue says it is pre-registered; this change adds it (a task), as `ui-student-cabinet` did for `web-student-teachers`.
15. The open, non-link lesson row uses regular weight (not 600) at `--text-base`: decided by the orchestrator on the engineer's delegation (unattended run). Reason: a non-interactive row must not look like a link before #135; #135 restyles the row when it becomes a link. Undo: weight 600.
16. Spec critique round 1 (F1-F7): fixed as the critic proposed. The title on the lesson page is taken from the router state only when it is a non-empty string (else the lookup runs); on a lessons 404 the h1 is the fallback "Course" whatever the state; the lessons response alone ends loading and the lookup only fills the title. The Profile page's Back label for a student stays "Student cabinet" (`cabinetTitle.STUDENT`, `ProfilePage.tsx`), while the rail says "Home"; kept.
17. Engineer's decision (2026-12-11, answering the question the code phase was parked on): `/student` now requests `/api/student/courses`, so the fetch fixtures of exactly `frontend/src/App.test.tsx`, `frontend/src/languageSwitch.test.tsx` and `frontend/src/pages/StudentTeachersPage.test.tsx` each get one line answering that route with `[]`; no assertion, scenario or other existing test changes.
18. Engineer's decision (2026-12-11, answering the second park of the code phase, "Allow the one-line fetch-fixture edit in frontend/src/auth/sessionEnded.test.tsx, and reopen #134?": "Разрешаю, продолжай"): the fetch fixture of `frontend/src/auth/sessionEnded.test.tsx` gets one line answering `/api/student/courses` with `[]` (a student lands on `/student`, whose 401 from the fixture ended the session mid-test; the file failed 19 of 20 runs alone); no assertion or scenario changes. No other existing test changes.
19. Visual review round 1 F3: the `home` layout is described in design.md as left-aligned beside the rail, as every framed page (`AppFrame` sets `margin-inline: 0`), not centred; the code is unchanged. Decided by the orchestrator on the engineer's delegation (unattended run). Reason: design-code "Layout and screens" allows centred or left-aligned, and matching the other framed pages is easiest to undo. Undo: centre the `home` layout in `AppFrame`.
20. Visual review round 1 F2: the join status above the course list (`student-home-joined.png`, R1-S7) is added to the design.md shot list as crop 10. Decided by the orchestrator on the engineer's delegation (unattended run). Reason: the change gives it new spacing. Undo: drop the crop.

## Research angles

- A, current system (`researcher`): `GET /api/student/courses` returns an unpaged array `{id, title, instructionLanguage, targetLanguage|null}`, newest assignment first; `GET /api/student/courses/{courseId}/lessons` returns an unpaged array `{id, title, open}` in position order, closed lessons included; a course that is not assigned, unknown or malformed gives 404 `NOT_FOUND`, a teacher or admin 403, no session 401. No frontend code calls these endpoints; `/student` is a title-only stub; there is no single-course endpoint, so the lesson page title needs state or the list. The teacher side's `StudentLessonsPage` is the only open/closed precedent. `StudentTeachersPage` is the template for load, retry and focus. Conclusion: no backend change; the rail relabel breaks web-client R36 scenarios and several tests, so a MODIFIED delta is needed.
- B, UI (`frontend-researcher-1`, `.agents/reports/ui-student-courses/frontend-researcher-1.md`): both pages are built from `src/ui` parts; one new short-link-list component and one new `Page` layout (`--home-width`); no new token, radius, shadow or dependency; no stop-list item.

## Why

A student has no way to see their courses or lessons: `/student` is only a title. The backend serves both lists (student-content R1, R2).

## What changes

- New capability `web-student-content` (R1 the course list on `/student`, R2 the lesson list on `/student/courses/:courseId`).
- `web-client` R36 (modified): the student's rail and tab-bar item is "Home" (Russian «Главная»), current on `/student` and `/student/courses/*`.
- Frontend only: the course list in `CabinetPage`, a lesson list page, two API modules, one route, the Home label, a short link list component, a `Page` layout, i18n, a few lines of `.agents/design/design-code.md`.

## Out of scope

A lesson page and a link from an open lesson (#135); homework status and the To-do icon size and alignment (#135, #56); a link from the empty course list to Teachers; a language line or a count on a course row; a load announcement; any backend change; any token, radius or shadow change; the teacher's side.

## Impact

Specs: new `web-student-content` (R1, R2); modified `web-client` R36 (3 requirements). Every test that reads the rail item by the cabinet name («Кабинет ученика» / `cabinet.student`) changes: `frontend/src/frame.test.tsx` (the tables near lines 152 and 1091), `e2e/rail.spec.ts` (near 457, 832, 892, 912, 1688), `e2e/join.spec.ts` (near 119) and `e2e/russianFit.spec.ts`; the h1 references stay valid. `scripts/check-scenario-coverage.sh`: add `web-student-content` to `FRONTEND_CAPABILITIES`. Design docs: `.agents/design/design-code.md`, the "Short link list" line and the rail lines that name the student's cabinet item (task 2.1).
