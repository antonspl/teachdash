# Tasks

## 1. Pass 1: failing test

- [ ] 1.1 Hub-level test for live-lesson/R6-S11: a hand-built hub, started then stopped; `answerSaved`, `stateChanged` and `lessonContentDeleted` each called; assert no exception, no event sent, and no WARN or ERROR line from the hub through `LogCapture`. No sleeps. Title starts with "[live-lesson/R6-S11]".

## 2. Pass 2: production

- [ ] 2.1 `InProcessLiveEventHub`: private `dispatch(Runnable)` (stopped check, `execute` inside a catch of `RejectedExecutionException`, one fixed DEBUG line without ids, names or payloads), used by `answerSaved`, `stateChanged` and `lessonContentDeleted`.
- [ ] 2.2 Run the backend tests of the hub and `LiveEventShutdownApiTest` (R6-S10) to confirm no regression.
