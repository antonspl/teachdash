# Proposal

## Clarifications

Issue #233 (epic #55 holds the agreed media decisions). The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Whose is a file, and what is out of scope? | A file belongs to the teacher's library (`teacher_id`), not to an item. Out of scope: the `item_media(item_id, media_id)` link and the student read rule (#229, which builds on #125 student-lesson-view); student answer files (#232); deleting unreferenced files, files of deleted teachers and bytes without a row (#265 media-cleanup); the upload UI (`ui-media-upload`, frontend); a library list endpoint; video (embedded by link, #228). Deleting a teacher removes the `media_files` rows by DB cascade; the bytes are removed by #265. |
| 2 | Where to store files on a VPS without S3, so a later move to S3 is easy? | A `FileStorage` interface (put, open(key, offset, length) so a later S3 implementation can do ranged GETs, delete, exists). A disk implementation now, on a VPS volume. Opaque keys `ab/cd/<uuid>` (shard directories from the uuid); no teacher id, item id or upload file name in the key. Metadata in Postgres `media_files(id, teacher_id, kind, content_type, size_bytes, sha256, storage_key, created_at)`. The upload file name is not stored, not used in paths, not logged. A move to S3-compatible storage later is a volume copy plus config; the browser still reaches files only through the app domain (constitution section 10). |
| 3 | Write order? | Stream to a temp file in the target directory, computing sha256 while streaming, atomic move into place, then insert the row. A crash leaves bytes without a row (cleaned by #265), never a row without bytes. Refined by 16: the bytes are written before any transaction. |
| 4 | How is the type checked? | From the bytes, by our own magic-number sniffer (no Tika, no new dependency). Allowed: images JPEG, PNG, WebP, GIF; audio MP3, M4A. The stored content type is the sniffed one, never the client's header or file name; the name is ignored. Anything else (SVG, HTML and so on) is rejected. The M4A brands are set in 17. The kind (image or audio) is derived from the sniffed type. |
| 5 | Compression? | No transcoding, resizing or EXIF stripping on the backend; files are stored as uploaded. The frontend resizes images and strips EXIF before upload (`ui-media-upload`). Responses are not gzip-compressed (already compressed; breaks Range): Caddy's `encode` must not apply to media reads. |
| 6 | Limits? | Properties in `application.properties` (like `teachdash.courses.max-per-teacher`): image max 10 MB, audio max 30 MB, library quota 1 GB per teacher. The quota check runs under the user row lock (`users.findActiveByIdForUpdate`, the course and item limit pattern) so parallel uploads cannot exceed it. Spring multipart limits are set explicitly (not the 1 MB / 10 MB defaults). |
| 7 | How does the frontend know the limits? | `GET /api/teacher/media/limits` returns the max size per kind, the allowed types, the bytes used and the quota. A scenario in R2, not a new requirement. The frontend checks a file before sending it and shows usage. |
| 8 | Error codes? | ProblemDetail with `code`, existing api-errors conventions: 413 `FILE_TOO_LARGE` with `limitBytes`; 415 `UNSUPPORTED_FILE_TYPE`; 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes`. `MaxUploadSizeExceededException` maps to 413 `FILE_TOO_LARGE`. A foreign, unknown or malformed file id gives 404, as for all teacher resources. |
| 9 | Endpoints? | Upload `POST /api/teacher/media` (multipart, part `file`), returns the file id, kind, content type and size. Limits `GET /api/teacher/media/limits`. Read `GET /api/media/{id}`: a shared path so #229 can add the student rule as a MODIFIED delta of R3; in this change only the owner teacher may read, any other user (another teacher, a student, an admin) gets 404. Uploads need the CSRF header like other writes. |
| 10 | Read and headers? | No Range: 200 with the full body and `Accept-Ranges: bytes`. `bytes=a-b` and the suffix `bytes=-n`: 206 with `Content-Range`. Unsatisfiable: 416. Headers on every media response: `Content-Type` from the stored sniffed type, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'`, `Cache-Control: private` (no shared caching; refined by 18), `Content-Disposition: inline`. |
| 11 | Infra? | Caddy body limit 32 MB for the upload path (a `handle` before the `/api/*` block, whose limit is 1MB today); compose named volume `media:/data/media`; Dockerfile fixed uid and `mkdir /data/media && chown` for the non-root user (otherwise the first upload gives 500); `MEDIA_DIR` env var in compose, `infra/dev.env`, `.env.example` and wherever env vars are documented (constitution section 4). The Caddy limit is not covered by JUnit: its task says how it is proven (manual or local check) and the proof goes in the PR. |
| 12 | A file far over the limit? | The browser may get no response (Tomcat `maxSwallowSize`, Caddy cutting the stream). The frontend checks first (decision 7); `ui-media-upload` shows a network error or a bare 413 during upload as "file too large". Recorded in design as a risk and a note for the frontend. |
| 13 | Disk alert at 80% use? | There is no alerting config in `infra/` yet, so it is out of scope here; it belongs to #9 production deployment. |
| 14 | Capacity? | A typical VPS gives about 18-45 GB for media (40-80 GB disk minus OS, Docker images, Postgres, logs, 20% headroom), so about 15-40 active teachers at 1 GB, while constitution section 8 targets about 1000 teachers. This is why storage is S3-ready. Recorded as a risk in design. |
| 15 | Tests? | One per scenario (constitution section 2). A `FileStorage` contract test (abstract class) run against the disk implementation with a temp dir, reusable for an S3 implementation later. A media test base (for example `MediaApiTest extends ApiTest`) with a temp storage root via a dynamic property. `TestClient` gets a multipart upload method (keeps cookie and CSRF handling) and a way to send a Range header per request. Small real fixture files (generated in tests or under test resources). Sniffer cases: renamed files, HTML and SVG declared as image/png. Size limit tests at the boundary, with small limits overridden in the test profile if needed; the 413 tests run on the real server (`ApiTest` already uses a random port). Quota race test with `support/Parallel`. Another teacher's access tested on read (404) and quota (counts only own files). Binary content has no `en`/`ru` text, so the spec says so instead of language scenarios. No tests that only prove a migration ran; a constraint test for the `media_files` owner FK is fine. |
| 16 | (engineer, spec critique) Upload flow? | Supersedes the order of decision 3. Write the bytes to their final key BEFORE any transaction (temp file, sha256, atomic move). Then a short transaction: lock the user row, check the quota, insert the row. If the quota check fails, delete the bytes and return 409. A crash leaves bytes without a row (#265). No DB connection or user lock is held while streaming. |
| 17 | (engineer, spec critique; superseded by 26) M4A brands? | Accepted brands: `M4A `, `M4B `, `mp42`, `isom`. Limitation, recorded as a risk: an MP4 video up to 30 MB passes as `audio/mp4` (no track parser); this bypasses the "no video upload" rule but is not a security issue; relevant to #232. A video with another brand is rejected. |
| 18 | (engineer, spec critique) Caching? | A strong `ETag` from the stored sha256, `Cache-Control: private, no-cache`; a matching `If-None-Match` gives 304. Spring Security's default no-store cache headers must not override the controller's on media reads. |
| 19 | (engineer, spec critique) Scenario count? | Above about 20 is accepted. Deduplication of equal bytes is a non-goal (no scenario for it). |
| 20 | Limits response shape? | `{"image":{"maxBytes":n,"types":["image/jpeg","image/png","image/webp","image/gif"]},"audio":{"maxBytes":n,"types":["audio/mpeg","audio/mp4"]},"usedBytes":n,"quotaBytes":n}`. Content types: `audio/mpeg` for MP3, `audio/mp4` for M4A. |
| 21 | Multipart-limit 413, missing or empty file, check order? | Multipart-limit 413: `FILE_TOO_LARGE` with `limitBytes` = the largest per-kind limit (audio, 30 MB), since the kind is unknown there. A missing `file` part and an empty (0-byte) file: 400 `VALIDATION_FAILED` with `errors:[{field:"file",code:"REQUIRED"}]`. The check order is fixed in the spec: type, then per-kind size, then quota. |
| 22 | Property names? | `teachdash.media.image-max-bytes`, `audio-max-bytes`, `quota-bytes`, `dir`. |
| 23 | How is the Caddy limit proven? | Through Caddy, a 31 MB upload gives the backend's JSON 413 `FILE_TOO_LARGE` (not a bare Caddy 413); a 33 MB upload gives Caddy's bare 413. Recorded in the PR. |
| 24 | Range edge cases? | Multi-range and malformed `Range` (`bytes=abc`, `bytes=5-2`) are ignored (200 full body, as RFC 9110 allows), never 500; `If-Range` equal to the current ETag applies the Range; any other value gives 200 with the whole file. |
| 25 | (engineer, spec critique) Quota before writing? | A pre-check before writing bytes: if `usedBytes + size > quota`, return 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes` at once, with no write to storage. The locked check after the write stays the authority. The size is known from the multipart part. |
| 26 | (engineer, final review) MP4 brands? | Supersedes 17. Only the `ftyp` major brand at offset 8 counts, compatible brands are ignored. Accepted: `M4A ` and `M4B ` only. `isom`, `mp42` and `qt  ` give 415 `UNSUPPORTED_FILE_TYPE`, so a phone MP4 video is rejected. The video-bypass risk of 17 goes away. |
| 27 | (engineer, final review) If-Match? | `GET /api/media/{id}`: a non-matching `If-Match` gives 412 with an empty body; `*` or the current ETag passes; `If-Match` is evaluated before `If-None-Match`. New scenario R3-S11. |
| 28 | (engineer, final review) Malformed multipart? | A malformed multipart request (no boundary, or a body cut off mid-upload) gives 400 `MALFORMED_REQUEST` (no `errors` property), logged at WARN (design D1), nothing stored. The code `MALFORMED_REQUEST` exists for unreadable bodies and type mismatches; the mapping of multipart errors to it is new (D1). New scenario R1-S13 covers the missing boundary. |
| 29 | (engineer, final review) Durability? | `DiskFileStorage.put` calls `FileChannel.force(true)` on the temp file before the atomic move and fsyncs the leaf directory after it and, after creating missing shard directories, the parent of each newly created directory, so a committed row never points at missing or empty bytes after a power loss (R1-S11). |
| 30 | (engineer, final review) Cleanup after a failure? | The stored bytes are deleted on any failure inside the transaction before the commit is attempted (lock timeout, lost connection, insert failure, quota 409, inactive 401). If the commit itself fails, the outcome is unknown (the row may be committed), so the bytes are kept; an orphan file is cleaned by #265, while a row without bytes must never happen. If a delete fails, #265 cleans up. |
| 31 | (engineer, final review) `MEDIA_DIR` in compose? | `infra/docker-compose.yml` uses `${MEDIA_DIR:-/data/media}` (a default, not required), so a server `.env` without `MEDIA_DIR` still deploys. |
| 32 | (engineer, final review) Code layout? | Media response records live in `media/api/dto/` (constitution section 3): `UploadResponse` and API DTOs for the limits, not domain records returned from the controller. |
| 33 | (engineer, final review) Test media dir? | The test profile's media dir is a unique temp dir per JVM, not one fixed shared path, so parallel runs in two worktrees do not wipe each other. |

## Research angles

Two researcher runs, agreed with the engineer:

1. **Codebase.** Mirror the `items` feature layout (`media/{api,api/dto,domain,persistence}`, JdbcClient repositories, no JPA). The teacher id comes from `Principal.getName()`, every query is scoped by `teacher_id`, a foreign, unknown or malformed id is 404 `ApiException.notFound()`. Per-teacher limits use the user row lock. The latest migration is V19 (the number is assigned at merge). Tests: the `ApiTest` base (shared Postgres Testcontainer, truncates tables before each test, files on disk are not cleaned); `TestClient` has no multipart method. Caddy `/api/*` has `max_size 1MB`. Compose has only `pgdata`; the Dockerfile runs a non-root user with no fixed uid. No upload, quota or copy code exists yet, and no code for too large, unsupported type or quota.
2. **Spring and infra.** Spring Boot 4.1.2. `ResponseEntity<Resource>` gives 206, `Content-Range` and 416 through `ResourceRegionHttpMessageConverter`; it needs a content length; `FileStorage.open(key, offset, length)` keeps S3 ranged reads cheap later. Multipart with threshold 0 goes to temp files, not memory; set the limits explicitly; map `MaxUploadSizeExceededException` to 413. Own sniffer (about 60 lines; signatures: JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, GIF `GIF87a`/`GIF89a`, `RIFF....WEBP`, `ftyp` at offset 4 with an M4A brand, MP3 `ID3` or frame sync) instead of tika-core (about 0.8 MB, unsure on M4A against MP4). MP3 without ID3 is a weak signal (noted in design). Caddy `reverse_proxy` streams request bodies; over the limit it gives a bare 413. A named volume copies the image directory ownership on first use.

## Why

Items need images and audio (epic #55), and the platform has nowhere to store a file. This change adds the storage and the access rules first: a teacher uploads a file into their own library, learns the limits, and reads the file back (with Range, for audio seeking) through the app's own domain. Later changes link files to items (#229), and add student reads, answer files (#232) and cleanup (#265).

## What Changes

- `POST /api/teacher/media` stores an image or audio file in the teacher's library and returns its id, kind, content type and size. The type is sniffed from the bytes.
- Limits as properties (image 10 MB, audio 30 MB, library 1 GB), checked on upload; the quota check runs under the user row lock. `GET /api/teacher/media/limits` shows limits and usage.
- The read has a strong `ETag` and answers `If-None-Match` with 304.
- Three new error codes: 413 `FILE_TOO_LARGE`, 415 `UNSUPPORTED_FILE_TYPE`, 409 `MEDIA_QUOTA_EXCEEDED`.
- `GET /api/media/{id}` serves the file to its owner teacher, with Range support and fixed safe headers; everyone else gets 404.
- Storage behind `FileStorage` with a disk implementation; metadata in the new table `media_files` (Flyway migration, number assigned at merge).
- Infra: a Caddy upload body limit of 32 MB, a `media` volume, a media directory owned by the non-root backend user, a `MEDIA_DIR` variable.

## Capabilities

### New Capabilities
- `media-files`: R1 (a teacher uploads an image or audio file to their library), R2 (limits: size per kind, library quota, and reading limits and usage), R3 (the owner teacher reads a file, with Range). R1-R3 only are reserved by the issue.

### Modified Capabilities
None. `api-errors` R2 says responses with a code other than the listed ones carry no `errors`; the new codes fall under that sentence and no requirement there enumerates codes to extend, so the new codes are stated in the `media-files` scenarios only.

## Impact

- Backend: new feature package `com.teachdash.media` (`api`, `api/dto`, `domain` including the sniffer and the `FileStorage` interface with the disk implementation, `persistence`), one Flyway migration for `media_files`, the three error codes and the `MaxUploadSizeExceededException` mapping in `common`, properties in `application.properties`.
- Infra: `infra/Caddyfile`, `infra/docker-compose.yml`, `infra/dev.env`, `.env.example`, `backend/Dockerfile`.
- Tests: `MediaApiTest` base, `FileStorage` contract test, sniffer unit test, `TestClient` additions.
- No new dependency.

## Out of scope

- The `item_media` link and the student read rule (#229, which builds on #125).
- Student answer files (voice recordings, photos): #232.
- Deleting unreferenced files, files of deleted teachers and bytes without a row: #265 media-cleanup.
- The upload UI and the client-side resize and EXIF stripping (`ui-media-upload`, frontend).
- A library list endpoint, deleting a file by its owner, video files (embedded by link, #228).
- Disk-usage alerting at 80% (no alerting config in `infra/` yet): #9 production deployment.
- An S3 implementation of `FileStorage`.
- Deduplication of equal bytes, a track parser to tell audio from video in M4A/MP4.
