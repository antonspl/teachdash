package com.teachdash.answers.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class AnswerVerdictRepository {

	private final JdbcClient jdbc;

	AnswerVerdictRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** Locks the answer row FOR UPDATE and returns its stored item type, or empty when the answer is not under the course and lesson. */
	public Optional<String> lockAnswer(UUID courseId, UUID studentId, UUID lessonId, UUID itemId) {
		return jdbc.sql("""
				select a.item_type
				from answers a
				join items i on i.id = a.item_id
				join parts p on p.id = i.part_id
				join lessons l on l.id = p.lesson_id
				where a.student_id = :studentId and a.item_id = :itemId and a.course_id = :courseId
				  and l.id = :lessonId and l.course_id = :courseId
				for update of a
				""")
				.param("studentId", studentId)
				.param("itemId", itemId)
				.param("courseId", courseId)
				.param("lessonId", lessonId)
				.query(String.class)
				.optional();
	}

	/** One conditional statement: false when the answer was submitted again after the teacher read it. */
	public boolean setVerdict(UUID studentId, UUID itemId, String result, Instant checkedAt, Instant submittedAt) {
		return jdbc.sql("""
				update answers set result = :result, checked_at = :checkedAt
				where student_id = :studentId and item_id = :itemId and submitted_at = :submittedAt
				""")
				.param("result", result)
				.param("checkedAt", Timestamp.from(checkedAt))
				.param("studentId", studentId)
				.param("itemId", itemId)
				.param("submittedAt", Timestamp.from(submittedAt))
				.update() > 0;
	}

	public void clearVerdict(UUID studentId, UUID itemId) {
		jdbc.sql("""
				update answers set result = 'unchecked', checked_at = null
				where student_id = :studentId and item_id = :itemId
				""")
				.param("studentId", studentId)
				.param("itemId", itemId)
				.update();
	}
}
