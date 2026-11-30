# Design

## Context

See proposal.md (Clarifications, decisions 1-33). The backend is package-by-feature (`items`, `courses` and so on) with JdbcClient repositories and no JPA; teacher-owned data carries `teacher_id` and every query is scoped by it (constitution section 8); per-teacher limits run under `users.findActiveByIdForUpdate` (`CourseService`, `ItemService`). `ApiException` and `ApiExceptionHandler` in `common` build ProblemDetail responses with a `code`. Caddy proxies `/api/*` with a 1 MB body limit and `encode zstd gzip` for the whole site. The backend image runs as a non-root user without a fixed uid; compose has only the `pgdata` volume.

## Goals / Non-Goals

**Goals:** a storage that works on a VPS volume and moves to S3-compatible storage by a new `FileStorage` implementation plus config; upload with type, size and quota checks; owner read with Range; limits readable by the frontend.

**Non-Goals:** the `item_media` link, student reads, answer files, cleanup, the upload UI, a library list, a delete endpoint, an S3 implementation, alerting (see proposal Out of scope).

## Decisions

**D1. Package.** `com.teachdash.media`: `api` (`MediaController`, `api/dto` records for the upload response and the limits response), `domain` (`MediaService`, `MediaSniffer`, the limits properties, `FileStorage` and `DiskFileStorage`), `persistence` (`MediaFileRepository`). Classes used across subpackages are public. The three error codes are `ApiException` codes (`FILE_TOO_LARGE` 413, `UNSUPPORTED_FILE_TYPE` 415, `MEDIA_QUOTA_EXCEEDED` 409). `ApiException` gets an optional extra ProblemDetail property `limitBytes` (set for 413 and 409 only; `ApiExceptionHandler` writes it), and no `errors` property (api-errors R2). `MaxUploadSizeExceededException` is mapped to 413 `FILE_TOO_LARGE` with `limitBytes` the largest per-kind limit. A missing or empty `file` is `ApiException` 400 `VALIDATION_FAILED` with the single error `{field: "file", code: "REQUIRED"}`. A malformed multipart request (no boundary, a body cut off mid-upload) is 400 `MALFORMED_REQUEST`, the code `ApiExceptionHandler` already uses for an unreadable request, with no `errors` property; it is logged at WARN, not ERROR, and nothing is stored (R1-S13). The API records (`UploadResponse`, the limits response) are in `media/api/dto/`; the controller does not return domain records (constitution section 3).

**D2. FileStorage.** An interface with `put(key, InputStream)` returning the size and sha256 computed while streaming, `open(key, offset, length)` returning an `InputStream` over the range (an S3 implementation maps it to a ranged GET), `delete(key)` and `exists(key)`. `DiskFileStorage` writes under `teachdash.media.dir` (env `MEDIA_DIR`): a temp file in the target directory (same filesystem, so the move is atomic), then `Files.move` with `ATOMIC_MOVE`. Before the move `put` calls `FileChannel.force(true)` on the temp file, and after the move it fsyncs the parent directory, so a committed row never points at missing or empty bytes after a power loss (R1-S11). A failed put deletes the temp file. The key is `ab/cd/<uuid>`: the uuid is random, the two shard directories are its first four hex characters, so no directory grows large and nothing names the teacher, item or upload. The key is built by the service, never from request data, and `DiskFileStorage` checks that the resolved path stays under the root. The contract test is an abstract class `FileStorageContract` with a factory method, run by `DiskFileStorageTest` on a temp dir; a later S3 test extends it.

**D3. Upload flow.** `MediaService.upload(teacherId, file)`:
1. Read the first bytes for the sniffer; a missing or empty file gives 400 `REQUIRED`, no match gives 415. The kind and content type come from the match.
2. Check the size against the limit of the kind (413 with `limitBytes`).
3. Quota pre-check: read the teacher's `usedBytes` (no lock); if `usedBytes + size > quota`, answer 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes` at once, with no write to the storage. The size is known from the multipart part.
4. Write the bytes to their final key, with no transaction and no lock: temp file in the target directory, sha256 while streaming, atomic move. No DB connection or user lock is held while streaming.
5. In a short transaction: lock the user row (`findActiveByIdForUpdate`; an inactive user gives 401 `UNAUTHENTICATED`, as in `CourseService`), check `sum(size_bytes) + size <= quota` for the teacher (the authority, since the pre-check is not locked), insert the row. If this quota check fails (409 with `limitBytes`), the bytes are deleted from the storage before the 409 is sent. The bytes are deleted on any failure after the storage put and before the commit, not only on an `ApiException`: also a lock timeout, a lost connection and a commit failure. If that delete fails the bytes stay and #265 cleans them.

