# Design

## Context

See proposal.md (Clarifications, decisions 1-10). The backend is package-by-feature with JdbcClient repositories and no JPA. `lesson-access` (#123) stores which lesson is open for which student in `lesson_access(course_id, student_id, lesson_id, opened_at)`, with foreign keys to `course_assignments` and to `lessons (id, course_id)`, both `ON DELETE CASCADE`. `SecurityConfig` already requires the STUDENT role on `/api/student/**`. `ItemType.studentView(payload)` exists for all 14 item types and is not called anywhere yet; each implementation throws `IllegalStateException` on corrupt data with no stored value in the message. The teacher read DTOs `LessonResponse`, `PartResponse` and `ItemResponse` expose `payload`, positions, versions and timestamps, so they are not reused. `ItemRepository.findByPart` orders by position; parts and items have unique positions per parent. `SessionRevocationFilter` returns 401 for inactive accounts. Student removal and teacher deactivation keep the student account and delete the assignments, which cascade to `lesson_access`.

## Goals / Non-Goals

**Goals:** a student reads an open lesson as projections; everything not open is an identical 404; the read is consistent.

**Non-Goals:** student media reads (#229), listing lessons for a student and course languages (#124), answers (#126), any UI.

## Decisions

**D1. Package.** New `com.teachdash.studentcontent` (`api` with `StudentLessonController`, `api/dto` with `StudentLessonResponse`, `StudentPartResponse` and `StudentItemResponse` records; `domain` with `StudentLessonService`; `persistence` with `StudentContentRepository`), as constitution section 3 asks. The controller returns the API records, not domain records. The path parameters `courseId` and `lessonId` are typed `UUID`, so a malformed id reaches the existing 404 handler, as in the other controllers. Cross-package classes are public. The controller sits under `/api/student/**`, so the existing guard gives 403 for teacher and admin and 401 for no session; there is no security change.

**D2. Student id.** The student id comes only from the session principal, as the other `/api/student` and `/api/teacher` controllers take theirs. The path has no student id.

**D3. Access check and the section 8 exception.** One query over `lesson_access a join lessons l on l.id = a.lesson_id and l.course_id = a.course_id` filtered by `a.course_id = :courseId and a.student_id = :studentId and a.lesson_id = :lessonId`, returning the lesson id and title. No row gives 404. The foreign keys already guarantee that the student is assigned to the course and that the lesson belongs to it, and the cascades remove the row when the assignment, the student link or the lesson goes, so no other check is needed. All hidden cases (closed, unassigned, other teacher, other course, removed student, deactivated teacher, unknown ids) end in the same 404 from the same query. Constitution section 8 asks for every query on teacher-owned data to be scoped by the current teacher; a student has no teacher scope in the session, so this change makes a deliberate student-side exception: access is decided by the student's own `lesson_access` row, and the parts and items queries are scoped by the lesson id taken from the access row found in the same transaction, never by a bare lesson id from request input. No repository method takes a lesson id straight from the request.

**D4. Loading and consistency.** `StudentLessonService.read(studentId, courseId, lessonId)` is one `@Transactional(readOnly = true, isolation = REPEATABLE_READ)`: the access query, then the parts of the lesson ordered by position, then the items of those parts ordered by position (items for all parts in one query, grouped in Java). The three reads come from one snapshot, so the access decision and the content cannot disagree and a lesson edit or a close during the read cannot mix states: the result is the whole lesson as of the snapshot, or the 404 of a read that started after the close. No locks are taken, since a read must not block the teacher's writes.

**D5. Projection and logs.** For each item the service finds the type through `ItemTypeRegistry.find(code)` and calls `studentView` on the stored payload deserialised to the type's payload class, as `ItemService` does for validation. It catches Jackson exceptions, `IllegalArgumentException` and `IllegalStateException` around the deserialisation and `studentView` and rethrows `new IllegalStateException("Corrupt item <id> of type <code>")` without a cause, so neither the 500 body nor the log (constitution section 5) holds a stored value. A missing type is handled the same way. Nothing else is caught: the whole request ends as a 500 `INTERNAL_ERROR` through the existing handler, and no item is skipped, so a student never sees a lesson with a silently missing item (R3-S5).

**D6. Response and cache header.** Records with exactly the fields of the requirement and nothing that drops a null item `title`; `content` is `Object` serialised as the type's student view. Spring Security's default headers already add `Cache-Control: no-cache, no-store, max-age=0, must-revalidate` to every response that has no `Cache-Control` of its own, and `SecurityConfig` has no `.headers` customisation, so no header code is added. The endpoint MUST NOT set its own `Cache-Control` (`MediaController`'s `private, no-cache` is the counterexample). The scenarios assert that the value contains `no-store` on 200, 404 and 500.

**D7. Size.** No new limits. A lesson has at most 20 parts and a part at most 50 items, so one response has at most 1000 items, each bounded by its type's payload limit; the three queries are bounded by that.

**D8. Languages (section 9).** Content is returned as stored, with no language logic. Scenarios use an `en` lesson and a `ru` (Cyrillic) lesson.

**Migrations:** none. No new dependency.

## Risks / Trade-offs

- [A single corrupt item blocks the whole lesson] -> Intended (R3-S5): visible failure over silent loss; the 500 is logged by the existing handler without stored values.
- [`REPEATABLE_READ` costs a snapshot per read] -> Three small queries in a read-only transaction; accepted for a consistent lesson.
- [A future change to `SecurityConfig` headers drops `no-store`] -> The scenarios assert the header on 200, 404 and 500.

## Open Questions

None.
