# Share links to an own course or lesson

## Clarifications

Source: issue #370, the engineer's decisions and the run decisions, as given.

Engineer decisions (issue #370, epic #95):

1. Links are opened only by signed-in teachers; opening a link is out of scope here (#371).
2. A preview shows the current content, not a snapshot (#371).
3. Share links have no expiry and are stored hashed (SHA-256, token from `TokenGenerator`, as the password links in `accounts` R7-R8). Join links are unchanged (plaintext, 7 days).
4. Teacher scoping at every level (course, lesson, part, item, file, link); the change tests another teacher's access at each level it touches (course and lesson).
5. Student data (answers, results, lesson access, assignments) is never shared and never readable through a share link (constitution section 8).
6. Content in both languages: scenarios use `en` and `ru` content.
7. The Flyway version is assigned at merge (V26 for now; renumber on rebase). Only the reserved R IDs (`content-sharing` R1-R3) are used.

Run decisions: #371 may widen access through valid share links (not a stop); the lookup by token hash stays reusable for #371.

Decisions D1-D13 (decided by the main agent on the engineer's delegation, easiest to undo):

- D1 Endpoints: `GET`/`POST`/`DELETE` `/api/teacher/courses/{courseId}/share-link` and `/api/teacher/courses/{courseId}/lessons/{lessonId}/share-link` (nested as all teacher lesson routes; no security config change).
- D2 One response `{active, createdAt, link}`. GET always returns `link` null (only the hash is stored); with no link `active` is false and `createdAt` null. POST returns `active` true, `createdAt` and the full link. The DTO hides the link in `toString`.
- D3 POST (create or regenerate) returns 200, as the join link. D4 DELETE returns 204 and is idempotent, as join-link R8-S3.
- D5 The URL is `APP_BASE_URL` + `/share#token=` + token: one path for course and lesson, the token identifies the target, the fragment is never sent to the server.
- D6 One table `share_links` (`id`, `teacher_id` FK users cascade, `course_id` FK courses cascade or null, `lesson_id` FK lessons cascade or null, `token_hash` varchar(64) unique, `created_at`), exactly one of `course_id` and `lesson_id`, partial unique indexes per course and per lesson. Migration V26 (renumber at merge). Deleting a course or lesson removes its links by FK cascade.
- D7 A new shared helper `common` `TokenHash.sha256Hex`; `PasswordLinkService` stays unchanged.
- D8 A reusable public lookup by plaintext token (hash, then row with kind, course id, lesson id and owner teacher id), used later by #371; no HTTP endpoint in this change. It returns nothing for an unknown, regenerated or disabled token, or when the owner is inactive.
- D9 A share-links listener on `TeacherDeactivated` deletes the teacher's links in the same transaction; reactivation restores nothing; a failed deactivation keeps them (mirrors student-enrolment R8-S5, R8-S9).
- D10 Locking and scoping: lock the user (active, else 401), then the course (own, else 404); a lesson through its course (404 for foreign, unknown, misplaced and malformed ids). Check order as the lessons spec: CSRF and role 403, deactivated or no session 401, malformed id 404, foreign 404. GET needs no CSRF.
- D11 The response carries no title; scenarios still use one `en` and one `ru` course and lesson.
- D12 Course link and lesson links are independent: disabling or regenerating a course link does not touch the lesson links of that course, and the other way round.
- D13 Out of scope: delete-impact counts, rate limits on teacher endpoints, opening links (#371), frontend.
- D14 (tests phase) R1-S5, R1-S6, R2-S5 and R2-S6 pass in pass 1: the existing 403/401/CSRF filters and the malformed-id 404 handler already give their outcomes, so they cannot honestly fail at THEN; kept unchanged as guards of the check order in pass 2 (reviewer-1, Doubt 1). Undo: rewrite them if the engineer wants them red.

## Research

- **A, link patterns (researcher).** The join link (`V5`, `TeacherJoinLinkController`, `TeacherJoinLinkService`) stores a plaintext token; GET returns 200 with null fields when there is no link, POST 200, DELETE 204 idempotent; URL is `APP_BASE_URL` + `/join#token=` + token; generate locks the active teacher. `PasswordLinkService` hashes with a private SHA-256 hex; `TokenGenerator.generate` is public (43-char base64url). There is no reusable hash helper. #371 needs a lookup by hash that returns the course or lesson, the owner and, for a lesson, its course id.
- **B, course and lesson conventions (researcher).** Teacher routes nest under `/api/teacher/courses/{courseId}`; services lock the user (`findActiveByIdForUpdate`, 401) then the course (`lockCourse`, 404); lessons through `findByIdInCourse`. Hard delete; lessons cascade from courses (`V15`), and `V14` is a precedent for an FK with cascade. `enrolment` `TeacherDeactivationListener` runs synchronously in the deactivation transaction. Next free migration is V25+1.

## Why

A teacher wants to show a course or a lesson to a colleague without handing over the account. Constitution section 8 allows sharing by link: another signed-in teacher gets a read-only preview and may copy it. This change creates and manages the links; opening them is #371.

## What Changes

- A teacher reads, creates or regenerates, and disables the share link of an own course (content-sharing R1) and of an own lesson (R2).
- Links never expire, are stored as SHA-256 hashes, die with their course or lesson and when the teacher is deactivated (R3).
- A reusable domain lookup by token for #371 (R3); no endpoint opens a link here.
- One new table `share_links` (migration V26, renumbered at merge). No frontend, no new dependency.

## Capabilities

### New Capabilities

- `content-sharing`: the share link of a course (R1) and of a lesson (R2); link lifetime, storage and lookup (R3).

### Modified Capabilities

None.

## Impact

- Backend: a new package `com.teachdash.sharelinks` (controller, DTO, service, repository, deactivation listener); a helper `com.teachdash.common.TokenHash`; migration `V26__share_links.sql`.
- Specs referenced, not changed: lessons R3 and R5, content-delete-impact R1, student-enrolment R8, accounts R7-R8, api-errors R3.

## Out of scope

- Opening, previewing or copying through a link (#371) and any widened access to course or lesson content.
- Any frontend; changes to join links or `PasswordLinkService`.
- Rate limits on the teacher endpoints; delete-impact counts; link titles in the response.
