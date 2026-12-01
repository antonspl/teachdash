# Design

## Context

See proposal.md (Clarifications, decisions 1-10). The backend is package-by-feature with JdbcClient repositories and no JPA. `lesson-access` (#123) stores which lesson is open for which student in `lesson_access(course_id, student_id, lesson_id, opened_at)`, with foreign keys to `course_assignments` and to `lessons (id, course_id)`, both `ON DELETE CASCADE`. `SecurityConfig` already requires the STUDENT role on `/api/student/**`. `ItemType.studentView(payload)` exists for all 14 item types and is not called anywhere yet; each implementation throws `IllegalStateException` on corrupt data with no stored value in the message. The teacher read DTOs `LessonResponse`, `PartResponse` and `ItemResponse` expose `payload`, positions, versions and timestamps, so they are not reused. `ItemRepository.findByPart` orders by position; parts and items have unique positions per parent. `SessionRevocationFilter` returns 401 for inactive accounts. Student removal and teacher deactivation keep the student account and delete the assignments, which cascade to `lesson_access`.

## Goals / Non-Goals

**Goals:** a student reads an open lesson as projections; everything not open is an identical 404; the read is consistent.

**Non-Goals:** student media reads (#229), listing lessons for a student and course languages (#124), answers (#126), any UI.

## Decisions

**D1. Package.** New `com.teachdash.studentcontent` (`api` with `StudentLessonController`, `api/dto` with `StudentLessonResponse`, `StudentPartResponse` and `StudentItemResponse` records; `domain` with `StudentLessonService`; `persistence` with `StudentContentRepository`), as constitution section 3 asks. The controller returns the API records, not domain records. The path parameters `courseId` and `lessonId` are typed `UUID`, so a malformed id reaches the existing 404 handler, as in the other controllers. Cross-package classes are public. The controller sits under `/api/student/**`, so the existing guard gives 403 for teacher and admin and 401 for no session; there is no security change.

**D2. Student id.** The student id comes only from the session principal, as the other `/api/student` and `/api/teacher` controllers take theirs. The path has no student id.

**D3. Access check and the section 8 exception.** The read is one SQL statement: `lesson_access a join lessons l on l.id = a.lesson_id and l.course_id = a.course_id`, then `left join parts p on p.lesson_id = l.id` and `left join items i on i.part_id = p.id`, filtered by `a.course_id = :courseId and a.student_id = :studentId and a.lesson_id = :lessonId`. No row gives 404. The foreign keys already guarantee that the student is assigned to the course and that the lesson belongs to it, and the cascades remove the row when the assignment, the student link or the lesson goes, so no other check is needed. All hidden cases (closed, unassigned, other teacher, other course, removed student, deactivated teacher, unknown ids) end in the same 404 from the same statement. Constitution section 8 asks for every query on teacher-owned data to be scoped by the current teacher; a student has no teacher scope in the session, so this change makes a deliberate student-side exception: access is decided by the student's own `lesson_access` row. The access check and the content come from the same statement, so only the ids of the request, always tied to the session's student, reach the database, and there are no separate parts or items queries that could take a lesson id from the request. No repository method takes a lesson id straight from the request.

**D4. Loading and consistency.** `StudentLessonService.read(studentId, courseId, lessonId)` calls one repository statement, with no transaction and no isolation setting:

```sql
select l.id as lesson_id, l.title as lesson_title, p.id as part_id, p.title as part_title,
       i.id as item_id, i.type, i.title as item_title, i.payload::text as payload
from lesson_access a
join lessons l on l.id = a.lesson_id and l.course_id = a.course_id
left join parts p on p.lesson_id = l.id
left join items i on i.part_id = p.id
where a.course_id = :courseId and a.student_id = :studentId and a.lesson_id = :lessonId
order by p.position, i.position
```

No rows gives 404. A null `part_id` means the lesson has no parts; a null `item_id` means a part with no items. Java groups the flat rows into lesson, parts and items. A single statement always sees one snapshot, even under READ COMMITTED, so the access decision and the content cannot disagree and a lesson edit or a close during the read cannot mix states: the result is the whole lesson as of the statement, or the 404 of a read that started after the close. No locks are taken, since a read must not block the teacher's writes.

**D5. Projection and logs.** For each item the service finds the type through `ItemTypeRegistry.find(code)` and calls `studentView` on the stored payload deserialised to the type's payload class, as `ItemService` does for validation. It catches `RuntimeException` around the deserialisation and `studentView` and rethrows `new IllegalStateException("Corrupt item <id> of type <code>")` without a cause, so neither the 500 body nor the log (constitution section 5) holds a stored value. A missing type is handled the same way. Nothing else is caught: the whole request ends as a 500 `INTERNAL_ERROR` through the existing handler, and no item is skipped, so a student never sees a lesson with a silently missing item (R3-S5).

**D6. Response and cache header.** Records with exactly the fields of the requirement and nothing that drops a null item `title`; `content` is `Object` serialised as the type's student view. Spring Security's default headers already add `Cache-Control: no-cache, no-store, max-age=0, must-revalidate` to every response that has no `Cache-Control` of its own, and `SecurityConfig` has no `.headers` customisation, so no header code is added. The endpoint MUST NOT set its own `Cache-Control` (`MediaController`'s `private, no-cache` is the counterexample). The scenarios assert that the value contains `no-store` on 200, 404 and 500.

**D7. Size.** No new limits. A lesson has at most 20 parts and a part at most 50 items, so one response has at most 1000 items, each bounded by its type's payload limit. The lesson columns repeat on every row, so the statement returns at most 1000 rows (20 parts x 50 items); this is accepted.

**D8. Languages (section 9).** Content is returned as stored, with no language logic. Scenarios use an `en` lesson and a `ru` (Cyrillic) lesson.

**Migrations:** none. No new dependency.

## Risks / Trade-offs

- [A single corrupt item blocks the whole lesson] -> Intended (R3-S5): visible failure over silent loss; the 500 is logged by the existing handler without stored values.
- [Lesson and part columns repeat on every row of the flat result] -> At most 1000 rows (20 parts x 50 items); accepted for one statement that gives a consistent lesson without a transaction.
- [A future change to `SecurityConfig` headers drops `no-store`] -> The scenarios assert the header on 200, 404 and 500.

## Open Questions

None.
