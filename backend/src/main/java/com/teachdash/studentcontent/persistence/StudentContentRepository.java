package com.teachdash.studentcontent.persistence;

import java.util.List;
import java.util.UUID;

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

	private final JdbcClient jdbc;

	StudentContentRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/**
	 * Flat rows of an open lesson, one per item. A lesson without parts gives one row with a null part,
	 * a part without items one row with a null item. No rows: the lesson is not open to the student.
	 */
	public List<LessonRow> findOpenLesson(UUID studentId, UUID courseId, UUID lessonId) {
		return jdbc.sql("""
				select l.id as lesson_id, l.title as lesson_title,
				       p.id as part_id, p.title as part_title,
				       i.id as item_id, i.type, i.title as item_title, i.payload::text as payload
				from lesson_access a
				join lessons l on l.id = a.lesson_id and l.course_id = a.course_id
				left join parts p on p.lesson_id = l.id
				left join items i on i.part_id = p.id
				where a.course_id = :courseId and a.student_id = :studentId and a.lesson_id = :lessonId
				order by p.position, i.position
				""")
				.param("courseId", courseId)
				.param("studentId", studentId)
				.param("lessonId", lessonId)
				.query((rs, rowNum) -> new LessonRow(
						rs.getObject("lesson_id", UUID.class),
						rs.getString("lesson_title"),
						rs.getObject("part_id", UUID.class),
						rs.getString("part_title"),
						rs.getObject("item_id", UUID.class),
						rs.getString("type"),
						rs.getString("item_title"),
						rs.getString("payload")))
				.list();
	}

	// STUB (pass 1): pass 2 adds the statement.
	public List<CourseRow> findAssignedCourses(UUID studentId) {
		throw new UnsupportedOperationException("STUB");
	}

	// STUB (pass 1): pass 2 adds the statement.
	public List<LessonListRow> findLessonList(UUID studentId, UUID courseId) {
		throw new UnsupportedOperationException("STUB");
	}
}
