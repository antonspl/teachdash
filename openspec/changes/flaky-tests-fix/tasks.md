# Tasks

`skip_specs: true`: there is no Red step and no tests gate. Each task says how it is proven. Order: most frequent failures first (decision 7). Tasks marked backend go to the `implementer`, tasks marked frontend to the `frontend-implementer`. Counts go to the file for `scripts/flow/pr-block proofs`. Every changed existing test is read by a fresh `reviewer` (task 9.2).

## 1. Backend G1: echo checks (backend)

- [ ] 1.1 Add the shared helper that compares a response body with `instance` removed (`AnswersApiTest` `assertErrors`/`bodyOf`/`tree`) and fix `NumericAnswerTest` R3-S3 (line 141 and the log-capture check), `SubmitAnswerTest` R2-S7, `FreeTextAnswerTest` R3-S4, `HomeworkCreateApiTest` R1-S3. Proof: each class 20 times in a row with no failure.
- [ ] 1.2 Move the ten `assertNoEcho` copies (`items/api/*PayloadTest`, `AudioPayloadTest:214,287`, `VoiceRecordingAnswerTest:200`) to one helper using the same comparison; grep for other whole-body `not(containsString` and fix them. Proof: the grep result in the report; each touched class 20 times.

## 2. Backend G2: instant format (backend, product)

- [ ] 2.1 Serialise API `Instant` fields with exactly 3 fraction digits (config under `backend/src/main`); a test pins an instant at .000 and one with milliseconds through a real endpoint; `AnswerCommentReadApiTest` and `AnswerCheckedAtReadApiTest` (`checkedAt`, :210) are fixed by it. Proof: both classes and the new test 20 times; the full backend suite once to catch other format dependents. Engineer must look (D-B1).

## 3. Vitest A: passive effect read too early (frontend)

- [ ] 3.1 Shared product fix: `usePendingFocus()` in `LessonPage.tsx` (setter records the commit counter, the effect consumes the slot only in a later commit), plus a Vitest that sets the slot while an earlier commit's passive effect is pending. `LessonPage.test.tsx` R9-S5 uses `waitForFocus` (and `retry()` calls `setSettled` if the research shows it is needed). Proof: `LessonPage.test.tsx` and `LessonPageActions.test.tsx` 20 times.
- [ ] 3.2 `LessonPageActions.test.tsx` R20-S22 `Probe` to `useLayoutEffect`; `LessonPage.test.tsx` R16-S5 `DraftEditor` spy to `useLayoutEffect`; `LessonPage.test.tsx` R14-S8 `findAllByRole('link', {name: ru.items.editor.skip})` with `toHaveLength(2)`; `CourseStudents.test.tsx:1031` `waitForFocus`. Proof: each file 20 times.
- [ ] 3.3 `ItemEditor.test.tsx` R7-S4 and R7-S7: `StubView`/`StubEditor` to `useLayoutEffect`. Proof: the file 20 times.

## 4. Vitest B: focus after Add (frontend, product)

- [ ] 4.1 Move the focus step after Add to `useLayoutEffect` in `items/matching/Editor.tsx`, `items/numeric/Editor.tsx`, `items/test/Editor.tsx`, `items/true-false/Editor.tsx`, and search every other item Editor (free-text and the rest) for the same pattern and fix it. Proof: each Editor's test file 20 times, the true-false file under load (reproduced 1 of 3).

## 5. Playwright E2: focus and guard (frontend)

- [ ] 5.1 R9-S10 and R12-S3 (`parts.spec.ts`): reproduce by delaying the items route so its commit lands at the click, check the shared fix from 3.1 removes it. Proof: `--repeat-each=10` on desktop-chromium and phone-chrome for both tests; R1-S25 (`itemsPhone.spec.ts:226`) 10 times on phone-safari, listed "not reproduced" if no failure appears.
- [ ] 5.2 `LeaveGuard.tsx`: mount the `beforeunload` listener once and read `latestRef.current.unsaved`; a Vitest for it; `itemDraft.spec.ts` R17-S6 and `items.spec.ts` R8-S27 wait for a rendered saved signal before reload/close. Proof: both tests `--repeat-each=10` on desktop-chromium.
- [ ] 5.3 `items.spec.ts` R2-S24: `toBeFocused()` on the pressed entry before Escape. Proof: `--repeat-each=10` on desktop-chromium.
- [ ] 5.4 `studentLesson.spec.ts` R4-S7: route gate on the second PUT. `publicFrame.spec.ts` R43-S6: wait for the admin 401 first. Proof: each `--repeat-each=10` on phone-safari (and the other iteration language).

