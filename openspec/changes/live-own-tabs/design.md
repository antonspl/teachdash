# Design

## Context

See proposal.md for the decisions (Clarifications 1 to 7). The submit (`AnswerService`) and the student's restart (`AnswerRestartService`, once per deleted row) publish `AnswerSaved`; `LiveEventListener` (AFTER_COMMIT) calls `InProcessLiveEventHub.answerSaved`, which looks up the active session of the student, sends `answer-saved` to the teachers and then drops the draft. `publishToUser` (filters the streams of a session by user id) and `LiveAnswerUpdated` exist from `live-answer-changes`. Constitution: section 5 (ids only), section 8 (events only to the owning teacher and the student the change is about), section 9 (Cyrillic scenario), section 7 (no new dependency).

## Goals / Non-Goals

Goals: the student's other tabs learn of the student's own submit or restart.

Non-goals: a frontend consumer, excluding the originating tab, the wording of R12 (#717), any endpoint change.

## Decisions

1. No new application event, listener or event type. `answerSaved` already runs for every submit and student restart, after commit, on the hub scheduler, after the session lookup; it gains one call `publishToUser(sessionId, studentId, "answer-updated", new LiveAnswerUpdated(itemId))` inside the same `ifPresent`. So the rules of R5 (participant, session not ended, not past the maximum duration) and the rollback and refusal behaviour (nothing is published before commit) are inherited. A lesson restart already publishes one `AnswerSaved` per deleted answer, so it sends one `answer-updated` per deleted item and none for locked or unanswered items.
2. Order inside `answerSaved`: the teacher's `answer-saved`, then `answer-updated` to the student, then `dropDraft`. A failing publish must not skip `dropDraft`; the implementer chooses the try structure (for example the student publish in its own try, or inside the existing one, as long as `dropDraft` still runs).
3. R12 is not modified; its event and vocabulary are reused. `answer-saved` still never reaches a student. R5 and R11 are MODIFIED only for the sentences that say the student's streams get nothing; scenario ids are kept. Another teacher's or another student's streams get nothing because `publishToUser` filters by the student's user id and the session; the owning teacher's user id differs from the student's.
4. The calling tab cannot be excluded: the stream request has no tab or connection id, so it gets its own event. A future live UI must treat `answer-updated` as idempotent (a re-read) and must not overwrite a focused or dirty input. The frontend has no live-session code today, so there is no consumer and no loop.
5. Delivery has no order guarantee, as for the other events (the hub scheduler has 4 threads); several events of a lesson restart are read as a set. The event holds the item id only: no answer text, name or result, and no new log line (constitution section 5).
6. No endpoint, no migration, no new dependency.

## Test approach

- API tests in `backend/src/test/java/com/teachdash/live/api/`, `LiveStudentOwnTabsApiTest` for R15-S1 to R15-S6, with `live/support/SseStream` and the helpers of `LiveEventAnswerApiTest` and `LiveAnswerRestartApiTest`; "receives nothing" as in those classes (await `state`, then a quiet window). The expiry part of R15-S5 advances the `MutableClock` and runs in a class with `teachdash.live.heartbeat=1h`, as `LiveEventExpiredSessionApiTest` does; the rollback part of R15-S4 uses `transactions.executeWithoutResult` with `setRollbackOnly`.
- Expected test change (log under "Engineer must look"): `LiveEventAnswerApiTest` R5-S1 (about lines 85 to 89, Anna's stream asserted quiet after the submit) and `LiveAnswerRestartApiTest` R11-S1 (about lines 59 to 61, same for the restart): Anna's assertion becomes "receives one `answer-updated` with exactly `itemId`"; Boris's stays quiet. Pass 1 greps the live tests for other assertions that a student's stream is quiet after a submit or restart and updates them the same way.
- Pass 1 needs no stub: the tests use the existing endpoints and streams and fail at their THEN step.

## Risks / Trade-offs

- A future client that re-reads on every `answer-updated` and overwrites input would loop or clobber typing in the originating tab; the note in decision 4 is the guard, and a client change is out of scope.
