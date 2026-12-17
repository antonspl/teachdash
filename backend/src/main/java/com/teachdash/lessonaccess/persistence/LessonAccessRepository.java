package com.teachdash.lessonaccess.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.lessonaccess.domain.LessonAccessItem;
import com.teachdash.lessonaccess.domain.LessonAccessStudent;

@Repository
public class LessonAccessRepository {

	private final JdbcClient jdbc;

	LessonAccessRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public boolean assignedToCourse(UUID courseId, UUID studentId) {
		return jdbc.sql("select 1 from course_assignments where course_id = :courseId and student_id = :studentId")
				.param("courseId", courseId)
				.param("studentId", studentId)
				.query(Integer.class)
				.optional()
				.isPresent();
	}

	public boolean lessonInCourse(UUID courseId, UUID lessonId) {
		return jdbc.sql("select 1 from lessons where id = :lessonId and course_id = :courseId")
				.param("lessonId", lessonId)
				.param("courseId", courseId)
				.query(Integer.class)
				.optional()
				.isPresent();
	}

	public void insertIfAbsent(UUID courseId, UUID studentId, UUID lessonId, Instant openedAt) {
		jdbc.sql("""
				insert into lesson_access (course_id, student_id, lesson_id, opened_at)
				values (:courseId, :studentId, :lessonId, :openedAt)
				on conflict do nothing
				""")
				.param("courseId", courseId)
				.param("studentId", studentId)
				.param("lessonId", lessonId)
				.param("openedAt", Timestamp.from(openedAt))
				.update();
	}

	public void delete(UUID courseId, UUID studentId, UUID lessonId) {
		jdbc.sql("""
				delete from lesson_access
				where course_id = :courseId and student_id = :studentId and lesson_id = :lessonId
				""")
				.param("courseId", courseId)
				.param("studentId", studentId)
				.param("lessonId", lessonId)
				.update();
	}

	// STUB: temporary, empty until pass 2 (bulk-lesson-access)
	public void insertAllLessonsIfAbsent(UUID courseId, UUID studentId, Instant openedAt) {
	}

	// STUB: temporary, empty until pass 2 (bulk-lesson-access)
	public void deleteAllLessons(UUID courseId, UUID studentId) {
	}

	// STUB: temporary, empty until pass 2 (bulk-lesson-access)
	public void insertForAllStudentsIfAbsent(UUID courseId, UUID lessonId, Instant openedAt) {
	}

	// STUB: temporary, empty until pass 2 (bulk-lesson-access)
	public void deleteForAllStudents(UUID courseId, UUID lessonId) {
	}

	public List<LessonAccessItem> findLessonsWithAccess(UUID courseId, UUID studentId) {
		return jdbc.sql("""
				select l.id, l.title, l.position, a.opened_at
				from lessons l
				left join lesson_access a
				  on a.course_id = l.course_id and a.student_id = :studentId and a.lesson_id = l.id
				where l.course_id = :courseId
				order by l.position
				""")
				.param("courseId", courseId)
				.param("studentId", studentId)
				.query((rs, rowNum) -> {
					Timestamp openedAt = rs.getTimestamp("opened_at");
					return new LessonAccessItem(
							rs.getObject("id", UUID.class),
							rs.getString("title"),
							rs.getInt("position"),
							openedAt == null ? null : openedAt.toInstant());
				})
				.list();
	}

	public List<LessonAccessStudent> findStudentsWithAccess(UUID courseId, UUID lessonId) {
		return jdbc.sql("""
				select u.id, u.name, a.opened_at
				from course_assignments ca
				join users u on u.id = ca.student_id
				left join lesson_access a
				  on a.course_id = ca.course_id and a.student_id = ca.student_id and a.lesson_id = :lessonId
				where ca.course_id = :courseId
				order by u.name collate "und-x-icu", u.id
				""")
				.param("courseId", courseId)
				.param("lessonId", lessonId)
				.query((rs, rowNum) -> {
					Timestamp openedAt = rs.getTimestamp("opened_at");
					return new LessonAccessStudent(
							rs.getObject("id", UUID.class),
							rs.getString("name"),
							openedAt == null ? null : openedAt.toInstant());
				})
				.list();
	}
}
