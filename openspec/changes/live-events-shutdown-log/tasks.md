# Tasks

## 1. Pass 1: failing test

- [x] 1.1 Test for live-lesson/R6-S11 through a hand-built `LiveEventListener` over a hand-built hub, started then stopped; `answerSaved`, `stateChanged` and `lessonContentDeleted` each announced; assert the calls complete normally and the whole log (`LogCapture` on the root logger) has no WARN or ERROR line. Second case: shut down the package-private `scheduler` without `stop()`, then announce; same assertions. No sleeps. Title starts with "[live-lesson/R6-S11]".

## 2. Pass 2: production

- [ ] 2.1 `InProcessLiveEventHub`: private `dispatch(Runnable)` (null and stopped check, `execute` inside a catch of `RejectedExecutionException`, one fixed DEBUG line without ids, names or payloads), used by `answerSaved`, `stateChanged` and `lessonContentDeleted`.
- [ ] 2.2 Run the backend tests of the hub and `LiveEventShutdownApiTest` (R6-S10) to confirm no regression.
