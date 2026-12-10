## 1. API, auth and shared pieces (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title. Targeted Playwright: desktop-chromium, `--grep-invert zshots`. New frame tests are not appended at the end of `frontend/src/frame.test.tsx`, and new i18n keys are not placed between `adminTeachers` and `profile` (merge-conflict avoidance with PR #328).

- [ ] 1.1 `api/joinLink.ts`: `getJoinLink`, `createJoinLink`, `turnOffJoinLink`, `previewJoinLink`, `joinWithToken` through `api/client.ts`; a 429 reaches `messageForCode` as `RATE_LIMITED`
- [ ] 1.2 `AuthProvider`: `joinWithLink` (posts the join, loads `/me`, sets the user); no change to the other functions
- [ ] 1.3 `IssuedLink`: optional `onClose` (no Close button without it), `note` and `label` from the owner, an `actions` slot after Copy, the existing look and the default one-time note unchanged; keep `IssuedLink.test.tsx` and the R3 and `web-admin-teachers` scenarios green
- [ ] 1.4 i18n: `errors.RATE_LIMITED`, `students.joinLink.*`, `join.*` (en and ru, copy table of design.md); run the existing copy tests (`copyRules.test.ts`, `busyLabels.test.ts`)
- [ ] 1.5 `.agents/design/design-code.md`: Icons "Meanings are fixed" line: `link` is also the teacher's "Join link" button; "Components/Login and set-password": the join page uses the same frame
- [ ] 1.6 `frontend/e2e/accounts.ts` style helper: a teacher with a join link, and a student with and without a teacher
- [ ] 1.7 Tests: the focus and layout cases of [web-client/R43-S8] are written with slice 3

Slice run: `cd frontend && npx vitest run` and the existing `IssuedLink` and admin-teachers Playwright specs (desktop-chromium, `--grep-invert zshots`).

## 2. Teacher's join link panel (frontend/)

- [ ] 2.1 `StudentsPage` header: `ButtonRow` with the quiet "Join link" (icon `link`, `aria-expanded`, `aria-controls`) then "Add student"; the panel state (closed on arrival, load on each opening, one request at a time)
- [ ] 2.2 Panel states: loading, load error with "Try again", no link with "Create link", the link with Copy, "Replace link" (no confirm, visible note, success status), "Turn off"; expiry note through `Intl.DateTimeFormat`; busy labels, all panel buttons disabled while one request runs; focus after Create (Copy), Replace (stays), Turn off (Create link)
- [ ] 2.3 Turn off `Dialog`: "Keep link" first and focused, danger "Turn off link", busy and error states, Escape rules
- [ ] 2.4 Tests: [web-teacher-students/R4-S1] to [web-teacher-students/R4-S12] (R4-S12 and the keyboard cases in Playwright at 360 and 1280; the rest in Vitest or Playwright, one test per scenario)
- [ ] 2.5 Add the job to the zshots spec for the teacher shots (the temporary `frontend/e2e/zshots.spec.ts` of `.agents/zshots.md`): `students-join-link-open-en`, the crops and the before shot in the shot list

Slice run: Vitest for the page and targeted Playwright (desktop-chromium, `--grep-invert zshots`) for the panel, then `scripts/check-scenario-coverage.sh`.

## 3. Join page for a visitor (frontend/)

- [ ] 3.1 Route `/join` in the `PublicFrame` layout route with no guard; `JoinPage` waits for the auth status, reads the token with the existing fragment parser and keeps the fragment
- [ ] 3.2 States: no token, checking, invalid, check failed (`ErrorWithRetry`), visitor form; constant h1 with `tabIndex=-1`, the teacher's name in a muted line
- [ ] 3.3 The form: name, email, time zone (browser zone preselected), native language (`LanguageSelect`, no preselected value, `join.languageHint`, `languages.required` before any request), password and repeat with the R14 hints, autocomplete tokens, busy submit, `useFieldErrors`; banners for `EMAIL_TAKEN` (with the "Sign in" link, focus on email), 410, 429 and other errors, values kept; "Already have an account? Sign in"
- [ ] 3.4 Success: `joinWithLink`, navigate to `/student` with the one-time state; `CabinetPage` shows "You joined {teacher}." once and replaces the history entry without the state
- [ ] 3.5 Tests: [web-auth/R7-S1] to [web-auth/R7-S14] and [web-client/R43-S8] (frame tests in a new test file, not at the end of `frame.test.tsx`)

Slice run: Vitest for `JoinPage` and targeted Playwright (desktop-chromium, `--grep-invert zshots`) for the frame and the focus cases, then `scripts/check-scenario-coverage.sh`.

## 4. Join page for a signed-in person (frontend/)

- [ ] 4.1 Signed-in student with no teacher: "You are signed in as {name}." and the "Join {teacher}" button, no join on page open, busy label, failed join alert
- [ ] 4.2 After a refused press (`ALREADY_ENROLLED` neutral, `STUDENT_EXISTS` danger): the button replaced by the message and the cabinet link, focus on the h1; 410 shows the invalid banner with the cabinet link
- [ ] 4.3 Teacher or admin: neutral message and the cabinet link (`/teacher` or `/admin`), no form, no Log out, no preview request
- [ ] 4.4 Tests: [web-auth/R8-S1] to [web-auth/R8-S7]

Slice run: Vitest and targeted Playwright (desktop-chromium, `--grep-invert zshots`), then `scripts/check-scenario-coverage.sh`.

## 5. Workflow follow-up

- [ ] 5.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice
- [ ] 5.2 Visual review of the agreed shot list and the live-check items
- [ ] 5.3 Code review gate
- [ ] 5.4 Archive the change in the same PR (sync `web-client` R43, `web-auth` R7 and R8 and `web-teacher-students` R4)
- [ ] 5.5 Mark the PR ready for the final code owner review
- [ ] 5.6 Follow-ups, not in this change: file the issue for returning to the join page after login (decision 4); add the join page to `web-client` R36-S27 after PR #328 merges and `main` is merged in; remove the temporary zshots spec when the flow says so
