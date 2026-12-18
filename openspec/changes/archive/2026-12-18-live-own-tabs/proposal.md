# Proposal

## Clarifications

Issue #716 (`live-own-tabs`). The issue left the decision open; all answers are decided by the main agent on the engineer's delegation (unattended run).

1. Q: Which option for the student's own tabs (D1)? A: Option A. A student's own submit (`live-lesson` R5) and restart of an item or a lesson (`answers` R15) send `answer-updated {itemId}` (ids only, no answer content, the event of `live-lesson` R12) to every stream of that student on the active live session, the originating tab included. It is an ADDED `live-lesson` requirement, R15. Options considered: B, restart only (half a fix, a separate path); C, nothing (the second tab stays stale). Reason: the easiest to undo that fixes the stale tab, one publish in the existing path. Undo: drop the requirement and the publish. [decided by the main agent on the engineer's delegation (unattended run), D1]
2. Q: How many events does a lesson restart send (D2)? A: One `answer-updated` per actually deleted item; locked items and items with no answer send none. No new event type; the vocabulary of R12 is unchanged (#717 will MODIFY the R12 wording later). [decided by the main agent on the engineer's delegation (unattended run), D2]
3. Q: What happens to R12, R5 and R11 (D3)? A: R12 is not modified. R5 and R11 are MODIFIED only where they say the student's stream gets nothing: `answer-saved` still never reaches a student; the student's own streams now get `answer-updated` (R15). Scenario ids are kept and the THENs of R5-S1 and R11-S1 are edited minimally; another student ("Boris") still receives nothing. [decided by the main agent on the engineer's delegation (unattended run), D3]
4. Q: Is the calling tab excluded (D4)? A: No. The stream request has no tab or connection id, so the calling tab gets its own event. A future live UI must treat `answer-updated` as idempotent and must not overwrite a focused or dirty input. The frontend has no live-session code today, so there is no consumer and no loop. [decided by the main agent on the engineer's delegation (unattended run), D4]
5. Q: Where is the event published (D5)? A: In `InProcessLiveEventHub.answerSaved`, with `publishToUser(sessionId, studentId, ...)` after the teacher's `answer-saved` and before `dropDraft`; a failing publish must not skip the draft drop. The implementer decides the exact try structure. [decided by the main agent on the engineer's delegation (unattended run), D5]
6. Q: What must the scenarios prove about the audience (D6)? A: Another student of the session gets nothing; the event goes only to streams of that student id; a rejected call (409 `HOMEWORK_LOCKED`, 404, validation) sends nothing; no event when the student has no active session; the owning teacher never gets `answer-updated`. [decided by the main agent on the engineer's delegation (unattended run), D6]
7. Q: Which existing tests change (D7)? A: `LiveEventAnswerApiTest` (R5-S1, Anna's stream asserted quiet after submit) and `LiveAnswerRestartApiTest` (R11-S1, same for restart): Anna's assertion becomes "receives `answer-updated {itemId}`", Boris's stays. Pass 1 greps for other quiet-student-stream assertions after a submit or restart. [decided by the main agent on the engineer's delegation (unattended run), D7]

Research: the researcher found that the submit (`AnswerService`) and the student's restart (`AnswerRestartService`, once per deleted row) publish `AnswerSaved`, that `LiveEventListener` calls `InProcessLiveEventHub.answerSaved`, which sends `answer-saved` to the teachers and then drops the draft, and that `publishToUser` already filters streams by user id and is used by `answerUpdated`. The archived design of #588 (`live-answer-changes`, D5) said the originating tab already knows; a second tab was not considered.

## Why

A student with two tabs open on the same live lesson: an answer submitted or restarted in one tab leaves the other tab stale. R12 already tells the student's streams about a teacher's change; the student's own change reaches nobody but the teacher.

## What Changes

- `live-lesson` R15 (ADDED): a student's own submit and restart send `answer-updated {itemId}` to every stream of that student on the active session, one per stored or deleted answer.
- `live-lesson` R5 and R11 (MODIFIED): the student's streams no longer "receive nothing"; they get `answer-updated`, never `answer-saved`. R5-S1 and R11-S1 THENs change.
- `InProcessLiveEventHub.answerSaved` also calls `publishToUser(sessionId, studentId, "answer-updated", new LiveAnswerUpdated(itemId))`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `live-lesson`: ADDED R15; MODIFIED R5 (text and R5-S1) and R11 (R11-S1 only, its text is unchanged), about the student's streams. R12 is unchanged.

## Impact

- Backend only: `com.teachdash.live.domain.InProcessLiveEventHub`. No endpoint, no migration, no new dependency, no frontend.

## Out of scope

- The frontend client of the events; excluding the calling tab (no tab id on the stream request).
- The wording of R12 (#717).
