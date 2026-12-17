# Spec Delta

## MODIFIED Requirements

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