The check order is fixed: type, size, quota (R2-S9); a pre-check rejection writes nothing (R2-S10). The lock serialises only the quota check and the insert, so parallel uploads cannot exceed the quota while streaming does not block anything. If the delete after such a failure itself fails, or the process dies, the bytes stay without a row, which #265 cleans; a row without bytes cannot happen (R1-S11). A failed storage write leaves no file and no row (R1-S10). The multipart parser spools to a temp file (`file-size-threshold=0`), so a 30 MB file is not held in memory.

**D4. Sniffer.** `MediaSniffer.sniff(byte[] head)` returns an `Optional` of content type and kind from fixed signatures: JPEG `FF D8 FF`; PNG `89 50 4E 47 0D 0A 1A 0A`; GIF `GIF87a` or `GIF89a` (so `GIF88a` fails); WebP `RIFF`, 4 size bytes, `WEBP` (a `WAVE` RIFF fails); M4A `ftyp` at offset 4 with the major brand (offset 8) `M4A ` or `M4B ` only; compatible brands are ignored, so an MP4 with the major brand `isom`, `mp42` (a phone video) or `qt  ` is rejected with 415; MP3 `ID3`, or an MPEG audio frame sync: first byte `FF`, the next three bits set, a valid version (not the reserved `01`), Layer III (layer bits `01`), a bitrate not `1111` and a sample rate not `11`, so an AAC ADTS header (`FF F1`, layer `00`) and `FF FF` fail. The stored content types are `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `audio/mpeg` and `audio/mp4`. Alternative: Apache Tika (`tika-core`, about 0.8 MB). Rejected: a new dependency (constitution section 7) for six formats, and it is unsure on M4A against MP4; the sniffer is about 60 lines and covered by the upload scenarios (R1-S2 to R1-S4). No new dependency is added by this change.

**D5. Data.** Flyway migration (the number is assigned at merge; today the next is V20):

```
media_files(
  id uuid primary key,
  teacher_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('image','audio')),
  content_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sha256 char(64) not null,
  storage_key text not null unique,
  created_at timestamptz not null)
