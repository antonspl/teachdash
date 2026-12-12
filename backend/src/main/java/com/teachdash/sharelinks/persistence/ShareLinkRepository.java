package com.teachdash.sharelinks.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.sharelinks.domain.ShareTarget;

@Repository
public class ShareLinkRepository {

	private final JdbcClient jdbc;

	ShareLinkRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public boolean lockCourse(UUID courseId, UUID teacherId) {
		return jdbc.sql("select id from courses where id = :courseId and teacher_id = :teacherId for update")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query(UUID.class)
				.optional()
				.isPresent();
	}

	public boolean ownerActive(UUID teacherId) {
		return jdbc.sql("select id from users where id = :teacherId and active")
				.param("teacherId", teacherId)
				.query(UUID.class)
				.optional()
				.isPresent();
	}

	/** A transaction-scoped lock that lets one copy of the teacher at a time pre-copy file bytes; never waits. */
	public boolean tryLockPreCopy(UUID teacherId) {
		return jdbc.sql("select pg_try_advisory_xact_lock(hashtextextended(:key, 0))")
				.param("key", "share-copy-pre-copy:" + teacherId)
				.query(Boolean.class)
				.single();
	}

	public boolean lessonExists(UUID courseId, UUID lessonId, UUID teacherId) {
		return jdbc.sql("""
				select id from lessons
				where id = :lessonId and course_id = :courseId and teacher_id = :teacherId
				""")
				.param("lessonId", lessonId)
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query(UUID.class)
				.optional()
				.isPresent();
	}

	public boolean courseExists(UUID courseId, UUID teacherId) {
		return jdbc.sql("select id from courses where id = :courseId and teacher_id = :teacherId")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query(UUID.class)
				.optional()
				.isPresent();
	}

	public Optional<Instant> findCourseLinkCreatedAt(UUID courseId, UUID teacherId) {
		return jdbc.sql("select created_at from share_links where course_id = :courseId and teacher_id = :teacherId")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query((rs, i) -> rs.getTimestamp("created_at").toInstant())
				.optional();
	}

	public Optional<Instant> findLessonLinkCreatedAt(UUID lessonId, UUID teacherId) {
		return jdbc.sql("select created_at from share_links where lesson_id = :lessonId and teacher_id = :teacherId")
				.param("lessonId", lessonId)
				.param("teacherId", teacherId)
				.query((rs, i) -> rs.getTimestamp("created_at").toInstant())
				.optional();
	}

	public void upsertCourseLink(UUID teacherId, UUID courseId, String tokenHash, Instant createdAt) {
		jdbc.sql("""
				insert into share_links (id, teacher_id, course_id, token_hash, created_at)
				values (:id, :teacherId, :courseId, :tokenHash, :createdAt)
				on conflict (course_id) where course_id is not null do update
				set token_hash = excluded.token_hash, created_at = excluded.created_at
				""")
				.param("id", UUID.randomUUID())
				.param("teacherId", teacherId)
				.param("courseId", courseId)
				.param("tokenHash", tokenHash)
				.param("createdAt", Timestamp.from(createdAt))
				.update();
	}

	public void upsertLessonLink(UUID teacherId, UUID lessonId, String tokenHash, Instant createdAt) {
		jdbc.sql("""
				insert into share_links (id, teacher_id, lesson_id, token_hash, created_at)
				values (:id, :teacherId, :lessonId, :tokenHash, :createdAt)
				on conflict (lesson_id) where lesson_id is not null do update
				set token_hash = excluded.token_hash, created_at = excluded.created_at
				""")
				.param("id", UUID.randomUUID())
				.param("teacherId", teacherId)
				.param("lessonId", lessonId)
				.param("tokenHash", tokenHash)
				.param("createdAt", Timestamp.from(createdAt))
				.update();
	}

	public void deleteCourseLink(UUID courseId, UUID teacherId) {
		jdbc.sql("delete from share_links where course_id = :courseId and teacher_id = :teacherId")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.update();
	}

	public void deleteLessonLink(UUID lessonId, UUID teacherId) {
		jdbc.sql("delete from share_links where lesson_id = :lessonId and teacher_id = :teacherId")
				.param("lessonId", lessonId)
				.param("teacherId", teacherId)
				.update();
	}

	public void deleteByTeacher(UUID teacherId) {
		jdbc.sql("delete from share_links where teacher_id = :teacherId")
				.param("teacherId", teacherId)
				.update();
	}

	/** Finds the target of a link whose owner is active; a link of an inactive owner is never returned. */
	public Optional<ShareTarget> findActiveTarget(String tokenHash) {
		return jdbc.sql("""
				select s.teacher_id, s.course_id, s.lesson_id, l.course_id as lesson_course_id
				from share_links s
				join users u on u.id = s.teacher_id and u.active
				left join lessons l on l.id = s.lesson_id
				where s.token_hash = :tokenHash
				""")
				.param("tokenHash", tokenHash)
				.query((rs, i) -> {
					UUID teacherId = rs.getObject("teacher_id", UUID.class);
					UUID lessonId = rs.getObject("lesson_id", UUID.class);
					if (lessonId == null) {
						return new ShareTarget(ShareTarget.Kind.COURSE, rs.getObject("course_id", UUID.class), null,
								teacherId);
					}
					return new ShareTarget(ShareTarget.Kind.LESSON, rs.getObject("lesson_course_id", UUID.class),
							lessonId, teacherId);
				})
				.optional();
	}

	public record SharedCourseRow(
			String title,
			String instructionLanguage,
			String targetLanguage) {
	}

	public record SharedLessonRow(
			UUID id,
			String title,
			int position) {
	}

	public Optional<SharedCourseRow> findCourse(UUID courseId, UUID teacherId) {
		return jdbc.sql("""
				select title, instruction_language, target_language from courses
				where id = :courseId and teacher_id = :teacherId
				""")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query((rs, i) -> new SharedCourseRow(
						rs.getString("title"),
						rs.getString("instruction_language"),
						rs.getString("target_language")))
				.optional();
	}

	public List<SharedLessonRow> findLessons(UUID courseId, UUID teacherId) {
		return jdbc.sql("""
				select id, title, position from lessons
				where course_id = :courseId and teacher_id = :teacherId
				order by position
				""")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query((rs, i) -> new SharedLessonRow(
						rs.getObject("id", UUID.class),
						rs.getString("title"),
						rs.getInt("position")))
				.list();
	}

	public Optional<String> findTeacherName(UUID teacherId) {
		return jdbc.sql("select name from users where id = :teacherId")
				.param("teacherId", teacherId)
				.query(String.class)
				.optional();
	}
}
