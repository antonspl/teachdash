## 1. Rail, tab bar and route (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title. Targeted Playwright: desktop-chromium, `--grep-invert zshots`.

- [x] 1.1 Route `/teacher/students` (teacher only, same guard as `/teacher`) with a minimal `StudentsPage` (the Students h1 only), which group 2 fills in
- [x] 1.2 `Rail.tsx`: the teacher's items Courses (`book`, current on `/teacher` exactly and `/teacher/courses/*`), Students (`people`, `rail.students`, current on `/teacher/students*`), then Profile; one `aria-current` at most; `Rail.module.css` tab-bar columns follow the item count (3 for the teacher, 2 otherwise), no raw width
- [x] 1.3 i18n: `rail.students` en and ru
- [x] 1.4 Update `frontend/e2e/rail.spec.ts` and any Vitest that counts role links to the modified web-client R36-S1, S2, S3, S24 (agreed with the engineer); change `Rail.tsx` so the pressed state is tracked per item (today one `touchPressed` value fills every role link) and `Rail.module.css` to match, and re-check the desktop pressed fill; check R36-S12 and S25 still hold with two role links
- [x] 1.5 Tests: [web-client/R36-S1], [web-client/R36-S2] (three items on one row at 360 and 320, en and ru), [web-client/R36-S3], [web-client/R36-S24], [web-client/R36-S26] (press on Courses does not fill Students)
- [x] 1.6 Update `.agents/design/design-code.md` "Components/Rail and phone tab bar": Students (teacher) is added by #35 and is now there; Courses and Students are current by their own routes; tab-bar columns follow the item count; also update the Data table section (the students shape: name with the email, native language, time zone, actions, no status column; "the teacher's row" becomes the person's row), the "Issued link and Just added" line, the Copy and languages line for «Только что добавлена» (students use the masculine «Только что добавлен»), and the issued-link note wording (role-neutral, "your session"); `.agents/design/index.md` only if a heading changes

Slice run: `cd frontend && npx vitest run` and `npx playwright test --project=desktop-chromium --grep-invert zshots rail`.

## 2. Student list and issued link (frontend/)

- [x] 2.1 `api/teacherStudents.ts` (`listStudents`, `addStudent`, `issueResetLink`) after `api/adminTeachers.ts`
- [x] 2.2 `StudentsPage` with `PageHeader`, count, `DataTable` (Name+email, Native language, Time zone, Actions), loading, empty and load-error states, a failed refresh keeping the last list
- [x] 2.3 Row action "Password reset link" with the student in its accessible name, busy label, one request, `IssuedLink` follow row, Close focus rules, errors `NOT_FOUND` and `TARGET_ACCOUNT_DEACTIVATED`
- [x] 2.4 i18n: `students.*` (list, columns, row action), role-neutral `issuedLink.note` (en and ru) used by `/admin` too
- [x] 2.5 Tests: [web-teacher-students/R1-S1] to [web-teacher-students/R1-S9], [web-teacher-students/R3-S1] to [web-teacher-students/R3-S8] (R3-S8 and the "Just added" link need group 3's add flow, land those tests there); update the admin page tests that read the old note
- [x] 2.6 Add `web-teacher-students` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`

Slice run: Vitest for the page and targeted Playwright (desktop-chromium, `--grep-invert zshots`) for the list and link scenarios, then `scripts/check-scenario-coverage.sh`.

## 3. Add student dialog (frontend/)

- [x] 3.1 The dialog: Name, Email (no autocomplete token), Time zone (browser zone preselected, `UTC`), Native language (`LanguageSelect`, empty start, hint, `languages.required` before any request, retry on language-list failure), `useSubmit` busy state, Cancel and Escape focus rule
- [x] 3.2 Success: close, new student first with "Just added" (`students.justAdded`), link row after it, list reload, link kept above the list if the reload fails (moves to the row after a retry)
- [x] 3.3 Errors: 400 field errors placed by `useFieldErrors` with focus on the topmost invalid field; 409 `EMAIL_TAKEN`, `ALREADY_ENROLLED`, `STUDENT_EXISTS` as a form banner; generic error banner
- [x] 3.4 i18n: `students.create.*`, `students.justAdded`, `errors.ALREADY_ENROLLED`, `errors.STUDENT_EXISTS` (en and ru)
- [x] 3.5 Tests: [web-teacher-students/R2-S1] to [web-teacher-students/R2-S11] and, here, the tests of [web-teacher-students/R3-S8] and of the add-flow focus cases (R2-S1 focus on "Add student", R3-S5)

Slice run: targeted Playwright (desktop-chromium, `--grep-invert zshots`) for R2 and the 360 px case of [web-teacher-students/R1-S7], then `scripts/check-scenario-coverage.sh`.

## 4. Workflow follow-up

- [ ] 4.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice (not done at the head 0df646e4, by the engineer's decision: the last full 3-project run was at 46a97689; after the WebKit fixes only `students.spec.ts` ran on the 3 projects, 30/30; PR CI runs desktop-chromium only)
- [x] 4.2 Visual review of the agreed shot list and the live-check items
- [x] 4.3 Code review gate
- [x] 4.4 Archive the change in the same PR (sync `web-client` R36 and the new `web-teacher-students` spec)
- [ ] 4.5 Mark the PR ready for the final code owner review
