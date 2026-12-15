# Design

## Context

See proposal.md for why and for the decisions (Clarifications 1 to 12, E1 to E5 and D1 to D7). #445 (archived `live-events`) provides the channel: `LiveEventHub`, the in-process hub, `LiveEventListener` and `AnswerSaved` (`live-lesson` R4 to R6). The writers of the changes are `AnswerVerdictService.set` and `clear`, `AnswerCommentService.set` and `clear`, `AnswerRestartService.restartItem` and `restartLesson` and `AnswerResetService.resetItem` and `resetLesson`; all are `@Transactional`, and each refuses (403, 401, 404, 400, 409) before its first write. Constitution: section 3 (package by feature), section 5 (ids only in logs), section 7 (no new dependency), section 8 (events only to the owning teacher and to the student the change is about), section 9 (events carry ids, any language works; Cyrillic scenarios).

## Goals / Non-Goals

Goals: tell the owning teacher's streams that an answer was deleted or changed, and the student's streams that the teacher changed their answer, so the clients re-read.

Non-goals: the frontend client (#587), drafts (#589), open issues #676 and #710 (`stateChanged`, `sendFirstState`, `open`, `removeEntry` and `publish` stay as they are), the stopped-scheduler guard (#678), any change to the endpoints of `answers`.

## Decisions

1. Same pattern as `answer-saved` (the archived `live-events` design, decision 7). A writer publishes an application event through `ApplicationEventPublisher` inside its transaction; a `@TransactionalEventListener(phase = AFTER_COMMIT)` in `LiveEventListener` (no `fallbackExecution`) receives it, does no database work and hands it to the hub, whose method runs on the hub scheduler (`scheduler.execute`). So a refused call (an exception before the publish) and a rolled-back transaction send nothing, and the publishing thread never writes to a stream.
2. Two events. A student's restart publishes the existing `AnswerSaved(studentId, lessonId, itemId)` (D1), whose listener sends `answer-saved` to the teacher's streams as in R5. The teacher's verdict set and clear, comment set and clear and reset publish the new `AnswerUpdated(studentId, lessonId, itemId)` in `answers.domain` (D2). Its listener calls the hub's `answerUpdated`, which sends `answer-saved {studentId, itemId}` to the teacher's streams (a second teacher tab stays right) and `answer-updated {itemId}` to the streams of that student. The reset publishes `AnswerUpdated` and not `AnswerSaved`, so the teacher's streams get one `answer-saved`, not two. The student's own restart sends no `answer-updated` to the student (D5).
3. Where each writer publishes. After its conditional write succeeded, as the last statement of the method: verdict set after `setVerdict` returned true (a false result throws 409 `ANSWER_CHANGED` first, so nothing is published and the transaction rolls back); verdict clear and comment clear after the clear call, always, even when nothing was set (D4, no extra read; the re-read is harmless); comment set after its conditional update. The delete queries `deleteByStudentAndItem` and `deleteByStudentAndLesson` return the number of rows they removed (D3): `restartItem` and `resetItem` publish one event when the count is 1 and none when it is 0. `restartLesson` and `resetLesson` publish one event per deleted answer: `restartLesson` publishes for each id of the answered, not locked items it deletes (it already reads them); `resetLesson` reads the answered item ids of the lesson with `findAnsweredItemIdsOfLesson` before the delete, in the same transaction after the locks, then deletes and publishes per id. Items locked by homework that `restartLesson` skips publish nothing.
4. Hub (D6). `LiveEventHub` gets `publishToUser(UUID sessionId, UUID userId, String type, Object payload)`, which writes the event to the open streams of that user on the session, built like `publish` (each write is queued per stream and runs on its virtual thread), and `answerUpdated(UUID studentId, UUID lessonId, UUID itemId)`. `InProcessLiveEventHub.answerUpdated` mirrors `answerSaved`: `scheduler.execute`, the cutoff `now - max-duration`, the lookup `findActiveSessionIdForParticipant` (D7: participant, session not ended and not past the maximum duration), then `publish(sessionId, TEACHERS, "answer-saved", new LiveAnswerSaved(studentId, itemId))` and `publishToUser(sessionId, studentId, "answer-updated", new LiveAnswerUpdated(itemId))`, with the same catch and warn log of ids only. `publishToUser` is a new method; `stateChanged`, `sendFirstState`, `open`, `removeEntry` and `publish` are not changed, because #676 and #710 are open on them, and the stopped-scheduler guard of `scheduler.execute` stays with #678: the new method fails the same way `answerSaved` does after a stop.
5. Payloads. `LiveAnswerUpdated(itemId)` next to `LiveAnswerSaved`; no student id in it, because the stream belongs to that student. No answer text, comment text, verdict or name is in an event, a log line or a metric (constitution section 5). No new log line except the existing warn on a failed delivery, with the lesson id and the exception class.
6. No endpoint, no migration, no new dependency. The row count of the two delete queries is internal; the HTTP answers (204) and refusals of `answers` R10, R12, R15 and R16 are unchanged, so no `answers` scenario changes.

## Test approach

- API tests in `backend/src/test/java/com/teachdash/live/api/`: `LiveAnswerRestartApiTest` for R11 and `LiveAnswerUpdatedApiTest` for R12, using `live/support/SseStream` and the helpers of `LiveEventAnswerApiTest`. Setup writes sessions, participants and answers directly; the WHEN calls the real `answers` endpoints, which is the scenario's action.
- "Receives nothing" is awaited on the `state` event first, then `readFor` over two heartbeats of the test profile, and only keepalive comments may arrive; "receives one" reads the event and then the same window with nothing more. Expiry advances the `MutableClock` of `ClockConfig`; the expiry cases run in a test class with `teachdash.live.heartbeat=1h` like `LiveEventExpiredSessionApiTest`, so a tick does not close the stream first.
- The rollback scenarios run the service call inside `transactions.executeWithoutResult` with `setRollbackOnly`, as `LiveEventAnswerApiTest` does for R5-S7; they fail if the listener becomes a plain `@EventListener`.
- Pass 1 needs no stub: the tests use only the existing endpoints and streams, so they compile and fail at their THEN step (the event does not arrive). `AnswerUpdated`, `LiveAnswerUpdated` and the hub methods are pass 2 code.

## Flyway migrations

None. No new dependency.

## Risks

- Events published for every deleted answer: a lesson of at most a few dozen items and a class of at most 30 students keep the count small, and each event is a few dozen bytes.
- A verdict or comment clear that removes nothing still sends events (D4): clients re-read an unchanged answer once; accepted.
- A student with several tabs gets the event in each; intended (E2).
- The lesson reset now reads the answered ids before the delete: one extra select inside the existing transaction, after the locks, so no new lock order.
