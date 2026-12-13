package com.teachdash.answers.persistence;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class AnswerReadRepository {

	/** A row of the lesson tree; the answer columns are null when the item has no answer of the student. */
	public record AnswerRow(
			UUID itemId,
			String itemType,
			String result,
			String answer,
			Instant submittedAt,
			boolean itemChanged,
			String snapshot) {
	}

	public record CourseLanguages(
			String instructionLanguage,
			String targetLanguage) {
	}

	private static final String SELECT = """
			select an.item_id, an.item_type, an.result, an.answer::text as answer, an.submitted_at,
			       coalesce(i.version <> an.item_version, false) as item_changed,
			       an.item_snapshot::text as snapshot
			""";

	private static final String TREE = """
			left join parts p on p.lesson_id = l.id
			left join items i on i.part_id = p.id
			left join answers an on an.item_id = i.id and an.student_id = :studentId and an.course_id = :courseId
			""";

	private static final String ORDER = "order by p.position, i.position";

	private final JdbcClient jdbc;

	AnswerReadRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** Rows of an open lesson of the student. No rows: the lesson is not open to the student. */
	public List<AnswerRow> findForStudent(UUID studentId, UUID courseId, UUID lessonId) {
		return jdbc.sql(SELECT + """
				from lesson_access a
				join lessons l on l.id = a.lesson_id and l.course_id = a.course_id
				""" + TREE + """
				where a.course_id = :courseId and a.student_id = :studentId and a.lesson_id = :lessonId
				""" + ORDER)
				.param("studentId", studentId)
				.param("courseId", courseId)
				.param("lessonId", lessonId)
				.query(AnswerReadRepository::map)
				.list();
	}

	/** Rows of a lesson of the teacher's course for a student assigned to it, open or closed. */
	public List<AnswerRow> findForTeacher(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId) {
		return jdbc.sql(SELECT + """
				from courses c
				join course_assignments ca on ca.course_id = c.id and ca.student_id = :studentId
				join lessons l on l.course_id = c.id
				""" + TREE + """
				where c.id = :courseId and c.teacher_id = :teacherId and l.id = :lessonId
				""" + ORDER)
				.param("teacherId", teacherId)
				.param("studentId", studentId)
				.param("courseId", courseId)
				.param("lessonId", lessonId)
				.query(AnswerReadRepository::map)
				.list();
	}

	public CourseLanguages findCourseLanguages(UUID courseId) {
		return jdbc.sql("select instruction_language, target_language from courses where id = :courseId")
				.param("courseId", courseId)
				.query((rs, rowNum) -> new CourseLanguages(
						rs.getString("instruction_language"),
						rs.getString("target_language")))
				.single();
	}

	private static AnswerRow map(ResultSet rs, int rowNum) throws SQLException {
		Timestamp submittedAt = rs.getTimestamp("submitted_at");
		return new AnswerRow(
				rs.getObject("item_id", UUID.class),
				rs.getString("item_type"),
				rs.getString("result"),
				rs.getString("answer"),
				submittedAt == null ? null : submittedAt.toInstant(),
				rs.getBoolean("item_changed"),
				rs.getString("snapshot"));
	}
}
