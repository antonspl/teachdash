# jobs Specification

## Purpose
A durable background job queue in PostgreSQL. Callers enqueue jobs in their own transaction; workers claim due jobs
within per-type and per-key concurrency limits, retry failed jobs with backoff, expire finished jobs and recover jobs whose lease expired.

## Requirements

### Requirement: R1 A job is enqueued in the caller's transaction and claimed by exactly one worker within the concurrency limits
`enqueue(type, payload, runAt[, concurrencyKey])` SHALL require the caller's transaction and store one `queued` job on commit and none on rollback. A worker SHALL claim only due jobs, each by one worker only, never above the limit of running jobs per type (default 4) or per type and key (default none), and at most as many as it has free threads. A job of an unknown type SHALL go to `failed`.

#### Scenario: jobs/R1-S1 A commit leaves exactly one job and a rollback leaves none
- **GIVEN** a handler type `echo` and a service method that enqueues one job of that type with a payload and a run time
- **WHEN** the method is called in a transaction that commits, and again in one that rolls back
- **THEN** the table holds exactly one job, `queued`, with `attempts` 0, `max_attempts` 5, the payload, the run time, no key and no `finished_at`; the rolled-back call left no row

#### Scenario: jobs/R1-S2 Enqueue outside a transaction is refused
- **GIVEN** a handler type `echo` and no active transaction
- **WHEN** a job is enqueued
- **THEN** an exception is thrown and the table is empty

#### Scenario: jobs/R1-S3 A due job runs once with its id and payload and ends done
- **GIVEN** a queued `echo` job with a payload whose `run_at` is now, a lease of 5 minutes for the type, and a clock whose instant has sub-microsecond digits (for example nanoseconds)
- **WHEN** the worker runs due jobs, and the handler calls `setProgress` and `extendLease()` while it runs
- **THEN** the handler ran once and received the job id, the payload, `attempt()` 1 and `maxAttempts()` 5; its progress and lease updates were applied, not discarded; the job is `done` with `attempts` 1, `finished_at` set to now (to the microsecond) and no `last_error`, and before the extension its `locked_until` was now plus 5 minutes

#### Scenario: jobs/R1-S4 A job with a future run time is not claimed until it is due
- **GIVEN** a queued job whose `run_at` is 10 minutes ahead
- **WHEN** the worker runs due jobs, then the clock is advanced to exactly the run time and the worker runs again
- **THEN** the handler did not run after the first call, and ran once after the second

#### Scenario: jobs/R1-S5 Two workers polling together run a job once
- **GIVEN** 20 due jobs of one type with the limit raised above 20, and two workers on the same database, each called from its own test thread and released together by a latch
- **WHEN** both run due jobs at the same moment
- **THEN** every job was handled exactly once, each has `attempts` 1, and the handler never saw the same job id twice

#### Scenario: jobs/R1-S6 A job of an unknown type fails at once without running
- **GIVEN** a due job of type `nobody` that no handler serves, with a payload, and a job of type `echo`
- **WHEN** the worker runs due jobs, whatever the order of the two jobs
- **THEN** the `nobody` job is `failed` with `last_error` `UNKNOWN_TYPE`, `attempts` 1 and `finished_at` set, its payload kept, no handler ran for it, and the `echo` job is `done`

#### Scenario: jobs/R1-S7 The limit per type is never exceeded, also when two workers claim together
- **GIVEN** six due jobs of a type with no limit property set (default 4), then a type with `concurrency.<type>=1`, whose handler blocks until released, and two workers, each called from its own test thread
- **WHEN** both workers claim at the same moment (released together by a latch), and later one job has finished and they claim again
- **THEN** four jobs of the first type are `running` and two `queued`; of the limited type exactly one is `running` at any time and the others `queued`; after the finish the next one is claimed

#### Scenario: jobs/R1-S8 The limit per key holds for one key and leaves other keys and unkeyed jobs free
- **GIVEN** `concurrency-per-key.<type>=1`, two due jobs with key A, one with key B and one with no key, handlers that block until released, and several workers, each called from its own test thread (a handler blocks its calling thread)
- **WHEN** the workers claim
- **THEN** one job of key A, the job of key B and the unkeyed job are `running`, the second job of key A is `queued`; after the first job of key A finishes the second is claimed

#### Scenario: jobs/R1-S9 The polling worker claims at most its free threads and runs jobs off the polling thread
- **GIVEN** the polling worker enabled with 2 threads and a short poll interval, and 5 due jobs whose handlers block until released
- **WHEN** the worker polls several times
- **THEN** exactly 2 jobs are `running` and 3 `queued`, no handler ran on the polling thread, and after the handlers are released all 5 end `done`

