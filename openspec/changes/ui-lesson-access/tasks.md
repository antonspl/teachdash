## 1. Student lessons page (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title (no "Failing tests" section: frontend-only change). Targeted Playwright: desktop-chromium, `--grep-invert zshots`. The full suite on all 3 projects is the test-runner's job after the last slice, not the implementer's. Keep each slice under about 150k of agent context.

- [ ] 1.1 `api/lessonAccess.ts`: `listStudentLessons(courseId, studentId)` (`GET`, `Array.isArray` check, `toLesson` validator of `{id, title, position, open, openedAt}`, `encodeURIComponent` on every id), `openLesson(...)` (`PUT`) and `closeLesson(...)` (`DELETE`) through `apiRequest`; verified by the page tests below
- [ ] 1.2 `StudentLessonsPage` and its route `/teacher/courses/:courseId/students/:studentId` in `App.tsx`: loads the lessons; the name from the link state or the one `listCourseStudents` lookup (a failure shows no error, the `h1` stays "Lessons", a miss gives the not-assigned state); `PageHeader` with the phone back button to the course (label: the state's `courseTitle`, else `lessons.pageTitleFallback`), none on wide; the `h1` takes focus on arrival; loading, load error (`ErrorWithRetry`, the retry keeps focus while pending, then focus to the `h1`), empty (text and `TextLink`), loaded and not-assigned states; a request sequence so late answers change nothing; 401 through the session-ended flow (R3-S1, R3-S3, R3-S4, R3-S5, R3-S9, R3-S12, R3-S13)
- [ ] 1.3 The table: `DataTable` shape `primary-secondary-fit` named "Lessons of the course", position slot and title, the neutral `lock` badge "Closed" only on closed rows, one muted word button per row named "Open lesson: <title>" or "Close lesson: <title>", no `aria-pressed`, no page action; one `actionLock` ref, a busy row (natively disabled, `aria-busy`, "Opening…" or "Closing…", width kept), the row flips only after the 204, focus put back on the same row's button, one status line above the table cleared when the next press starts, failures as a danger banner with focus on the pressed button, a 404 reloads the list (not-assigned state, or the `lessons.errors.gone` banner with focus to the next row's button, else the previous, else the `h1`; a failing reload shows the generic error and keeps the rows) (R3-S1, R3-S6, R3-S7, R3-S8, R3-S10, R3-S11)
- [ ] 1.4 `CoursePage` Students table: the name cell becomes a `TextLink` to the new route with state `{title, courseTitle}`; no other change to the row, the shape or the lock (R3-S2)
- [ ] 1.5 i18n: the `lessonAccess` namespace in `en` and `ru` as in design.md "Copy"; check `parity.test.ts`, `copyRules.test.ts` and `busyLabels.test.ts`
- [ ] 1.6 Tests: [web-course-students/R3-S1] to [web-course-students/R3-S13], [web-course-students/R4-S1] to [web-course-students/R4-S4]; the 360 px, Russian and 200% zoom scenarios as Playwright (the browser zone fixed to UTC where a date shows), the rest as Vitest where a component test is enough
- [ ] 1.7 `scripts/check-scenario-coverage.sh` already lists `web-course-students` in `FRONTEND_CAPABILITIES`; run it after the tests are in place and expect every R3 and R4 scenario to be found

Slice run: `cd frontend && npx vitest run` and `npx playwright test --project=desktop-chromium --grep-invert zshots` on the new page specs and the course page specs, then `scripts/check-scenario-coverage.sh`.

## 2. Working shots and visual review (frontend/)

- [ ] 2.1 Working shots early, right after the main UI slice (1.1-1.5): the full screens 1-4 of design.md "Shot list" at 1280x800, for the engineer's look before the whole set is built; one capture method for the whole set
- [ ] 2.2 The final shot set covers every state of design.md "UI design" (the four full screens and the six crops, ten shots and the before shot), taken with that one method; after each fix a pixel diff against the previous set shows only the intended change
- [ ] 2.3 When a reviewer proposes a fix, quote it verbatim in the decision and in the fix brief; walk focus and keyboard rules case by case (design.md "A11y"), never bundled
- [ ] 2.4 The live-check items of design.md go to the PR "Live check" block written by the orchestrator after the final shot set

## 3. Workflow follow-up

- [ ] 3.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice
- [ ] 3.2 Visual review of the agreed shot list and the live-check items
- [ ] 3.3 Code review gate
- [ ] 3.4 Archive the change in the same PR (the `web-course-students` R3 and R4 merge into the main spec)
- [ ] 3.5 Mark the PR ready for the final code owner review
