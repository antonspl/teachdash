# Join link: teacher's panel and public join page (issue #37)

## Clarifications

Source: issue #37 (redesign step, the join link on both sides) with the join-form language part of #144 folded in. The engineer's decisions, as given:

1. One change for both screens (the teacher's join link on `/teacher/students` and the public join page `/join`); split only if it has more than 6 requirements.
2. The join-form native-language part of #144 is in this change: required, no preselected value, with a hint. The other parts of #144 stay open.
3. A signed-in student with no teacher joins only by pressing a "Join" button, never when the page opens.
4. `EMAIL_TAKEN`: a danger banner with a "Sign in" link and the copy "sign in, then open this link again". Returning to the join page after login is not in this change; a follow-up issue is filed for it.
5. A signed-in teacher or admin on `/join`: a message and a link to their own cabinet, no form, no Log out on the page (option (a); the frontend researcher preferred (b), the engineer chose (a)).
6. The teacher's link on `/teacher/students`: a quiet "Join link" page-header button (icon `link`; the Icons table line in `design-code.md` is updated) opens an inline disclosure panel under the header with the link, Copy, Replace link and Turn off.
7. Only "Turn off" confirms, in a Dialog ("Keep link" first, danger "Turn off link"). "Replace link" has no confirmation: a visible note that the old link stops working, the secondary variant and a status message after.
8. Labels: "Create link", "Replace link", "Turn off", "Copy"; ru «Создать ссылку», «Заменить ссылку», «Отключить», «Скопировать».
9. Panel component: `IssuedLink` is generalised (optional Close, its own note with the expiry through `Intl.DateTimeFormat`, an actions slot); no "shown only now" note. An expired link shows as no link.
10. The join page heading is the constant "Join your teacher"; the teacher's name is in a muted line below it.
11. The repeat-password field stays (as on set-password).
12. The `#token=` fragment stays in the address bar (reload and copy work); the join token is a shared invite, unlike the set-password token.
13. After a successful join: a one-time status "You joined {teacher}." on the student cabinet (a small edit of the `CabinetPage` stub).
14. A student who already has a teacher: after the press, the Join button is replaced by a message and a cabinet link and focus goes to the heading; `ALREADY_ENROLLED` is a neutral banner, `STUDENT_EXISTS` a danger banner. The join page has its own message keys (the existing `errors.*` texts are written for the teacher).
15. The native-language hint is reworded for the student (`join.languageHint`): "If your language is not listed, choose the one you understand best, usually English."
16. 429: a new `errors.RATE_LIMITED` text. A failed preview shows `ErrorWithRetry`. A failed join shows a danger banner and keeps the entered values.
17. The nine points that the design sources settle (frontend-researcher-1, "Decided by sources" D1 to D9) are accepted as they are.
18. Spec placement: the teacher's link in `web-teacher-students` (next requirement R4), the join page in `web-auth` (next requirement R7), and `web-client` R43 for the public frame. `web-client` R36 is NOT modified (PR #328 rewrites it); R36-S27 gets the join page after #328 merges and `main` is merged in (follow-up, see Out of scope). No new design tokens (they would conflict with #328's token list). New frame tests are not appended at the end of `frontend/src/frame.test.tsx`, and new i18n keys are not placed between `adminTeachers` and `profile` (merge-conflict avoidance with #328).
19. A signed-in person on `/join` keeps the band language select (the page has no Profile menu). `web-client` R20 is modified in the delta (a clause for the public `/join` page and the join cases in R20-S1 and R20-S3), and the `design-code.md` wording of "Login and set-password" is updated in task 1.5.
20. After "Create link" succeeds, focus goes to the link field and a status message announces the new link (not focus on "Copy").
21. The expiry date is shown in the browser's time zone (`Intl.DateTimeFormat` default, no time zone option); the `en` example is the formatter's own output ("December 17, 2026 at 3:05 PM"). Decided by the main agent: the engineer answered "per recommendations" and the frontend has no earlier precedent for showing dates.
22. The drafted `join.staff` copy (tells staff to log out in their cabinet and open the link again) is accepted.
23. A signed-in student with an invalid link sees the invalid banner and a "Go to your cabinet" link, no "Sign in" link (R8-S4).
24. The one-time "You joined" status is passed as navigation state and cleared by replacing the history entry (R8-S7); `CabinetPage` copies it in a `useState` initialiser, so React strict mode does not lose it.

Engineer decisions of 2026-12-10, after seeing slices 1-3:

25. Slice 3 changed the existing `[web-client/R27-S9]` test (`frontend/src/styles/cssRules.test.ts`: `JoinPage` added to the `fullWidth` users). Keep it and make the spec match: `web-client` R27 is modified in the delta, with R27-S9 listing `JoinPage`, plus the slice-4 "Join {teacher}" button, which `design.md` "UI design" gives as full width. Reason: the join page reuses the login form layout with its full-width button, and spec and test must agree. This makes 6 requirements, the limit.
26. `[web-client/R20-S11]` (the Profile-menu language choice returns focus to the Profile button) gets a task and its test in slice 4 (task 4.6). Reason: the scenario was added to the delta without a task or a test.
27. Slice 2 added `src/ui/Panel` (the box of the join-link panel's states with no link in it): keep it, record it in `design.md` and in `.agents/design/design-code.md`. Reason: the loading, load error and no-link states need the issued-link box look without a link, and the reserved height keeps the content below from jumping.
28. `[web-client/R20-S11]` repeats main `[web-client/R36-S6]`, which is already tested: drop R20-S11, decision 26 and task 4.6 and reference R36-S6, or keep them? Keep them (with the starting language `en` and all three roles in the R20-S11 GIVEN). Decided by the main agent on the engineer's delegation. Reason: the engineer's written decision 26 asks for the task and the test of R20-S11, and dropping them would contradict it; the overlap with R36-S6 costs one extra test. To undo: remove R20-S11 and task 4.6 and write "(R36-S6)" after the R20 focus clause.

Decisions after the code-gate reviews (code-gate-reviewer-1, visual-reviewer-1):

29. The reviewers ask to reword `[web-auth/R7-S5]` "the submit button is full width" to "full width below 64rem (R27-S9)"; edit the approved scenario or not? Options: (a) edit R7-S5 and request the spec gate again; (b) leave R7-S5 and say in `design.md` that "full width" in R7-S5 means the full-width variant of `web-client` R27 (R27-S9: full width below 64rem, natural width above). Choice (b). Decided by the main agent on the engineer's delegation. Reason: the approved scenario text stays, R27-S9 already defines the variant and the code and tests follow it, and (b) is the easier to undo. To undo: reword R7-S5 in the delta (or in `openspec/specs/web-auth/spec.md` after the archive) and request the spec gate again.
30. Add rows to `.agents/design/index.md` in this PR (for the join page and the join-link panel / `Panel`)? Options: (a) add the rows now; (b) leave `index.md` and file a follow-up issue. Choice (b), issue #345. Decided by the main agent on the engineer's delegation. Reason: the engineer's written permission for `.agents/design/` covered `design-code.md` only, and an unattended run does not go beyond a written engineer decision. To undo: add the two rows (issue #345).

## Research angles

- UI (`frontend-researcher-1`, `.agents/reports/ui-join/frontend-researcher-1.md`): the layout of the teacher's link (disclosure panel in the page, the `IssuedLink` box generalised), the join page states, copy, the confirmations, `EMAIL_TAKEN` and the missing login return address. Conclusion: all of it is built from existing components and tokens; new are one header button, the generalised `IssuedLink`, the join page and its i18n keys.
- Backend and code facts (researcher): `GET/POST /api/teacher/join-link` answer 200 `{link, expiresAt}` (both null when none) and `DELETE` answers 204; the link is `<APP_BASE_URL>/join#token=<token>`. `POST /api/join-links/preview {token}` answers 200 `{teacherName}`, 410 `LINK_INVALID`, 403 for a teacher or admin, and needs the CSRF token (a signed-in student may preview). `POST /api/join-links/join` answers 201 `{studentId}` with a new session and a new XSRF cookie for a visitor, and 200 `{teacherId}` or 409 `ALREADY_ENROLLED` / `STUDENT_EXISTS` or 410 for a signed-in student. 429 `RATE_LIMITED` with `Retry-After` comes from the rate-limit filter and the frontend has no handling for it. `AuthProvider` has no way to reload `/me`; login has no return address.

## Why

A teacher has no way to see, create, replace or turn off their join link in the web client, and a visitor who gets such a link has no page to open. The backend (student-enrolment R8 to R11) serves both already.

## What changes

- `web-teacher-students` R4: the "Join link" button and panel on `/teacher/students`.
- `web-auth` R7 and R8: the `/join` page for a visitor and for a signed-in person.
- `web-client` R43 and R20 (modified): the public frame also serves the join page, and R20 lets the band language select show on `/join` for a signed-in person.
- `web-client` R27 (modified, decision 25): the full-width button variant is also used by the join page's submit and its "Join {teacher}" button (R27-S9).
- Frontend only: `api/joinLink.ts`, `JoinPage`, `joinWithLink` in `AuthProvider`, `StudentsPage` header and panel, generalised `IssuedLink`, `src/ui/Panel` (decision 27), `CabinetPage` one-time status, route `/join`, i18n (`students.joinLink.*`, `join.*`, `errors.RATE_LIMITED`), the design-code updates of task 1.5 in `.agents/design/design-code.md` (Icons `link`, Page header, Data table note, Login and set-password) and its `Panel` entry (decision 27; the entry is in place), an e2e helper for a teacher's join link.

## Out of scope

- Returning to the join page after login (issue #340, decision 4); until then `EMAIL_TAKEN` tells the person to open the link again.
- The other parts of #144 (changing a student's language and the rest).
- Updating `web-client` R36-S27 with the join page: after PR #328 merges and `main` is merged in (issue #341).
- Any backend change; a mention of the join link in the empty Students text; a "Log out" button on the join page; a changed token or link lifetime.

Follow-up issues filed:

- #340: return to the join page after login (decision 4).
- #341: the join page in `web-client` R36-S27.
- #342: flaky e2e login fill (`[web-admin-teachers/R1-S9]`).
- #343: join page follow-ups from the code review: the token re-read on a hash change, the `EMAIL_TAKEN` mark cleared on typing, a long unbroken teacher name in the "Join {teacher}" button.
- #344: one text measure for the issued-link box.
- #345: `.agents/design/index.md` rows for the join page and the join-link panel / `Panel` (decision 30).

## Impact

Specs: `web-teacher-students` R4 (new), `web-auth` R7 and R8 (new), `web-client` R43, R20 and R27 (modified); 6 requirements in total. Design docs: `.agents/design/design-code.md` (Icons: `link` also names the teacher's "Join link" button; Page header: a quiet button may sit beside the primary action; Data table: the issued-link box note, the inline join-link panel and `Panel` for its states with no link; Login and set-password: the join page uses the same frame, and the signed-in `/join` page keeps the band select). Tests: new Vitest and Playwright tests, and the existing `[web-client/R27-S9]` test in `frontend/src/styles/cssRules.test.ts` lists `JoinPage` among the full-width users (decision 25); `frontend/e2e/accounts.ts` gets a join-link helper.
