# Design

## Context

See proposal.md (Clarifications, decisions 1-9). The backend is package-by-feature with JdbcClient repositories and no JPA. `course_assignments(course_id, student_id, teacher_id, created_at)` has the primary key (course_id, student_id) and an index on (teacher_id, student_id) (V18). `lesson_access(course_id, student_id, lesson_id, opened_at)` has foreign keys to `course_assignments` and to `lessons (id, course_id)`, both `ON DELETE CASCADE` (V21). `teacher_students` has a unique index on `student_id` (V4): a student has one teacher. `SecurityConfig` already requires STUDENT on `/api/student/**`. Student removal and teacher deactivation keep the student account and delete the assignments. `LessonAccessRepository.findLessonsWithAccess` is the teacher-side analogue of the lesson list.

## Goals / Non-Goals

**Goals:** a student lists their assigned courses and the lessons of an assigned course; anything not assigned is an identical 404; each read is consistent.

**Non-Goals:** lesson content (R3, R4), answers (#126), any UI (#134).

## Decisions

**D1. Package.** The existing `com.teachdash.studentcontent`: `StudentCourseController` (`api`), records `StudentCourseResponse` and `StudentLessonListItemResponse` (`api/dto`), `StudentCourseService` (`domain`), and two new methods in `StudentContentRepository` (`persistence`). Path parameters are typed `UUID`, so a malformed id reaches the existing 404 handler. The guard on `/api/student/**` gives 403 for teacher and admin and 401 for no session; no security change.

**D2. Student id.** Only from the session principal; the paths have no student id.

**D3. Access check and the section 8 exception.** Constitution section 8 asks for every query on teacher-owned data to be scoped by the current teacher. A student has no teacher scope in the session, so this change makes the same deliberate student-side exception as `student-lesson-view` D3: the student's own `course_assignments` row decides, and the foreign keys tie the row to one teacher's course. No repository method takes a course id from the request without the student id next to it.

**D4. Course list.** One statement: `select c.id, c.title, c.instruction_language, c.target_language from course_assignments a join courses c on c.id = a.course_id where a.student_id = :studentId order by a.created_at desc, c.id`. No rows gives `[]`. The assignment row keeps the original time when assigning again, so the order is stable. No limit is added: a teacher has at most 20 courses and a student has one teacher, so at most 20 items.

**D5. Lesson list, one statement.** `select l.id, l.title, a.course_id as assigned, la.lesson_id as opened_lesson from course_assignments a left join lessons l on l.course_id = a.course_id left join lesson_access la on la.course_id = a.course_id and la.student_id = a.student_id and la.lesson_id = l.id where a.course_id = :courseId and a.student_id = :studentId order by l.position`. No row means the student is not assigned: 404. One row with a null `l.id` means an assigned course without lessons: `[]`. Otherwise `open` is true when `la.lesson_id` is not null. The access decision and the list come from one statement, so they share one snapshot, even under READ COMMITTED, and no transaction or isolation setting is needed. No locks, so a read never blocks the teacher's writes. All hidden cases (unassigned, other teacher's course, unknown id, removed student, deactivated teacher) end in the same 404 from the same statement. Only `id`, `title` and the mark are selected, never parts or items, so the content of a closed lesson cannot leak from this endpoint. Size: at most the lessons of one course, each row small.

**D6. Index on `course_assignments`.** The lesson list uses the primary key. The course list filters by `student_id` alone, and no index starts with `student_id`. At the present size this is harmless; at about 1000 teachers the table could hold many thousands of rows and the statement would scan it. The existing index (teacher_id, student_id) could be used by first reading the student's single teacher from `teacher_students` (unique on `student_id`), but that adds a join and a rule to the statement. This is an open choice, see Open Questions; this change contains no migration until the engineer decides.

**D7. Response and cache header.** Records with exactly the fields of the requirements; `targetLanguage` is always serialised, null when absent (no `@JsonInclude(NON_NULL)`). `Cache-Control: no-store` comes from Spring Security's default headers, which add it to every response without its own `Cache-Control`; the endpoints MUST NOT set one. The scenarios assert the value contains `no-store` on 200 and 404.

**D8. Languages (section 9).** Language codes and titles are returned as stored, with no language logic. Scenarios use `en` and `ru` (Cyrillic) courses and lessons.

**Migrations:** none (see D6). No new dependency.

## Risks / Trade-offs

- [The course list scans `course_assignments` by `student_id`] -> See D6 and Open Questions.
- [A future change to `SecurityConfig` headers drops `no-store`] -> The scenarios assert the header on 200 and 404.
- [Closed lesson titles are visible to the student] -> Intended (proposal decision 5); the list carries no content.

## Open Questions

1. Index for the course list (D6): (a) leave as is, filtering by `student_id` alone, no migration; (b) add a migration with an index on `course_assignments (student_id, created_at desc)`; (c) join `teacher_students` (unique on `student_id`) to use the existing (teacher_id, student_id) index. The brief for this change allows no migration, so the artifacts assume (a); the engineer decides.