## 6. Playwright E1: test mechanics (frontend)

- [ ] 6.1 `rail.spec.ts` R36-S23 (and check R36-S24): `Input.synthesizeScrollGesture` or a settle, then `expect.poll(scrollTop)`. Proof: `--repeat-each=10` on phone-chrome.
- [ ] 6.2 `studentCourses.spec.ts` R1-S2: wait for `h1` focused and the link visible after each `goBack`, `toHaveURL` on the tab. `items.spec.ts` R1-S3: `settle(page)` and both rects in one `page.evaluate`. `items.spec.ts` R9-S29: `expect.poll` on `shownHeads`. Proof: each `--repeat-each=10` on desktop-chromium.
- [ ] 6.3 `adminTeachers.spec.ts` R2-S1: `waitForResponse` with the click, assert the status, then `toBeHidden()`. `lessonPreview.spec.ts` R21-S7: wait for the lesson load to end before `clearCookies()`. Proof: each `--repeat-each=10` on desktop-chromium; R21-S7 also on phone-safari.

## 7. Vitest C: CPU cost (frontend)

- [ ] 7.1 true-false `Editor.test.tsx` R2-S3 and test `Editor.test.tsx` R1-S4: lower the cost without changing the THEN (a seeded list where the GIVEN allows); else a per-test timeout with a comment naming the measured cost (D-U2). Proof: each file 20 times and under load; listed under "Engineer must look" if the flow changed.

## 8. Backend G3, hub sleeps, G4 (backend)

- [ ] 8.1 `InProcessLiveEventHubStateTest`: own `sessionId` per round (or a fresh hub), all assertions kept. Proof: the class 20 times.
- [ ] 8.2 `InProcessLiveEventHubReconnectStateTest` R8-S8 (#721): replace the sleeps at lines 187, 197 with an await on a package-private observation hook (completed-publishes counter or `lastSent` count) in `InProcessLiveEventHub`; no behaviour change. Proof: the class 20 times.
- [ ] 8.3 D24 `InProcessLiveEventHubPresenceTickTest` (#729, #730), fixed in PR #769: verification only. Proof: the class 20 times, result in Proofs.
- [ ] 8.4 Investigate `JoinLinkLowestCountDroppedTest` R11-S7 (Tomcat start and context close ordering across `@DirtiesContext`) and the `LiveEventClosingApiTest` 6-failure case (fixed `Thread.sleep` waits in `LiveEventApiTest` / `LiveEventClosingOtherApiTest`). Fix a cause if found; else list "not reproduced". Proof: each class 20 times.

## 9. Proofs and review

- [ ] 9.1 Full suites: backend 3 times in a row; Vitest 3 times under load as in #624 (say in Proofs whether #624's rate changed); Playwright desktop-chromium full run of the touched specs. Proof: counts in the Proofs file.
- [ ] 9.2 Test diff review: a fresh `reviewer` checks every changed existing test against its scenario (no fewer assertions, no changed THEN, no retry, skip or bare timeout); the `frontend-spec-critic` has run on the spec gate. Proof: no open finding.
- [ ] 9.3 One `workflow_dispatch` run of `ci` on the branch (`gh workflow run ci.yml --ref flaky-tests-fix`) with `backend`, `frontend` and all three e2e jobs green, and the PR's own run green. Proof: both run links.
- [ ] 9.4 Post the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`): per test the counts and the run links, the "not reproduced" list (R1-S25, JoinLink R11-S7, and any other), D24 as verified, and the line that #624 is reduced, not closed. Anything left goes to "Parked" and the PR says "Part of #779".
