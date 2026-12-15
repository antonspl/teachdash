# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[web-content-items/R<n>-S<m>]" or "[web-content-structure/R<n>-S<m>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice for the `frontend-implementer`, sized to stay under about 150k of agent context. Strings are written in `en` and `ru` together; tokens only, no new token.

## 1. The shared `LessonItemView`

- [ ] 1.1 Extract the body of `StudentLessonPage.renderItem` (the registry entry lookup, `ItemBoundary` with its reset keys, `LessonItem`, the unsupported line) into `LessonItemView` in `frontend/src/ui/`, with the answer frame as a render prop or mode (design.md decision 1). `StudentLessonPage` uses it with the frame; the student DOM stays byte-for-byte as before. Vitest tests for `LessonItemView` alone (registry `View` over the content, the unsupported line for an unregistered type, a throwing `View` or `project` inside the boundary). No existing `StudentLessonPage` test changes; the full `StudentLessonPage` and `web-student-content` Vitest and Playwright specs pass unchanged as the proof of the unchanged DOM. Cover web-content-items/R22-S6 and R22-S7 (at component level).

## 2. The preview route, loader and page

- [ ] 2.1 The loader hook `useLessonPreview` (`pages/`): the course, the lesson list, the parts and one items request per part, with per-part loading, error and retry; a 404 of the course, lessons or parts, or a lesson missing from the list, is not-found; another failure is a page load failure; a 401 reaches the session-ended flow of `api/client`; the items 404 of a part is not-found (proposal note a); the content language from the course. Vitest tests. Cover web-content-items/R22-S8, R22-S9, R22-S10 and R22-S11 (data part).
- [ ] 2.2 New `ButtonLink` in `frontend/src/ui/` (a router `Link` with the classes of `Button.module.css`: quiet, icon and word, `--control-height`, hover fill under `@media (hover: hover)`, the global focus ring); Vitest component tests; no new token. Cover web-content-items/R21-S1 (look part).
- [ ] 2.3 `LessonPreviewPage` and the route `/teacher/courses/:courseId/lessons/:lessonId/preview` in `App.tsx` (inside `AppFrame` and `RequireRole role="TEACHER"`): `Page layout="lesson"`, the back link from 64rem and the title bar below, the `h1` from the router state, else the lesson title, else "Lesson", the one notice (`StatusMessage`, `role="status"`), parts as sections, items through `LessonItemView` with no frame and `project(payload)` inside the boundary, the loading, load-error, per-part, not-found and empty states with their focus rules. Add the keys `lessonPreview.action`, `.actionFor`, `.back` and `.notice` in `en` and `ru` (design.md "Copy"). Cover web-content-items/R21-S7, R21-S8, R21-S9, R22-S1 to R22-S5 and R22-S8 to R22-S11 (component tests), and the e2e of R22-S1, R22-S2, R22-S4 and R22-S12 against the real backend in `frontend/e2e/lessonPreview.spec.ts` on `desktop-chromium`, `phone-chrome` and `phone-safari`.

## 3. The Preview link in the outline head, the leave guard and the tab order

- [ ] 3.1 `LessonPage.tsx`: the `ButtonLink` "Preview" right of "Rename" in the head row, shown exactly where "Rename" is (outline view only on phones, kept row on load and error, none on not-found), with the router state `{title, courseTitle}`; a plain click goes through `leaveItem(proceed, opener)` and a modified click is not intercepted (design.md decision 5); "Keep editing" returns focus to the link. Cover web-content-items/R21-S1 to R21-S6 and R21-S10 (component tests; Playwright for R21-S1, R21-S3, R21-S5, R21-S6 on the three projects).
- [ ] 3.2 Edit the existing tests named in design.md "Existing tests this change edits" for web-content-items R1-S27, R14-S1, R14-S9 and web-content-structure R9-S15 (one more Tab or stop from "Rename"; no assertion or THEN dropped) and name each changed expectation in the slice report; check the R20-S14 tests. A Vitest or Playwright test walks the new order "Rename", "Preview", skip link (R21-S3).

## 4. Targeted runs, shots and live checks

- [ ] 4.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict` (every scenario of R21 and R22 and the changed ones of R1, R14 and R9 has a test titled with its ID); run the targeted Playwright specs (`lessonPreview`, `items`, `itemDraft`, `studentLesson`, `partsPhone`, `russianFit`, `lessonMarks`) on `desktop-chromium` with `--grep-invert zshots`.
- [ ] 4.2 A fresh test-diff `reviewer` checks the diff of every changed existing test (design.md "Existing tests this change edits") against its scenario: no assertion and no THEN dropped; its report has no open finding.
- [ ] 4.3 The `test-runner` runs the full suite on all 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`) after the last slice.
- [ ] 4.4 Capture the shot list of design.md "UI design" (the 4 full screens F1 to F4, the crops C0 to C7) in `frontend/screenshots/ui-lesson-preview/` by `.agents/zshots.md`, and carry out the live-check items 1 to 10, recording the results for the PR block "Live check" (route, account, state and result per item).
- [ ] 4.5 A bug-hunt pass before the code gate (a local-only extra review pass, briefed by the main agent in the code phase): timing and cross-tab cases of the leave guard, the per-part retries and the focus rules.

## Workflow follow-up

- Run the code review gate with the `code-gate-reviewer` and the `visual-reviewer` together, with the review range, the screenshot folder and the live-check plan.
- List in the PR block "Decisions to check" the "Engineer must look" items (Q1, D5, D7) and the routine ones of the proposal's decision log, and the stale design-source lines of design.md "Stale design-source lines" with their proposed wording; nothing under `.agents/design/` is edited.
- Post the PR block "Live check" from the live-check items of design.md.
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-content-items` R21 and R22; MODIFIED `web-content-items` R1 and R14, `web-content-structure` R9) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
