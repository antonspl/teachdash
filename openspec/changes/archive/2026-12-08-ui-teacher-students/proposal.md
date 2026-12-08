# Teacher's student list (issue #35)

## Clarifications

Source: issue #35 (redesign step, the teacher's students page) with the language part of #144 folded in. The engineer's decisions, as given:

1. Scope: a Students item for the teacher in the desktop rail and the phone tab bar; the teacher's own student list; adding a student with the issued set-password link shown; issuing a password link for an existing student. No backend change.
2. Removing a student is out (a later change, with #121's deletion warning).
3. Folded from #144: the add form has a required native-language field with no preselected value, `languages.required` shown before any request if none is chosen, and a hint under it (en and ru): if the student's language is not listed, choose the language they understand best, usually English. The list shows each student's language. Out (stay in #144): language in the join-link form, changing a student's language.
4. Out: a student details page (#36, #138); the teacher's join link UI.
5. The add form is a dialog opened by an "Add student" button in the page header; fields Name, Email, Time zone, Native language (hint under it).
6. No status column (the list has no `hasPassword`).
7. A just-added student is shown first with a "Just added" badge and the issued link in a row below it, as on the admin teachers page.
8. Each row has a quiet link-icon button for a password link, its accessible name includes the student's name; one neutral action "Password reset link" covers a first link and a reset.
9. The nav item uses the `people` icon, "Students" / «Ученики».
10. Route `/teacher/students`. Courses is current only on `/teacher` exactly and `/teacher/courses/*`, so only one role item is current. This modifies the web-client R36 scenarios ("one role link") and the existing `rail.spec.ts`; the engineer agreed to those test changes.
11. Order Courses, Students, Profile in the rail and tab bar; the phone tab bar's columns follow the item count (today fixed at 2).
12. Time zone in the dialog: the browser's zone preselected, as in Add teacher.
13. The issued-link note becomes role-neutral ("your session" instead of "your admin session"), shared by the admin page and the students page (this changes the admin copy too; no spec scenario names "admin session", so web-admin-teachers needs no delta).
14. `ALREADY_ENROLLED` and `STUDENT_EXISTS` get new translated messages (en and ru), shown as a form banner as in web-admin-teachers R2-S3; the text must not promise a join-link screen that does not exist yet. `EMAIL_TAKEN` keeps its existing message and behaviour.
15. Assigning an existing passwordless student (201, entered details ignored by the backend): no special message.
16. New ru key for students' "Just added": «Только что добавлен» (the existing feminine one stays for accounts).
17. No autocomplete tokens on the student's Name and Email, as in the admin dialog.
18. Copy: drafted by the spec writer by the design-code copy rules; the engineer reviews it at the spec gate (design.md "UI design", Copy).
19. Focus after success: after a successful add the dialog closes and focus returns to the "Add student" button; after a successful row password-link action focus stays on that row's action button, the issued link appears in the row below and the next Tab reaches its Copy.

## Research angles

- Backend contract (researcher): `POST/GET /api/teacher/students`, `POST /api/teacher/students/{id}/reset-link`, error codes. Conclusion: everything is served already (student-enrolment R1, R2, R12, R13, R15); the list has no `hasPassword`; the 201 of an assigned passwordless student does not differ from a new one (R1-S15).
- UI (`frontend-researcher-1`, `.agents/reports/ui-teacher-students/frontend-researcher-1.md`): the page is almost all reuse of the admin teachers page; new are one rail item, a three-column tab bar, the route, the student link note, a ru "Just added" form and two 409 messages.

## Why

A teacher has no way to see or add their students in the web client. The backend endpoints exist.

## What changes

- New capability `web-teacher-students` with 3 requirements: the list, adding a student, the password link.
- `web-client` R36 (rail and tab bar) is modified: the teacher has two role items, Courses and Students, and only one is current.
- Frontend only: `StudentsPage`, `api/teacherStudents.ts`, route, rail item, tab-bar columns by item count, i18n, shared issued-link note.

## Out of scope

Removing a student; a student details page; the join link UI; a status column or any backend change; language in the join-link form and changing a student's language (#144); filter, search and paging of the list.

## Impact

Specs: new `web-teacher-students`, modified `web-client` R36 (4 requirements in total). Tests: `frontend/e2e/rail.spec.ts` changes (agreed). Design docs: `.agents/design/design-code.md` rail section.
