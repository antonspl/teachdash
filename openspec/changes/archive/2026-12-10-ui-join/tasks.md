## 1. API, auth and shared pieces (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title. Targeted Playwright: desktop-chromium, `--grep-invert zshots`. New frame tests are not appended at the end of `frontend/src/frame.test.tsx`, and new i18n keys are not placed between `adminTeachers` and `profile` (merge-conflict avoidance with PR #328).

- [x] 1.1 `api/joinLink.ts`: `getJoinLink`, `createJoinLink`, `turnOffJoinLink`, `previewJoinLink`, `joinWithToken` through `api/client.ts`; a 429 reaches `messageForCode` as `RATE_LIMITED`
- [x] 1.2 `AuthProvider`: `joinWithLink` (posts the join, loads `/me`, sets the user; when `/me` fails after a 201 the status becomes `error` with `retry`, R7-S16); no change to the other functions
- [x] 1.3 `IssuedLink`: optional `onClose` (no Close button without it), `note` and `label` from the owner, an `actions` slot after Copy, the existing look and the default one-time note unchanged; keep `IssuedLink.test.tsx` and the R3 and `web-admin-teachers` scenarios green
- [x] 1.4 i18n: `errors.RATE_LIMITED`, `students.joinLink.*` (`confirm` is an object: `title`, `body`, `keep`, `submit`), `join.*` (en and ru, copy table of design.md), and the key parity test; run the existing copy tests (`copyRules.test.ts`, `busyLabels.test.ts`)
- [x] 1.5 `.agents/design/design-code.md`: Icons "Meanings are fixed" line: `link` is also the teacher's "Join link" button; "Components/Page header": the action is the accent primary, and a quiet button may sit beside it (the teacher's "Join link"); "Components/Data table" issued-link bullet: the box note is the owner's, the join-link panel is an inline panel under the header and not a row, and the one-time note stays on the password-link row; "Components/Login and set-password": the join page uses the same frame, and the last line becomes "On signed-in pages the interface language choice is in the Profile menu, except on `/join`, which has no Profile menu and keeps the band select" (decision 19)
- [x] 1.6 `frontend/e2e/accounts.ts` style helper: a teacher with a join link, and a student with and without a teacher
- [x] 1.7 Tests: the focus and layout cases of [web-client/R43-S8], and the join cases of [web-client/R20-S1] and [web-client/R20-S3], are written with slice 3

Slice run: `cd frontend && npx vitest run` and the existing `IssuedLink` and admin-teachers Playwright specs (desktop-chromium, `--grep-invert zshots`).

## 2. Teacher's join link panel (frontend/)

- [x] 2.1 `StudentsPage` header: `ButtonRow` with the quiet "Join link" (icon `link`, `aria-expanded`, `aria-controls`, disabled while a panel request runs) then "Add student"; the panel state (closed on arrival, load on each opening, one request at a time; the disabled toggle and the busy-disable pattern of `StudentsPage` row actions)
- [x] 2.2 Panel states: loading, load error with "Try again", no link with "Create link", the link with Copy, "Replace link" (no confirm, visible note, success status), "Turn off"; expiry note through `Intl.DateTimeFormat`; busy labels, all panel buttons disabled while one request runs; focus after Create (the link field, with the status "The join link is created."), Replace (stays), Turn off (Create link)
- [x] 2.3 Turn off `Dialog`: "Keep link" first and focused, danger "Turn off link", busy and error states, Escape rules
- [x] 2.4 Tests: [web-teacher-students/R4-S1] to [web-teacher-students/R4-S13] (R4-S12 and the keyboard cases in Playwright at 360 and 1280; the rest in Vitest or Playwright, one test per scenario)
- [x] 2.5 Add the job to the zshots spec for the teacher shots (the temporary `frontend/e2e/zshots.spec.ts` of `.agents/zshots.md`): `students-join-link-open-en`, the crops, the `IssuedLink` regression crop and the before shot in the shot list

Slice run: Vitest for the page and targeted Playwright (desktop-chromium, `--grep-invert zshots`) for the panel, then `scripts/check-scenario-coverage.sh`.

## 3. Join page for a visitor (frontend/)

