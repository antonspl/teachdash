# Read-only preview of a shared course or lesson for another teacher

## Clarifications

Source: issue #371 (epic #95), the engineer's decisions and the run decisions, as given.

Engineer decisions:

1. Everything under "Decisions" in issue #371: the preview shows the author teacher's name; it reuses the student projection and never the teacher item payload (which holds accepted answers); per-student lesson access is ignored, so every lesson of a shared course is visible; teacher scoping at every level, and another teacher's access is tested at each level the change touches; no student data (answers, results, lesson access, assignments) is ever shared or readable through a link; the Flyway version is assigned at merge (this change adds no migration); scenarios use `en` and `ru` content; only the reserved R range is used (`content-sharing` R4-R6, `media-files` R3 modified).
2. Asked at the run start, the engineer answered, word for word, "Yes, as the issue says (Recommended)" to whether the run may let another signed-in teacher with a valid share link read a shared course or lesson in the student projection and its image and audio files (`media-files` R3 widened) without stopping. Limits: valid link only, signed-in teachers only, student projection only, no student data.

Decisions D1-D12, decided by the main agent on the engineer's delegation (unattended run; each is the easiest to undo):

- D1 Endpoints: `POST /api/teacher/share/preview` with `{token}` returns the course preview (kind course: title, instructionLanguage, targetLanguage, teacherName, lessons `{id, title, position}` by position) or the lesson preview (kind lesson: teacherName and the lesson in the student projection `{id, title, parts}`). `POST /api/teacher/share/preview/lesson` with `{token, lessonId}` returns one lesson in the student projection plus teacherName, through a course link when the lesson belongs to that course, or through a lesson link when `lessonId` is its lesson. Fixed paths (the exact-path rate limiter needs them); new paths only. Reason: the token stays in the body, never in a URL or log. Undo: delete the endpoints.
- D2 Error: one identical 404 `NOT_FOUND` with no `errors` property for an unknown, regenerated, disabled or inactive-owner link, for a lesson not in the linked course, for a lesson that is not the linked lesson, and for a lesson of another course or teacher. A blank, missing or oversized (over 64 characters) token and a missing or malformed `lessonId` are a 400 `VALIDATION_FAILED` (D11), as for join links (an input-shape error, not a hint about the link). Reason: one error for every link case gives no hint which. Undo: change the status or add a code.
- D3 Roles: the endpoints sit under `/api/teacher/**`: student and admin 403 `FORBIDDEN`, anonymous 401 `UNAUTHENTICATED`, missing CSRF 403 `CSRF_INVALID`. A teacher may preview their own links. Reason: reuses the security rules; no config change.
- D4 Rate limit: one per-IP limiter shared by both preview paths (one budget), properties `teachdash.rate-limit.share-preview.max` and `.window`, default 120 per 10 minutes (as the join preview); 429 `RATE_LIMITED` with `Retry-After` as `student-enrolment` R11. Media reads are not rate limited (as today). Reason: a token guess must be expensive; one budget stops switching between paths. Undo: change the properties or remove the entries.
- D5 Media: `GET /api/media/{id}` keeps its URL. A successful preview call stores the SHA-256 hash of the token (never the token) in the caller's server-side session, at most 20 hashes, oldest dropped. The file read also allows a signed-in teacher when a stored hash still resolves (looked up by hash on every request, so regenerating, disabling, deactivation and deletion revoke at once) and the file is referenced through `item_media` by an item of the shared lesson or of a lesson of the shared course, owned by the link owner, with no student. Answer files never. The access check runs before `If-None-Match` (no 304 after revocation). Anything else is the identical 404. Reason: no token in any URL (links never expire, and a token in a query string leaks into logs, history and Referer); `<img>` and `<audio>` sources and Range keep working; no new secret. At most 20 distinct hashes; a repeated preview moves a hash to the newest position (D12). Rejected: a token query parameter, a header (no `<img>` source), signed URLs (new secret, expiry handling). Undo: remove the session branch.
- D6 Every lesson of a shared course is listed and opens (issue decision); no part counts, no access state.
- D7 Projection reuse: a new repository query without `lesson_access`; the rows-to-student-lesson mapping and the response mapping are extracted so the student path is unchanged; the teacher item payload is never used. `Cache-Control: no-store` on both preview responses (tested). Undo: inline the mapping again.
- D8 Layout: `content-sharing` R4 course preview and lesson of the course, R5 lesson-link preview, R6 one error, roles and rate limit; `media-files` R3 modified for the share grant.
- D9 Accepted risks: parallel previews may lose a grant (fails closed, a missing image until the next preview), and anonymous POSTs spend the shared per-IP budget as for join. Reason: a fix needs a table or locking, more than the risk. Undo: store grants in a table. Listed in design Risks.
- D10 The main `content-sharing` R3 ("no endpoint here") is not modified; only the Purpose is extended at archive sync (tasks, archive step). Reason: keeps the delta within R4-R6. Undo: add R3 as MODIFIED.
- D11 A malformed `lessonId` is a 400 `VALIDATION_FAILED` (R6-S2), an unknown UUID is the 404. Reason: an input-shape error, as for the token; the JSON parser already answers so. Undo: map the parse error to 404.
- D12 A repeated preview moves the hash to the newest position (media-files R3-S25). Reason: an active link is not dropped. Undo: keep the first position.
- D13 Found in test pass 1: (1) content-sharing R4-S2 and R5-S1 put "ZXQ-верно" as the correct option of a test item, but option texts are part of the student view, so no correct implementation could pass; the "ZXQ-верно" string is now the stored answer of a gap-fill item next to the test item, and the ban on it and on any answer key stays. (2) R6-S5 uses a limit of 3 requests per 10 minutes, as R6-S4, because both tests share one rate-limit test profile. Decided by the change-orchestrator on the engineer's unattended delegation. Undo: revert the wording.
- D14 Found in test pass 1: (1) media-files R3-S21 named F8 "a file of teacher B", but teacher B is the reader and a teacher reads own files with a 200, so the 404 could never hold; F8 is now a file of a third teacher C (still linked by a directly written `item_media` row to another image item of "Greetings"). (2) media-files R3-S23 had in its GIVEN that teacher B read F1, F3 and F9 with a 200, which needs the behaviour under test, so a pass-1 test would fail in setup; the first reads move to the WHEN (teacher B first requests F1, F3 and F9) and their 200 to the THEN (before the steps F1, F3 and F9 are 200). Decided by the change-orchestrator on the engineer's unattended delegation. Undo: revert the wording.
- D15 Found in the code-gate review (code-gate-reviewer-1.md, F1 and F2, both low, triaged `issue`): fixed in this PR instead, by the engineer's standing preference to fix review follow-ups in the PR. (1) `ShareGrants.read` gets a unit test for a corrupt stored value. (2) `findLesson` takes the teacher id (`findLesson(teacherId, courseId, lessonId)`), so it is safe without a separate ownership query, and the separate `lessonExists` check goes. Decided by the change-orchestrator on the engineer's unattended delegation. Undo: revert the fix commit.

