# Design

## Context

See proposal.md (Clarifications, decisions 1-10). The backend is package-by-feature with JdbcClient repositories and no JPA. `lesson-access` (#123) stores which lesson is open for which student in `lesson_access(course_id, student_id, lesson_id, opened_at)`, with foreign keys to `course_assignments` and to `lessons (id, course_id)`, both `ON DELETE CASCADE`. `SecurityConfig` already requires the STUDENT role on `/api/student/**`. `ItemType.studentView(payload)` exists for all 14 item types and is not called anywhere yet; each implementation throws `IllegalStateException` on corrupt data with no stored value in the message. The teacher read DTOs `LessonResponse`, `PartResponse` and `ItemResponse` expose `payload`, positions, versions and timestamps, so they are not reused. `ItemRepository.findByPart` orders by position; parts and items have unique positions per parent. `SessionRevocationFilter` returns 401 for inactive accounts. Student removal and teacher deactivation keep the student account and delete the assignments, which cascade to `lesson_access`.

## Goals / Non-Goals

**Goals:** a student reads an open lesson as projections; everything not open is an identical 404; the read is consistent.

**Non-Goals:** student media reads (#229), listing lessons for a student and course languages (#124), answers (#126), any UI.

## Decisions

**D1. Package.** New `com.teachdash.studentcontent` (`api` with `StudentLessonController`, `api/dto` with `StudentLessonResponse`, `StudentPartResponse` and `StudentItemResponse` records; `domain` with `StudentLessonService`; `persistence` with `StudentContentRepository`), as constitution section 3 asks. The controller returns the API records, not domain records. Cross-package classes are public. The controller sits under `/api/student/**`, so the existing guard gives 403 for teacher and admin and 401 for no session; there is no security change.

**D2. Student id.** The student id comes only from the session principal, as the other `/api/student` and `/api/teacher` controllers take theirs. The path has no student id.

**D3. Access check.** One query over `lesson_access a join lessons l on l.id = a.lesson_id and l.course_id = a.course_id` filtered by `a.course_id = :courseId and a.student_id = :studentId and a.lesson_id = :lessonId`, returning the lesson id and title. No row gives 404. The foreign keys already guarantee that the student is assigned to the course and that the lesson belongs to it, and the cascades remove the row when the assignment, the student link or the lesson goes, so no other check is needed. Hidden cases (closed, unassigned, other teacher, other course, removed student, deactivated teacher, unknown and malformed ids) all end in the same 404 from the same query; a malformed UUID path variable is mapped to the same 404 as the other endpoints do. The query does not read teacher ids, so it carries no teacher data to leak.

**D4. Loading and consistency.** `StudentLessonService.read(studentId, courseId, lessonId)` is one `@Transactional(readOnly = true)`: the access query, then the parts of the lesson ordered by position, then the items of those parts ordered by position (one query per level, items for all parts in one query, grouped in Java). A close during the read cannot mix states: the check and the content are read in one transaction, so the result is either the whole lesson or the 404 of a later request. No locks are taken, since a read must not block the teacher's writes. The queries use the lesson id from the access row, not any teacher id.

**D5. Projection.** For each item the service finds the type through `ItemTypeRegistry.find(code)` and calls `studentView` on the stored payload deserialised to the type's payload class, as `ItemService` does for validation. `content` is the returned object. A missing type, a payload that does not deserialise or a thrown `IllegalStateException` is not caught: the whole request ends as a 500 `INTERNAL_ERROR` through the existing exception handler, and nothing is skipped, so a student never sees a lesson with a silently missing item. The handler and the item types put no stored value in the message, and the body is the standard error body, so the body holds no stored value (R3-S5).

**D6. Response.** Records with exactly the fields of the requirement and no `@JsonInclude` that would drop a null item `title`; `content` is `Object` serialised as the type's student view. `Cache-Control: no-store` is set on the response of this endpoint, both 200 and 404 (a `ResponseEntity` header and the same header on the `ApiException` path, or a filter limited to this path; the implementation chooses the smaller one and the tests of R3-S1 and R4-S1/S2 assert it).

**D7. Size.** No new limits. A lesson has at most 20 parts and a part at most 50 items, so one response has at most 1000 items, each bounded by its type's payload limit; the three queries are bounded by that.

**D8. Languages (section 9).** Content is returned as stored, with no language logic. Scenarios use an `en` lesson and a `ru` (Cyrillic) lesson.

**Migrations:** none. No new dependency.

## Risks / Trade-offs

- [Another read of a lesson edited while a student reads] A teacher's edit between the part query and the item query could mix versions of the content. → Accepted: the transaction only keeps the access decision and the content one read; the issue's consistency rule is about close during read. If a stricter snapshot is wanted, `REPEATABLE READ` for this one method is a small change.
- [A single corrupt item blocks the whole lesson] → Intended (R3-S5): visible failure over silent loss; the 500 is logged by the existing handler.
- [`no-store` on every response of the endpoint] → Costs no caching of lessons; accepted for correctness of closing.

## Open Questions

None.
