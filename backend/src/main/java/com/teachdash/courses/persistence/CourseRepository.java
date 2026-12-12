package com.teachdash.courses.persistence;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.courses.domain.Course;

@Repository
public class CourseRepository {

	private final JdbcClient jdbc;

	CourseRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public int countByTeacher(UUID teacherId) {
		return jdbc.sql("select count(*) from courses where teacher_id = :teacherId")
				.param("teacherId", teacherId)
				.query(Integer.class)
				.single();
	}

	/** Same comparison as the unique index courses_teacher_title_uq. */
	public boolean titleTaken(UUID teacherId, String title) {
		return jdbc.sql("select count(*) from courses where teacher_id = :teacherId and lower(title) = lower(:title)")
				.param("teacherId", teacherId)
				.param("title", title)
				.query(Long.class)
				.single() > 0;
	}

	public boolean lockCourse(UUID courseId, UUID teacherId) {
		return jdbc.sql("select id from courses where id = :courseId and teacher_id = :teacherId for update")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.query(UUID.class)
				.optional()
				.isPresent();
	}

	public void delete(UUID courseId, UUID teacherId) {
		jdbc.sql("delete from courses where id = :courseId and teacher_id = :teacherId")
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.update();
	}

	public void insert(Course course) {
		jdbc.sql("""
				insert into courses (
					id, teacher_id, title, instruction_language, target_language, created_at, updated_at
				)
				values (
					:id, :teacherId, :title, :instructionLanguage, :targetLanguage, :createdAt, :updatedAt
				)
				""")
				.param("id", course.id())
				.param("teacherId", course.teacherId())
				.param("title", course.title())
				.param("instructionLanguage", course.instructionLanguage())
				.param("targetLanguage", course.targetLanguage())
				.param("createdAt", Timestamp.from(course.createdAt()))
				.param("updatedAt", Timestamp.from(course.updatedAt()))
				.update();
	}

	public List<Course> findPageByTeacher(UUID teacherId, String pattern, int size, long offset) {
		return jdbc.sql("""
				select id, teacher_id, title, instruction_language, target_language, created_at, updated_at
				from courses
				where teacher_id = :teacherId
					and (:pattern::text is null or translate(lower(title), 'ё', 'е') like translate(lower(:pattern), 'ё', 'е') escape '\\')
				order by created_at desc, id
				limit :size offset :offset
				""")
				.param("teacherId", teacherId)
				.param("pattern", pattern)
				.param("size", size)
				.param("offset", offset)
				.query(CourseRepository::mapCourse)
				.list();
	}

	public long countPageByTeacher(UUID teacherId, String pattern) {
		return jdbc.sql("""
				select count(*)
				from courses
				where teacher_id = :teacherId
					and (:pattern::text is null or translate(lower(title), 'ё', 'е') like translate(lower(:pattern), 'ё', 'е') escape '\\')
				""")
				.param("teacherId", teacherId)
				.param("pattern", pattern)
				.query(Long.class)
				.single();
	}

	public Optional<Course> findByIdAndTeacher(UUID id, UUID teacherId) {
		return jdbc.sql("""
				select id, teacher_id, title, instruction_language, target_language, created_at, updated_at
				from courses
				where id = :id and teacher_id = :teacherId
				""")
				.param("id", id)
				.param("teacherId", teacherId)
				.query(CourseRepository::mapCourse)
				.optional();
	}

	public int updateTitle(UUID id, UUID teacherId, String title, Instant updatedAt) {
		return jdbc.sql("""
				update courses
				set title = :title, updated_at = :updatedAt
				where id = :id and teacher_id = :teacherId
				""")
				.param("title", title)
				.param("updatedAt", Timestamp.from(updatedAt))
				.param("id", id)
				.param("teacherId", teacherId)
				.update();
	}

	public void deleteAssignments(UUID courseId) {
		jdbc.sql("delete from course_assignments where course_id = :courseId")
				.param("courseId", courseId)
				.update();
	}

	private static Course mapCourse(ResultSet rs, int rowNum) throws SQLException {
		return new Course(
				rs.getObject("id", UUID.class),
				rs.getObject("teacher_id", UUID.class),
				rs.getString("title"),
				rs.getString("instruction_language"),
				rs.getString("target_language"),
				rs.getTimestamp("created_at").toInstant(),
				rs.getTimestamp("updated_at").toInstant());
	}
}
