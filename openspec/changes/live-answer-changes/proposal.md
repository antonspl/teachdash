# Proposal

## Clarifications

Issue #588 (`live-answer-changes`). Questions asked and the answers, in the order given. Answers 1 to 5 (E1 to E5) are the issue's own text, the engineer's decisions. Answers 6 to 18 (D1 to D7, then the critic's round 1 findings F1 to F6 as items 13 to 18) are marked "decided by the main agent on the engineer's delegation (unattended run)" (the option easiest to undo).

1. Q: Which deletes announce to the teacher (E1)? A: `live-lesson` R11: a student's restart of an item or of a lesson (`answers` R15) and a teacher's reset of an item or of a lesson (`answers` R16) send `answer-saved {studentId, itemId}` to the owning teacher's streams, one event per deleted answer, so the counters re-read. [engineer, via the issue]
2. Q: What does the student's stream get (E2)? A: `live-lesson` R12: a new event `answer-updated {itemId}` (ids only) to the streams of that student only, after the teacher's verdict is set or taken back (`answers` R10), the comment is set or removed (`answers` R12) and after the teacher's reset (R16). The teacher's streams get `answer-saved` for the same changes, so a second teacher tab stays right. [engineer, via the issue]
3. Q: For which students (E3)? A: Only when the student is a participant of an active session on that lesson (the rule of R5). Nothing for a rolled-back or refused change (409 `ANSWER_CHANGED` sends nothing), never to other students, never to a non-participant. [engineer, via the issue]
4. Q: Which checks and what do the events carry (E4)? A: The role and session checks are those of the publishing endpoints (`answers` R10, R12, R15, R16), unchanged. Events carry ids only: no answer text, comment text or verdict in events, logs or metrics (constitution sections 5 and 8). [engineer, via the issue]
5. Q: Which scenarios (E5)? A: One per source (verdict set, verdict taken back, comment set, comment removed, student restart of an item, of a lesson, teacher reset), a non-participant student and another teacher's student get nothing, an ended session gets nothing, a refused change gets nothing; about 14 scenarios; Cyrillic data in at least one scenario per requirement (constitution section 9). [engineer, via the issue]
6. Q: How do the deletes publish (D1)? A: A student's restart of an item or a lesson publishes the existing `AnswerSaved` application event, one per deleted answer. Undo: a new event type for deletes. [decided by the main agent on the engineer's delegation (unattended run), D1]
7. Q: How do the teacher's changes publish (D2)? A: A new application event `AnswerUpdated(studentId, lessonId, itemId)` in `answers/domain` is published by verdict set and clear, comment set and clear and the teacher's reset (one per deleted answer; the reset publishes `AnswerUpdated` instead of `AnswerSaved`). Its AFTER_COMMIT listener in `live` sends `answer-saved {studentId, itemId}` to the teacher's streams and `answer-updated {itemId}` to every stream (all tabs) of that student only. The student's own restart sends `AnswerSaved` only. Undo: publish both events from each writer. [decided by the main agent on the engineer's delegation (unattended run), D2]
8. Q: Does a delete that removes nothing send an event (D3)? A: No. The delete returns its row count and publishes only when a row went; the lesson reset reads the answered item ids first, as `restartLesson` does, and publishes per id. Homework-locked items that `restartLesson` skips send nothing. Undo: publish on every call. [decided by the main agent on the engineer's delegation (unattended run), D3]
9. Q: Do a verdict clear and a comment clear that answer 204 with nothing set publish (D4)? A: Yes, always, with no extra read; a re-read of the answer is harmless. Undo: read the old value and publish only when it changed. [decided by the main agent on the engineer's delegation (unattended run), D4]
10. Q: Does the student's own restart tell the student (D5)? A: No `answer-updated` to the student; the restarting tab knows from its own response. Undo: also send `answer-updated`. [decided by the main agent on the engineer's delegation (unattended run), D5]
11. Q: How does the hub change (D6)? A: `LiveEventHub` and `InProcessLiveEventHub` get `publishToUser(sessionId, userId, type, payload)` and an `answerUpdated` method next to `answerSaved`, mirroring it (`scheduler.execute`, the same active-session lookup). `stateChanged`, `sendFirstState`, `open`, `removeEntry` and `publish` are not changed (open issues #676 and #710 touch them), and the stopped-scheduler guard stays with #678. Undo: send to the student through `publish` with a new audience. [decided by the main agent on the engineer's delegation (unattended run), D6]
12. Q: Which session lookup (D7)? A: The one of R5, `findActiveSessionIdForParticipant`: the student is a participant and the session is not ended and not past `teachdash.live.max-duration`. Undo: none. [decided by the main agent on the engineer's delegation (unattended run), D7]

13. Q: Is the order of events guaranteed (critic F1)? A: No. The two events of one change and the several events of a restart or reset arrive in any order (the hub runs each on a 4-thread scheduler); the scenarios say "in any order". [decided by the main agent on the engineer's delegation (unattended run)]
14. Q: Does a teacher's reset announce homework-locked answers (critic F2)? A: Yes, every deleted answer; only the student's lesson restart skips locked items and sends nothing for them. R11-S3 has a locked answered item. [decided by the main agent on the engineer's delegation (unattended run)]
15. Q: Does the clear of a verdict or comment with nothing set announce (critic F3)? A: Yes (D4); it is now in the R12 requirement text, not only in R12-S9. [decided by the main agent on the engineer's delegation (unattended run)]
16. Q: Which requirement owns what (critic F4)? A: R11 owns the teacher's `answer-saved` for every deleted answer (student restart and teacher reset). R12 owns `answer-updated` to the student (verdict, comment, reset) and the teacher's `answer-saved` for verdict and comment only; for a reset R12 refers to R11 for the teacher side. [decided by the main agent on the engineer's delegation (unattended run)]
17. Q: Who reads the verdict in R12-S1 (critic F5)? A: The student, through `answers` R8 (their own answers), when the event arrives. [decided by the main agent on the engineer's delegation (unattended run)]
18. Q: The student's other tabs on own submit or restart (critic F6)? A: Out of scope, issue #716. [decided by the main agent on the engineer's delegation (unattended run)]
19. Q: R12-S6 named an open stream of "Вера", who is not in a session, but the server refuses that stream (tests review reviewer-1 F2)? A: The GIVEN now names only the stream of "Anna"; the THEN is unchanged, and the test opens a new stream of "Anna" in the new session so the expiry part checks a student stream (reviewer-1 F1). Undo: restore the old GIVEN wording. [decided by the orchestrator on the engineer's delegation (unattended run), after the spec gate]
20. Q: Where do the expiry scenarios R11-S5 and R12-S6 run? A: In `LiveAnswerRestartExpiredApiTest` and `LiveAnswerUpdatedExpiredApiTest`, with `teachdash.live.heartbeat=1h`, beside the two classes task 1.1 names, as the design's test approach asks for the expiry cases. Undo: merge them into one class each with a nested configuration. [decided by the orchestrator on the engineer's delegation (unattended run)]

Research: the engineer agreed no research angles; the main agent mapped the code (`.agents/reports/live-answer-changes/`, if present): the writers are `AnswerVerdictService.set` and `clear`, `AnswerCommentService.set` and `clear`, `AnswerRestartService.restartItem` and `restartLesson`, `AnswerResetService.resetItem` and `resetLesson` (all `@Transactional` in `answers/domain`, refusals before any write); `AnswerSaved` is published by `AnswerService.submit` and received by `live/domain/LiveEventListener`; the hub method `answerSaved` is in `InProcessLiveEventHub`; the archived change `live-events` is the publishing pattern.

## Why

The live view of the teacher and the student shows answers, counters, verdicts and comments (#587). Today only a new submit reaches the teacher (R5). A restart, a reset, a verdict or a comment changes what each side shows, and without an event they would have to poll. This change adds the missing events on the existing channel.

## What Changes

- Deleting answers (student restart, teacher reset) sends `answer-saved` to the owning teacher's streams (`live-lesson` R11).
- A teacher's verdict, comment and reset send `answer-updated {itemId}` to the student's streams, and verdict and comment send `answer-saved` to the teacher's (`live-lesson` R12; the teacher's side of a reset is R11). Events arrive in any order.
- New application event `AnswerUpdated`; the six writer services publish; a listener method in `LiveEventListener`; `publishToUser` and `answerUpdated` in the hub; payload record `LiveAnswerUpdated`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `live-lesson`: ADDED R11 (deletes announced to the teacher) and R12 (`answer-updated` to the student). R1 to R10 are unchanged.

## Impact

- Backend only: `com.teachdash.answers.domain` (six services, `AnswerUpdated`, a row count on the two delete queries in `AnswerRepository`), `com.teachdash.live.domain` (hub, listener, `LiveAnswerUpdated`). No endpoint, no migration, no frontend, no new dependency; the endpoints, their responses and refusals of `answers` do not change.

## Out of scope

- The frontend client of the events (#587), drafts (#589), follow (#446) and presence (#447) events.
- The open issues #676 and #710 (hub methods `stateChanged`, `sendFirstState`, `open`, `removeEntry`, `publish`) and #678 (the stopped-scheduler guard).
- The student's other tabs on the student's own submit or restart (issue #716).
- An event for a change made when the student is not a participant of an active session: the student reads the data on the next load (`answers` R11, R13).
