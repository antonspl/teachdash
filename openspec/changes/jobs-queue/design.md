# Design

## Context

See proposal.md (Clarifications C1-C21 and Why). The backend has no queue and one `@Scheduled` job (media cleanup, `media/domain/MediaCleanupConfig`, which also holds `@EnableScheduling`). One backend instance runs today (constitution section 6), but the queue must stay correct with two workers on one database, because a redeploy overlaps two instances for a moment.

## Goals / Non-Goals

**Goals:** a durable Postgres queue that joins the caller's transaction; at-least-once delivery; limits per type and key; crash recovery; progress; retry; retention. The public shape stays as the issue gives it, because #416 stacks on it.

**Non-Goals:** HTTP endpoints, per-job `max_attempts`, priorities, cancel, exactly-once, a metrics dashboard.

## Decisions

**D1. Package and public shape.** `com.teachdash.jobs.domain`: `JobQueue` (`enqueue(String type, JsonNode payload, Instant runAt)` and the same with `String concurrencyKey`, plus overloads taking any object, converted by the JSON mapper; returns the job id; `@Transactional(propagation = MANDATORY)`), `JobHandler` (`String type()`, `void handle(JobContext ctx)`, `default boolean erasePayload()` returning false), `JobContext` (`jobId()`, `attempt()`, `maxAttempts()`, `payload()`, `progress()`, `setProgress(JsonNode)`, `extendLease()`, `extendLease(Duration)`), `JobWorker` (`runDue()`, `housekeeping()`, the polling loop), `PermanentJobFailure`, `JobProperties` (record with `@DefaultValue`, as `MediaCleanupProperties`). `com.teachdash.jobs.persistence.JobRepository` (JdbcClient, public; has `findProgress(UUID)`). Types are `JsonNode` from Jackson 3 (`tools.jackson.databind`). Two `JobHandler` beans with the same `type()` fail the application at startup (C20). `attempt()` is the attempt number of this run (1-based) and `maxAttempts()` the job's limit (5 today), so a handler can tell its last attempt, for example to send a give-up mail (#416). `max_attempts` stays 5 for every job (issue decision); #416 may ask for a per-job value later. No `api` package: no endpoint.

**D2. Table (V33__jobs.sql).** `id uuid pk`, `type text not null`, `payload jsonb not null default '{}'`, `status text not null` with a check in (`queued`, `running`, `done`, `failed`), `attempts int not null default 0`, `max_attempts int not null default 5`, `run_at timestamptz not null`, `locked_until timestamptz`, `last_error text`, `progress jsonb`, `concurrency_key text`, `created_at timestamptz not null`, `finished_at timestamptz`. Index on `(status, run_at)`; a partial index on `(type, concurrency_key)` where `status = 'running'` serves the limit counts. `progress` is null until set; `progress()` returns an empty object for null.

**D3. Times are parameters.** Every query takes `:now` from the injected `Clock`, never Postgres `now()`, so tests with `MutableClock` are deterministic. `created_at` is also set from the clock. Postgres stores microseconds and `Clock.systemUTC()` can carry nanoseconds, so every time bound to SQL (`:now`, run times, lease ends, retention bounds) is first truncated to microseconds (C16).

**D4. Claim.** `runDue()` first runs a separate statement that fails due jobs whose type has no handler: `queued` with `run_at <= :now` and `type` not in the handler set become `failed` with `last_error = 'UNKNOWN_TYPE'`, `attempts = attempts + 1`, `finished_at = :now` and the payload kept (there is no handler to ask about erasure), counted with type tag `unknown` (C17, C18). Then, for each type that has a handler, one short transaction: `select pg_advisory_xact_lock(hashtextextended(:type, 0))`, then one statement that counts the running jobs of the type and per key (`status = 'running' and locked_until >= :now`), computes the free slots, and claims up to min(free threads, free type slots) candidates: `queued` with `run_at <= :now`, plus `running` with `locked_until < :now` (a job exactly at its `locked_until` is still inside its lease), ordered by `run_at`, `FOR UPDATE SKIP LOCKED`, skipping candidates whose key is at its limit (counting the claims already made in the statement). Claiming sets `status = 'running'`, `attempts = attempts + 1`, `locked_until = :now + lease(type)`. An expired `running` job with `attempts >= max_attempts` is instead set `failed` with `last_error = 'LEASE_EXPIRED'` and `finished_at` in the same transaction, without running; the payload is erased in that update when that type's `erasePayload()` is true (C18). The claim statement returns the new `locked_until` (`RETURNING`), which is the token of D6. The advisory lock makes two workers serialise per type, so the counts cannot be stale; `SKIP LOCKED` keeps concurrent claims from taking the same row. The lock is released at commit; the handler runs outside the transaction. Types are limited by `teachdash.jobs.concurrency.<type>` (default 4), keys by `teachdash.jobs.concurrency-per-key.<type>` (default none), the lease by `teachdash.jobs.lease.<type>` (default 5 minutes); unlisted types use the defaults. The expired job's old claim no longer counts as running, because it is matched by `locked_until >= :now`.