## Research

Two angles, agreed by the main agent under the delegation:

- **Endpoints, errors, rate limit (researcher-1).** `ShareLinkService.findByToken` already returns the target (kind, course id, lesson id, owner teacher id) and nothing for a blank, unknown, regenerated, disabled or inactive-owner token. The join preview (`POST /api/join-links/preview`, 410, teachers 403) is not reusable. `/api/teacher/**` already gives 403/401/CSRF. `RateLimitFilter` matches the exact servlet path, POST only, per IP key. Uniform 404 `NOT_FOUND` is the teacher-side and media convention.
- **Projection and media (researcher-2).** The student lesson mapping needs no student; only `findOpenLesson` joins `lesson_access`. The student path has no course-with-lessons projection. Items carry `/api/media/{id}` and the browser loads them with the session cookie, audio needs Range. `Cache-Control: no-store` comes from Spring Security's default headers. Options for media: token query (leaks), header (no `<img>`), signed URL (new secret), server-side session grant (chosen, D5).

## Why

Another signed-in teacher who gets a share link (#370) should see what is behind it without a copy or an account change. Constitution section 8 allows a read-only preview through a link. This change opens the link, for the content and its media.

## What Changes

- Two teacher endpoints open a share link by token: the preview of a course (title, languages, author name, lessons) or of a lesson (student projection, author name), and one lesson of a shared course (`content-sharing` R4, R5).
- One identical error for every invalid link case, the roles allowed, and a shared per-IP rate limit (R6).
- A teacher with a valid link reads the image and audio files of the shared target (`media-files` R3 modified, the widening the engineer allowed).
- No Flyway migration, no frontend, no new dependency.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `content-sharing`: adds R4 (course preview and a lesson of it), R5 (lesson-link preview), R6 (one error, roles, rate limit).
- `media-files`: R3 modified: a signed-in teacher who previewed a valid share link reads the media files of the shared target.

## Impact

- Backend: new package part in `com.teachdash.sharelinks` (preview controller, DTOs, service); a lesson query without `lesson_access` and the extracted mapping in `com.teachdash.studentcontent`; `RateLimitFilter` and `application.properties` entries; the media read in `com.teachdash.media` (session grant, access check). About 1000 added lines of code.
- Specs referenced, not changed: student-content R3, student-enrolment R11, api-errors, accounts R14.

## Out of scope

- Copying a shared course or lesson (a later issue), any frontend, the share page.
- A preview of parts or items of a link other than the lesson projection; per-student state.
- Rate limits on media reads; link expiry; a Flyway migration.
