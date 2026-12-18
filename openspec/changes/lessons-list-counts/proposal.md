# Part and item counts on the teacher's lessons list

## Why

The lesson builder loads parts and items only for the open lesson, so the lesson tree cannot show the counts of every lesson row (found by #386). One request per lesson would be up to about 2,100 requests on a full course. Issue #656; the UI that shows the counts is #657 (`ui-lesson-tree-counts`).

## What Changes

- `GET /api/teacher/courses/{courseId}/lessons` returns two more fields per lesson: `partCount` (the number of parts of the lesson) and `itemCount` (the number of items across all its parts). A lesson with no parts has 0 and 0.
- The counts come from one query for the whole list, not one per lesson.
- A new response type for the list carries the five existing fields and the two counts. The create, copy, rename and move responses do not change.
- No change to access rules: the list stays scoped to the caller's own course and lessons, and a parts or items row of another teacher is never counted.
- No Flyway migration (see design.md).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lessons`: R2 (a teacher lists the lessons of a course) gains the two count fields. R2-S2 changes to seven properties; R2-S8 to R2-S11 are new.

## Impact

- Backend: `lessons` list endpoint (`LessonController`, `LessonService.list`, `LessonRepository.findByCourse`), a new list-only DTO.
- Frontend: none. `toLesson` ignores extra fields; #657 consumes the counts later.
- API contract: an additive change on one endpoint.

## Clarifications

Unattended run: the engineer delegated every gate and question of #656 to the main agent. Each decision below is "decided by the main agent on the engineer's delegation (unattended run): option easiest to undo".

1. Scope of the fields (decided by the main agent on the engineer's delegation (unattended run): option easiest to undo). `partCount` and `itemCount` are on the list response of `GET /api/teacher/courses/{courseId}/lessons` only. A new list-only response record carries the five existing fields plus the two counts; `LessonResponse` and the create, copy, rename and move responses stay unchanged. Reason: matches the issue scope and changes no contract on four endpoints. Undo: delete the new record and revert the list query.
2. Shape of the spec delta (decided by the main agent on the engineer's delegation (unattended run): option easiest to undo). A MODIFIED `lessons` R2, with the whole requirement copied from main, R2-S2 changed to the seven properties and new scenarios numbered from R2-S8. No ADDED requirement. Reason: R2-S2 must change either way, and MODIFIED keeps the list contract in one requirement.
3. Computing the counts (decided by the main agent on the engineer's delegation (unattended run): option easiest to undo). The counts are computed in one SQL query for the whole list, with no per-lesson queries. Access rules are unchanged. Undo: revert the query to the plain lesson select.
