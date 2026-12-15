# Tasks

## 1. Design text

- [ ] 1.1 Edit line 17 of `openspec/changes/archive/2026-12-14-live-session/design.md` to the `V31` column order. Proof: `grep -n "references lesson_access" openspec/changes/archive/2026-12-14-live-session/design.md backend/src/main/resources/db/migration/V31__live_sessions.sql` shows the same column order in both; recorded in the PR block "Proofs".

## Workflow follow-up

- Request the code review gate.
- Archive the change in the same PR after code approval.
- Mark the PR ready.