- [x] 3.1 Route `/join` in the `PublicFrame` layout route with no guard; `JoinPage` waits for the auth status, reads the token with the existing fragment parser and keeps the fragment
- [x] 3.2 States: waiting, startup error (`startup.error` with `retry`, R7-S15), no token (visitor: "Sign in" link; signed in: cabinet link; the token check before the role check, R7-S3), checking, invalid, check failed (`ErrorWithRetry`), visitor form; a state marks a running or finished join so the user change after `joinWithLink` does not show the student view (R7-S1, R7-S16); constant h1 with `tabIndex=-1`, the teacher's name in a muted line
- [x] 3.3 The form: name, email, time zone (browser zone preselected), native language (`LanguageSelect`, no preselected value, `join.languageHint`, `languages.required` before any request), password and repeat with the R14 hints, autocomplete tokens, busy submit, `useFieldErrors`; the language select shows its own error and "Try again" when the list fails (R7-S17); banners for `EMAIL_TAKEN` (with the "Sign in" link, focus on email), 410, 429 and other errors, values kept; "Already have an account? Sign in"
- [x] 3.4 Success: `joinWithLink`, navigate to `/student` with the one-time state (also after the retry of R7-S16); `CabinetPage` copies the state in a `useState` initialiser and shows "You joined {teacher}." once and replaces the history entry without the state
- [x] 3.5 Tests: [web-auth/R7-S1] to [web-auth/R7-S17], [web-client/R43-S8] and the join cases of [web-client/R20-S1] and [web-client/R20-S3] (frame tests in a new test file, not at the end of `frame.test.tsx`); the existing [web-client/R27-S9] test lists `JoinPage` among the full-width users (decision 25)

- [x] 3.6 Add the join-page and cabinet shots to the zshots spec: `join-visitor-form-en`, `join-invalid-en`, `join-no-token-en`, `join-visitor-errors-en`, `student-joined-en` (shot list)

Slice run: Vitest for `JoinPage` and targeted Playwright (desktop-chromium, `--grep-invert zshots`) for the frame and the focus cases, then `scripts/check-scenario-coverage.sh`.

## 4. Join page for a signed-in person (frontend/)

- [x] 4.1 Signed-in student (the page cannot know whether they have a teacher): "You are signed in as {name}." and the full-width "Join {teacher}" button (R27-S9), no join on page open, busy label, failed join alert
- [x] 4.2 After a refused press (`ALREADY_ENROLLED` neutral, `STUDENT_EXISTS` danger): the button replaced by the message and the cabinet link, focus on the h1; 410 shows the invalid banner with the cabinet link
- [x] 4.3 Teacher or admin: neutral message and the cabinet link (`/teacher` or `/admin`), no form, no Log out, no preview request
- [x] 4.4 Tests: [web-auth/R8-S1] to [web-auth/R8-S7]; extend the kept [web-client/R27-S9] test in `frontend/src/styles/cssRules.test.ts` to count the `fullWidth` uses per file (`JoinPage.tsx` 2, `LoginPage.tsx` 1, `SetPasswordPage.tsx` 1), in addition to its file-list assertion, which stays (the count regex must still match a multi-line `<Button ... fullWidth>`)
- [x] 4.5 Add the signed-in shots to the zshots spec: `join-student-en`, `join-student-already-enrolled-en`, `join-student-exists-en`, `join-staff-en`
- [x] 4.6 Profile menu language choice (decision 26): choosing a language in the Profile menu re-renders at once and returns focus to the Profile button, never `<body>` (production code not needed: the Profile menu already does this for every role, R36-S6); test [web-client/R20-S11] for a signed-in teacher, student and admin, each starting in `en` (Playwright, desktop-chromium, `--grep-invert zshots`)

Slice run: Vitest and targeted Playwright (desktop-chromium, `--grep-invert zshots`), then `scripts/check-scenario-coverage.sh`.

## 5. Workflow follow-up

- [x] 5.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice
- [x] 5.2 Visual review of the agreed shot list and the live-check items
- [x] 5.3 Code review gate
- [x] 5.4 Archive the change in the same PR (sync the 6 requirements: `web-teacher-students` R4, `web-auth` R7 and R8, `web-client` R43, R20 and R27)
- [ ] 5.5 Mark the PR ready for the final code owner review
- [ ] 5.6 Follow-ups, not in this change: file the issue for returning to the join page after login (decision 4); add the join page to `web-client` R36-S27 after PR #328 merges and `main` is merged in; remove the temporary zshots spec when the flow says so
