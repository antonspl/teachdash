package com.teachdash.studentcontent.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Repository
public class StudentContentRepository {

	public record OpenLesson(
			UUID id,
			String title) {
	}

	public record StoredPart(
			UUID id,
			String title) {
	}

	public record StoredItem(
			UUID id,
			UUID partId,
			String type,
			String title,
			JsonNode payload) {
	}

	private final JdbcClient jdbc;

	private final ObjectMapper mapper;

	StudentContentRepository(JdbcClient jdbc, ObjectMapper mapper) {
		this.jdbc = jdbc;
		this.mapper = mapper;
	}

	public Optional<OpenLesson> findOpenLesson(UUID studentId, UUID courseId, UUID lessonId) {
		return jdbc.sql("""
				select l.id, l.title
				from lesson_access a
				join lessons l on l.id = a.lesson_id and l.course_id = a.course_id
				where a.course_id = :courseId and a.student_id = :studentId and a.lesson_id = :lessonId
				""")
				.param("courseId", courseId)
				.param("studentId", studentId)
				.param("lessonId", lessonId)
				.query((rs, rowNum) -> new OpenLesson(rs.getObject("id", UUID.class), rs.getString("title")))
				.optional();
	}

	public List<StoredPart> findParts(UUID lessonId) {
		return jdbc.sql("select id, title from parts where lesson_id = :lessonId order by position")
				.param("lessonId", lessonId)
				.query((rs, rowNum) -> new StoredPart(rs.getObject("id", UUID.class), rs.getString("title")))
				.list();
	}

	public List<StoredItem> findItems(UUID lessonId) {
		return jdbc.sql("""
				select i.id, i.part_id, i.type, i.title, i.payload::text as payload
				from items i
				join parts p on p.id = i.part_id
				where p.lesson_id = :lessonId
				order by p.position, i.position
				""")
				.param("lessonId", lessonId)
				.query((rs, rowNum) -> new StoredItem(
						rs.getObject("id", UUID.class),
						rs.getObject("part_id", UUID.class),
						rs.getString("type"),
						rs.getString("title"),
						mapper.readTree(rs.getString("payload"))))
				.list();
	}
}
