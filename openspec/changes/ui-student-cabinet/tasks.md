## 1. Student's Teachers page, route and rail (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title. Targeted Playwright: desktop-chromium, `--grep-invert zshots`.

- [x] 1.1 `api/studentTeachers.ts` (`listMyTeachers`, `Array.isArray` check) and the route `/student/teachers` under `RequireRole` STUDENT in `AppFrame`
- [x] 1.2 `StudentTeachersPage`: reading `TitleBar` with the h1 `rail.teachers`, `<FrameBanner />` under it, the teacher's name as one plain `Text` line (no `List` or `ListItem` card), loading, empty and load-error states with `ErrorWithRetry` (error and "Try again" stay while a retry is pending, the button keeps its label, `aria-disabled="true"`, focus stays on it (decision 27), focus on the button after a failed retry, on the h1 after a successful one), a non-list 200 as a load error, `LiveStatus` ("Teacher: {{name}}" or the empty text)
- [x] 1.3 `Rail.tsx`: the student's items cabinet (`home`, match `/student` with `end: true`), Teachers (`people`, `rail.teachers`, `/student/teachers`), Profile; three tab-bar columns by item count; one `aria-current` at most
- [x] 1.4 i18n: `studentTeachers.empty`, `.loadFailed`, `.announce` (en and ru)
- [x] 1.5 Update the tests that name the student's single item or two columns: `src/frame.test.tsx`, `e2e/rail.spec.ts` (ru label fit; `src/App.test.tsx` and `src/ruPages.test.tsx` not needed: they name no student item count and still pass), to the modified web-client R36-S1, S2, S12, S26
- [x] 1.6 Tests: [web-student-teachers/R1-S1] to [web-student-teachers/R1-S10], [web-client/R36-S1], [web-client/R36-S2] (three items on one row at 360 and 320, en and ru), [web-client/R36-S12], [web-client/R36-S26], [web-client/R36-S29]
- [x] 1.7 Add `web-student-teachers` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`

Slice run: `cd frontend && npx vitest run` and `npx playwright test --project=desktop-chromium --grep-invert zshots rail`, then `scripts/check-scenario-coverage.sh`.

## 2. DataTable shape without actions (frontend/)

- [x] 2.1 `DataTable`: the shape `primary-secondary-secondary` (name 2 : language 1 : time zone 1, no fit or actions track) in `presets` and `DataTable.module.css`; the Russian `@container main (max-width: 72rem)` rule leaves it alone; narrow areas `primary`, `end-top`, `end-bottom`; no new token
- [x] 2.2 Tests: a DataTable unit test for the shape, [web-client/R38-S5], [web-client/R38-S6] (browser fixture at main widths 64rem, 72rem and just above, Russian copy), and re-check [web-client/R38-S2], [web-client/R38-S4], [web-client/R40-S1] still hold

Slice run: Vitest for the DataTable and targeted Playwright (desktop-chromium, `--grep-invert zshots`) for the data table fixtures, then `scripts/check-scenario-coverage.sh`.

## 3. Admin's teacher page and the name link (frontend/)

- [x] 3.1 `api/adminTeachers.ts`: `listTeacherStudents(id)` with `encodeURIComponent` and an `Array.isArray` check; `active` listed on the student response type in this file (a contract field the page does not use); no `fetchAllPages`
- [x] 3.2 `AdminTeachersPage`: the teacher's name is a `TextLink` to `/admin/teachers/<id>` with state `{title, from}` (`from` is the `/admin` query string; no active flag); row actions, "Just added" and the issued-link row unchanged
- [x] 3.3 `AdminTeacherPage` and the route `/admin/teachers/:teacherId` under `RequireRole` ADMIN: `PageHeader` with the count phrase (number and word joined by U+00A0) and `<FrameBanner />` under the h1, the table of the new shape (no badge or status), title from state or the parallel `listTeachers()` lookup (fallback "Teacher"), the lookup also when the students list is empty, for the active flag (loading text and no announcement while it is pending), back button below 64rem to `/admin${from}` only when `from` starts with `?`, else `/admin`, the students 404 as the only not-found signal (also on a retry), a non-list 200 as a load error, loading, empty, deactivated-teacher, load-error and not-found states, retry paths (pending keeps the error and "Try again", which keeps its label, `aria-disabled="true"` and focus (decision 27), failed retry focus on "Try again", success or 404 focus on the h1, retry resends the lookup when title or flag is unknown), `LiveStatus`
- [x] 3.4 i18n: `adminTeacher.*` with the count plurals (en `_one`, `_other`; ru `_one`, `_few`, `_many`, `_other`) as in design.md "Copy"
- [x] 3.5 Tests: [web-admin-teachers/R1-S1] (update for the link), [web-admin-teachers/R7-S1] to [web-admin-teachers/R7-S15], and [web-client/R36-S11] on both new pages (a test in each page); update the `AdminTeachersPage` tests for the link; the link and Tab-order checks are in the new `e2e/adminTeacher.spec.ts` and `e2e/adminTeachers.spec.ts` needed no change
- [x] 3.6 Fix round after the PR-level reviews: code-gate-reviewer-1 F1, F3-F6, F9 and visual-reviewer-1 F1, F2, F5; final set retaken
- [x] 3.7 Fix round 2 after the PR-level reviews: code-gate-reviewer-2 F6/F14, F13, F15, F16, F17, F19 and visual-reviewer-2 F7, F8; crop 11 and the set retaken

Slice run: Vitest for both admin pages and targeted Playwright (desktop-chromium, `--grep-invert zshots`) for the admin teacher page (open from the row, back keeps q and page, reload and direct open, 404, ru 1024 and 1232), then `scripts/check-scenario-coverage.sh`.

## 4. Design docs and visual review (frontend/)

- [x] 4.1 Edit `.agents/design/design-code.md` (decision 19): "Components/Rail and phone tab bar" (the student's items cabinet, Teachers, Profile; Teachers by #36; the tab-bar columns follow the item count, 3 for the teacher and the student, 2 for the admin), "Components/Data table" (the shape `primary-secondary-secondary`: no fit or actions column, 2 : 1 : 1, no Russian actions line), "Components/Rail" (the student cabinet title "is not a rail item" line), and the Russian rail labels line if it changes; no Badge or Copy line (decision 21); `.agents/design/index.md` only if a heading changes. No token, radius or shadow changes
- [x] 4.2 The final shot set of design.md "Shot list" (11 shots at 1280x800) for the visual review; the live-check items 1-10 go to the PR "Live check" block written by the orchestrator after the final shot set; a person does them before or at the final review, the visual-reviewer covers the shots (decision 26)

## 5. Workflow follow-up

- [x] 5.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice
- [ ] 5.2 Visual review of the agreed shot list and the live-check items
- [ ] 5.3 Code review gate
- [ ] 5.4 Archive the change in the same PR (sync `web-client` R36 and R38, `web-admin-teachers` R1 and R7, and the new `web-student-teachers` spec)
- [ ] 5.5 Mark the PR ready for the final code owner review
