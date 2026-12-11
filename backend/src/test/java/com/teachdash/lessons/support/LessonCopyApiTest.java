package com.teachdash.lessons.support;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import com.teachdash.media.support.MediaCleanupTestBase;
import com.teachdash.support.TestClient;

/**
 * Base of the content-copy tests. Courses, lessons, parts, items, media links, assignments, access rows and answers
 * are written directly, so setup never depends on the copy endpoint.
 */
public abstract class LessonCopyApiTest extends MediaCleanupTestBase {

	protected static final String TEACHER_PASSWORD = "teacher-pass-1";

	protected static final String STUDENT_PASSWORD = "student-pass-1";

	protected static final Set<String> LESSON_PROPERTIES = Set.of("id", "title", "position", "createdAt", "updatedAt");

	private static final JsonMapper JSON = JsonMapper.builder().build();

	protected static String lessonsPath(Object courseId) {
		return "/api/teacher/courses/" + courseId + "/lessons";
	}

	protected static String copyPath(Object courseId) {
		return lessonsPath(courseId) + "/copy";
	}

	protected static String lessonPath(Object courseId, Object lessonId) {
		return lessonsPath(courseId) + "/" + lessonId;
	}

	protected static Map<String, Object> copyBody(Object sourceLessonId) {
		return Map.of("sourceLessonId", sourceLessonId.toString());
	}

	/** Calls the copy endpoint; a client built with withoutCsrfHeader() sends no CSRF token. */
	protected static Response copy(TestClient client, Object targetCourseId, Object sourceLessonId) {
		return client.post(copyPath(targetCourseId), copyBody(sourceLessonId));
	}

	/** The id of the copy in a 201 response, a random id otherwise, so later steps of a test run on and fail at THEN. */
	protected static UUID copiedId(Response response) {
		if (response.statusCode() == 201) {
			return UUID.fromString(response.path("id"));
		}
		return UUID.randomUUID();
	}

	/** An item as stored, read by direct SQL. */
	public record ItemContent(
			UUID id,
			String type,
			String title,
			JsonNode payload,
			int position,
			long version) {

		public List<Object> shape() {
			return Arrays.asList(type, title, payload, position);
		}
	}

	/** A part as stored, with its items in order. */
	public record PartContent(
			UUID id,
			String title,
			int position,
			List<ItemContent> items) {

		public List<Object> shape() {
			return Arrays.asList(title, position, items.stream().map(ItemContent::shape).toList());
		}
	}

	/** A lesson as stored, with its parts in order; a lesson that does not exist has no parts. */
	public record LessonContent(
			UUID id,
			String title,
			int position,
			List<PartContent> parts) {

		/** Titles, positions, types and payloads of the parts and items, with no ids and no versions. */
		public List<Object> shape() {
			return parts.stream().map(PartContent::shape).collect(Collectors.toList());
		}

		public Set<UUID> ids() {
			Set<UUID> ids = new java.util.HashSet<>();
			ids.add(id);
			for (PartContent part : parts) {
				ids.add(part.id());
				part.items().forEach(item -> ids.add(item.id()));
			}
			return ids;
		}

		public List<ItemContent> items() {
			return parts.stream().flatMap(part -> part.items().stream()).toList();
		}

		/** The first part, or a random id when the lesson has none, so that a request on it ends in 404. */
		public UUID firstPartIdOrRandom() {
			return parts.isEmpty() ? UUID.randomUUID() : parts.get(0).id();
		}

		/** The first item, or a random id when the lesson has none. */
		public UUID firstItemIdOrRandom() {
			List<ItemContent> items = items();
			return items.isEmpty() ? UUID.randomUUID() : items.get(0).id();
		}
	}

	protected static JsonNode json(String text) {
		return JSON.readTree(text);
	}

	protected static JsonNode tree(Response response) {
		return JSON.readTree(response.asString());
	}

	protected boolean lessonExists(UUID lessonId) {
		return jdbc.sql("select count(*) from lessons where id = :id")
				.param("id", lessonId)
				.query(Long.class)
				.single() == 1;
	}

	/** The stored lesson with its parts and items; an empty lesson content when the id is unknown. */
	protected LessonContent readLesson(UUID lessonId) {
		var header = jdbc.sql("select title, position from lessons where id = :id")
				.param("id", lessonId)
				.query((rs, i) -> Map.entry(rs.getString("title"), rs.getInt("position")))
				.optional();
		if (header.isEmpty()) {
			return new LessonContent(lessonId, null, 0, List.of());
		}
		List<PartContent> parts = new ArrayList<>();
		var partRows = jdbc.sql("select id, title, position from parts where lesson_id = :lesson order by position")
				.param("lesson", lessonId)
				.query((rs, i) -> new PartContent(
						rs.getObject("id", UUID.class),
						rs.getString("title"),
						rs.getInt("position"),
						new ArrayList<>()))
				.list();
		for (PartContent part : partRows) {
			List<ItemContent> items = jdbc.sql("""
					select id, type, title, payload::text as payload, position, version
					from items where part_id = :part order by position
					""")
					.param("part", part.id())
					.query((rs, i) -> new ItemContent(
							rs.getObject("id", UUID.class),
							rs.getString("type"),
							rs.getString("title"),
							json(rs.getString("payload")),
							rs.getInt("position"),
							rs.getLong("version")))
					.list();
			parts.add(new PartContent(part.id(), part.title(), part.position(), items));
		}
		return new LessonContent(lessonId, header.get().getKey(), header.get().getValue(), parts);
	}

