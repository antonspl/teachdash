package com.teachdash.deleteimpact.support;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import io.restassured.response.Response;

import com.teachdash.lessonaccess.support.LessonAccessApiTest;
import com.teachdash.support.TestClient;

/** Base of the delete-impact tests. Data is created directly in SQL, never through the endpoints under test. */
public abstract class DeleteImpactApiTest extends LessonAccessApiTest {

	protected static final String PASSWORD = "teacher-pass-1";

	protected static String lessonPath(Object courseId, Object lessonId) {
		return "/api/teacher/courses/" + courseId + "/lessons/" + lessonId;
	}

	protected static String partPath(Object courseId, Object lessonId, Object partId) {
		return lessonPath(courseId, lessonId) + "/parts/" + partId;
	}

	protected static String itemPath(Object courseId, Object lessonId, Object partId, Object itemId) {
		return partPath(courseId, lessonId, partId) + "/items/" + itemId;
	}

	protected static Response lessonImpact(TestClient client, Object courseId, Object lessonId) {
		return client.get(lessonPath(courseId, lessonId) + "/delete-impact");
	}

	protected static Response partImpact(TestClient client, Object courseId, Object lessonId, Object partId) {
		return client.get(partPath(courseId, lessonId, partId) + "/delete-impact");
	}

	protected static Response itemImpact(TestClient client, Object courseId, Object lessonId, Object partId,
			Object itemId) {
		return client.get(itemPath(courseId, lessonId, partId, itemId) + "/delete-impact");
	}

	/** 200 with exactly the one property affectedStudents. */
	protected static void assertAffected(Response response, int expected) {
		response.then().statusCode(200).body("affectedStudents", equalTo(expected));
		assertEquals(Set.of("affectedStudents"), response.jsonPath().getMap("$").keySet());
	}

	protected static void assertEquals(Object expected, Object actual) {
		org.junit.jupiter.api.Assertions.assertEquals(expected, actual);
	}

	protected static void assertNotFoundWithoutAffected(Response response) {
		assertNotFound(response);
		response.then().body("$", not(hasKey("affectedStudents")));
	}

	/** Stores an answer directly for an item of a lesson the student is assigned to. */
	protected void createAnswer(UUID student, UUID item) {
		jdbc.sql("""
				insert into answers (student_id, item_id, course_id, item_type, result, answer, item_version,
				                     item_snapshot, submitted_at)
				select :student, i.id, l.course_id, i.type, 'unchecked', cast('{}' as jsonb), i.version,
				       jsonb_build_object('type', i.type, 'title', i.title, 'payload', i.payload), :now
				from items i
				join parts p on p.id = i.part_id
				join lessons l on l.id = p.lesson_id
				where i.id = :item
				""")
				.param("student", student)
				.param("item", item)
				.param("now", Timestamp.from(Instant.now(clock)))
				.update();
	}

	protected UUID noteItem(UUID teacherId, UUID partId, String title, int position) {
		return createItem(teacherId, partId, "test-note", "{\"text\": \"x\"}", position, title);
	}

	/** Creates and assigns the students "Student 1".."Student n" of the teacher to the course. */
	protected List<UUID> assignedStudents(UUID teacherId, UUID courseId, int count, String prefix) {
		List<UUID> ids = new java.util.ArrayList<>();
		for (int i = 1; i <= count; i++) {
			UUID id = teacherStudent(teacherId, prefix + " " + i, prefix.toLowerCase() + i + "@example.com");
			assignCourse(courseId, id);
			ids.add(id);
		}
		return ids;
	}

	/** The stored lesson row as one string: position and updated_at. */
	protected String lessonState(UUID lessonId) {
		return jdbc.sql("select position || '|' || updated_at from lessons where id = :id")
				.param("id", lessonId).query(String.class).single();
	}

	protected String partState(UUID partId) {
		return jdbc.sql("select position || '|' || updated_at from parts where id = :id")
				.param("id", partId).query(String.class).single();
	}

	protected String itemState(UUID itemId) {
		return jdbc.sql("select position || '|' || updated_at || '|' || version from items where id = :id")
				.param("id", itemId).query(String.class).single();
	}
}