index on media_files(teacher_id)
```

The cascade removes the rows when a teacher is deleted; the bytes stay until #265. The sha256 is stored for a later integrity check or deduplication; this change does no deduplication (two uploads of the same bytes are two files). The upload name has no column.

**D6. Read.** `GET /api/media/{id}` loads the row by `id` and `teacher_id` = caller; anything else is `ApiException.notFound()` (the path falls under `anyRequest().authenticated()`, so no session gives 401, an inactive teacher gets 401 as for the other teacher modules, and an admin or a student gets 404 from the owner rule). The controller parses `Range` itself with `HttpRange.parseRanges`: no header, more than one range, a malformed value (`IllegalArgumentException`, for example `bytes=abc`, `bytes=5-2`) or a unit other than `bytes` is ignored and answers 200 with the whole file; one range is resolved against the size (`getRangeStart/End`, clamping an end beyond the size) and answers 206 with `Content-Range: bytes a-b/size`; a start beyond the size answers 416 with `Content-Range: bytes */size` and an empty body. The bytes come from `FileStorage.open(key, offset, length)` (a streaming response body, so an S3 ranged GET stays cheap); `ResourceRegionHttpMessageConverter` is not used. `If-Match` is evaluated first (RFC 9110): a value that is not `*` and does not match the `ETag` answers 412 with an empty body; `*` or the current `ETag` passes (R3-S11). Then `If-None-Match` equal to the `ETag` answers 304 before the Range is looked at, (a request with a non-matching `If-Match` and a matching `If-None-Match` gives 412), with the same `ETag` and cache header. The headers are set by the controller on every response (200, 206, 304, 416): `Content-Type` of the row, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'`, `Cache-Control: private, no-cache`, a strong `ETag` `"<sha256>"`, `Content-Disposition: inline` (no file name, none is stored), `Accept-Ranges: bytes`. Spring Security writes its default `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, `Pragma` and `Expires` on every response unless the header is already set; the implementation must prove (R3-S1) that the controller's value is the one sent, and otherwise disable the cache-control header writer for `/api/media/**`. The app never compresses these responses; Caddy is handled in D8. `If-Range` equal to the current `ETag` applies the Range; any other value (or a date) ignores the Range and answers 200 with the whole file (R3-S10).

**D7. Properties.** In `application.properties`: `teachdash.media.image-max-bytes=10485760`, `teachdash.media.audio-max-bytes=31457280`, `teachdash.media.quota-bytes=1073741824`, `teachdash.media.dir=${MEDIA_DIR:/data/media}`, and the explicit Spring multipart properties `spring.servlet.multipart.max-file-size` and `max-request-size`, set slightly above the audio maximum (a small margin for the multipart framing) so that a file just over the limit of its kind reaches the per-kind check and gets the right `limitBytes`, and `file-size-threshold=0`. The multipart limit is its own property, not derived from the per-kind ones. The test profile overrides them: image 1000, audio 2000, multipart (`max-file-size` and `max-request-size`) 2500, quota 5000, and the scenarios use these values. The 413 tests run on the real server (the random port of `ApiTest`). The test profile's media dir is a unique temp dir per JVM, not one fixed shared path, so parallel runs in two worktrees do not wipe each other.

**D8. Infra.**
- Caddy: the site-wide `encode zstd gzip` moves into the non-media handle blocks (the `/api/*` block for everything but media, the static blocks), so a media read is never encoded. An `@upload` matcher (`method POST` and `path /api/teacher/media`) with a `handle` containing `request_body { max_size 32MB }` and the same `reverse_proxy` is placed before the `/api/*` block; `/api/*` keeps 1MB. A `handle /api/media/*` block without `encode` proxies the reads.
- Compose: a named volume `media` mounted at `/data/media` in the backend service, `MEDIA_DIR: ${MEDIA_DIR:-/data/media}` (a default, not required, so a server `.env` without `MEDIA_DIR` still deploys); the variable is added to `infra/dev.env` and `.env.example`.
- Dockerfile: a fixed uid and gid for the `teachdash` user and `mkdir -p /data/media && chown` to it before `USER teachdash`, so a fresh named volume copies the ownership; without it the first upload gives 500.
- The Caddy limit and the gzip exclusion are not covered by JUnit; task 4.1 says how each is proven (with a negative control against the old Caddyfile) and the proof goes in the PR.

**D9. Logs and privacy.** Never log the upload file name or content; log ids, sizes and outcomes only (constitution section 5). The upload name is not stored, used in a path or logged. A file is private to its owner (section 8); `Cache-Control: private, no-cache`, the `sandbox` CSP and `nosniff` keep a stored file from running as a page if a browser opens its url.

**D10. Languages.** A file is binary and has no `en` or `ru` text, so the spec has no language scenarios (constitution section 9); errors are codes, the frontend shows the text.

**D11. Deactivated teacher.** As in the other teacher modules (`CourseService`, `ItemService`), a teacher deactivated after login gets 401 `UNAUTHENTICATED`: on upload from `findActiveByIdForUpdate`, on the limits and the read from the same active-user rule (R1-S8). R1-S8 pins 401 for upload, limits and read.

## Risks / Trade-offs

- [A file far over the limit: the browser may get no response (Tomcat `maxSwallowSize`, Caddy cutting the stream) instead of the 413 body] -> The frontend checks size, type and remaining quota first, from `GET /api/teacher/media/limits`; `ui-media-upload` shows a network error or a bare 413 during upload as "file too large". A note for the frontend change.
- [Capacity: a typical VPS gives about 18-45 GB for media (40-80 GB disk minus OS, Docker images, Postgres, logs and 20% headroom), about 15-40 active teachers at 1 GB, while constitution section 8 targets about 1000 teachers] -> This is why storage is behind `FileStorage` with S3-like keys: moving to S3-compatible storage is a volume copy plus config. The quota protects against one teacher; a disk alert at 80% (the sum) is out of scope until alerting exists (#9 production deployment).
- [MP3 without an ID3 tag is recognised only by a frame sync, a weak signal: some other bytes may pass as MP3] -> Files are served with `nosniff`, the `sandbox` CSP and the stored audio type, so a wrong match cannot run as a page; accepted.
- [Transient disk use: the pre-check bounds it for a teacher already at the quota, but parallel uploads below the quota can all pass the pre-check and write bytes, and the locked check then rejects some and deletes their bytes] -> Accepted; the extra disk use is brief and bounded by the sizes of one teacher's parallel uploads.
- [An MP4 with the major brand `M4A ` or `M4B ` that holds video would still pass as `audio/mp4` (no track parser); `isom`, `mp42` and `qt  ` are rejected] -> Accepted; it is not a security issue, since it is served with `nosniff`, the `sandbox` CSP and a fixed type.
- [Bytes without a row after a crash, a failed delete after a failure before commit, bytes of a deleted teacher, unreferenced files] -> Cleaned by #265; until then they use disk outside the quota.
- [The file name is dropped, so a file has no name] -> Files are shown inline in items; no name is needed now.
- [The Caddy limit and gzip exclusion are not covered by JUnit] -> Task 4.1 proves them locally and the proof goes in the PR.

## Migration Plan

One Flyway migration adds `media_files` (forward-only; the number is assigned at merge: rebase on `main` first and renumber if needed). Deploy: compose creates the `media` volume on first start; the Dockerfile change gives it the right owner. Rollback: the previous version ignores the table and the volume; stored files stay inert.
