# Design

## Context

See proposal.md (Clarifications 12-19). The backend is package-by-feature with JdbcClient repositories and no JPA; teacher-owned data is scoped by the current teacher (constitution section 8). Lesson create (`LessonService.create`) is the model: lock the user row, lock the course row, check the limit, append with `insertAtEnd`.

## Goals / Non-Goals

**Goals:** copy one own lesson, with parts, items and media references, into an own course of the same language pair; build the copy code so #373 reuses it.

**Non-Goals:** copies between teachers and share links (#373, #370), copying a whole course, a UI, media id rewriting, any migration.

## Decisions

**D1. Endpoint.** `POST /api/teacher/courses/{courseId}/lessons/copy`, body record `{UUID sourceLessonId}` in `lessons/api/dto`, 201 with the existing `LessonResponse`. `@NotNull` gives `REQUIRED`; a malformed UUID gives `INVALID_FORMAT` through the existing body binding, a wrong JSON type `INVALID_TYPE` (api-errors). The mapping sits in `LessonController` next to create.

**D2. Language pair.** A new error code `LANGUAGE_PAIR_MISMATCH` (409), thrown by the service. The compare is null-safe: `instruction_language` equal and `target_language` equal with `IS NOT DISTINCT FROM`; both languages are read in one query of the target and source course (the source course is the course of the source lesson). `api-errors` lists no domain codes centrally, so no delta there.

**D3. `LessonCopier` boundary.** A public class in `lessons/domain`:

```
Lesson copy(UUID sourceLessonId, UUID sourceTeacherId,
            UUID targetCourseId, UUID targetTeacherId, MediaMapping media)
```

It does not check access: the caller has already authorised the source lesson (here the caller's own lesson, in #373 a lesson reached through a share link) and the target course. It inserts the lesson at the end of the target course (`insertAtEnd`), then its parts, items and `item_media` rows, all owned by `targetTeacherId`, and returns the new `Lesson`. `MediaMapping` is a small interface, `UUID map(UUID mediaId)`; this change passes the identity. For #373 (different teacher), the mapping would create or find media files of the target teacher and the copier would also rewrite the media ids in the payload; that rewrite is not built here (the payload is copied as is) and is #373's task. `LessonService.copyOwn` does the checks of R2 (D4) and calls the copier; the `LessonController` only maps HTTP.

**D4. Order of work and locks (one transaction).** The user row is locked first (`findActiveByIdForUpdate`, 401 when deactivated), then the courses involved in a fixed order by id (a single lock when source course and target course are the same), then the source lesson row; this matches the existing order user, course, lesson, part. Under the locks: the target course must belong to the caller (404), the source lesson must belong to the caller (404), the language pair must match (409), the limit must hold (409). The scoped queries are `... where id = ? and teacher_id = ?`, so a foreign row is never read; a failure rolls the whole transaction back, so a refused copy writes nothing.

Order matters only for the checks the spec fixes: the target course is looked up before the source lesson, because it is a path parameter. To lock in id order the service first reads the source lesson's course id with the caller scope, then locks both courses.

**D5. Copy by SQL.** Set-based `insert ... select` with new ids generated in the statement, kept in step by a temporary mapping from old to new ids, so a lesson of at most 20 parts and 1000 items (50 per part) is copied in a handful of statements:

1. insert the lesson (new id, same title, `insertAtEnd` position, now);
2. insert the parts with `gen_random_uuid()` and `position` kept, returning old and new ids (a CTE or a mapping the repository keeps in memory);
3. insert the items from the old parts with the new part ids, `type` and `payload` unchanged, `version` 1, `position` kept, now;
4. insert the `item_media` rows for each new item from the old item's rows, with the media id passed through the mapping hook.

The unique positions are deferrable, and positions 1..n are copied as they are, so no shifting is needed. `created_at` and `updated_at` come from the injected `Clock`, truncated to milliseconds as in lesson create. The payload is not re-validated: it was valid when stored, and re-validation would make a copy fail after a validator change.

**D6. Media.** The copied items have their own `item_media` rows for the same `media_files` rows. Media cleanup (media-cleanup R1) deletes a file only when no `item_media` and no `answer_media` row refers to it, so the original's deletion cannot remove a file the copy uses, and `media_id ... on delete restrict` protects the file. No file is duplicated, nothing is stored again. The media read endpoints check ownership through `item_media` and the item's teacher; the copy is owned by the same teacher, so reads work for the copy. Item payloads are copied as they are, because the media ids inside stay valid with the identity mapping.

**D7. Scoping at every level.** The copy reads parts, items and `item_media` only through the source lesson id, after the source lesson was found with `teacher_id = caller`; the target is an own course. Tests cover another teacher's target course and source lesson (R2-S1); there is no direct route to a part, item or file by id in this feature, so no other level exists.

**D8. Student data.** Not read, not copied. A new lesson id has no `lesson_access` row (a student must be opened to it by the teacher), no answers and no `answer_media`.

**D9. Share links.** Share links (#370, PR #382, not on main) are rows that point to a lesson or a course, and they are deleted with their lesson (foreign key cascade). The copy creates no share-link rows, so the copy of a shared lesson is not shared. There is nothing on main to test, so no scenario; #370 or #373 may add one.

**D10. How #373 reuses it.** #373 calls `LessonCopier.copy` with the owner of the shared lesson as source teacher (authorised through the link), the caller's course as target, and a mapping that copies media files to the caller; its own checks (link valid, language pair, limit) stay in its service. The copier knows nothing of links or requests.

## Risks / Trade-offs

- **Concurrency:** two copies into one course serialize on the course lock; a copy racing with a delete of the source lesson either sees the lesson (and copies it, the delete waits for the lesson lock) or gets 404. A copy racing with a delete of a media-bearing item of the source is covered because the source lesson is locked first. A concurrent copy into a course that reaches the limit gives one 201 and one 409.
- **Size:** one lesson has at most 20 parts and 1000 items, so one transaction of a few `insert ... select` statements is small; no batching.
- **No re-validation** of payloads: accepted, see D5.
- **Deactivated or removed teacher:** the user row lock makes a deactivation race end in 401 or a complete copy, never a half copy.

## Migration Plan

None expected: no schema change. If one turns out to be needed, the Flyway version is assigned at merge.

## Flyway migrations

None.

## Open Questions

None.
