# Proposal

## Clarifications

Issue #415. The run is unattended. The engineer's words: "take 6 independant BE tasks from the milestone ... and implement them unattended". The engineer gave no decision beyond the issue text; the issue's Scope and Decisions are binding, including the public shape `JobQueue.enqueue(type, payload, runAt[, concurrencyKey])`, `JobHandler`, `JobContext.extendLease()/setProgress()/progress()`, `JobWorker.runDue()` and the properties with their defaults, because #416 mail-outbox stacks on it (and #417 after it). Reserved range: `jobs` R1-R3.

Each decision below was decided by the main agent on the engineer's delegation (unattended run; orchestrator decision, option easiest to undo):

| # | Question | Decision |
|---|---|---|
| C1 | Payload and progress type? | Jackson 3 `JsonNode` in the API; `enqueue` also accepts any object, converted by the application's JSON mapper. Column `payload` is `jsonb not null default '{}'` (an object). |
| C2 | How does a handler say "do not retry"? | It throws `PermanentJobFailure` (a `RuntimeException` in `jobs.domain`); the job is `failed` at once. |
| C3 | How does a handler ask for payload erasure? | A default method `JobHandler.erasePayload()` (per type, `false` by default); the erased payload is `{}`, set in the same update that sets `done` or `failed`. |
| C4 | Retention step? | A public `JobWorker.housekeeping()` deletes `done` and `failed` rows with `finished_at` older than 14 days (by the injected clock). The polling loop calls it at most once per minute; `runDue()` does not; tests call it directly. |
| C5 | Attempt counting? | `attempts` is incremented at each claim. On an exception: `failed` if `attempts >= max_attempts`, else `queued` with `run_at` = now + 30 s * 2^(attempts-1), at most 1 h. An expired `running` job is claimed again as an attempt; if `attempts >= max_attempts` already, it is set `failed` with `last_error` `LEASE_EXPIRED` without running. |
| C6 | Metric? | Counter `jobs.finished`, tags `type` and `outcome` in {`done`, `retry`, `failed`}. A job of an unknown type counts as `failed` with type tag `unknown` (bounded cardinality). |
| C7 | Claim mechanics? | Per type, one short transaction holding `pg_advisory_xact_lock(hashtextextended(type, 0))`; the running counts per type and per key are computed in the claim statement; candidates are taken `FOR UPDATE SKIP LOCKED`; at most min(free threads, free slots) are claimed. The handler runs outside the claim transaction. |
| C8 | `max_attempts`? | Column `not null default 5`; no `enqueue` parameter, no property. |
| C9 | Lease extension and late results? | `extendLease()` sets `locked_until` to now + the type's lease (an overload takes a `Duration`). A finishing, extending or progress update matches the job id, status `running` and the `locked_until` the claim set; with 0 rows the result is discarded and logged, not counted. |
| C10 | Outside a transaction? | `JobQueue.enqueue` requires an active transaction (`Propagation.MANDATORY`) and throws otherwise. |
| C11 | What does `last_error` hold? | The exception's simple class name, or a code (`LEASE_EXPIRED`, `UNKNOWN_TYPE`); never a message. |
| C12 | Reading progress by id? | A public `JobRepository` method; no HTTP endpoint. |
| C13 | Migration number? | `V33__jobs.sql` (main is at V32; the issue's "V26" is stale); renumber at merge. |
| C14 | `@EnableScheduling`? | Moves from `media/domain/MediaCleanupConfig` to a new `common/SchedulingConfig` (as the issue decides). |
| C15 | Lease boundary? | A `running` job whose `locked_until` is exactly now is still inside its lease; it is claimed again only when `locked_until` is before now. |

Spec-critic round 1 decisions, taken by the orchestrator on the engineer's unattended delegation (full wording in `.agents/reports/jobs-queue/clarify.md`, section "Spec-critic round 1 decisions"):

| # | Question | Decision |
|---|---|---|
| C16 | Stale-result token and time precision (F1)? | The token is the `locked_until` returned by the claim (`RETURNING`); every time bound to SQL is truncated to microseconds; one scenario uses a clock with sub-microsecond digits. |
| C17 | Jobs of a type with no handler (F2)? | A separate statement in `runDue()` fails due jobs whose type has no handler (`UNKNOWN_TYPE`). The design states the rolling-deploy risk (an old instance fails a job of a new type for good), that one backend instance runs today so it is accepted, and a deploy-order note for #416. |
| C18 | Payload erasure on failures that run no handler (F3)? | A `LEASE_EXPIRED` failure erases the payload when the handler's `erasePayload()` is true. `UNKNOWN_TYPE` keeps the payload (no handler to ask), documented; retention removes it after 14 days. |
| C19 | Concurrency in `runDue()` (F4)? | `runDue()` claims at most `threads` jobs and runs them one after another on the calling thread; scenarios that need concurrent runs call `runDue()` from several test threads. A claimed job whose lease passed before its handler starts is given back unrun, no attempt counted (final-review fix). |
| C20 | What a handler can see, and duplicates (F5)? | `JobContext` has `attempt()` and `maxAttempts()`; a duplicate handler `type()` fails at startup; `max_attempts` stays 5 (issue decision). |
| C21 | Claims without a scenario (F6)? | Clearing `locked_until` on retry is in the THEN of the retry scenario; the once-a-minute housekeeping call, graceful executor shutdown and a zombie handler over the limit are design notes (the polling thread is off in tests), not scenarios. |

Tests-phase decisions, taken by the orchestrator on the engineer's unattended delegation (copied from the PR block "Decisions to check"; report `.agents/reports/jobs-queue/reviewer-1.md`):

| # | Question | Decision |
|---|---|---|
| C22 | `jobs` in the `ApiTest` truncate list (task 1.2)? | Not added: `ApiTest.cleanDatabase` already truncates every table except `flyway_schema_history` and `languages`. |
| C23 | How R1-S3 shows the lease extension? | The test handler advances the clock 1 s before `extendLease()`. |
| C24 | R1-S7 phases? | The capped type and the single type are claimed in separate phases, because one `runDue` pass runs its jobs one after another. |
| C25 | R2-S2 clock moves? | The second job (`max_attempts` 20) is inserted only after the first one ended. |
| C26 | R3-S6 crash? | Simulated by leaving worker 1 blocked in its handler and moving the clock past the lease (a `running` row with an expired lease). |
| C27 | R3-S7 shape? | Two test methods (late result returns; late result throws) under one scenario ID. |
| C28 | Pass-2 points? | `JobQueue` gets `@Transactional(MANDATORY)` (R1-S2); polling stays off in the test profile; R1-S5 catches a missing lock only by chance and R1-S9 depends on the `scheduling-` thread-name prefix: both go to the code-gate review as points to check. |

Code-phase decisions, taken by the orchestrator on the engineer's unattended delegation:

| # | Question | Decision |
|---|---|---|
| C29 | Approved R1-S10 test: its nested `@TestConfiguration DuplicateEchoHandlers` is loaded into `JobQueueTest`'s own context, so the duplicate-type check stops that whole context (R1-S1, R1-S2, R1-S10 red). Options: move the class out / weaken the startup check. | Move the class unchanged to a top-level `com.teachdash.jobs.support.DuplicateEchoHandlers`, used only by the second application. No assertion or given/when/then changed; checked by a fresh `reviewer` on the test diff; tests gate re-requested. Undo: move it back. |
| C30 | Polling loop placement. | In a separate `JobPoller` bean (on only with `teachdash.jobs.worker.enabled`); `JobWorker` keeps `runDue()` and `housekeeping()`; design D1 and D5 updated. |
| C31 | Slice review fixes without a scenario (tests frozen). | Property validation, isolated housekeeping, settling a handler `Error`, start-type rotation and giving a claim back on a rejected hand-off (`JobRepository.release`) have no tests; reviewed in the code-gate review. |

## Research angles

One angle, from the code: conventions and options for the open points. Conclusions: code goes in `com.teachdash.jobs.{domain,persistence}` with no `api` package; persistence uses `JdbcClient`, jsonb bound as a string with `cast(:p as jsonb)`; Spring Boot 4.1 with Jackson 3 (`tools.jackson.databind.JsonNode`); the `Clock` bean is in `common/ClockConfig` and tests use `MutableClock`, so SQL takes times as parameters, never Postgres `now()`; media cleanup is the model for configuration (`@ConfigurationProperties` record with `@DefaultValue`); `hashtextextended` has a precedent in `ShareLinkRepository`, `Propagation.MANDATORY` in `CourseService`; Micrometer comes with the existing actuator starter; the `ApiTest` truncate list must include `jobs`; the test Hikari pool is 8, so test thread counts stay low.

## Why

The backend has no way to run work later or outside a request: mail sending (#416), PDF page rendering (#548) and page import drafts (#443) all need durable background jobs that survive a restart and a crash. This change adds a small queue in Postgres, with no new infrastructure.

## What Changes

- New table `jobs` (migration V33) and a worker inside the backend: a polling thread claims due jobs with `FOR UPDATE SKIP LOCKED` and a bounded executor runs them.
- `JobQueue.enqueue` joins the caller's transaction; a handler is a Spring bean per type; unknown types go straight to `failed`.
- Limits per type and per key, counted inside the claim under an advisory lock; leases per type.
- Retry with growing delay, `failed` after the last attempt, optional payload erasure, 14 days retention.
- Crash recovery by lease expiry, `extendLease()`, stored progress and resume.
- Counter `jobs.finished`; logs carry job id, type and outcome only.
- `@EnableScheduling` moves to `common/SchedulingConfig`; the media cleanup keeps its `@Scheduled` cron.

## Capabilities

### New Capabilities
- `jobs`: R1 (enqueue in the caller's transaction, claim by exactly one worker, concurrency limits per type and key), R2 (retry, `failed`, payload erasure, retention), R3 (recovery of a crashed job, lease extension, progress and resume).

### Modified Capabilities
None.

## Impact

- Backend: new package `com.teachdash.jobs` (`JobQueue`, `JobHandler`, `JobContext`, `JobWorker`, `JobRepository`, `PermanentJobFailure`, properties), migration `V33__jobs.sql`, new `common/SchedulingConfig`, `MediaCleanupConfig` loses `@EnableScheduling`; `application.properties` documents the properties.
- Tests: `application-test.properties` gets `teachdash.jobs.worker.enabled=false`; the `ApiTest` truncate list gets `jobs`; new tests under `jobs/domain`.
- No new dependency (see design). No HTTP endpoint, no frontend.

## Out of scope

- Any HTTP endpoint or admin screen for jobs; a manual retry or cancel.
- The users of the queue (#416, #548, #443, #463): they register handlers and set their own properties.
- Moving the media cleanup onto the queue; ShedLock or any other infrastructure; a per-job `max_attempts` or a property for it.
- Exactly-once delivery: delivery is at least once, a handler must be safe to run twice.
