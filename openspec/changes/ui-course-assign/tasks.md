## 1. Course students section and dialogs (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title (no "Failing tests" section: frontend-only change). Targeted Playwright: desktop-chromium, `--grep-invert zshots`. The full suite on all 3 projects is the test-runner's job after the last slice, not the implementer's. Keep each slice under about 150k of agent context.

- [ ] 1.1 `api/courseStudents.ts`: `listCourseStudents(courseId)` (`GET`, `Array.isArray` check, `encodeURIComponent`), `assignStudent(courseId, studentId)` (`PUT`) and `unassignStudent(courseId, studentId)` (`DELETE`) through `apiRequest` (CSRF, 401 flow); response type `{id, name, assignedAt}`
- [ ] 1.2 `CoursePage`: load the students with the course and the lessons (`Promise.allSettled`, race guards as today); a 404 on the students request gives the not-found state; the section shows only after the course and lessons loaded (decision 17); loading, empty, load-error (`ErrorWithRetry`) and table states; the students status and the lessons status clear each other (R1-S19); `actionLock` ignores presses while a request runs (R1-S18)
- [ ] 1.3 The table: `DataTable` `primary-fit` shape, name with the muted "Assigned <date>" line (`Intl.DateTimeFormat`), the muted word button "Unassign" named "Unassign: <name>"
- [ ] 1.4 `AssignStudentDialog`: `Dialog` with `Form`, `Select`, `StatusMessage`, `useSubmit`, `useFieldErrors`; the list loads when the dialog opens (`listStudents()` minus the assigned ids, email in the label only for repeated names); loading, load-error, none, all-assigned states; focus to the select only if still on Cancel; busy state; `PUT` 404 reloads the list and checks the course, a second 404 opens the not-found state (decisions 12, 13, 18, 19)
- [ ] 1.5 `UnassignStudentDialog`: safe "Keep student" first with initial focus, danger "Unassign student"; busy state; failure banner in the dialog; a `DELETE` 404 counts as removed; row removed locally and focus to the next row's "Unassign", else the previous, else "Assign student"; guard the second Escape on `open`/`isConnected`, not a flag (StrictMode)
- [ ] 1.6 i18n: the `courseStudents` namespace in `en` and `ru` as in design.md "Copy"; check `busyLabels.test.ts` and `copyRules.test.ts`
- [ ] 1.7 Tests: [web-course-students/R1-S1] to [web-course-students/R1-S20], [web-course-students/R2-S1] to [web-course-students/R2-S4]; the 360 px, Russian and 200% zoom scenarios as Playwright, the rest as Vitest where a component test is enough
- [ ] 1.8 Add `web-course-students` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`

Slice run: `cd frontend && npx vitest run` and `npx playwright test --project=desktop-chromium --grep-invert zshots` on the course page specs, then `scripts/check-scenario-coverage.sh`.

## 2. Working shots and visual review (frontend/)

- [ ] 2.1 Working shots early, right after the main UI slice (1.1-1.6): the full screens 1-5 of design.md "Shot list" at 1280x800, for the engineer's look before the whole set is built; one capture method for the whole set
- [ ] 2.2 The final shot set covers every state of design.md "UI design" (the full screens and every crop of the shot list), taken with that one method; after each fix a pixel diff against the previous set shows only the intended change
- [ ] 2.3 When a reviewer proposes a fix, quote it verbatim in the decision and in the fix brief; walk focus and keyboard rules case by case (design.md "A11y"), never bundled
- [ ] 2.4 The live-check items of design.md go to the PR "Live check" block written by the orchestrator after the final shot set

## 3. Design docs (frontend/)

- [ ] 3.1 Edit `.agents/design/design-code.md` (decision 14): only the course screen line in "Components/Tree (lesson tree)" ("The course screen ... is the lesson list": add the Students section below the lessons) and the Data table shapes list in "Components/Data table" (the fifth shape serves the lesson list and, in the Students section, the assigned students: name with a muted date line and a word button); the smallest edit that makes both true; no token, radius or shadow change. This task requires the edit of `.agents/design/`.

## 4. Workflow follow-up

- [ ] 4.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice
- [ ] 4.2 Visual review of the agreed shot list and the live-check items
- [ ] 4.3 Code review gate
- [ ] 4.4 Archive the change in the same PR (the new `web-course-students` spec)
- [ ] 4.5 Mark the PR ready for the final code owner review