#### Scenario: jobs/R1-S10 Two handlers of one type stop the application at startup
- **GIVEN** two `JobHandler` beans that both return the type `echo`
- **WHEN** the application context starts
- **THEN** startup fails with an error that names the type `echo`

### Requirement: R2 A failing job is retried with a growing delay, ends failed after the last attempt, and finished jobs can be erased and expire
On an exception the job SHALL return to `queued` with `run_at` = now + 30 s * 2^(attempts-1), at most 1 hour, and go to `failed` once `attempts` reaches `max_attempts`; a `PermanentJobFailure` SHALL fail it at once, with a code if any. `last_error` holds that code or the class name, not a message. A handler MAY ask that the payload is replaced by `{}` when the job ends. `done` and `failed` rows SHALL be deleted 14 days after `finished_at`. Counter `jobs.finished` has tags `type` and `outcome`.

#### Scenario: jobs/R2-S1 The first failure queues the job again after 30 seconds
- **GIVEN** a due job whose handler throws an exception whose message holds the payload text
- **WHEN** the worker runs due jobs, then again after 29 s, then after the clock reaches exactly 30 s
- **THEN** after the first run the job is `queued` with `attempts` 1, `run_at` now plus 30 s, `last_error` the exception's simple class name, no `finished_at` and no `locked_until`; the handler did not run again after 29 s, and ran again at 30 s

#### Scenario: jobs/R2-S2 The delay doubles with each attempt and stops growing at one hour
- **GIVEN** jobs failing on every run, one with the default `max_attempts` 5 and one inserted directly with `max_attempts` 20
- **WHEN** each is run, and the clock advanced to its `run_at`, until it ends or reaches attempt 11
- **THEN** the first job's delays are 30 s, 60 s, 120 s and 240 s; the second's continue doubling until 1 hour and every later delay is 1 hour

#### Scenario: jobs/R2-S3 The job fails after the last attempt and is not run again
- **GIVEN** a due job whose handler always throws, with the default `max_attempts` 5
- **WHEN** the worker runs it five times, each when due, and runs due jobs a sixth time after a day
- **THEN** after the fifth run the job is `failed` with `attempts` 5, `finished_at` set and `last_error` the class name; the handler ran five times in total

#### Scenario: jobs/R2-S4 A permanent failure fails the job at once
- **GIVEN** a due job whose handler throws `PermanentJobFailure`
- **WHEN** the worker runs due jobs
- **THEN** the job is `failed` with `attempts` 1, `finished_at` set and `last_error` `PermanentJobFailure`, and it is not run again

#### Scenario: jobs/R2-S5 Errors and logs carry ids, types and outcomes, never the payload or the exception message
- **GIVEN** log output captured, and jobs with payload text `secret-link-123`, one succeeding, one throwing an exception with that text as its message, one throwing `PermanentJobFailure` with it
- **WHEN** the worker runs due jobs
- **THEN** no log line, no `last_error` and no metric tag contains `secret-link-123`, and the worker's log lines name the job id, the type and the outcome

#### Scenario: jobs/R2-S6 A handler that asks for erasure has the payload replaced by an empty object when the job ends
- **GIVEN** jobs of an erasing type and of a type that does not erase, each with a payload, one erasing job succeeding, one failing for good, one failing but with attempts left
- **WHEN** the worker runs them
- **THEN** the finished erasing jobs, `done` and `failed`, have payload `{}`; the erasing job that is queued again still has its payload; the job of the non-erasing type keeps its payload when `done`

#### Scenario: jobs/R2-S7 Counter jobs.finished is counted per type and outcome
- **GIVEN** a succeeding job, a job that throws once with attempts left, a job that fails for good and a job of an unknown type
- **WHEN** the worker runs them
- **THEN** `jobs.finished` has count 1 for the succeeding type with outcome `done`, 1 with outcome `retry`, 1 with outcome `failed` for the failing type, and 1 with type `unknown` and outcome `failed`, and no other series

#### Scenario: jobs/R2-S8 Finished jobs are deleted 14 days after they finished and queued and running jobs stay
- **GIVEN** a `done` and a `failed` job finished exactly 14 days ago, ones finished 14 days and 1 second ago, and a `queued` and a `running` job created long ago
- **WHEN** housekeeping runs
- **THEN** the two finished 14 days and 1 second ago are deleted, the two finished exactly 14 days ago and the queued and running jobs stay

