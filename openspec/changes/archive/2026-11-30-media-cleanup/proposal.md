# Proposal

## Clarifications

Issue #265. This PR is stacked on branch `item-audio` (PR #271, not merged), which is stacked on `item-image` (PR #270) and `student-lesson-view` (PR #269): it relies on the `item_media` link of item-image. It must merge after them. The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Which files are deleted (R1)? | Unreferenced files are deleted after a grace period: a `media_files` row with no `item_media` row and `created_at` older than the grace is deleted, then its bytes. The same rule for every teacher, active or deactivated (no special case). A file referenced by any item of any teacher is never deleted. Scenario from the issue: after a lesson is deleted, its files are deleted once the grace has passed, and a file also used in another lesson stays; a file uploaded but not yet attached survives until the grace passes. Deleting rows frees quota at once (quota is the sum of rows). |
| 2 | Safe order? | Per teacher with candidates, one transaction takes the teacher row lock `users ... for update` (the same lock item create and edit take), selects the candidates and deletes the rows; the bytes are deleted after the commit. A byte delete that fails leaves orphan bytes, which R2 removes later. Race scenario: a teacher attaching a file while the job runs gets either 201/200 with the link (file kept) or 400 `payload.mediaId` `INVALID_FORMAT` (file gone), never 500. |
| 3 | Bytes with no row (R2)? | A new `FileStorage.list()` returns (key, size, lastModified). The sweep deletes keys matching the storage key pattern `[0-9a-f]{2}/[0-9a-f]{2}/<uuid>` that have no `media_files` row, and leftover `upload-*.tmp` files, when `lastModified` is older than the grace (compared with the injected Clock), so an in-flight upload (bytes written before the row) survives. Rows are never deleted because their bytes are missing (a DB restore without the volume must not wipe rows). Files outside the pattern are left alone. Bytes of a teacher removed by a `users` cascade are covered by this rule (no production code deletes users). |
| 4 | Schedule? | `@EnableScheduling` and one `@Scheduled` component calling `MediaCleanupService.run()`. Properties `teachdash.media.cleanup.enabled` (default true; tests false), `teachdash.media.cleanup.cron` (default nightly 03:00 UTC) and `teachdash.media.cleanup.grace` (default 7d). One backend instance (constitution section 6), but a run takes `pg_try_advisory_lock` and skips if another run holds it (overlap during a redeploy). No ShedLock (section 7). Tests call the service directly and advance the test clock. |
| 5 | Logs (section 5)? | One info line per run with counts (rows deleted, orphan files deleted) and freed bytes; never keys, file names, ids of user content or teacher ids. A scenario asserts the log line and the absence of keys. |
| 6 | Storage access? | Only through `FileStorage` (so it works after a move to S3-compatible storage); the in-test `RecordingFileStorage` and the `FileStorageContract` tests get `list()`. |
| 7 | Answer files (#232)? | Not handled here. When #232 adds answer files, it must extend what counts as "referenced". Stated in Out of scope. |
| 8 | Batch limit and migration? | No batch limit (small scale). No migration expected unless an index is clearly needed (decided in design: none; no index on `created_at` at this size). |
| 9 | Size? | About 15-20 scenarios. |

Fix round after the spec critique (draft PR #272), the engineer's decisions:

| # | Question | Engineer's answer |
|---|---|---|
| 10 | Counts? | R2 skips keys whose byte delete R1 attempted in the same run. Run 1 of R1-S8: 3 rows deleted, 0 orphans deleted, 1 failed byte delete; the next run deletes X as an orphan. The log line has rows deleted, orphan files deleted, failed byte deletes and freed bytes; freed bytes count only successful deletes. |
| 11 | R1-S7 mechanism? | The test holds the teacher row lock on a second connection, starts the run, waits until `pg_locks` shows it waiting, starts the attach, waits until it also waits, then releases; Postgres grants the row lock in queue order, so the run goes first and the attach gets 400 `INVALID_FORMAT` (file gone). Case b: the attach queued first, then the run: 201 with the link, file kept. No sequential case, no production test hook. |
| 12 | Advisory lock? | A dedicated connection taken explicitly from the DataSource, `pg_try_advisory_lock` on it, `pg_advisory_unlock` in `finally` on the same connection; per-teacher work uses other pooled connections (Hikari default 10 is enough). R1-S9 adds: after a run that fails with an exception the lock is released and the next run proceeds. |
| 13 | Scale? | `FileStorage.list()` returns a closeable `Stream`; keys are checked against `media_files` in batches (`storage_key = any(:keys)`, 500); `DiskFileStorage.list` skips files that vanish during the walk (contract scenario R2-S7). |
| 14 | Test isolation? | The helper writes stored bytes with a given age by setting `lastModified` relative to the test clock; the cleanup tests use an isolated, emptied storage directory; R2 scenarios assert on specific keys; R1-S13 counts hold because the storage starts empty. |
| 15 | Grace floor? | Startup fails if `teachdash.media.cleanup.grace` is below 1 day, with a clear message (R1-S12). |
| 16 | DB restore risk? | Accepted; recorded in design Risks with the runbook note: disable the cleanup job (`teachdash.media.cleanup.enabled=false`) before restoring the database from a backup older than the media volume. No restore runbook exists in the repository, so there is no docs task. |
| 17 | R2-S6? | Drop `exists` and "no path touched"; assert on the in-memory store contents only. |
| 18 | R1-S10? | Split: registration (cron, UTC, disabled) in R1-S10, the configured grace in R1-S11. |
| 19 | Teacher gone when locked? | The teacher is skipped (folded into R2-S5 and design D2). |

Second fix round after the re-critique, the engineer's decisions:

| # | Question | Engineer's answer |
|---|---|---|
| 20 | R1-S9 failing run? | Task 1.2 adds a storage named `ListFailingFileStorage` whose `list()` throws, so `run()` throws. |
| 21 | Freed bytes? | The sum of `size_bytes` of deleted rows whose byte delete succeeded (including when the file was already absent, since `deleteIfExists` succeeds) plus the sizes of deleted orphan files. |
| 22 | Test directory? | The cleanup test classes register their own `teachdash.media.dir` with `@DynamicPropertySource` (their own cached context) and empty only that directory before each test. R1-S1 to R1-S6, R1-S8, R1-S9, R1-S11, R1-S13 and R2-S1 to R2-S6 run in one such context; R1-S7 runs on the full server in its own; R1-S10 and R1-S12 start their own contexts. |
| 23 | Grace floor? | It applies always, also when `enabled=false`. |
| 24 | Waiters in R1-S7? | Detected through `pg_stat_activity` (`wait_event_type = 'Lock'`), told apart by `application_name` or query text: wait for one waiter, then two. |

## Research angles

From the code (no separate researcher run in this brief). No scheduler exists yet. The `Clock` bean is in `common/ClockConfig`. Properties are named `teachdash.<area>.<name>`. `FileStorage` (`media/domain`) has `put`, `open`, `delete` and `exists`; `DiskFileStorage` keys are `ab/cd/<uuid>` under `teachdash.media.dir`, and `put` writes `upload-*.tmp` and then an atomic move. `media_files` (V20) has `id`, `teacher_id` (cascade from `users`), `kind`, `content_type`, `size_bytes`, `sha256`, `storage_key` (unique) and `created_at`; `item_media` (V22) references `media_id` with `RESTRICT` and has an index. `MediaService.upload` puts the bytes and then inserts the row. `ItemService` locks `users` (`findActiveByIdForUpdate`), checks the file, then inserts `item_media`. `MediaFileRepository.usedBytes` sums `size_bytes`. Test helpers exist: `MediaApiTest.createStoredFile`, `storedKeys()`, `testClock().advance()`; `MediaOwnerCascadeTest` shows that a `users` delete cascades the rows but leaves the bytes.

## Why

Nothing deletes stored files. A file whose items were deleted, a file that was uploaded and never attached, and bytes left by a crash between writing the file and inserting the row all stay forever and, for rows, count against the teacher's quota.

## What Changes

- A nightly job deletes library files that no item references and that are older than a grace period (rows first, in a teacher-locked transaction, bytes after the commit).
- The same job deletes stored bytes that have no `media_files` row and leftover temporary upload files, when they are older than the grace.
- `FileStorage` gets `list()`; the job uses only `FileStorage`.
- New properties `teachdash.media.cleanup.enabled`, `.cron` and `.grace`; a run takes an advisory lock and skips if another run holds it; one info line with counts and freed bytes per run.

## Capabilities

### New Capabilities
- `media-cleanup`: R1 (unreferenced files are deleted after the grace, safely, on a schedule, with a log line) and R2 (stored bytes with no row are deleted).

### Modified Capabilities
None.

## Impact

- Backend: new `media/domain/MediaCleanupService` and a `@Scheduled` component with `@EnableScheduling`; `FileStorage.list()` and its `DiskFileStorage` implementation; new queries in `MediaFileRepository` (unreferenced candidates per teacher, row-by-key check, delete); `RecordingFileStorage` and `FileStorageContract` get `list()`. No migration, no new dependency, no new error code.
- Tests: `media/domain/MediaCleanupTest` (service level, test clock) and the schedule properties test; the extended `FileStorageContract`.
- Depends on PR #271 (`item-audio`), #270 (`item-image`) and #269 (`student-lesson-view`).

## Out of scope

- Answer files (#232): when #232 adds answer files, it must extend what counts as "referenced" for R1 (and the key pattern or tables R2 checks, if they differ).
- Deleting a file when an item is deleted: items never delete files; only this job does.
- Deleting rows whose bytes are missing (a restore of the database without the volume must not wipe rows).
- A batch limit, an index on `created_at`, a manual trigger endpoint, an admin screen, metrics, ShedLock.
- Files in storage outside the key pattern.
