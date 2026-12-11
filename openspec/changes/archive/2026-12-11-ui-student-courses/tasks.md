## 1. Course list, lesson list, route and rail (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title. Targeted Playwright: desktop-chromium, `--grep-invert zshots`.

- [x] 1.1 `api/studentCourses.ts` (`listMyCourses`, `listMyLessons` with `encodeURIComponent` and an `Array.isArray` check) and the route `/student/courses/:courseId` under `RequireRole` STUDENT in `AppFrame`
- [x] 1.2 `src/ui` short link list and the `Page` layout `home` (`--home-width`); no new token; the row's state word uses `--text-base`
- [x] 1.3 `CabinetPage`: the h1 `cabinet.student`, `FrameBanner` and the join status stay; under them the course list (title-only links in accent, weight 600, underline offset, with router state `{title}`), loading, empty (no link) and load-error states with `ErrorWithRetry` (pending "Try again" is `aria-disabled="true"`, label and focus kept; focus on the h1 after a successful retry, on "Try again" after a failed one), a non-list 200 as a load error; no `LiveStatus`
- [x] 1.4 `StudentCoursePage`: the h1 from router state (only a non-empty string title), else a parallel `listMyCourses()` lookup, else `lessons.pageTitleFallback`; the lessons response alone ends loading and the lookup only fills the title; the lessons in backend order with the Open mark (word only, plain row, regular weight at `--text-base`) and the Closed mark (`lock`, muted, word, not a link, not focusable); loading, empty, load-error and not-found (the lessons 404 only, also on a retry, with the fallback h1 whatever the state; `StatusMessage` and a "Go to Home" `TextLink`) states; below 64rem a title bar with a back button to `/student` and the parent line "Home"; no `LiveStatus`
- [x] 1.5 `Rail.tsx`: the student's first item gets the label `rail.home`, icon `home`, current on `/student` and `/student/courses/*` and never together with Teachers; three tab-bar columns; `cabinetTitle.STUDENT` stays `cabinet.student`
- [x] 1.6 i18n (en and ru): `rail.home`, `studentCourses.empty`, `.loadFailed`, `.listLabel`, `studentLessons.listLabel`, `.empty`, `.loadFailed`, `.notFound`, `.toHome` as in design.md "Copy"
- [x] 1.7 Update every test that reads the rail item by the cabinet name («Кабинет ученика» / `cabinet.student`): `src/frame.test.tsx` (the tables near lines 152 and 1091), `e2e/rail.spec.ts` (near 457, 832, 892, 912, 1688), `e2e/join.spec.ts` (near 119, the rail link click), `e2e/russianFit.spec.ts`, to the modified web-client R36-S1, S2, S9, S12, S29. Find them with `grep -rn "cabinet.student" frontend/src frontend/e2e` and split rail-item use from h1 use; the h1 references (`App.test.tsx`, `ruPages.test.tsx`, `JoinPage.test.tsx`, `sessionEnded.test.tsx`, `profileMenuLanguage.spec.ts`, the Profile page Back label tests and the other h1 reads) stay
- [x] 1.8 Tests: Vitest for [web-student-content/R1-S1] to [web-student-content/R1-S7] and [web-student-content/R2-S1] to [web-student-content/R2-S9]; Playwright (mock `**/api/me` as STUDENT and route the student endpoints, as `e2e/studentTeachers.spec.ts`) for [web-student-content/R1-S2], [web-student-content/R1-S8], [web-student-content/R2-S2], [web-student-content/R2-S10], [web-student-content/R2-S11] and the 360 and 320 px checks in en and ru; [web-student-content/R1-S9] and [web-student-content/R2-S12] for the guard and the 401; [web-client/R36-S1], [web-client/R36-S2], [web-client/R36-S9], [web-client/R36-S12], [web-client/R36-S29]
- [x] 1.9 Add `web-student-content` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh` (it is not pre-registered)

Slice run: `cd frontend && npx vitest run` and `npx playwright test --project=desktop-chromium --grep-invert zshots rail studentCourses`, then `scripts/check-scenario-coverage.sh`.

## 2. Design docs and visual review (frontend/)

- [x] 2.1 Edit `.agents/design/design-code.md` (definite): the "Short link list" line (state `--text-small` to `--text-base`; name 600 for a course link; closed row regular weight; open row a non-link plain row in regular weight until #135); the "Rail and phone tab bar" lines that name the student's cabinet item: line 304 (the student's item on `/student` and `/student/courses/*`), line 306 (Student: Home, `home` icon, `rail.home`; "Home (student) comes with #134" becomes done) and the 5a text at line 440 ("the cabinet item for teacher and student"). The Profile page's Back label for the student stays "Student cabinet". No token, radius or shadow value changes anywhere
- [x] 2.2 The final shot set of design.md "Shot list" (3 full screens and 9 crops at 1280x800) for the visual review; the live-check items 1-12 go to the PR "Live check" block written by the orchestrator after the final shot set; a person does them before or at the final review, the visual-reviewer covers the shots

## 3. Workflow follow-up

- [x] 3.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice
- [x] 3.2 Visual review of the agreed shot list and the live-check items
- [x] 3.3 Code review gate
- [x] 3.4 Archive the change in the same PR (sync `web-client` R36 and the new `web-student-content` spec)
- [ ] 3.5 Mark the PR ready for the final code owner review