	/** The id of the lesson of the course at the position. */
	protected UUID lessonAt(UUID courseId, int position) {
		return jdbc.sql("select id from lessons where course_id = :course and position = :position")
				.param("course", courseId)
				.param("position", position)
				.query(UUID.class)
				.single();
	}

	/**
	 * The lesson "Present Simple": the part "Warm-up" with a "true-false" item titled "Is it true?" (version 3) and a
	 * "free-text" item with no title, and the part "Practice" with one "gap-fill" item.
	 */
	protected UUID createPresentSimple(UUID teacherId, UUID courseId, int position) {
		UUID lesson = createLesson(teacherId, courseId, "Present Simple", position);
		UUID warmUp = createPart(teacherId, lesson, "Warm-up", 1);
		createItem(teacherId, warmUp, "true-false", "Is it true?",
				"{\"statements\": [{\"text\": \"She walk to school.\", \"answer\": \"false\"}]}", 1, 3);
		createItem(teacherId, warmUp, "free-text", null, "{\"prompt\": \"Write about your day.\"}", 2, 1);
		UUID practice = createPart(teacherId, lesson, "Practice", 2);
		createItem(teacherId, practice, "gap-fill", null,
				"{\"segments\": [{\"type\": \"text\", \"text\": \"She \"}, {\"type\": \"gap\", \"answers\": [\"walks\"]}]}",
				1, 1);
		return lesson;
	}

	/** A student of the teacher, assigned to the course. */
	protected UUID assignedStudent(UUID teacherId, UUID courseId, String name, String email) {
		UUID id = createUser("STUDENT", name, email, STUDENT_PASSWORD, true);
		assignStudent(teacherId, id);
		assignCourse(courseId, id);
		return id;
	}

	/** Opens the lesson for the student by a direct insert; the lesson must exist. */
	protected void openLesson(UUID courseId, UUID studentId, UUID lessonId) {
		jdbc.sql("""
				insert into lesson_access (course_id, student_id, lesson_id, opened_at)
				values (:course, :student, :lesson, :opened)
				""")
				.param("course", courseId)
				.param("student", studentId)
				.param("lesson", lessonId)
				.param("opened", Timestamp.from(Instant.now(clock)))
				.update();
	}

	protected long accessRows(UUID lessonId) {
		return jdbc.sql("select count(*) from lesson_access where lesson_id = :lesson")
				.param("lesson", lessonId)
				.query(Long.class)
				.single();
	}

	/** Stores an answer of the student to the item directly. */
	protected void createAnswer(UUID studentId, UUID itemId) {
		jdbc.sql("""
				insert into answers (student_id, item_id, course_id, item_type, result, answer, item_version,
				                     item_snapshot, submitted_at)
				select :student, i.id, l.course_id, i.type, 'unchecked', cast('{"text": "My day"}' as jsonb), i.version,
				       jsonb_build_object('type', i.type, 'title', i.title, 'payload', i.payload), :now
				from items i
				join parts p on p.id = i.part_id
				join lessons l on l.id = p.lesson_id
				where i.id = :item
				""")
				.param("student", studentId)
				.param("item", itemId)
				.param("now", Timestamp.from(Instant.now(clock)))
				.update();
	}

	/** The answers to the items of the lesson. */
	protected long answersOfLesson(UUID lessonId) {
		return jdbc.sql("""
				select count(*) from answers a
				join items i on i.id = a.item_id
				join parts p on p.id = i.part_id
				where p.lesson_id = :lesson
				""")
				.param("lesson", lessonId)
				.query(Long.class)
				.single();
	}

	/** The item_media rows of the items of the lesson. */
	protected long itemMediaOfLesson(UUID lessonId) {
		return jdbc.sql("""
				select count(*) from item_media im
				join items i on i.id = im.item_id
				join parts p on p.id = i.part_id
				where p.lesson_id = :lesson
				""")
				.param("lesson", lessonId)
				.query(Long.class)
				.single();
	}

	protected static List<Boolean> openMarks(Response response) {
		List<Boolean> marks = new ArrayList<>();
		for (JsonNode item : tree(response)) {
			marks.add(item.get("open").asBoolean());
		}
		return marks;
	}

	protected static List<String> titlesOf(Response response) {
		List<String> titles = new ArrayList<>();
		for (JsonNode item : tree(response)) {
			titles.add(item.get("title").asString());
		}
		return titles;
	}
}
