# Design

See `proposal.md` for the reasons and the decisions (Clarifications 1 to 5).

## Context

`LessonController.list` maps `Lesson` records from `LessonService.list` to `LessonResponse` (id, title, position, createdAt, updatedAt). `LessonRepository.findByCourse` runs one JdbcClient query on `lessons` scoped by `course_id` and `teacher_id`. `parts.lesson_id` and `items.part_id` are `on delete cascade` foreign keys; there is no soft delete.

## Goals / Non-Goals

- Goal: the list returns `partCount` and `itemCount` for every lesson from one query.
- Non-goal: counts on the create, copy, rename and move responses; a frontend change (#657 does that); any change to access rules.

## Decisions

1. A new list-only record `LessonListItemResponse` (in `lessons/api/dto/`) with the five fields of `LessonResponse` plus `partCount` and `itemCount`, one field per line. `LessonResponse` stays as it is for create, copy, rename and move. Alternative: add the counts to `LessonResponse`: rejected, it changes four other contracts and those endpoints would have to compute counts they do not need.
2. A new `LessonRepository` method (for example `findByCourseWithCounts`) selects the lesson columns plus two correlated count subqueries per lesson row: `(select count(*) from parts p where p.lesson_id = l.id)` and `(select count(*) from items i join parts p on p.id = i.part_id where p.lesson_id = l.id)`. The query keeps `where course_id = :courseId and teacher_id = :teacherId order by position`. Alternative: a `LEFT JOIN` of parts and items with `count(distinct)`: rejected, it needs `group by` over all lesson columns and is easier to get wrong (a lesson with parts and no items, double-counted parts). Alternative: a second query grouped by lesson id and a merge in Java: rejected, the subqueries are shorter.
3. The repository returns a read model that holds the lesson and the two counts (a record in `lessons/domain/`, for example `LessonWithCounts`), and a new `LessonService.listWithCounts` returns it; `LessonController.list` maps it to the new DTO. `Lesson`, `LessonService.list` and `LessonRepository.findByCourse` stay unchanged, so the other callers (`LessonCopier`, `ShareCopyService`, `AdminContentService.lessons` and `AdminContentService.lesson`) are not touched and the admin content endpoints keep their responses; only the teacher list endpoint uses the counted methods.
4. Access: the lessons are already scoped by `teacher_id` and the course check in `LessonService.list` stays first, so another teacher's course is 404 before the query. The counts follow `p.lesson_id = l.id`, and a lesson's parts and items belong to the lesson's own teacher (the `items` foreign key `(part_id, teacher_id)` to `parts (id, teacher_id)`), so another teacher's rows cannot hang under the lesson; the per-lesson counts are proven by R2-S9.

## Indexes and migrations

No Flyway migration. `parts` has `unique (lesson_id, position)` (V16), which an index lookup on `lesson_id` uses, and `items` has `unique (part_id, position)` (V17), which an index lookup on `part_id` uses. A full course is at most 100 lessons, so the query does at most about 200 index lookups.

## Risks / Trade-offs

- [Counts go stale against a concurrent edit] -> the list is a read-only snapshot in one statement; the client reloads on its own events, as for the other fields.
- [An unused field on the plain `Lesson`] -> avoided by the separate read model (decision 3).

## Tests

One backend test class `ListLessonsTest` additions per scenario R2-S8 to R2-S10 and the changed R2-S2 (RestAssured, Testcontainers), seeding parts and items directly in GIVEN. Another teacher's access is covered by R2-S5 and R2-S9. No test only proves a migration ran.
