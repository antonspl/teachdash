# Tasks

## 1. Failing tests

- [ ] 1.1 Add the schema migration for `media_files` (next free version at the time; the number is renumbered at merge) and stubs so the tests compile and fail at their THEN step: the `FileStorage` interface and a `DiskFileStorage` whose methods throw (STUB), `MediaSniffer`, `MediaService` and `MediaController` returning 501 for upload, limits and read (STUB, each marked); the media properties (design D7) with the test-profile values image 1000, audio 2000, multipart 2500, quota 5000; verify with `./gradlew compileTestJava`. List the stubs (temporary) and the migration (permanent) in the PR description
- [ ] 1.2 Add test helpers: `MediaApiTest extends ApiTest` (temp storage root through a dynamic property; a way to list the stored keys and files and the temp files; a way to create a stored file directly through the storage and the `media_files` table, because the upload endpoint is a 501 stub in pass 1, so R2 and R3 setup and all non-upload scenarios create files directly), small real fixtures (valid JPEG, PNG, WebP, GIF, MP3 with ID3, MP3 with a frame sync only, M4A with the four brands, plus an SVG, an HTML page, a PDF, a `qt  ` video, an AAC ADTS stream, `FF FF` bytes, a WAVE file and a `GIF88a` file, generated in tests or under test resources), `TestClient` methods for a multipart upload (keeps cookie and CSRF handling, a custom file name and part content type, a missing part) and for a request with any header such as `Range` or `If-None-Match`; a failing `FileStorage` and a failing repository insert as test doubles
- [ ] 1.3 Write tests for media-files R1-S1 to R1-S8 in `media/api/MediaUploadTest` (upload scenarios, the sniffer cases of R1-S2 to R1-S4, the deactivated teacher of R1-S8) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [ ] 1.4 Write tests for media-files R1-S9 to R1-S12: the `FileStorageContract` abstract test with `DiskFileStorageTest` on a temp dir (R1-S9), the failed put and failed insert tests in `MediaUploadTest` (R1-S10, R1-S11) and the owner FK cascade test (R1-S12); no test that only proves the migration ran
- [ ] 1.5 Write tests for media-files R2-S1 to R2-S9 in `media/api/MediaLimitsTest` (the boundary and 413 tests with the test-profile limits, R2-S3 on the real server, R2-S6 with `support/Parallel`, another teacher's usage in R2-S5 and R2-S7, the check order of R2-S9); verify each fails at its THEN step
- [ ] 1.6 Write tests for media-files R3-S1 to R3-S9 in `media/api/MediaReadTest` (headers, 200, 206, 416, ignored Range forms, 304, other teacher, admin, student and no session, unknown and malformed id); verify each fails at its THEN step
- [ ] 1.7 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 `FileStorage` and `DiskFileStorage` (temp file in the target directory, sha256 while streaming, atomic move, ranged `open`, path stays under the root, a failed put leaves no file and no temp file) and `MediaSniffer` (signatures of design D4); verify R1-S9 and the type scenarios R1-S2 to R1-S4 pass
- [ ] 3.2 Error plumbing: an optional extra property `limitBytes` on `ApiException` and its handler, the codes `FILE_TOO_LARGE` (413), `UNSUPPORTED_FILE_TYPE` (415) and `MEDIA_QUOTA_EXCEEDED` (409), the `MaxUploadSizeExceededException` mapping to 413 with the largest per-kind limit, and the 400 `REQUIRED` for a missing or empty `file`; verify the error shapes of R1-S4, R1-S5 and R2-S3 pass
- [ ] 3.3 `MediaFileRepository` (JdbcClient, every query scoped by `teacher_id`), the media properties and explicit multipart properties, and `MediaService.upload` in the order of design D3 (sniff, size per kind, bytes to storage, then a short transaction with the user row lock, the quota check and the insert, deleting the bytes when the quota check fails); verify R1-S1, R1-S6, R1-S10, R1-S11, R1-S12 and R2-S1, R2-S2, R2-S4 to R2-S6, R2-S9 pass
- [ ] 3.4 `MediaController`: `POST /api/teacher/media`, `GET /api/teacher/media/limits` with the usage query and the deactivated-teacher rule; verify R1-S7, R1-S8, R2-S7 and R2-S8 pass
- [ ] 3.5 `GET /api/media/{id}` for the owner only: the controller parses `Range` itself with `HttpRange.parseRanges` (ignored forms give 200, one range 206, an unsatisfiable range 416 with `Content-Range: bytes */size`), builds the body from `FileStorage.open(key, offset, length)`, sets the fixed headers and the `ETag` on every response, answers `If-None-Match` with 304, and makes sure Spring Security's default cache headers do not replace `Cache-Control: private, no-cache` on media reads (disable the cache-control header writer for `/api/media/**` if needed); verify R3-S1 to R3-S9 pass
- [ ] 3.6 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## 4. Infra (config files, no backend code)

- [ ] 4.1 `infra/Caddyfile`: move `encode zstd gzip` into the non-media handle blocks, add the `@upload` matcher (`method POST`, `path /api/teacher/media`) with `request_body max_size 32MB` before `/api/*`, and a `/api/media/*` handle without `encode`. Proof, local, recorded in the PR: start the stack with docker compose and `infra/dev.env`, then through Caddy (a) a 31 MB upload gives the backend's JSON 413 `FILE_TOO_LARGE` (not a bare Caddy 413) and a 33 MB upload gives Caddy's bare 413; (b) a JSON `POST` of more than 1 MB to another `/api/*` path still gets 413; (c) `GET /api/media/{id}` with `Accept-Encoding: gzip` has no `Content-Encoding` and `Range: bytes=0-99` gives 206; (d) a negative control against the old Caddyfile: the same 31 MB upload gets a bare Caddy 413 (1MB limit) and the same read shows `Content-Encoding` where the old `encode` applied
- [ ] 4.2 `infra/docker-compose.yml`: the `media` named volume at `/data/media` and `MEDIA_DIR`; `infra/dev.env` and `.env.example` get `MEDIA_DIR`; `backend/Dockerfile`: a fixed uid and gid and `mkdir -p /data/media && chown` before `USER teachdash`. Proof, recorded in the PR: after `docker compose up` on a fresh volume, an upload through the running stack returns 201 (not 500) and the file is readable after `docker compose restart backend`

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `media-files` main spec.
- Mark the PR ready for the final review by a code owner other than the engineer.
