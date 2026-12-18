package com.teachdash.lessons.persistence;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.lessons.domain.Lesson;
import com.teachdash.lessons.domain.LessonWithCounts;

@Repository
public class LessonRepository {

	private final JdbcClient jdbc;

	LessonRepository(JdbcClient jdbc) {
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

	public boolean courseExists(UUID courseId, UUID teacherId) {
		return jdbc.sql("select id from courses where id = :courseId and teacher_id = :teacherId")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query(UUID.class)
				.optional()
				.isPresent();
	}

	public int countInCourse(UUID courseId) {
		return jdbc.sql("select count(*) from lessons where course_id = :courseId")
				.param("courseId", courseId)
				.query(Integer.class)
				.single();
	}

	public int insertAtEnd(UUID id, UUID teacherId, UUID courseId, String title, Instant now) {
		return jdbc.sql("""
				insert into lessons (id, teacher_id, title, created_at, updated_at, course_id, position)
				select :id, :teacherId, :title, :createdAt, :updatedAt, :courseId, coalesce(max(position), 0) + 1
				from lessons
				where course_id = :courseId
				returning position
				""")
				.param("id", id)
				.param("teacherId", teacherId)
				.param("title", title)
				.param("createdAt", Timestamp.from(now))
				.param("updatedAt", Timestamp.from(now))
				.param("courseId", courseId)
				.query(Integer.class)
				.single();
	}

	public void insertAtPosition(UUID id, UUID teacherId, UUID courseId, String title, int position, Instant now) {
		jdbc.sql("""
				insert into lessons (id, teacher_id, title, created_at, updated_at, course_id, position)
				values (:id, :teacherId, :title, :createdAt, :updatedAt, :courseId, :position)
				""")
				.param("id", id)
				.param("teacherId", teacherId)
				.param("title", title)
				.param("createdAt", Timestamp.from(now))
				.param("updatedAt", Timestamp.from(now))
				.param("courseId", courseId)
				.param("position", position)
				.update();
	}

	public List<Lesson> findByCourse(UUID courseId, UUID teacherId) {
		return jdbc.sql("""
				select id, teacher_id, title, position, created_at, updated_at
				from lessons
				where course_id = :courseId and teacher_id = :teacherId
				order by position
				""")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query(LessonRepository::mapLesson)
				.list();
	}

	public List<LessonWithCounts> findByCourseWithCounts(UUID courseId, UUID teacherId) {
		return jdbc.sql("""
				select l.id, l.teacher_id, l.title, l.position, l.created_at, l.updated_at,
				       (select count(*) from parts p where p.lesson_id = l.id) as part_count,
				       (select count(*) from items i join parts p on p.id = i.part_id
				        where p.lesson_id = l.id) as item_count
				from lessons l
				where l.course_id = :courseId and l.teacher_id = :teacherId
				order by l.position
				""")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query((rs, rowNum) -> new LessonWithCounts(
						mapLesson(rs, rowNum),
						rs.getInt("part_count"),
						rs.getInt("item_count")))
				.list();
	}

	public Optional<Lesson> findByIdInCourse(UUID lessonId, UUID courseId, UUID teacherId) {
		return jdbc.sql("""
				select id, teacher_id, title, position, created_at, updated_at
				from lessons
				where id = :lessonId and course_id = :courseId and teacher_id = :teacherId
				""")
				.param("lessonId", lessonId)
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query(LessonRepository::mapLesson)
				.optional();
	}

	public int updateTitle(UUID lessonId, UUID courseId, UUID teacherId, String title, Instant now) {
		return jdbc.sql("""
				update lessons set title = :title, updated_at = :now
				where id = :lessonId and course_id = :courseId and teacher_id = :teacherId
				""")
				.param("title", title)
				.param("now", Timestamp.from(now))
				.param("lessonId", lessonId)
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.update();
	}

	public int shiftRange(UUID courseId, int from, int to, int delta) {
		return jdbc.sql("""
				update lessons set position = position + :delta
				where course_id = :courseId and position >= :from and position <= :to
				""")
				.param("delta", delta)
				.param("courseId", courseId)
				.param("from", from)
				.param("to", to)
				.update();
	}

	public int setPosition(UUID lessonId, UUID courseId, UUID teacherId, int position, Instant now) {
		return jdbc.sql("""
				update lessons set position = :position, updated_at = :now
				where id = :lessonId and course_id = :courseId and teacher_id = :teacherId
				""")
				.param("position", position)
				.param("now", Timestamp.from(now))
				.param("lessonId", lessonId)
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.update();
	}

	public void deleteAccess(UUID lessonId, UUID courseId) {
		jdbc.sql("delete from lesson_access where lesson_id = :lessonId and course_id = :courseId")
				.param("lessonId", lessonId)
				.param("courseId", courseId)
				.update();
	}

	public Optional<Integer> deleteReturningPosition(UUID lessonId, UUID courseId, UUID teacherId) {
		return jdbc.sql("""
				delete from lessons
				where id = :lessonId and course_id = :courseId and teacher_id = :teacherId
				returning position
				""")
				.param("lessonId", lessonId)
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query(Integer.class)
				.optional();
	}

	public int closeGap(UUID courseId, int deletedPosition) {
		return jdbc
				.sql("update lessons set position = position - 1 where course_id = :courseId and position > :position")
				.param("courseId", courseId)
				.param("position", deletedPosition)
				.update();
	}

	private static Lesson mapLesson(ResultSet rs, int rowNum) throws SQLException {
		return new Lesson(
				rs.getObject("id", UUID.class),
				rs.getObject("teacher_id", UUID.class),
				rs.getString("title"),
				rs.getInt("position"),
				rs.getTimestamp("created_at").toInstant(),
				rs.getTimestamp("updated_at").toInstant());
	}

	public Optional<String> findTitle(UUID lessonId, UUID teacherId) {
		return jdbc.sql("select title from lessons where id = :lessonId and teacher_id = :teacherId")
				.param("lessonId", lessonId)
				.param("teacherId", teacherId)
				.query(String.class)
				.optional();
	}

	public Optional<UUID> findCourseId(UUID lessonId, UUID teacherId) {
		return jdbc.sql("select course_id from lessons where id = :lessonId and teacher_id = :teacherId")
				.param("lessonId", lessonId)
				.param("teacherId", teacherId)
				.query(UUID.class)
				.optional();
	}

	public boolean lockLesson(UUID lessonId, UUID teacherId) {
		return jdbc.sql("select id from lessons where id = :lessonId and teacher_id = :teacherId for update")
				.param("lessonId", lessonId)
				.param("teacherId", teacherId)
				.query(UUID.class)
				.optional()
				.isPresent();
	}

	public Optional<Boolean> sameLanguagePair(UUID targetCourseId, UUID targetTeacherId, UUID sourceCourseId,
			UUID sourceTeacherId) {
		return jdbc.sql("""
				select t.instruction_language = s.instruction_language
				       and t.target_language is not distinct from s.target_language
				from courses t, courses s
				where t.id = :targetCourseId and t.teacher_id = :targetTeacherId
				  and s.id = :sourceCourseId and s.teacher_id = :sourceTeacherId
				""")
				.param("targetCourseId", targetCourseId)
				.param("targetTeacherId", targetTeacherId)
				.param("sourceCourseId", sourceCourseId)
				.param("sourceTeacherId", sourceTeacherId)
				.query(Boolean.class)
				.optional();
	}
}
