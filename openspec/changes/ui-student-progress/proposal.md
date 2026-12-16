# Student progress: the teacher sees one student's results of one lesson

## Why

Issue #138. A teacher can open and close lessons for one student (`web-course-students` R3) but cannot see what the student answered. The backend already returns the answers of one student for one lesson, each with the item as it was answered (answers R9). This change adds the "Results" link to each row of the student's lessons page and a results page that shows, per answered item, the result and the type's own `AnswerResult`. It is frontend only: no backend change, no migration, no new dependency.

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #138 to the main agent. The decisions are the D ids of `.agents/reports/ui-student-progress/frontend-researcher-1.md` (the researcher's numbering) and `.agents/reports/ui-student-progress/clarify.md` (the facts checked on main, the code-facts research and the answers). D1, D4 and D14 were put as a QUESTION and decided by the main agent on the engineer's delegation (2026-12-16); the others were taken by the orchestrator in the unattended run. Items marked "Engineer must look" go to the PR block "Decisions to check".

- **D1 MODIFIED requirements the issue does not list (decided by the main agent on the engineer's delegation; stop-list decision: a contract change not listed in the issue). Engineer must look.** `web-course-students` R3 and R4 are MODIFIED, each copied whole from main and changed only where the Results link makes the text untrue: the R3 row description, R3-S1, R3-S3 (D18), R3-S12 ("no link"), R4-S2 ("the word button on its own line") and R4-S3 ("the row buttons" tab order). Every other scenario keeps its text and ID. Reason: a spec that says "no link" or "one word button" while the page has a link is a review finding. The existing tests (`StudentLessonsPage.test.tsx`, `studentLessonsFit.spec.ts`) are extended, never weakened (no assertion or THEN dropped); a fresh test-diff `reviewer` checks them in the code phase. Undo: restore R3 and R4 as on main and move the link out of the row. A further MODIFIED found later is a question for the main agent.
- **D2 Look of the link (routine).** `ButtonLink` as it is (quiet look, no icon). Reason: no CSS change; the easiest to undo. The Open/Close button next to it stays muted.
- **D3 Place in the row (routine).** "Results" first, then "Open" or "Close", both in the one `ButtonRow flush` of the actions cell; DOM, visual and tab order agree and the toggle keeps its x position.
- **D4 Names on the results page (decided by the main agent on the engineer's delegation). Engineer must look.** Router state only, no lookups. The h1 is "Results: <lesson>" and the back link "Back: <student>"; without a state the fallbacks are the h1 "Results" and the back link "Back: Lessons" (on a phone the title bar's parent line is "Lessons", D19). A pasted address shows one student's results with no student name and no lesson title on the page, and a reload keeps the names because the browser keeps the history state. Both cases are scenarios (R5-S4). Undo: add the two lookups of `web-course-students` R3-S3 (`listStudentLessons` for the lesson title, `listCourseStudents` for the name) with their order, failure and 404 branches.
- **D5 Focus (routine).** `AppFrame` focuses the h1 on arrival, and the student page's h1 on return (the rule "a view change focuses the new view's heading").
- **D6 The answered-item block (routine).** A new small `src/ui` component, not `LessonItemView` (that one mounts the student `View`, shows "cannot be shown" for an unregistered type and has no result line). Reused as they are: `Page layout="lesson"`, `BackLink`, `TitleBar`, `PageIntro`, `Section`, `ResultLine`, `ItemBoundary`, `ErrorWithRetry`, `StatusMessage`, `Text`, `TextLink`, `ButtonLink`.
- **D7 Untitled item heading (routine).** The snapshot title when not empty, else the catalogue full type name (`items.types.<key>.full`), else "Other item" (`items.types.other.full`). Reason: no new string, the heading is never empty.
- **D8 A flat list (routine, accepted by the main agent). Engineer must look.** The answers endpoint returns answered items only, in part then item order, without part ids or titles. The page lists them flat, with no part headings and no unanswered items. Undo: a parts request and grouping by part, or an endpoint that carries the part.
- **D9 States (routine).** Loading, load error with retry, not found (one identical 404), empty, the 401 session-ended flow and teacher-only routing, with the focus rules of R5.
- **D10 Content language (routine).** The page reads the course (`getCourse`) with the answers: the course's target language, else its instruction language, else the UI language when that request fails; a 404 of it is "not found". As the lesson preview does.
- **D11 Copy (routine).** New keys under `lessonResults`, in `en` and `ru`, neutral tone (design.md "UI design"). The result words reuse `studentLesson.result.*`: "Correct", "Not correct", "Waiting for the teacher" (ru «Верно», «Неверно», «Ждёт проверки учителем»).
- **D12 (routine).** No new token, radius, shadow or dependency.
- **D14 "No answers yet." (decided by the main agent on the engineer's delegation).** It is the empty state of the results page (the endpoint answers `[]`), not a line on the row. Reason: the row's request carries no answer counts; showing it on the row would need the `/progress` request on the student page.
- **D15 Fields not shown (routine, accepted by the main agent). Engineer must look.** `comment`, `checkedAt`, `previous` and `itemChanged` arrive in the payload and are not shown; the item is the snapshot as answered, so marks and content agree. Undo: show them (the verdict and comment UI is #481).
- **D16 Router-state keys (routine).** The link passes `{lessonTitle, studentName}`; not `title`, which R3-S2 uses on another route for the student's name.
- **D17 Requirements (routine).** R5 is the results page (the link, route, heading, back, states, access, Russian, phones, keyboard and the whole-flow scenario); R6 is each answered item's result. No more than the frontend limit of 4 ADDED.
- **D18 R3-S3 reworded (taken by the orchestrator under the unattended rules, an extension of D1: a wording correction with no behaviour change). Engineer must look.** Inside MODIFIED R3 the GIVEN of R3-S3 reads "a pasted address, so there is no router state" and no longer "a pasted address or a reload". Reason: a reload keeps the browser's history state, so the old text contradicts R5-S4 (D4); R3-S3 is tested only by `StudentLessonsPage.test.tsx`, which does no real reload, so no test changes. Undo: restore the R3-S3 wording (and then settle the reload case of R5-S4).
- **D19 The phone title bar without state (routine, taken by the orchestrator under the unattended rules for a critic finding).** Without router state the results page's title bar shows the parent line "Lessons" (`lessonAccess.titleFallback`, ru «Уроки») and the back button "Back: Lessons", as R3-S3 shows "Course"; no change to `TitleBar`.
- **D20 The e2e helper first (routine, taken by the orchestrator under the unattended rules for a critic finding).** The `Seeded`/`seedStudent` extension (additive return fields such as the teacher's credentials and the student's id; options for the student's `name`, the course's `targetLanguage` and closing a lesson after the answer) moves into the first slice that needs it (task 1.1); existing specs keep their behaviour; the helper stays on the test-diff `reviewer` list.
- **D21 Slices (routine, taken by the orchestrator under the unattended rules for a critic finding).** The results page slice is split so that the e2e scenarios form their own slices, each under about 150k of agent context (tasks 3.2 to 3.4).
- **D22 The content language after a failing course read (routine, taken by the code-phase orchestrator under the unattended rules).** The registry contract requires a `lang`, so `AnswerResult` stamps the UI language on its text when the course read fails; R6-S8 run 3 ("no `lang` attribute of their own") is read as "no course language: the content carries the UI language", as the shipped lesson preview does for web-content-items R22 (`LessonPreviewPage.test.tsx` asserts the same). The test asserts every `lang` in the page body equals the UI language. Undo: make `lang` optional in `AnswerResultProps` and omit the attribute.

`.agents/design/` is not edited by this change; its stale lines are listed in design.md "Stale design-source lines" for the engineer.

## Research

- **Code facts (researcher, conclusions in `clarify.md`).** The answers R9 endpoint and its entry; the order and absence of parts; the identical 404; `[]` for no answers; the registry (`AnswerResultProps`, only gap-fill has an `AnswerResult`); the reusable components; the student page row and the tests a link breaks; the e2e helpers (`seedStudent` returns no teacher credentials and no student id). The backend has `FreeTextItemType`, so an answered item of an unregistered type is reachable in e2e through the API.
- **UI angle (`frontend-researcher-1`, report `.agents/reports/ui-student-progress/frontend-researcher-1.md`).** The visual plan, states, copy, the live-check items, the shot list and the design rules in play, taken into design.md "UI design". The main risk it found is the literal conflict of the link with R3 and R4 (D1).

## What changes

- ADDED `web-course-students` R5 (the Results link and the results page) and R6 (the result of each answered item).
- MODIFIED `web-course-students` R3 and R4 (D1).
- Frontend: a `ButtonLink` "Results" in each row of `StudentLessonsPage`, the page `/teacher/courses/:courseId/students/:studentId/lessons/:lessonId`, a loader hook, a `src/ui` answered-item component, the keys `lessonResults.*` in `en` and `ru`.

## Out of scope

- Verdicts, comments and the review of answers (#481); the `comment`, `checkedAt`, `previous` and `itemChanged` fields (D15).
- Voice and photo answer views (#479, #480); an item type without an `AnswerResult` shows the heading and the result line only.
- Grouping by part, counts such as "3 of 5 answered", the `/progress` request (D8, D14).
- Per-row hiding of the link for lessons with no answers.
- Any backend change; edits to `.agents/design/`.