**D5. Execution.** `runDue()` claims at most `threads` jobs in one pass and runs them one after another on the calling thread, then claims again until nothing is claimed (C19). It is what tests call. A scenario that needs several jobs running at once calls `runDue()` from several test threads (released together by a latch where they must claim at the same moment), because a batch on one thread runs in sequence and its second job would wait for the first. The polling loop (`@Scheduled(fixedDelayString = "${teachdash.jobs.poll-interval:1s}")` on a bean present when `teachdash.jobs.worker.enabled` is true, default true) claims at most the free threads of a bounded `ThreadPoolExecutor` (`teachdash.jobs.threads`, default 4) and submits each job, so a long job never blocks polling; it calls `housekeeping()` at most once per minute (it keeps the time of the last call; the polling thread is off in the tests, so this is checked by review, not by a scenario). On shutdown the executor stops accepting jobs and waits for running ones for a short time; a handler cut off by SIGTERM is recovered by its lease expiring (R3). Test profile: `worker.enabled=false`, and the polling scenario (R1-S9) builds its own context with it enabled and 2 threads (the test Hikari pool is 8, so test thread counts stay small).

**D6. Finishing and the stale-result guard.** A claim hands the handler a token: the `locked_until` that the claim statement returned with `RETURNING` (not a value recomputed in the worker, C16). Finishing (`done`, `queued` again, `failed`), `extendLease` and `setProgress` are updates `where id = :id and status = 'running' and locked_until = :token` (the token moves on `extendLease`, and the context keeps the new value). With 0 rows the result is discarded, a log line with the job id says so, and the counter is not touched. Done sets `status = 'done'`, `finished_at`, clears `locked_until`; a retry (`queued` again) and a failure also clear `locked_until`; `erasePayload()` true sets `payload = '{}'` in the same update, also for `failed` but not for a job going back to `queued`.

**D7. Retry.** On an exception from the handler: if `attempts >= max_attempts` or the exception is a `PermanentJobFailure` the job is `failed`; otherwise `queued` with `run_at = :now + least(30 s * 2^(attempts-1), 1 h)`. The exponent is capped in code so it cannot overflow. `last_error` is the exception's simple class name, never its message (C11 of the proposal). A job that was `done` is never run again, whatever the clock does.

**D8. Metrics and logs.** `MeterRegistry` counter `jobs.finished` with tags `type` and `outcome` (`done`, `retry`, `failed`); unknown types use tag `unknown`, so cardinality is bounded by the handlers. Logs carry job id, type and outcome (constitution section 5), never the payload, the progress or an exception message; an exception is logged by class only.

**D9. Housekeeping.** `JobWorker.housekeeping()` runs `delete from jobs where status in ('done','failed') and finished_at < :now - 14 days` (exactly 14 days stays). It is public so tests call it; `runDue()` does not call it.

**D10. Scheduling config.** `@EnableScheduling` moves from `MediaCleanupConfig` to a new `common/SchedulingConfig`; the cleanup keeps its cron and its own configuration class.

**D11. Dependencies.** None added. Micrometer comes with the existing `spring-boot-starter-actuator`; JSON types come with Spring Boot; scheduling is in `spring-context`. Alternatives (Quartz, JobRunr, db-scheduler, a broker) are rejected: more weight than a table with `SKIP LOCKED` for a single-instance app (constitution section 7).

**D12. Teachers and languages.** The queue is global infrastructure with no request user; it stores no teacher data of its own. A caller that passes a teacher id as the concurrency key owns scoping of its own jobs (#443). Nothing is language dependent (sections 8, 9).

## Risks / Trade-offs

- [A handler runs twice: after a crash, or when its lease expires while it still runs] -> Delivery is at least once, the handler gets the job id and must be idempotent; the stale-result guard (D6) stops the slow worker from overwriting the second one; handlers extend their lease for long work.
- [The advisory lock serialises claims per type] -> Held for one short statement; the per-type lock never spans a handler run.
- [Rolling deploy: during the overlap the old instance has no handler for a type the new version added, and the unknown-type statement fails such a job for good with `UNKNOWN_TYPE`] -> The issue demands "straight to failed", so there is no grace period. One backend instance runs today (no staging, a single deploy), so the risk is accepted. For #416: deploy the handler before any code enqueues the new type, or the first jobs of the type can be lost.
- [A zombie handler whose lease expired keeps running while its job is claimed again] -> The limit of running jobs per type (for example 1 job at a time for #548) can be exceeded by it until it returns; the stale-result guard only discards its result. Handlers extend their lease for long work.
- [A `LEASE_EXPIRED` or `UNKNOWN_TYPE` failure of a type with sensitive payload] -> `LEASE_EXPIRED` erases the payload when the handler asks (C18). `UNKNOWN_TYPE` keeps it until housekeeping deletes the row after 14 days.
- [A permanently failing job occupies a row] -> It ends `failed` and is deleted by housekeeping after 14 days.
- [Wrong type limit counts after a crash] -> Only `running` with `locked_until >= :now` counts, so a dead job stops counting when its lease expires.
- [Payload holds sensitive text (a mail link)] -> `erasePayload()` clears it at the end; the payload is never logged.
- [Renumbering] -> V33 may collide at merge; renumber on rebase (#98 catches duplicates).

## Migrations

`V33__jobs.sql`: table `jobs`, index `(status, run_at)`, partial index on running jobs by `(type, concurrency_key)`.

## Open Questions

None.
