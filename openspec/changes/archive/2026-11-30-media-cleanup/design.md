# Design

## Context

See proposal.md. Nothing deletes files today, and there is no scheduler. `media_files` rows are created by `MediaService.upload` after the bytes are put; `item_media` (item-image) links items to files with `RESTRICT`; `ItemService` locks the teacher row with `findActiveByIdForUpdate`, checks the file and inserts the link. One backend instance runs (constitution section 6).

## Goals / Non-Goals

**Goals:**
- Delete unreferenced rows and their bytes, and bytes with no row, safely against concurrent attaches and uploads.
- Work only through `FileStorage`.

**Non-Goals:** answer files (#232), batch limits, an admin trigger, metrics, deleting rows for missing bytes.

## Decisions

**D1. Components.** `media/domain/MediaCleanupService.run()` holds the logic. `media/domain/MediaCleanupJob` (`@Component`) has one `@Scheduled(cron = "${teachdash.media.cleanup.cron}", zone = "UTC")` method that calls `run()`; it is a bean only when `teachdash.media.cleanup.enabled` is true (`@ConditionalOnProperty`, `matchIfMissing = true`). `@EnableScheduling` goes on a small configuration class in `media/`. Tests set `enabled=false` in the test profile and call the service directly; the schedule scenario (R1-S10) starts contexts with other properties. The grace is read through `@Value("${teachdash.media.cleanup.grace:7d}")` as a `Duration`, the cron default is `0 0 3 * * *`. No new dependency: `spring-context` scheduling is already there.

**D2. Run order.** (1) Take a dedicated connection explicitly from the `DataSource` and call `pg_try_advisory_lock(key)` on it (a constant key; if it returns false, return with no work and no counts line); `pg_advisory_unlock` runs in a `finally` on the same connection, so a failing run releases it, and a session lock goes away if the connection dies. Per-teacher work uses other pooled connections; the Hikari default of 10 is enough. (2) R1: select the distinct teachers that have candidates (`media_files` with no `item_media` row and `created_at < now - grace`, now from the injected `Clock`). (3) For each teacher, in its own transaction: `users ... for update` (if the row is gone, skip the teacher) through the plain `findByIdForUpdate` (not the `Active` variant, so deactivated teachers are handled the same), select the candidates again (unreferenced, old), delete their rows, commit. (4) After the commit, delete the bytes of those rows through `FileStorage.delete`; an `IOException` is caught per key, counted as not deleted and does not stop the run. (5) R2: stream `FileStorage.list()` (closed in a `try`), filter by pattern and age, check the keys against `media_files` in batches of 500 (`storage_key = any(:keys)`), delete the orphans, skipping keys whose delete R1 attempted in this run. (6) One info line.

**D3. Why the lock makes the race safe.** The attach path (item create or edit) takes the same teacher row lock, then checks that the file exists and is the teacher's, then inserts `item_media`. The cleanup selects candidates and deletes under that lock. So either the attach runs first and the link exists when the cleanup re-selects (the file is no longer a candidate: 201/200), or the cleanup commits first and the attach finds no row (400 `INVALID_FORMAT`). The foreign key `item_media.media_id RESTRICT` is a second guard: a delete of a linked row would fail the transaction, never leave a link without a row. A teacher with no candidates is not locked at all. The test for R1-S7 holds the run inside the transaction (a test hook or a second connection holding the row lock) and releases it in a controlled order.

**D4. Order bytes after rows.** If the bytes were deleted first, a crash between the byte delete and the row delete would leave a row with no bytes (a broken file for the teacher). With rows first, a crash leaves bytes with no row, which R2 deletes. This is also why a byte delete that fails is not retried inline.

**D5. R2 grace and the upload order.** `MediaService.upload` writes the bytes (the temp file, then the atomic move) and inserts the row afterwards. A key without a row is therefore normal for a short time. The grace (a week, far longer than any upload) is compared with the storage's last-modified time using the injected `Clock`, so an in-flight upload survives. The row check for a listed key is a query by `storage_key` (the unique index). The temp files created by `DiskFileStorage.put` (`upload-*.tmp` in the key directory) are listed with their relative key and deleted by the same age rule; the `.tmp` name is the only thing that distinguishes them from a stored file, since stored keys match the strict pattern. Rows are never touched by R2: a restore of the database without the volume would otherwise empty the library.

**D6. `FileStorage.list()`.** Returns a closeable `Stream<StoredObject>` of records `(String key, long sizeBytes, Instant lastModified)`, so a large library is not held in memory (an S3-compatible implementation pages inside it). `DiskFileStorage` walks the root and returns keys relative to the root with `/`, skipping files that vanish during the walk (`NoSuchFileException`; R2-S7). The in-test `RecordingFileStorage` and the `FileStorageContract` tests get `list()`; the cleanup scenario R2-S6 uses an in-memory implementation to prove the service touches only the interface.

**D7. Counts and freed bytes.** The log line states rows deleted, orphan files deleted (R2 only; keys whose delete R1 attempted in the same run are skipped, so a failed R1 byte delete is counted as a failed byte delete, not as an orphan, and is deleted as an orphan by the next run), failed byte deletes (R1 and R2) and freed bytes: the sum of `size_bytes` of the deleted rows whose byte delete succeeded (a file already absent counts, since `deleteIfExists` succeeds) plus the sizes of the deleted orphan files. The line contains only numbers.

**D7a. Test isolation.** The cleanup test classes register their own `teachdash.media.dir` with `@DynamicPropertySource` (their own cached context) and empty only that directory before each test, so counts hold; the service-level scenarios share one such context, R1-S7 runs on the full server in its own, R1-S10 and R1-S12 start their own contexts; R1-S7 detects waiters through `pg_stat_activity` (`wait_event_type = 'Lock'`, told apart by `application_name` or query text), waiting for one waiter and then two; the test helper writes stored bytes with a given age by setting `lastModified` relative to the test clock; R2 scenarios assert on specific keys.

**D7b. Grace floor.** A startup check (it applies also when the job is disabled) (a validated `@ConfigurationProperties` or an `@PostConstruct`) fails with a message naming the property when the grace is below 1 day, so a typo cannot delete in-flight uploads.

**D8. Referenced means `item_media`.** `NOT EXISTS (select 1 from item_media where media_id = m.id)`; the `item_media.media_id` index exists. Answer files (#232) will add their own reference table and must extend this predicate (Out of scope).

**D9. Teacher scoping and languages.** The job is global by nature and has no request user; it never reads a teacher's content, and the log line has no teacher id (constitution section 5). Nothing here is language dependent (section 9).

## Risks / Trade-offs

- [A run on a very large library holds a teacher lock for the length of one delete query] -> One short transaction per teacher; the byte deletes happen after the commit.
- [Clock skew between the disk's modification time and the application clock] -> The grace is days; skew of minutes does not matter.
- [A file attached by a teacher a second before the grace ends] -> The re-select under the lock sees the link, so it stays.
- [A failed byte delete is logged only as a count] -> R2 retries it in the next run; a persistent failure shows as the same orphan count every night.
- [`@Scheduled` on a second instance] -> The advisory lock skips an overlapping run; scaling out is outside the constitution for now.

- [A database restored from a backup older than the media volume makes the files uploaded since look unreferenced or rowless, and the cleanup would delete them after the grace] -> Accepted. Runbook note: disable the cleanup job (`teachdash.media.cleanup.enabled=false`) before restoring the database from a backup older than the media volume. No restore runbook exists in the repository, so the note lives here only.

## Migrations

None. No index on `created_at`: the candidate query scans `media_files` once a night, which is cheap at this size; revisit if the library grows to millions of rows.

## Open Questions

None.