#### Scenario: jobs/R2-S9 A permanent failure with a code stores the code and never its message
- **GIVEN** log output captured, and a due job with payload text `secret-link-123` whose handler throws a `PermanentJobFailure` with the code `SAMPLE_CODE` and a message holding that text
- **WHEN** the worker runs due jobs
- **THEN** the job is `failed` with `attempts` 1, `finished_at` set and `last_error` `SAMPLE_CODE`, it is not run again, the worker's finish log line holds `SAMPLE_CODE`, and neither the row nor any log line contains `secret-link-123`

#### Scenario: jobs/R2-S10 A code that is not upper-case letters, digits and underscores is refused
- **GIVEN** a `PermanentJobFailure` built with a message and each of the codes `lower_case`, `HAS SPACE`, `1_LEADING_DIGIT`, null, an empty string and a sentence holding `secret-link-123`
- **WHEN** each is built
- **THEN** each construction throws `IllegalArgumentException`, the message of each non-empty refused code does not hold that code, and a `PermanentJobFailure` built with `MAIL_REJECTED` is accepted

### Requirement: R3 A job left running by a crashed worker is claimed again, a handler can extend its lease and keep progress, and a late result is discarded
A `running` job whose `locked_until` is past SHALL be claimed again as an attempt, or `failed` with `LEASE_EXPIRED` unrun when its attempts are used up; a job inside its lease is never claimed. `extendLease()` SHALL move `locked_until` to now plus the lease. A handler SHALL store small progress with `setProgress`, read it back with `progress()`, and get it again on a re-claim. A result after a re-claim, and `extendLease` or `setProgress` after the lease expired, SHALL change nothing.

#### Scenario: jobs/R3-S1 An expired running job is claimed again and counts as an attempt
- **GIVEN** a job `running` with `attempts` 1 whose `locked_until` is in the past
- **WHEN** the worker runs due jobs
- **THEN** the handler ran once for it with `attempt()` 2, and the job is `done` with `attempts` 2

#### Scenario: jobs/R3-S2 A running job inside its lease is never claimed
- **GIVEN** a job `running` whose `locked_until` is 1 second ahead, then the clock at exactly `locked_until`
- **WHEN** the worker runs due jobs before and at that moment, and once after it
- **THEN** the handler did not run in the first call and the job is untouched; at exactly `locked_until` the job is still not claimed; after it the job is claimed

#### Scenario: jobs/R3-S3 An expired job with no attempts left fails with LEASE_EXPIRED without running
- **GIVEN** two jobs `running` with `attempts` equal to `max_attempts` whose `locked_until` is in the past, each with a payload, one of an erasing type and one of a type that does not erase
- **WHEN** the worker runs due jobs
- **THEN** both are `failed` with `last_error` `LEASE_EXPIRED` and `finished_at` set, no handler ran, and the counter `jobs.finished` counted both as `failed`; the erasing job's payload is `{}` and the other keeps its payload

#### Scenario: jobs/R3-S4 Extending the lease keeps a long job from being claimed again
- **GIVEN** a handler that blocks mid-run, a 5-minute lease and a second worker, each called from its own test thread
- **WHEN** the handler calls `extendLease()` at 4 minutes, the clock goes to 6 minutes and the second worker runs due jobs, and later the handler calls the overload with a 30-minute duration
- **THEN** after the first extension `locked_until` is 9 minutes and the second worker does not claim the job; after the overload `locked_until` is the new time plus 30 minutes

#### Scenario: jobs/R3-S5 Progress is stored on the running job and read back by the handler and by id
- **GIVEN** a handler that stores progress `{"page": 3}` and reads it back, and a job of that type
- **WHEN** the worker runs it up to the point after the progress is stored
- **THEN** the job row has progress `{"page": 3}`, `progress()` returned the same, and the repository read by id returns it; for a job never given progress `progress()` is an empty object and the read by id finds no progress

#### Scenario: jobs/R3-S6 A re-claimed job resumes with the stored progress
- **GIVEN** a handler that stores progress `{"done": 2}` and then its worker crashes (the job is left `running` with an expired lease), and a handler run on re-claim that reads `progress()`
- **WHEN** the lease has expired and the worker runs due jobs
- **THEN** the second run received `{"done": 2}` as its progress, the job is `done` with `attempts` 2, and its progress is still stored

#### Scenario: jobs/R3-S7 A result from a worker that lost its lease is discarded
- **GIVEN** a handler blocked mid-run in worker 1 (called from its own test thread), whose lease then expires, worker 2 (called from another) claims the job and finishes it as `done`
- **WHEN** the handler of worker 1 is released and returns (or throws)
- **THEN** the job row is unchanged by it (`done`, `attempts` 2, no `last_error`), `jobs.finished` was counted once, and a log line says a result was discarded with the job id and no payload; a late `extendLease()` or `setProgress()` from worker 1 changes nothing either
