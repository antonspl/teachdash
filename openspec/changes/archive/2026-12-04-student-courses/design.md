# Design

## Context

See proposal.md (Clarifications, decisions 1-10). The backend is package-by-feature with JdbcClient repositories and no JPA. `course_assignments(course_id, student_id, teacher_id, created_at)` has the primary key (course_id, student_id) and an index on (teacher_id, student_id) (V18); no index starts with `student_id`. `lesson_access(course_id, student_id, lesson_id, opened_at)` has foreign keys to `course_assignments` and to `lessons (id, course_id)`, both `ON DELETE CASCADE` (V21). `teacher_students` has a unique index on `student_id` (V4): a student has one teacher. `SecurityConfig` already requires STUDENT on `/api/student/**`. Student removal and teacher deactivation keep the student account and delete the assignments. `LessonAccessRepository.findLessonsWithAccess` is the teacher-side analogue of the lesson list.

## Goals / Non-Goals

**Goals:** a student lists their assigned courses and the lessons of an assigned course; anything not assigned is an identical 404; the course list does not scan the whole assignment table.

**Non-Goals:** lesson content (R3, R4), answers (#126), any UI (#134).

## Decisions

**D1. Package.** The existing `com.teachdash.studentcontent`: `StudentCourseController` (`api`), records `StudentCourseResponse` and `StudentLessonListItemResponse` (`api/dto`), `StudentCourseService` (`domain`), and two new methods in `StudentContentRepository` (`persistence`). Path parameters are typed `UUID`, so a malformed id reaches the existing 404 handler. The guard on `/api/student/**` gives 403 for teacher and admin and 401 for no session; no security change.

**D2. Student id.** Only from the session principal; the paths have no student id.

**D3. Access check and the section 8 exception.** Constitution section 8 asks for every query on teacher-owned data to be scoped by the current teacher. A student has no teacher scope in the session, so this change makes the same deliberate student-side exception as `student-lesson-view` D3: the student's own `course_assignments` row decides, and the foreign keys tie the row to one teacher's course. No repository method takes a course id from the request without the student id next to it.

**D4. Course list.** One statement: `select c.id, c.title, c.instruction_language, c.target_language from course_assignments a join courses c on c.id = a.course_id where a.student_id = :studentId order by a.created_at desc, c.id`. No rows gives `[]`. The assignment row keeps the original time when assigning again, so the order is stable. No limit is added: a teacher has at most 20 courses and a student has one teacher, so at most 20 items.

**D5. Lesson list, one statement.** `select l.id, l.title, a.course_id as assigned, la.lesson_id as opened_lesson from course_assignments a left join lessons l on l.course_id = a.course_id left join lesson_access la on la.course_id = a.course_id and la.student_id = a.student_id and la.lesson_id = l.id where a.course_id = :courseId and a.student_id = :studentId order by l.position`. No row means the student is not assigned: 404. One row with a null `l.id` means an assigned course without lessons: `[]`. Otherwise `open` is true when `la.lesson_id` is not null. The access decision and the list come from one statement, so they share one snapshot, even under READ COMMITTED, and no transaction or isolation setting is needed. No locks, so a read never blocks the teacher's writes. Consistency of one read therefore holds by construction (one statement); it has no scenario of its own. All hidden cases (unassigned, other teacher's course, unknown id, removed student, deactivated teacher) end in the same 404 from the same statement. Only `id`, `title` and the mark are selected, never parts or items, so the content of a closed lesson cannot leak from this endpoint. Size: at most the lessons of one course, each row small.

**D6. Index on `course_assignments`.** The lesson list uses the primary key. The course list filters by `student_id` alone, so this change adds a plain index `course_assignments (student_id)`; no `created_at` in it, a student has at most 20 rows. Rejected: no index (a scan of up to hundreds of thousands of rows on the student's landing read) and a join of `teacher_students` to use the (teacher_id, student_id) index (an extra table and rule in the statement).

**D7. Response and cache header.** Records with exactly the fields of the requirements; `targetLanguage` is always serialised, null when absent (no `@JsonInclude(NON_NULL)`). `Cache-Control: no-store` comes from Spring Security's default headers, which add it to every response without its own `Cache-Control`; the endpoints MUST NOT set one. The scenarios assert the value contains `no-store` on 200 and 404.

**D8. Languages (section 9).** Language codes and titles are returned as stored, with no language logic. Scenarios use `en` and `ru` (Cyrillic) courses and lessons.

**Migrations:** `V25__course_assignments_student_idx.sql` with `create index course_assignments_student_idx on course_assignments (student_id)`, the next free number on `main`; the final number is assigned at merge, renumber after a rebase if needed. It is permanent production code added in pass 1 (not a stub), has no migration test, and is listed in the PR's "Pass 1 production code" block. No new dependency.

## Risks / Trade-offs

- [The course list scans `course_assignments` by `student_id`] -> The index of D6.
- [Another change takes V25 first] -> Renumber the migration after the rebase.
- [A future change to `SecurityConfig` headers drops `no-store`] -> The scenarios assert the header on 200 and 404.
- [Closed lesson titles are visible to the student] -> Intended (proposal decision 5); the list carries no content.

## Open Questions

None.
