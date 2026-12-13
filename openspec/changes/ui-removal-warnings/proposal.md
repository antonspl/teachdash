# Proposal

## Clarifications

Issue #121 (`ui-removal-warnings`). Unattended run (orchestrator mode): the engineer delegated every question of #121 to the main agent. No engineer answers exist beyond the issue text; every answer below is marked "decided by the main agent on the engineer's delegation". The main agent took the option easiest to undo after the researchers gave their options. Source: `.agents/reports/ui-removal-warnings/clarify.md`.

1. Q (stop-list decision; departs from the issue's written Scope): The issue asks for warning text in a remove-student dialog, but no such dialog, action or API call exists in the frontend (only the backend `DELETE /api/teacher/students/{id}`). Options: (A) narrow #121 to the deactivate-teacher dialog and move the remove-student flow with its warning to a follow-up issue; (B) build the whole removal flow here (about 8-10 new scenarios, a new requirement beyond the reserved R1, a new destructive action nobody specified). A: option A. Scope is narrowed to the deactivate-teacher dialog: `web-admin-teachers` R4 MODIFIED only, no delta for `web-teacher-students`. Reason: A is easiest to undo and keeps the issue's size. The frontend-researcher recommended B; the backend researcher recommended A. The PR still closes #121, and the remove-student half is left to #648. How to undo: do #648, or reopen #121. [decided by the main agent on the engineer's delegation]
2. Q: How is R4 written? A: R4 is copied from `main` and modified; the existing scenarios keep their IDs (R4-S1 to R4-S8), the changed ones are edited in place (R4-S1 describes the dialog content and now gives the new warning), and a new scenario continues after S8. Scenarios are added only where the new behaviour needs them: the existing scenarios do not cover the Russian text, so R4-S9 gives it; no scenario count target. [decided by the main agent on the engineer's delegation]
3. Q: What must the dialog say? A: From the issue Scope: the teacher can no longer sign in; all of the teacher's students are removed, so their course assignments, lesson access and answers (with their answer files) are deleted; the teacher's share links are deleted; reactivating the teacher does not bring back any of the deleted data. Copy in `en` and `ru`, neutral tone in both (no informal address, no exclamation marks, no alarmist wording). The texts are the frontend-researcher's D2 texts; the ru term for share links is its D5 proposal, «ссылки для общего доступа к курсам и урокам» (to be aligned with #376 later). The ru text keeps its current opening «{{name}} больше не сможет войти». After frontend-spec-critic-1: the requirement says "the teacher's share links" and the en text names their owner ("Share links to {{name}}'s courses and lessons are deleted too.") (F1); the en text says the students are removed from the teacher, matching ru, as the student accounts stay (F3); the "not restored" sentence refers to the deleted data, not to sign-in, in the requirement, en and ru («ничего из удалённого не вернётся»), and the requirement names the answer files too (F4). [decided by the main agent on the engineer's delegation]
4. Q: What does the text leave out? A: Each is a logged decision, easiest to undo, because the issue fixes the list: the join link is not named, although deactivation deletes it too; no sentence says that courses and lessons are kept; no timing promise for answer files (they are unlinked at once and erased later by the nightly cleanup, so the text says "deleted" without "immediately"); backups are not mentioned ("backups first" in the issue is an operational step). [decided by the main agent on the engineer's delegation]
5. Q: How is the warning structured? A: One muted paragraph in the existing dialog body, as in the other destructive dialogs: the existing key `adminTeachers.deactivate.body` changes in place in `en.json` and `ru.json`. Title, buttons, busy label, dialog width, footer, focus, Escape and keyboard behaviour are unchanged. No new component, no new dependency, no new or changed design token, radius or shadow. The destructive confirmation stays the only danger button. [decided by the main agent on the engineer's delegation]
6. Q: Does the dialog get `aria-describedby` or an alert role? A: No new `Dialog` `aria-describedby` prop in this change (the point was added to #564 as a comment); no `role="alert"` and no `alertdialog`. [decided by the main agent on the engineer's delegation]
7. Q: Which existing tests change? A: One, with the copy; a run decision, not a weakening, as long as it asserts the full new `en` warning text: the `[web-admin-teachers/R4-S1]` test in `frontend/src/pages/AdminTeachersPage.test.tsx` (the assertion at :763, regex "students will be released"). The `[web-client/R15-S3]` test in `frontend/src/ruPages.test.tsx` (:512, ru regex at :616) is not edited: its regex `/Вера больше не сможет войти/` still matches, because the ru text keeps that opening. The new `[web-admin-teachers/R4-S9]` test asserts the full ru text. The code phase starts a fresh `reviewer` on the test diff of the one edited existing test against R4-S1. (Revised after frontend-spec-critic-1 F5; earlier: two existing tests.) [decided by the main agent on the engineer's delegation]
8. Q: Which shots? A: The frontend-researcher's shot list (desktop `en`, per its role rule), its deactivate-dialog parts only: 1 full screen and 1 crop; `ru` and 360 px are covered by live-check items and Playwright. This departs from the `openspec/config.yaml` rule "3-5 full screens plus crops". Options (frontend-spec-critic-1 F2): add full screens (a long name, the busy state as a full screen), or record the departure. Recorded: the change replaces one paragraph in one existing dialog; one full screen plus one crop show everything that changes, and more full screens would repeat the same page. How to undo: add shots in the code phase. [decided by the main agent on the engineer's delegation]
9. Q: What is the size? A: 0 ADDED requirements, 1 MODIFIED. Frontend-only: no backend tests and no tests gate. [decided by the main agent on the engineer's delegation]
10. Q: Which follow-ups exist? A: Already filed, each after a search: #648 "[FE] ui-remove-student" (the remove-student flow with its warning); #649 "[FE] ui-unassign-warning" (the course unassign dialog does not warn that answers are deleted); a comment on #564 (an optional `Dialog` `aria-describedby` prop). [decided by the main agent on the engineer's delegation]
11. Q (frontend-spec-critic-1 Q1): The design excerpt quotes `refactoring-ui.md#1. Visual hierarchy` ("don't use hierarchy tricks to hide important information such as ... deletions"); is the warning the muted body `Text` or `--color-text`? Options: muted, as the 7 existing destructive dialogs, or `--color-text`. A: the warning stays the muted body `Text`. Reason: the paragraph is the only body content of the dialog, so hierarchy does not hide the deletion; it keeps the destructive dialogs consistent; no token change. The cross-dialog question was added to #564 as a comment. How to undo: one prop on the body `Text`. [decided by the main agent on the engineer's delegation]

Research angles (agreed by the main agent on the engineer's delegation) and conclusions:

- Backend facts (researcher, returned in the session, no report file): deactivation sets the account inactive, ends its sessions, releases every student with hard-delete cascades (course assignments, lesson access, answers, answer-media links), hard-deletes the join link and all share links (course and lesson); courses, lessons and the media library are kept; reactivation only sets the account active (plus a new set-password link if no password was set) and restores nothing. Answer files are unlinked at once and erased later by the nightly media cleanup. The frontend has no remove-student button, dialog or API call.
- UI (frontend-researcher-1, `.agents/reports/ui-removal-warnings/frontend-researcher-1.md`): the deactivate dialog exists (`AdminTeachersPage.tsx:1116-1153`) with one muted `Text` paragraph from `adminTeachers.deactivate.body`; the warning fits as a longer paragraph in the same key, with no layout change (the dialog has `max-height` and scrolls inside). It gave the copy (D2, D5), the visual plan, the shot list, the live-check items and the design-rule excerpt used in design.md "UI design".

## Why

Deactivating a teacher deletes much more than the dialog says: the students' course assignments, lesson access and answers with their files, and the teacher's share links, are deleted for good (#122 is done), and reactivation restores none of it. The current text says only that the students "will be released". The admin must know what is lost before confirming.

## What Changes

- The deactivate-teacher dialog's text (`adminTeachers.deactivate.body`, `en` and `ru`) warns that the teacher can no longer sign in, that all of the teacher's students are removed from the teacher so their course assignments, lesson access and answers with their answer files are deleted, that the teacher's share links are deleted, and that reactivating brings back none of the deleted data.
- Nothing else in the dialog changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-admin-teachers`: MODIFIED R4 (the deactivate dialog's warning; R4-S1 edited, R4-S9 added for the Russian text; R4-S5 carries the returned-link detail (R3) moved out of the requirement text to keep it under 500 characters, with no behaviour change).

## Impact

- Frontend only: `frontend/src/i18n/en.json` and `frontend/src/i18n/ru.json` (one key each). `AdminTeachersPage.tsx` is not expected to change. No backend, no API, no dependency, no Flyway migration, no token.
- Existing test that changes: the R4-S1 test in `frontend/src/pages/AdminTeachersPage.test.tsx`; the new R4-S9 test goes in `frontend/src/ruPages.test.tsx`, whose web-client R15-S3 test is not edited (decision 7).

## Out of scope

- The remove-student flow and its warning (`web-teacher-students`): #648 (decision 1).
- The course unassign dialog's warning about deleted answers: #649.
- An optional `Dialog` `aria-describedby` prop: a comment on #564 (decision 6).
- Naming the join link, saying that courses and lessons are kept, a timing for answer files, and backups (decision 4).
- Any change to deactivation or reactivation behaviour on the backend.
