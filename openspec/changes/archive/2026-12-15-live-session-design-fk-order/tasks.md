# Tasks

## 1. Design text

- [x] 1.1 Edit line 17 of `openspec/changes/archive/2026-12-14-live-session/design.md` to the `V31` column order. Proof: `grep -n -A1 "foreign key (student_id" backend/src/main/resources/db/migration/V31__live_sessions.sql` and `grep -n "foreign key (student_id, course_id, lesson_id) references lesson_access (student_id, course_id, lesson_id)" openspec/changes/archive/2026-12-14-live-session/design.md` show the same column order in both lists, and `grep -c "foreign key (course_id, student_id" openspec/changes/archive/2026-12-14-live-session/design.md` prints 0; recorded in the PR block "Proofs".

## Workflow follow-up

- Request the code review gate.
- Archive the change in the same PR after code approval.
- Mark the PR ready.
