# Tasks

## 1. Failing tests

- [ ] 1.1 Add the schema migration for `media_files` (next free version at the time; the number is renumbered at merge) and stubs so the tests compile and fail at their THEN step: the `FileStorage` interface and a `DiskFileStorage` whose methods throw (STUB), `MediaSniffer`, `MediaService` and `MediaController` returning 501 for upload, limits and read (STUB, each marked); the media properties with small test-profile values for the limits and the quota; verify with `./gradlew compileTestJava`. List the stubs (temporary) and the migration (permanent) in the PR description
- [ ] 1.2 Add test helpers: `MediaApiTest extends ApiTest` (temp storage root through a dynamic property, small limits in the test profile), small real fixtures (valid JPEG, PNG, WebP, GIF, MP3 with ID3, MP3 with a frame sync only, M4A, plus an SVG, an HTML page, a PDF, an MP4 and a truncated PNG signature, generated in tests or under test resources), `TestClient` methods for a multipart upload (keeps cookie and CSRF handling, a custom file name and part content type) and for a request with a `Range` header; test setup creates data directly, not through the upload endpoint
- [ ] 1.3 Write tests for media-files R1-S1 to R1-S7 in `media/api/MediaUploadTest` (upload scenarios, the sniffer cases of R1-S3 and R1-S4 included) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [ ] 1.4 Write the `FileStorageContract` abstract test with `DiskFileStorageTest` on a temp dir, and the owner FK constraint test (deleting a teacher removes their `media_files` rows, the bytes stay), for media-files R1-S8; no test that only proves the migration ran
- [ ] 1.5 Write tests for media-files R2-S1 to R2-S8 in `media/api/MediaLimitsTest` (the boundary and 413 tests with small limits, R2-S3 on the real server, R2-S6 with `support/Parallel`, other teacher's usage in R2-S5 and R2-S7); verify each fails at its THEN step
- [ ] 1.6 Write tests for media-files R3-S1 to R3-S6 in `media/api/MediaReadTest` (headers, 200, 206, 416, other teacher, admin, student and no session, unknown and malformed id); verify each fails at its THEN step
- [ ] 1.7 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup, and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 `FileStorage` and `DiskFileStorage` (temp file in the target directory, sha256 while streaming, atomic move, ranged `open`, path stays under the root, a failed put leaves no file and no temp file) and `MediaSniffer` (signatures of design D4); verify R1-S8 and the type scenarios R1-S2 to R1-S4 pass
- [ ] 3.2 `MediaFileRepository` (JdbcClient, every query scoped by `teacher_id`), `MediaService.upload` (sniff, size per kind, user row lock and quota, then storage and insert, in the order of design D3), the three error codes with `limitBytes`, the `MaxUploadSizeExceededException` mapping to 413 and the explicit multipart properties; verify R1-S1, R1-S5 to R1-S7 and R2-S1 to R2-S6 pass
- [ ] 3.3 `MediaController`: `POST /api/teacher/media`, `GET /api/teacher/media/limits` with the usage query; verify R2-S7 and R2-S8 pass
- [ ] 3.4 `GET /api/media/{id}` for the owner only, `Resource` with a known length through `FileStorage.open(key, offset, length)`, Range 200/206/416, the fixed safe headers on every response, no file name logged or stored; verify R3-S1 to R3-S6 pass
- [ ] 3.5 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## 4. Infra (config files, no backend code)

- [ ] 4.1 `infra/Caddyfile`: a `handle` for `POST /api/teacher/media` before `/api/*` with `request_body max_size 32MB`, and `/api/media/*` excluded from `encode`. Proof, local and recorded in the PR: start the stack with docker compose and `infra/dev.env`, then through Caddy (a) upload a valid file of about 31 MB (201, or the backend 413 `FILE_TOO_LARGE`, not a bare Caddy 413) and a file of 33 MB (bare Caddy 413), (b) a JSON `POST` of more than 1 MB to another `/api/*` path still gets 413, (c) `GET /api/media/{id}` with `Accept-Encoding: gzip` has no `Content-Encoding` and `Range: bytes=0-99` gives 206
- [ ] 4.2 `infra/docker-compose.yml`: the `media` named volume at `/data/media` and `MEDIA_DIR`; `infra/dev.env` and `.env.example` get `MEDIA_DIR`; `backend/Dockerfile`: a fixed uid and gid and `mkdir -p /data/media && chown` before `USER teachdash`. Proof, recorded in the PR: after `docker compose up` on a fresh volume, an upload through the running stack returns 201 (not 500) and the file is readable after `docker compose restart backend`

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `media-files` main spec.
- Mark the PR ready for the final review by a code owner other than the engineer.
