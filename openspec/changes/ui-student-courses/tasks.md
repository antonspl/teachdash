## 1. Course list, lesson list, route and rail (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title. Targeted Playwright: desktop-chromium, `--grep-invert zshots`.

- [ ] 1.1 `api/studentCourses.ts` (`listMyCourses`, `listMyLessons` with `encodeURIComponent` and an `Array.isArray` check) and the route `/student/courses/:courseId` under `RequireRole` STUDENT in `AppFrame`
- [ ] 1.2 `src/ui` short link list and the `Page` layout `home` (`--home-width`); no new token; the row's state word uses `--text-base`
- [ ] 1.3 `CabinetPage`: the h1 `cabinet.student`, `FrameBanner` and the join status stay; under them the course list (title-only links in accent, weight 600, underline offset, with router state `{title}`), loading, empty (no link) and load-error states with `ErrorWithRetry` (pending "Try again" is `aria-disabled="true"`, label and focus kept; focus on the h1 after a successful retry, on "Try again" after a failed one), a non-list 200 as a load error; no `LiveStatus`
- [ ] 1.4 `StudentCoursePage`: the h1 from router state, else a parallel `listMyCourses()` lookup, else `lessons.pageTitleFallback`; the lessons in backend order with the Open mark (word only, plain row) and the Closed mark (`lock`, muted, word, not a link, not focusable); loading, empty, load-error and not-found (the lessons 404 only, also on a retry; `StatusMessage` and a "Go to Home" `TextLink`) states; below 64rem a title bar with a back button to `/student` and the parent line "Home"; no `LiveStatus`
- [ ] 1.5 `Rail.tsx`: the student's first item gets the label `rail.home`, icon `home`, current on `/student` and `/student/courses/*` and never together with Teachers; three tab-bar columns; `cabinetTitle.STUDENT` stays `cabinet.student`
- [ ] 1.6 i18n (en and ru): `rail.home`, `studentCourses.empty`, `.loadFailed`, `.listLabel`, `studentLessons.listLabel`, `.empty`, `.loadFailed`, `.notFound`, `.toHome` as in design.md "Copy"
- [ ] 1.7 Update the tests that read the old label «Кабинет ученика» / `cabinet.student` as the rail item: `src/frame.test.tsx` (about line 152), `e2e/rail.spec.ts`, `e2e/russianFit.spec.ts`, to the modified web-client R36-S1, S2, S9, S12, S29 (the h1 references in `App.test.tsx`, `ruPages.test.tsx`, `JoinPage.test.tsx` and `sessionEnded.test.tsx` stay)
- [ ] 1.8 Tests: Vitest for [web-student-content/R1-S1] to [web-student-content/R1-S7] and [web-student-content/R2-S1] to [web-student-content/R2-S9]; Playwright (mock `**/api/me` as STUDENT and route the student endpoints, as `e2e/studentTeachers.spec.ts`) for [web-student-content/R1-S2], [web-student-content/R1-S8], [web-student-content/R2-S2], [web-student-content/R2-S10], [web-student-content/R2-S11] and the 360 and 320 px checks in en and ru; [web-student-content/R1-S9] and [web-student-content/R2-S12] for the guard and the 401; [web-client/R36-S1], [web-client/R36-S2], [web-client/R36-S9], [web-client/R36-S12], [web-client/R36-S29]
- [ ] 1.9 Add `web-student-content` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh` (it is not pre-registered)

Slice run: `cd frontend && npx vitest run` and `npx playwright test --project=desktop-chromium --grep-invert zshots rail studentCourses`, then `scripts/check-scenario-coverage.sh`.

## 2. Design docs and visual review (frontend/)

- [ ] 2.1 Edit `.agents/design/design-code.md`: only the "Short link list" line (`--text-small` to `--text-base` for the state); and the "Rail and phone tab bar" student items line if it still names the cabinet as an item. No token, radius or shadow value changes anywhere
- [ ] 2.2 The final shot set of design.md "Shot list" (7 shots at 1280x800) for the visual review; the live-check items 1-9 go to the PR "Live check" block written by the orchestrator after the final shot set; a person does them before or at the final review, the visual-reviewer covers the shots

## 3. Workflow follow-up

- [ ] 3.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice
- [ ] 3.2 Visual review of the agreed shot list and the live-check items
- [ ] 3.3 Code review gate
- [ ] 3.4 Archive the change in the same PR (sync `web-client` R36 and the new `web-student-content` spec)
- [ ] 3.5 Mark the PR ready for the final code owner review
