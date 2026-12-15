# Design

One text edit: in `openspec/changes/archive/2026-12-14-live-session/design.md` line 17, both column lists of the `live_session_participants` foreign key become `(student_id, course_id, lesson_id)`, as in `V31__live_sessions.sql` lines 22-23 (D2).

No migrations are added or changed, and there are no new dependencies.
