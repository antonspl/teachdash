# Design

## Context

See proposal.md (Clarifications, decisions 1-15). The backend is package-by-feature (`items`, `courses` and so on) with JdbcClient repositories and no JPA; teacher-owned data carries `teacher_id` and every query is scoped by it (constitution section 8); per-teacher limits run under `users.findActiveByIdForUpdate` (`CourseService`, `ItemService`). `ApiException` and `ApiExceptionHandler` in `common` build ProblemDetail responses with a `code`. Caddy proxies `/api/*` with a 1 MB body limit and `encode zstd gzip` for the whole site. The backend image runs as a non-root user without a fixed uid; compose has only the `pgdata` volume.

## Goals / Non-Goals

**Goals:** a storage that works on a VPS volume and moves to S3-compatible storage by a new `FileStorage` implementation plus config; upload with type, size and quota checks; owner read with Range; limits readable by the frontend.

**Non-Goals:** the `item_media` link, student reads, answer files, cleanup, the upload UI, a library list, a delete endpoint, an S3 implementation, alerting (see proposal Out of scope).

## Decisions

**D1. Package.** `com.teachdash.media`: `api` (`MediaController`, `api/dto` records for the upload response and the limits response), `domain` (`MediaService`, `MediaSniffer`, the limits properties, `FileStorage` and `DiskFileStorage`), `persistence` (`MediaFileRepository`). Classes used across subpackages are public. The three error codes are `ApiException` codes (`FILE_TOO_LARGE` 413, `UNSUPPORTED_FILE_TYPE` 415, `MEDIA_QUOTA_EXCEEDED` 409) with `limitBytes` as an extra ProblemDetail property for 413 and 409 only, and no `errors` property (api-errors R2). `MaxUploadSizeExceededException` is mapped to 413 `FILE_TOO_LARGE` in `ApiExceptionHandler`.

**D2. FileStorage.** An interface with `put(key, InputStream)` returning the size and sha256 computed while streaming, `open(key, offset, length)` returning an `InputStream` over the range (an S3 implementation maps it to a ranged GET), `delete(key)` and `exists(key)`. `DiskFileStorage` writes under `teachdash.media.dir` (env `MEDIA_DIR`): a temp file in the target directory (same filesystem, so the move is atomic), then `Files.move` with `ATOMIC_MOVE`. A failed put deletes the temp file. The key is `ab/cd/<uuid>`: the uuid is random, the two shard directories are its first four hex characters, so no directory grows large and nothing names the teacher, item or upload. The key is built by the service, never from request data, and `DiskFileStorage` checks that the resolved path stays under the root. The contract test is an abstract class `FileStorageContract` with a factory method, run by `DiskFileStorageTest` on a temp dir; a later S3 test extends it.

**D3. Upload flow.** `MediaService.upload(teacherId, file)`:
1. Read the first bytes for the sniffer; no match gives 415 (an empty file too). The kind and content type come from the match.
2. Check the size against the limit of the kind (413 with `limitBytes`).
3. In a transaction lock the user row (`findActiveByIdForUpdate`) and check `sum(size_bytes) + size <= quota` for the teacher (409 with `limitBytes`).
4. Stream to storage (temp file, sha256, atomic move), insert the row, commit.

The lock is taken before the write so that one teacher's parallel uploads are serialised and cannot exceed the quota. If the insert or commit fails after the move, the bytes stay without a row, which #265 cleans; the reverse (a row without bytes) cannot happen. The order of the checks is an implementation order; the scenarios test each check on its own. The multipart parser spools to a temp file (`file-size-threshold=0`), so a 30 MB file is not held in memory.

**D4. Sniffer.** `MediaSniffer.sniff(byte[] head)` returns an `Optional` of content type and kind from fixed signatures: JPEG `FF D8 FF`; PNG `89 50 4E 47 0D 0A 1A 0A`; GIF `GIF87a` or `GIF89a`; WebP `RIFF`, 4 size bytes, `WEBP`; M4A `ftyp` at offset 4 with the brand `M4A ` (other brands such as `isom` or `mp42` are not accepted); MP3 `ID3` or an MPEG audio frame sync. The stored content types are `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `audio/mpeg` and `audio/mp4`. Alternative: Apache Tika (`tika-core`, about 0.8 MB). Rejected: a new dependency (constitution section 7) for six formats, and it is unsure on M4A against MP4; the sniffer is about 60 lines and unit-tested through the upload scenarios. No new dependency is added by this change.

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

**D6. Read.** `GET /api/media/{id}` loads the row by `id` and `teacher_id` = caller; anything else is `ApiException.notFound()` (the path falls under `anyRequest().authenticated()`, so no session gives 401, and an admin or a student gets 404 from the owner rule). The body is a `ResponseEntity<Resource>` with a known content length, so Spring's `ResourceRegionHttpMessageConverter` answers Range with 206 and `Content-Range`, and 416 for an unsatisfiable range; the region is read through `FileStorage.open(key, offset, length)` so a ranged GET stays cheap on S3. Fixed headers on every response (200, 206, 416): `Content-Type` of the row, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'`, `Cache-Control: private`, `Content-Disposition: inline` (no file name, none is stored). If Spring does not add the headers to the 416 response, a small handler does (covered by R3-S3). The app never compresses these responses; Caddy is handled in D8.

