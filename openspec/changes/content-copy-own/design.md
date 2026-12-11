# Design

## Context

See proposal.md (Clarifications 12-19). The backend is package-by-feature with JdbcClient repositories and no JPA; teacher-owned data is scoped by the current teacher (constitution section 8). Lesson create (`LessonService.create`) is the model: lock the user row, lock the course row, check the limit, append with `insertAtEnd`.

## Goals / Non-Goals

**Goals:** copy one own lesson, with parts, items and media references, into an own course of the same language pair; build the copy code so #373 reuses it.

**Non-Goals:** copies between teachers and share links (#373, #370), copying a whole course, a UI, media id rewriting, any migration.

## Decisions

**D1. Endpoint.** `POST /api/teacher/courses/{courseId}/lessons/copy`, body record `CopyLessonRequest(@NotBlank @CanonicalUuid String sourceLessonId)` in `lessons/api/dto`, the way `ImagePayload.mediaId` is declared, 201 with the existing `LessonResponse`. A missing or null id gives `REQUIRED`; a malformed, uppercase or hyphenless id gives `INVALID_FORMAT` (a `UUID` field would give `INVALID_TYPE` for "abc", because Jackson's `InvalidFormatException` maps to `INVALID_TYPE`); a JSON number gives `INVALID_TYPE` (`StrictStringJsonConfig`). The service parses the string to a `UUID`. The mapping sits in `LessonController` next to create.

**D2. Language pair.** A new error code `LANGUAGE_PAIR_MISMATCH` (409), thrown by the service. The compare is null-safe: `instruction_language` equal and `target_language` equal with `IS NOT DISTINCT FROM`; both languages are read in one query of the target and source course (the source course is the course of the source lesson). `api-errors` lists no domain codes centrally, so no delta there.

**D3. `LessonCopier` boundary.** A public class in `lessons/domain`:

```
Lesson copy(UUID sourceLessonId, UUID sourceTeacherId,
            UUID targetCourseId, UUID targetTeacherId)
```

It does not check access: the caller has already authorised the source lesson (here the caller's own lesson, in #373 a lesson reached through a share link) and the target course. It inserts the lesson at the end of the target course (`insertAtEnd`), then its parts, items and `item_media` rows, all owned by `targetTeacherId`, and returns the new `Lesson`. The media files are reused as they are (same teacher); there is no media mapping hook. #373 (different teacher) extends the signature with a media remapping and rewrites the media ids in the payloads; that is #373's task and is not built here (D9 of the clarifications). The tables `parts`, `items` and `item_media` belong to other features (constitution section 3), so each feature's repository owns the insert on its own tables: the parts repository copies a lesson's parts, the items repository copies items and their `item_media` rows, each with its part of the column list of D5; a column added to those tables later must be added in that repository. `LessonCopier` in `lessons` only orchestrates these calls (and the lesson insert) in one transaction. `LessonService.copyOwn` does the checks of R2 (D4) and calls the copier; the `LessonController` only maps HTTP.

**D4. Order of work and locks (one transaction).** The user row is locked first (`findActiveByIdForUpdate`, 401 when deactivated), then the courses involved in a fixed order by id (a single lock when source course and target course are the same), then the source lesson row; this matches the existing order user, course, lesson, part. Under the locks: the target course must belong to the caller (404), the source lesson must belong to the caller (404), the language pair must match (409), the limit must hold (409). The scoped queries are `... where id = ? and teacher_id = ?`, so a foreign row is never read; a failure rolls the whole transaction back, so a refused copy writes nothing.

Order matters only for the checks the spec fixes: the target course is looked up before the source lesson, because it is a path parameter. To lock in id order the service first reads the source lesson's course id with the caller scope, then locks both courses. After the locks the service reads the source lesson again with the caller scope; when it is gone (a delete of the source lesson takes only the course lock and may have run between the read and the lock), the answer is 404 `NOT_FOUND`, not 500 and not an empty copy. The limit is checked after the locks, so parallel copies into a course one below the limit give one 201 and one 409 (R2-S8).

**D5. Copy by SQL.** Set-based `insert ... select` with new ids generated in the statement, new rows paired with the old ones by position (part position, then item position within the part), so a lesson of at most 20 parts and 1000 items (50 per part) is copied in a handful of statements:

1. insert the lesson (new id, same title, `insertAtEnd` position, now);
2. insert the parts: new id, new lesson id, `title` and `position` kept, now (`parts.title` is not null);
3. insert the items from the old parts with the new part ids: new id, `type`, `title` (null stays null, `insert ... select title`), `payload` unchanged, `version` 1, `position` kept, now;
4. insert the `item_media` rows for each new item from the old item's rows, with the same media id.

The copied columns are exactly these: lesson `title`; part `title`, `position`; item `type`, `title`, `payload`, `position`. A column added to these tables later makes the copier fail review, because it is not in the list. Old and new rows are paired by (part position, item position), with no id mapping; the pairing is one-to-one only because of the unique constraints `parts_lesson_position_uq` and `items_part_position_uq`, so dropping either breaks the copy.

The unique positions are deferrable, and positions 1..n are copied as they are, so no shifting is needed. `created_at` and `updated_at` come from the injected `Clock`, truncated to milliseconds as in lesson create. The payload is not re-validated: it was valid when stored, and re-validation would make a copy fail after a validator change.

**D6. Media.** The copied items have their own `item_media` rows for the same `media_files` rows. Media cleanup (media-cleanup R1) deletes a file only when no `item_media` and no `answer_media` row refers to it, so the original's deletion cannot remove a file the copy uses, and `media_id ... on delete restrict` protects the file. No file is duplicated, nothing is stored again. The media read endpoints check ownership through `item_media` and the item's teacher; the copy is owned by the same teacher, so reads work for the copy. Item payloads are copied as they are, because the media ids inside stay valid when the media is reused. The student media read (media-files R3) works for the copy when the copy is open for the student, and R1-S4 proves it.

**D7. Scoping at every level.** The copy reads parts, items and `item_media` only through the source lesson id, after the source lesson was found with `teacher_id = caller`; the target is an own course. Tests cover another teacher's target course and source lesson (R2-S1); there is no direct route to a part, item or file by id in this feature, so no other level exists.

**D8. Student data.** Not read, not copied. A new lesson id has no `lesson_access` row (a student must be opened to it by the teacher), no answers and no `answer_media`.

**D9. Share links.** Share links (#370, PR #382, not on main) are rows that point to a lesson or a course, and they are deleted with their lesson (foreign key cascade). The copy creates no share-link rows, so the copy of a shared lesson is not shared. There is nothing on main to test, so no scenario; #370 or #373 may add one.

**D10. How #373 reuses it.** #373 calls `LessonCopier.copy` with the owner of the shared lesson as source teacher (authorised through the link) and the caller's course as target; it extends the signature with a media remapping that copies media files to the caller and rewrites the payloads; its own checks (link valid, language pair, limit) stay in its service. The copier knows nothing of links or requests.

## Risks / Trade-offs

- **Concurrency:** two copies into one course serialize on the course lock; a copy racing with a delete of the source lesson either sees the lesson (and copies it, the delete waits for the lesson lock) or gets 404 (the re-read after the locks, D4). A copy racing with a delete of a media-bearing item of the source is covered because the source lesson is locked first. A concurrent copy into a course that reaches the limit gives one 201 and one 409 (R2-S8).
- **Size:** one lesson has at most 20 parts and 1000 items, so one transaction of a few `insert ... select` statements is small; no batching.
- **No re-validation** of payloads: accepted, see D5.
- **Deactivated or removed teacher:** the user row lock makes a deactivation race end in 401 or a complete copy, never a half copy.

## Migration Plan

None expected: no schema change. If one turns out to be needed, the Flyway version is assigned at merge.

## Flyway migrations

None.

## Open Questions

None.
