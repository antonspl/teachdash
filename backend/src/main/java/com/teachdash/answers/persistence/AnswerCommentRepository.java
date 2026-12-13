package com.teachdash.answers.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class AnswerCommentRepository {

	private final JdbcClient jdbc;

	AnswerCommentRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** One conditional statement: false when the answer was submitted again after the teacher read it. */
	public boolean setComment(UUID studentId, UUID itemId, String text, Instant commentedAt, Instant submittedAt) {
		return jdbc.sql("""
				update answers set comment_text = :text, commented_at = :commentedAt
				where student_id = :studentId and item_id = :itemId and submitted_at = :submittedAt
				""")
				.param("text", text)
				.param("commentedAt", Timestamp.from(commentedAt))
				.param("studentId", studentId)
				.param("itemId", itemId)
				.param("submittedAt", Timestamp.from(submittedAt))
				.update() > 0;
	}

	public void clearComment(UUID studentId, UUID itemId) {
		jdbc.sql("""
				update answers set comment_text = null, commented_at = null
				where student_id = :studentId and item_id = :itemId
				""")
				.param("studentId", studentId)
				.param("itemId", itemId)
				.update();
	}
}