**D7. Properties.** In `application.properties`: `teachdash.media.max-image-bytes=10485760`, `teachdash.media.max-audio-bytes=31457280`, `teachdash.media.quota-bytes-per-teacher=1073741824`, `teachdash.media.dir=${MEDIA_DIR:/data/media}`, and explicit multipart limits: `spring.servlet.multipart.max-file-size` and `max-request-size` set slightly above the audio maximum (a small margin for the multipart framing), so a file just over the limit of its kind reaches the per-kind check of D3 and gets the right `limitBytes`, and `file-size-threshold=0`. The test profile overrides the limits and the quota with small values; the 413 tests run on the real server (the random port of `ApiTest`).

**D8. Infra.**
- Caddy: a `handle` block for `POST /api/teacher/media` before the `handle /api/*` block, with `request_body { max_size 32MB }` and the same `reverse_proxy`; the 1MB limit of `/api/*` stays for everything else. `encode zstd gzip` is site-wide today, so media reads (`/api/media/*`) are excluded from it (a response matcher or a structure that does not inherit it, chosen at implementation), proven by task 4.1.
- Compose: a named volume `media` mounted at `/data/media` in the backend service, `MEDIA_DIR: ${MEDIA_DIR:?MEDIA_DIR is required}`; the variable is added to `infra/dev.env` and `.env.example`.
- Dockerfile: a fixed uid and gid for the `teachdash` user and `mkdir -p /data/media && chown` to it before `USER teachdash`, so a fresh named volume copies the ownership; without it the first upload gives 500.
- The Caddy limit and the gzip exclusion are not covered by JUnit; task 4.1 says how each is proven and the proof goes in the PR.

**D9. Logs and privacy.** Never log the upload file name or content; log ids, sizes and outcomes only (constitution section 5). A file is private to its owner (section 8); `Cache-Control: private`, the `sandbox` CSP and `nosniff` keep a stored file from running as a page if a browser opens its url.

**D10. Languages.** A file is binary and has no `en` or `ru` text, so the spec has no language scenarios (constitution section 9); errors are codes, the frontend shows the text.

## Risks / Trade-offs

- [A file far over the limit: the browser may get no response (Tomcat `maxSwallowSize`, Caddy cutting the stream) instead of the 413 body] -> The frontend checks size, type and remaining quota first, from `GET /api/teacher/media/limits`; `ui-media-upload` shows a network error or a bare 413 during upload as "file too large". A note for the frontend change.
- [Capacity: a typical VPS gives about 18-45 GB for media (40-80 GB disk minus OS, Docker images, Postgres, logs and 20% headroom), about 15-40 active teachers at 1 GB, while constitution section 8 targets about 1000 teachers] -> This is why storage is behind `FileStorage` with S3-like keys: moving to S3-compatible storage is a volume copy plus config. The quota protects against one teacher; a disk alert at 80% (the sum) is out of scope until alerting exists (#9 production deployment).
- [MP3 without an ID3 tag is recognised only by a frame sync, a weak signal: some other bytes may pass as MP3] -> Files are served with `nosniff`, the `sandbox` CSP and the stored audio type, so a wrong match cannot run as a page; accepted.
- [Bytes without a row after a crash, bytes of a deleted teacher, unreferenced files] -> Cleaned by #265; until then they use disk outside the quota.
- [One teacher's parallel uploads are serialised by the user row lock] -> Accepted; uploads are rare and the lock is per teacher.
- [The file name is dropped, so a file has no name] -> Files are shown inline in items; no name is needed now.
- [The Caddy limit and gzip exclusion are not covered by JUnit] -> Task 4.1 proves them locally and the proof goes in the PR.

## Migration Plan

One Flyway migration adds `media_files` (forward-only; the number is assigned at merge: rebase on `main` first and renumber if needed). Deploy: compose creates the `media` volume on first start; the Dockerfile change gives it the right owner. Rollback: the previous version ignores the table and the volume; stored files stay inert.
