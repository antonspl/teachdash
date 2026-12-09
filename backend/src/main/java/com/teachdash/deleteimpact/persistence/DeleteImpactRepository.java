package com.teachdash.deleteimpact.persistence;

import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class DeleteImpactRepository {

	private static final String COUNT = "(select count(*) from lesson_access la where la.lesson_id = l.id and la.course_id = l.course_id)";

	private final JdbcClient jdbc;

	DeleteImpactRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public Optional<Integer> countForCourse(UUID teacherId, UUID courseId) {
		return jdbc.sql("""
				select (select count(distinct la.student_id) from lesson_access la where la.course_id = c.id)
				from courses c
				where c.id = :courseId and c.teacher_id = :teacherId
				""")
				.param("teacherId", teacherId)
				.param("courseId", courseId)
				.query(Integer.class)
				.optional();
	}

	public Optional<Integer> countForLesson(UUID teacherId, UUID courseId, UUID lessonId) {
		return jdbc.sql("""
				select %s
				from lessons l
				join courses c on c.id = l.course_id
				where c.teacher_id = :teacherId and l.course_id = :courseId and l.id = :lessonId
				""".formatted(COUNT))
				.param("teacherId", teacherId)
				.param("courseId", courseId)
				.param("lessonId", lessonId)
				.query(Integer.class)
				.optional();
	}

	public Optional<Integer> countForPart(UUID teacherId, UUID courseId, UUID lessonId, UUID partId) {
		return jdbc.sql("""
				select %s
				from lessons l
				join courses c on c.id = l.course_id
				join parts p on p.lesson_id = l.id
				where c.teacher_id = :teacherId and l.course_id = :courseId and l.id = :lessonId
				  and p.id = :partId
				""".formatted(COUNT))
				.param("teacherId", teacherId)
				.param("courseId", courseId)
				.param("lessonId", lessonId)
				.param("partId", partId)
				.query(Integer.class)
				.optional();
	}

	public Optional<Integer> countForItem(UUID teacherId, UUID courseId, UUID lessonId, UUID partId, UUID itemId) {
		return jdbc.sql("""
				select %s
				from lessons l
				join courses c on c.id = l.course_id
				join parts p on p.lesson_id = l.id
				join items i on i.part_id = p.id
				where c.teacher_id = :teacherId and l.course_id = :courseId and l.id = :lessonId
				  and p.id = :partId and i.id = :itemId
				""".formatted(COUNT))
				.param("teacherId", teacherId)
				.param("courseId", courseId)
				.param("lessonId", lessonId)
				.param("partId", partId)
				.param("itemId", itemId)
				.query(Integer.class)
				.optional();
	}
}
