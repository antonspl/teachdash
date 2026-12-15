# Proposal

## Clarifications

Issue #670. Tooling change, `skip_specs: true`: no spec deltas, no scenarios, no tests gate, no `frontend/` change.

Decisions D1-D3 were "decided by the orchestrator in the unattended run (easiest to undo)"; notes in `.agents/reports/live-session-design-fk-order/clarify.md`.

- D1. `skip_specs: true`: a text-only edit of one archived `design.md`; no product behaviour; nothing under `backend/src/main` or `db/migration` changes. No Failing tests section. Undo: drop the flag and add a spec delta.
- D2. The design text takes the migration's column order; `V31__live_sessions.sql` is not edited (a released Flyway migration is never changed, and the issue's other option, reordering the migration before it reached main in PR #668, is gone). Undo: revert the text edit.
- D3. Scope is only the foreign key text in line 17 of the design. Other `(course_id, student_id, lesson_id)` hits in archived changes describe the `lesson_access` primary key (V21 line 8) and are correct; they stay. `openspec/specs/`, the live-session proposal and tasks do not repeat the foreign key.
- D4. Spec-critic round 1 (`.agents/reports/live-session-design-fk-order/spec-critic-1.md`): F1 (low) fixed, the proof of task 1.1 now checks both column lists and that the old text is gone; F2 (low, issue) needs no action (the cited lines are in an archived file and a merged migration, so they do not move), no issue filed. Undo: revert the task 1.1 proof text.
- D5. Code phase: the second proof command of task 1.1 is recorded with `grep -n -o` instead of `grep -n`, so the PR block "Proofs" shows only the matched column lists and the line number, not the whole long line 17. Same pattern, same match. Undo: rerun it without `-o`.

Research: none needed; the facts were checked on main by grep.

## Why

`openspec/changes/archive/2026-12-14-live-session/design.md` decision 1 writes the `live_session_participants` foreign key as `(course_id, student_id, lesson_id)`; the merged `V31__live_sessions.sql` writes `(student_id, course_id, lesson_id)`. Same meaning, different text; the design should match the code.

## What changes

Line 17 of that `design.md`: the foreign key column lists (own and referenced) get the order `(student_id, course_id, lesson_id)`.

Out of scope: `V31` and any migration; the `lesson_access` primary-key mentions.
