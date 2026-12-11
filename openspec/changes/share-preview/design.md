## Context

See proposal.md (Clarifications D1-D8). `share-links` (#370) stores each link as a SHA-256 hash and gives `ShareLinkService.findByToken(String)`, which returns the target (kind, course id, lesson id, owner teacher id) or nothing for a blank, unknown, regenerated, disabled or inactive-owner token. The student lesson read (`StudentLessonService.read`) joins `lesson_access`; the mapping from rows to the student lesson needs no student. `/api/teacher/**` already requires an active teacher with CSRF. `RateLimitFilter` matches an exact servlet path, POST only, per IP key. Sessions are Spring Session JDBC (server side). `Cache-Control: no-store` comes from Spring Security's default headers; the media read overrides it with `private, no-cache`.

## Goals / Non-Goals

- Goals: a read-only preview by token for another teacher, in the student projection; media of the shared target readable with the link; one error for every invalid case; a rate limit.
- Non-goals: copying, any frontend, a Flyway migration, link expiry, student data.

## Decisions

1. **Endpoints (D1).** `ShareController` (package `sharelinks.api`, under `/api/teacher/share`) with `POST /preview` and `POST /preview/lesson`; request records `{token}` (`@NotBlank @Size(max = 64)`) and `{token, lessonId}` (`lessonId` not null). Both paths are fixed so the exact-path rate limiter works; they sit under `/api/teacher/**`, so role, session and CSRF checks need no security change (D3). Responses: `{kind: "course", title, instructionLanguage, targetLanguage, teacherName, lessons: [{id, title, position}]}` and `{kind: "lesson", teacherName, lesson: {id, title, parts}}`. `teacherName` is the owner's display name. Why POST: the token stays out of any URL and log (as `/api/join-links/preview`).
2. **Resolution and the one error (D2).** `SharePreviewService` calls `findByToken`; an empty result, a lesson that is not in the linked course, or not the linked lesson, or a lesson of another course, throws one `ApiException.notFound` with the same message for all cases, so no case differs. The lesson is read with course id and teacher id from the link, so another teacher's data is unreachable even with a guessed lesson id. The course read is by id and teacher id. A blank, missing or oversized token fails bean validation as in other endpoints.
3. **Projection split (D7).** `StudentLessonRepository` gets `findLesson(courseId, lessonId)` returning the same rows as `findOpenLesson` without `lesson_access`. The mapping from rows to `StudentLesson` (via `ItemTypeRegistry` student view) and the response mapping now private in `StudentLessonController` move to one shared mapper in `studentcontent`; `StudentLessonService.read` and the student endpoint stay unchanged. The teacher item payload is never read by the preview. Both responses set `Cache-Control: no-store` explicitly (the security default already does; the test pins it).
4. **Course lesson list (D6).** One query `courses`/`lessons` by course id ordered by `position`, no part counts, no `lesson_access`.
5. **Rate limit (D4).** Two new `RateLimitFilter` entries, both mapping to one limiter instance and one per-IP key (accounts R14), properties `teachdash.rate-limit.share-preview.max` and `.window` in `application.properties` (default 120 per 10 minutes), the test profile with a very high maximum; tests override the properties as in `JoinLinkRateLimitTest`. Over the limit: 429 `RATE_LIMITED` with `Retry-After`. Media reads are not limited.
6. **Media grant (D5).** On a successful preview (both endpoints, any kind) the service puts the SHA-256 hex of the token (`TokenHash.sha256Hex`) into a session attribute `shareGrants`, an insertion-ordered list of at most 20 distinct hashes (the oldest dropped when full), written through the `HttpSession`. The token is never stored. `MediaService` read: after the existing owner, student and answer-file checks fail and only for a teacher principal, it takes the grants of the session and asks one repository query: does a link row with `token_hash` in the grants and an active owner exist, whose course (course link) or lesson (lesson link) has an item (in the lesson, or in a lesson of the course) referenced through `item_media` by this file, with `media_files.teacher_id` equal to the link owner and `student_id` null? The query runs on every request, so regenerating (hash no longer exists), disabling, deactivation (links deleted), deleting the lesson or editing the item revokes at once. The check comes before `If-None-Match`, `If-Match` and Range handling, as the student check does (R3-S14), so a revoked file gives 404, not 304. No match gives the same 404 as today. Answer files are never reached because the query requires `student_id` null. Alternatives rejected: a token query parameter (leaks into logs, history and Referer, and links never expire), a header (an `<img>` or `<audio>` source cannot send one), signed short-lived URLs (a new secret and expiry handling), a database table of grants (the session already holds per-client state and ends with it).
7. **Tests without the endpoint (constitution section 2, Red).** The media tests create the grant directly: a test helper in `com.teachdash.sharelinks.support` loads the session from the Spring Session repository, sets the `shareGrants` attribute (the constant is defined by the pass 1 stub) and saves it, so no setup depends on the unimplemented preview. Data is created in SQL.
8. **Logging.** No token, hash or link is logged and no exception message carries one (constitution section 5); the 404 message is fixed.
9. **Flyway.** None. No new dependency.

## Risks / Trade-offs

- A link holder can read every file of a shared target, also files added later (a link has no expiry and shows the current content) → accepted, as `#370` decided; revoking the link ends it.
- A grant stays in the session while the link exists, so a teacher who read a link keeps media access across the session until the link is revoked → the hash is looked up on every request; at most 20 hashes bound the work.
- The access query runs on every media read of a teacher who is not the owner → it runs only after the owner check fails and only with grants in the session, and uses the unique `token_hash` index.
- The student path shares the extracted mapper → the existing student-content scenarios guard it.

## Migration Plan

No migration. Deploy with the application; roll back by reverting. Sessions of existing users have no `shareGrants` attribute, which means no grant.

## Open Questions

None.
