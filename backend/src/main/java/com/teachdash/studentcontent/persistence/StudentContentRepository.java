package com.teachdash.studentcontent.persistence;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class StudentContentRepository {

	public record LessonRow(
			UUID lessonId,
			String lessonTitle,
			UUID partId,
			String partTitle,
			UUID itemId,
			String type,
			String itemTitle,
			String payload) {
	}

	public record CourseRow(
			UUID id,
			String title,
			String instructionLanguage,
			String targetLanguage) {
	}

	public record LessonListRow(
			UUID lessonId,
			String lessonTitle,
			boolean open) {
	}

	private static final String LESSON_SELECT = """
			select l.id as lesson_id, l.title as lesson_title,
			       p.id as part_id, p.title as part_title,
			       i.id as item_id, i.type, i.title as item_title, i.payload::text as payload
			from lessons l
			""";

	private static final String LESSON_PARTS = """
			left join parts p on p.lesson_id = l.id
			left join items i on i.part_id = p.id
			""";

	private static final RowMapper<LessonRow> LESSON_ROW = (rs, rowNum) -> new LessonRow(
			rs.getObject("lesson_id", UUID.class),
			rs.getString("lesson_title"),
			rs.getObject("part_id", UUID.class),
			rs.getString("part_title"),
			rs.getObject("item_id", UUID.class),
			rs.getString("type"),
			rs.getString("item_title"),
			rs.getString("payload"));

	private final JdbcClient jdbc;

	StudentContentRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/**
	 * Flat rows of an open lesson, one per item. A lesson without parts gives one row with a null part,
	 * a part without items one row with a null item. No rows: the lesson is not open to the student.
	 */
	public List<LessonRow> findOpenLesson(UUID studentId, UUID courseId, UUID lessonId) {
		return jdbc.sql(LESSON_SELECT + """
				join lesson_access a on a.lesson_id = l.id and l.course_id = a.course_id
				""" + LESSON_PARTS + """
				where a.course_id = :courseId and a.student_id = :studentId and a.lesson_id = :lessonId
				order by p.position, i.position
				""")
				.param("courseId", courseId)
				.param("studentId", studentId)
				.param("lessonId", lessonId)
				.query(LESSON_ROW)
				.list();
	}

	/** The same rows as findOpenLesson for a lesson of the course, whatever its student access, owned by the teacher. */
	public List<LessonRow> findLesson(UUID teacherId, UUID courseId, UUID lessonId) {
		return jdbc.sql(LESSON_SELECT + LESSON_PARTS + """
				where l.teacher_id = :teacherId and l.course_id = :courseId and l.id = :lessonId
				order by p.position, i.position
				""")
				.param("teacherId", teacherId)
				.param("courseId", courseId)
				.param("lessonId", lessonId)
				.query(LESSON_ROW)
				.list();
	}

	/** One row per given item, with the lesson and part it sits in. */
	public List<LessonRow> findItems(Collection<UUID> itemIds) {
		if (itemIds.isEmpty()) {
			return List.of();
		}
		return jdbc.sql(LESSON_SELECT + """
				join parts p on p.lesson_id = l.id
				join items i on i.part_id = p.id
				where i.id in (:itemIds)
				""")
				.param("itemIds", itemIds)
				.query(LESSON_ROW)
				.list();
	}

	public List<CourseRow> findAssignedCourses(UUID studentId) {
		return jdbc.sql("""
				select c.id, c.title, c.instruction_language, c.target_language
				from course_assignments a
				join courses c on c.id = a.course_id
				where a.student_id = :studentId
				order by a.created_at desc, c.id
				""")
				.param("studentId", studentId)
				.query((rs, rowNum) -> new CourseRow(
						rs.getObject("id", UUID.class),
						rs.getString("title"),
						rs.getString("instruction_language"),
						rs.getString("target_language")))
				.list();
	}

	/**
	 * One row per lesson of the assigned course, in position order. No rows: the course is not assigned
	 * to the student. One row with a null lesson id: assigned, but the course has no lessons.
	 */
	public List<LessonListRow> findLessonList(UUID studentId, UUID courseId) {
		return jdbc.sql("""
				select l.id as lesson_id, l.title as lesson_title, la.lesson_id is not null as open
				from course_assignments a
				left join lessons l on l.course_id = a.course_id
				left join lesson_access la on la.course_id = a.course_id and la.student_id = a.student_id
				                          and la.lesson_id = l.id
				where a.course_id = :courseId and a.student_id = :studentId
				order by l.position
				""")
				.param("courseId", courseId)
				.param("studentId", studentId)
				.query((rs, rowNum) -> new LessonListRow(
						rs.getObject("lesson_id", UUID.class),
						rs.getString("lesson_title"),
						rs.getBoolean("open")))
				.list();
	}
}
