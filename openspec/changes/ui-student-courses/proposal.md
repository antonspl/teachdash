# Student course list and lesson list (issue #134)

## Clarifications

Source: issue #134 ("[FE] ui-student-courses: student course list and lesson list"), built on the backend of #124 (student-content R1, R2). The engineer delegated every gate and question of #134 to the main agent; the run is unattended. The engineer made no decision beyond the issue. The full log is `.agents/reports/ui-student-courses/clarify.md`.

Decided by the main agent on the engineer's delegation (each takes the option easiest to undo, or the researcher's recommendation where it is the pattern already in the code):

1. Routes: `/student` becomes the course list and the lesson list of one course is a separate route `/student/courses/:courseId`, under `RequireRole STUDENT` in `AppFrame`. Undo: expand the lessons in place on `/student`.
2. The h1 of `/student` stays `cabinet.student` ("Student cabinet"); the rail and tab-bar item becomes "Home" (`rail.home`, Russian «Главная»), current on `/student` (exact) and on `/student/courses/*`. Undo: keep the old item label.
3. An open lesson is a plain row, not a link, until #135 gives lessons a route. Undo: make the row a link in #135.
4. The open mark is the word "Open" only (no new icon); a closed lesson is the `lock` icon, muted text and the word "Closed", not a link and not focusable. The words reuse `lessonAccess.state.open` and `.closed`. Undo: add an `unlock` icon.
5. Course link style: accent colour, weight 600, the underline offset of the Courses table link. Undo: text colour with a chevron.
6. Width: both pages are capped at `--home-width` (44rem, an existing token); the issue says "about 44rem".
7. A course row shows the title only, no language line.
8. No `LiveStatus`: the h1 takes focus on arrival and after a successful retry, and that is the only announcement. Checked: no web-client requirement or design-code rule demands a load announcement for list pages. Undo: add a count announcement.
9. The title of the lesson page comes from router state, else a parallel `GET /api/student/courses` lookup, else the fallback "Course" (`lessons.pageTitleFallback`, Russian «Курс»).
10. An empty course list shows a generic text with no link to Teachers. Undo: add the link.
11. The lesson route for an open lesson is deferred to #135; the rail relabel and its test updates are in this change.
12. The "no student text at 13px" review item: the state word uses `--text-base`. The single "Short link list" line of `.agents/design/design-code.md` changes from `--text-small` to `--text-base` in this PR; no token, radius or shadow value changes.
13. The "To-do icon size and alignment" review item belongs to homework status (#135, #56) and is out of scope here.
14. `web-student-content` is not in `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`, although the issue says it is pre-registered; this change adds it (a task), as `ui-student-cabinet` did for `web-student-teachers`.

## Research angles

- A, current system (`researcher`): `GET /api/student/courses` returns an unpaged array `{id, title, instructionLanguage, targetLanguage|null}`, newest assignment first; `GET /api/student/courses/{courseId}/lessons` returns an unpaged array `{id, title, open}` in position order, closed lessons included; a course that is not assigned, unknown or malformed gives 404 `NOT_FOUND`, a teacher or admin 403, no session 401. No frontend code calls these endpoints; `/student` is a title-only stub; there is no single-course endpoint, so the lesson page title needs state or the list. The teacher side's `StudentLessonsPage` is the only open/closed precedent. `StudentTeachersPage` is the template for load, retry and focus. Conclusion: no backend change; the rail relabel breaks web-client R36 scenarios and several tests, so a MODIFIED delta is needed.
- B, UI (`frontend-researcher-1`, `.agents/reports/ui-student-courses/frontend-researcher-1.md`): both pages are built from `src/ui` parts; one new short-link-list component and one new `Page` layout (`--home-width`); no new token, radius, shadow or dependency; no stop-list item.

## Why

A student has no way to see their courses or lessons: `/student` is only a title. The backend serves both lists (student-content R1, R2).

## What changes

- New capability `web-student-content` (R1 the course list on `/student`, R2 the lesson list on `/student/courses/:courseId`).
- `web-client` R36 (modified): the student's rail and tab-bar item is "Home" (Russian «Главная»), current on `/student` and `/student/courses/*`.
- Frontend only: the course list in `CabinetPage`, a lesson list page, two API modules, one route, the Home label, a short link list component, a `Page` layout, i18n, one line of `.agents/design/design-code.md`.

## Out of scope

A lesson page and a link from an open lesson (#135); homework status and the To-do icon size and alignment (#135, #56); a link from the empty course list to Teachers; a language line or a count on a course row; a load announcement; any backend change; any token, radius or shadow change; the teacher's side.

## Impact

Specs: new `web-student-content` (R1, R2); modified `web-client` R36 (3 requirements). Tests that read the old label «Кабинет ученика» / `cabinet.student` as the rail item change (`frontend/src/frame.test.tsx`, `e2e/rail.spec.ts`, `e2e/russianFit.spec.ts`; the h1 references stay valid). `scripts/check-scenario-coverage.sh`: add `web-student-content` to `FRONTEND_CAPABILITIES`. Design docs: `.agents/design/design-code.md`, the "Short link list" line only.
