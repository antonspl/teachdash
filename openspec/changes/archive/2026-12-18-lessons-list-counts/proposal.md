# Part and item counts on the teacher's lessons list

## Why

The lesson builder loads parts and items only for the open lesson, so the lesson tree cannot show the counts of every lesson row (found by #386). One request per lesson would be up to about 2,100 requests on a full course. Issue #656; the UI that shows the counts is #657 (`ui-lesson-tree-counts`).

## What Changes

- `GET /api/teacher/courses/{courseId}/lessons` returns two more fields per lesson: `partCount` (the number of parts of the lesson) and `itemCount` (the number of items across all its parts). A lesson with no parts has 0 and 0.
- The counts come from one query for the whole list, not one per lesson.
- A new response type for the list carries the five existing fields and the two counts. The create, copy, rename and move responses do not change.
- No change to access rules: the list stays scoped to the caller's own course and lessons, and the counts follow the lesson's own parts and items.
- No Flyway migration (see design.md).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lessons`: R2 (a teacher lists the lessons of a course) gains the two count fields. R2-S2 changes to seven properties; R2-S8 to R2-S10 are new.
- `admin-content`: R2 (an admin lists the lessons of a course) is MODIFIED in wording only: it lists its five fields itself instead of pointing at `lessons` R2, which now has seven. Behaviour and scenarios are unchanged.

## Impact

- Backend: `lessons` list endpoint (`LessonController`, new counted methods next to `LessonService.list` and `LessonRepository.findByCourse`, which stay unchanged), a new list-only DTO.
- Frontend: none. `toLesson` ignores extra fields; #657 consumes the counts later.
- API contract: an additive change on one endpoint.

## Clarifications

Unattended run: the engineer delegated every gate and question of #656 to the main agent. Each decision below is "decided by the main agent on the engineer's delegation (unattended run): option easiest to undo".

1. Scope of the fields (decided by the main agent on the engineer's delegation (unattended run): option easiest to undo). `partCount` and `itemCount` are on the list response of `GET /api/teacher/courses/{courseId}/lessons` only. A new list-only response record carries the five existing fields plus the two counts; `LessonResponse` and the create, copy, rename and move responses stay unchanged. Reason: matches the issue scope and changes no contract on four endpoints. Undo: delete the new record and revert the list query.
2. Shape of the spec delta (decided by the main agent on the engineer's delegation (unattended run): option easiest to undo). A MODIFIED `lessons` R2, with the whole requirement copied from main, R2-S2 changed to the seven properties and new scenarios numbered from R2-S8. No ADDED requirement. Reason: R2-S2 must change either way, and MODIFIED keeps the list contract in one requirement.
3. Computing the counts (decided by the main agent on the engineer's delegation (unattended run): option easiest to undo). The counts are computed in one SQL query for the whole list, with no per-lesson queries. Access rules are unchanged. Undo: revert the query to the plain lesson select.
4. Counted list next to the plain one (decided by the main agent on the engineer's delegation (unattended run): option easiest to undo). `LessonService.list`, `LessonRepository.findByCourse` and their admin callers (`AdminContentService.lessons`, `AdminContentService.lesson`) stay unchanged; a separate counted service method and repository method serve only the teacher list endpoint. Reason: admin responses are unaffected and undo is deleting the two new methods.
5. Scenario R2-S10 dropped (decided by the main agent on the engineer's delegation (unattended run): option easiest to undo). The scenario with another teacher's same-titled lesson cannot fail on a missing teacher filter (the items foreign key ties rows to their teacher and the counts join on lesson_id); the deletion scenario is renumbered R2-S10. Another teacher's access stays covered by R2-S5 (404) and R2-S9. Reason: a scenario that cannot fail proves nothing.
6. Wording of `admin-content` R2 (decided by the main agent on the engineer's delegation (unattended run): option easiest to undo). A MODIFIED `admin-content` R2 lists `id`, `title`, `position`, `createdAt` and `updatedAt` itself, because the pointer to `lessons` R2 would now name seven fields while the admin endpoint keeps five (Clarification 4). Whole requirement copied from main; scenarios and IDs unchanged. Reason: code-gate-reviewer F1. Undo: delete the delta file.
