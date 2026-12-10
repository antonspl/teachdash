## 1. Course students section and dialogs (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title (no "Failing tests" section: frontend-only change). Targeted Playwright: desktop-chromium, `--grep-invert zshots`. The full suite on all 3 projects is the test-runner's job after the last slice, not the implementer's. Keep each slice under about 150k of agent context.

- [x] 1.1 `api/courseStudents.ts`: `listCourseStudents(courseId)` (`GET`, `Array.isArray` check, `encodeURIComponent`), `assignStudent(courseId, studentId)` (`PUT`) and `unassignStudent(courseId, studentId)` (`DELETE`) through `apiRequest` (CSRF, 401 flow); response type `{id, name, assignedAt}`
- [x] 1.2 `CoursePage`: load the students by a separate request with its own state, started after the course and the lessons answer (not in their `Promise.allSettled`, decision 21); the lessons are shown while it is pending; a 404 on it gives the not-found state even after the lessons were shown, over an open lesson dialog or a running lesson move too: the dialog goes, the late lesson answer is ignored, focus on the `h1` (R1-S5, decision 26); the lesson reloads after a move or delete (`onMove`, `onDeleted`, `onDeleteGone`) do not request the students, they load once on mount and on their own "Try again" (R1-S19); the section shows only after the course and lessons loaded (decision 17); loading, empty, load-error (`ErrorWithRetry`, focus to "Assign student" after a successful retry, R1-S4) and table states; the students status and the lessons status clear each other when a press opens a dialog or a lesson action starts (R1-S19); the one `actionLock` ref is shared by the lessons and the students, so presses are ignored in both directions and the buttons stay enabled; the lock stays held from the assign `PUT` until its re-`GET` settles (R1-S18, decision 25)
- [x] 1.3 The table: `DataTable` `primary-fit` shape, name with the muted "Assigned <date>" line (`Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long' })` in the browser zone, decision 22; tests fix the zone to UTC, R1-S1; the `ru` line is «Дата прикрепления: {{date}}»), the muted word button "Unassign" named "Unassign: <name>"
- [x] 1.4 `AssignStudentDialog`: `Dialog` with `Form`, `Select`, `StatusMessage`, `useSubmit`, `useFieldErrors`; the list loads when the dialog opens (`listStudents()` minus the assigned ids, email in the label only for repeated names); loading, load-error, none, all-assigned states; focus to the select if it is on Cancel or on the removed "Try again", to "Close" in the none and all-assigned states (R1-S6, R1-S10); a request sequence (`loadSeq`) so a late list answer after close or reopen changes nothing (R1-S12); busy state; a failure focuses the pressed "Assign" (R1-S9); after `PUT` 204 the dialog stays open with "Assign" busy and the lock held until the re-`GET` settles (decision 25); a failing re-`GET` then closes the dialog and shows the section's load error, a 404 there is not-found (R1-S7); `PUT` 404 reloads the list and checks the course, a second 404 opens the not-found state, a 500 on the course check keeps the dialog with the generic banner and the choice cleared (R1-S11) (decisions 12, 13, 18, 19)
- [x] 1.5 `UnassignStudentDialog`: safe "Keep student" first with initial focus, danger "Unassign student"; busy state; failure banner in the dialog with focus on the pressed "Unassign student" (R1-S16); a `DELETE` 404 counts as removed; row removed locally and focus to the next row's "Unassign", else the previous, else "Assign student"; guard the second Escape on `open`/`isConnected`, not a flag (StrictMode)
- [x] 1.6 i18n: the `courseStudents` namespace in `en` and `ru` as in design.md "Copy"; check `busyLabels.test.ts` and `copyRules.test.ts`
- [x] 1.7 Tests: [web-course-students/R1-S1] to [web-course-students/R1-S20], [web-course-students/R2-S1] to [web-course-students/R2-S4]; the 360 px, Russian and 200% zoom scenarios as Playwright (the browser zone fixed to UTC for the date strings), the rest as Vitest where a component test is enough; R2-S2 checks the long name in the table, the status banner and the unassign dialog title, and the single «Открепить» placement in `ru`
- [x] 1.8 Add `web-course-students` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`

Slice run: `cd frontend && npx vitest run` and `npx playwright test --project=desktop-chromium --grep-invert zshots` on the course page specs, then `scripts/check-scenario-coverage.sh`.

## 2. Working shots and visual review (frontend/)

- [x] 2.1 Working shots early, right after the main UI slice (1.1-1.6): the full screens 1-5 of design.md "Shot list" (the shot list has 5 full screens and 14 crops, 19 shots and the before shot) at 1280x800, for the engineer's look before the whole set is built; one capture method for the whole set
- [x] 2.2 The final shot set covers every state of design.md "UI design" (the full screens and every crop of the shot list), taken with that one method; after each fix a pixel diff against the previous set shows only the intended change
- [ ] 2.3 When a reviewer proposes a fix, quote it verbatim in the decision and in the fix brief; walk focus and keyboard rules case by case (design.md "A11y"), never bundled
- [ ] 2.4 The live-check items of design.md go to the PR "Live check" block written by the orchestrator after the final shot set

## 3. Design docs (frontend/)

- [x] 3.1 Edit `.agents/design/design-code.md` (decision 14): only the course screen line in "Components/Builder", the bullet that begins "The course screen" (about line 340: "The course screen ... is the lesson list": add the Students section below the lessons) and the Data table shapes list in "Components/Data table" (the fifth shape serves the lesson list and, in the Students section, the assigned students: name with a muted date line and a word button; it has an optional position slot, as the students rows have no position number); the smallest edit that makes both true; no token, radius or shadow change. This task requires the edit of `.agents/design/`.

## 4. Workflow follow-up

- [x] 4.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice
- [ ] 4.2 Visual review of the agreed shot list and the live-check items
- [ ] 4.3 Code review gate
- [ ] 4.4 Archive the change in the same PR (the new `web-course-students` spec)
- [ ] 4.5 Mark the PR ready for the final code owner review
