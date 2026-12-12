package com.teachdash.studentcontent.support;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;

import io.restassured.response.Response;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.classic.spi.ThrowableProxyUtil;
import ch.qos.logback.core.read.ListAppender;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.ItemTypeRegistry;
import com.teachdash.lessonaccess.support.LessonAccessApiTest;
import com.teachdash.support.TestClient;

/**
 * Base of the student-content tests. Courses, lessons, parts, items, assignments and access rows are created
 * directly, so setup never depends on the endpoint under test.
 */
public abstract class StudentContentApiTest extends LessonAccessApiTest {

	protected static final String TEACHER_PASSWORD = "teacher-pass-1";

	/** Answer values that appear in no other stored text of the all-types lesson. */
	protected static final String GAP_ANSWER_1 = "zq-gap-answer-1";

	protected static final String GAP_ANSWER_2 = "zq-gap-answer-2";

	protected static final String NUMERIC_ANSWER = "7345.1234";

	protected static final String NUMERIC_TOLERANCE = "0.0777";

	/** The hidden script of the all-types lesson's audio item; it appears nowhere else. */
	protected static final String AUDIO_SECRET_SCRIPT = "zq-hidden-audio-script-5521";

	protected static final String CORRUPT_TEXT = "CORRUPT-STORED-TEXT-91b7";

	private static final JsonMapper JSON = JsonMapper.builder().build();

	@Autowired
	private ItemTypeRegistry registry;

	protected static String lessonPath(Object courseId, Object lessonId) {
		return "/api/student/courses/" + courseId + "/lessons/" + lessonId;
	}

	protected static Response read(TestClient client, Object courseId, Object lessonId) {
		return client.get(lessonPath(courseId, lessonId));
	}

	/** 404 NOT_FOUND with no errors property and no-store. */
	protected static void assertHidden(Response response) {
		response.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")))
				.header("Cache-Control", containsString("no-store"));
	}

	protected static Response listCourses(TestClient client) {
		return client.get("/api/student/courses");
	}

	protected static Response listLessons(TestClient client, Object courseId) {
		return client.get("/api/student/courses/" + courseId + "/lessons");
	}

	protected void setInactive(UUID userId) {
		jdbc.sql("update users set active = false where id = :id").param("id", userId).update();
	}

	protected static void assertForbidden(Response response) {
		response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
	}

	protected static void assertUnauthenticated(Response response) {
		response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
	}

	/** 200 with an array whose items have exactly the given properties; returns the titles in order. */
	protected static List<String> titles(Response response, String... properties) {
		response.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		JsonNode body = tree(response);
		List<String> titles = new ArrayList<>();
		for (JsonNode item : body) {
			List<String> names = new ArrayList<>();
			item.propertyNames().forEach(names::add);
			assertEquals(Set.of(properties), Set.copyOf(names), item.toString());
			titles.add(item.get("title").asString());
		}
		return titles;
	}

	protected static void assertEmptyList(Response response) {
		response.then().statusCode(200)
				.header("Cache-Control", containsString("no-store"))
				.body("size()", equalTo(0));
	}

	protected static List<String> courseTitles(Response response) {
		return titles(response, "id", "title", "instructionLanguage", "targetLanguage");
	}

	protected static List<String> lessonTitles(Response response) {
		return titles(response, "id", "title", "open");
	}

	/** A student of the teacher assigned to the course. */
	protected UUID assignedStudent(UUID teacherId, UUID courseId, String name, String email) {
		UUID id = teacherStudent(teacherId, name, email);
		assignCourse(courseId, id);
		return id;
	}

	/** Result of {@link #simpleLesson}. */
	protected record SimpleLesson(
			UUID courseId,
			UUID lessonId,
			UUID studentId) {
	}

	/** A course with one lesson, one part and one theory item, and a student with the lesson open. */
	protected SimpleLesson simpleLesson(UUID teacherId, String studentName, String studentEmail) {
		UUID course = createCourse(teacherId, "English B1", "en", "en");
		UUID lesson = createLesson(teacherId, course, "Greetings", 1);
		UUID part = createPart(teacherId, lesson, "Hello", 1);
		createItem(teacherId, part, "theory", "{\"text\":\"Rule text\"}", 1, "Rule");
		UUID student = assignedStudent(teacherId, course, studentName, studentEmail);
		createAccess(course, student, lesson);
		return new SimpleLesson(course, lesson, student);
	}

	/** The file of the all-types lesson's image item. */
	protected static final String IMAGE_MEDIA_ID = "3f2b8c1e-5d4a-4e7b-9c0d-1a2b3c4d5e6f";

	/** The file of the all-types lesson's audio item. */
	protected static final String AUDIO_MEDIA_ID = "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d";

	/** The files of the all-types lesson's label-pictures item, in the stored order. */
	protected static final List<String> LABEL_PICTURE_IDS = List.of(
			"1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e",
			"2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f",
			"4d5e6f7a-8b9c-4d0e-8f1a-2b3c4d5e6f7a");

	/** The labels and the extra label of the all-types lesson's label-pictures item; they appear nowhere else. */
	protected static final List<String> LABEL_PICTURE_LABELS = List.of(
			"zq-label-picture-1", "zq-label-picture-2", "zq-label-picture-3");

	protected static final String LABEL_PICTURE_EXTRA = "zq-label-picture-extra";

	/** The 19 item types with a valid stored payload, in a fixed order; secrets are the values named above. */
	protected static Map<String, String> allTypePayloads() {
		Map<String, String> payloads = new LinkedHashMap<>();
		payloads.put("theory", "{\"text\":\"Theory text\"}");
		payloads.put("link", "{\"url\":\"https://example.com/page\",\"title\":\"Link title\",\"note\":\"Link note\"}");
		payloads.put("video", "{\"url\":\"https://youtu.be/dQw4w9WgXcQ\",\"title\":\"Video title\"}");
		payloads.put("image",
				"{\"mediaId\":\"" + IMAGE_MEDIA_ID + "\",\"caption\":\"Image caption\",\"alt\":\"Image alt\"}");
		payloads.put("audio", "{\"mediaId\":\"" + AUDIO_MEDIA_ID + "\",\"script\":\"" + AUDIO_SECRET_SCRIPT
				+ "\",\"scriptHidden\":true}");
		payloads.put("embed", "{\"url\":\"https://learningapps.org/watch?app=pn9r7abc5\",\"title\":\"Embed title\"}");
		payloads.put("free-text", "{\"prompt\":\"Write about your day\",\"minLength\":10,\"maxLength\":100}");
		payloads.put("gap-fill", "{\"segments\":[{\"type\":\"text\",\"text\":\"I \"},{\"type\":\"gap\",\"answers\":[\""
				+ GAP_ANSWER_1 + "\",\"" + GAP_ANSWER_2 + "\"]},{\"type\":\"text\",\"text\":\" home.\"}]}");
		payloads.put("gap-fill-word-box", "{\"segments\":[{\"type\":\"text\",\"text\":\"She \"},"
				+ "{\"type\":\"gap\",\"answer\":\"walks\"},{\"type\":\"text\",\"text\":\" fast.\"}],"
				+ "\"extraWords\":[\"runs\"]}");
		payloads.put("dropdown", "{\"segments\":[{\"type\":\"text\",\"text\":\"He \"},"
				+ "{\"type\":\"gap\",\"options\":[\"go\",\"goes\"],\"correct\":1},{\"type\":\"text\",\"text\":\" home.\"}]}");
		payloads.put("test", "{\"questions\":[{\"text\":\"Capital of France?\",\"options\":"
				+ "[{\"text\":\"Paris\",\"correct\":true},{\"text\":\"Rome\",\"correct\":false}]}]}");
		payloads.put("numeric", "{\"questions\":[{\"text\":\"How far?\",\"answer\":\"" + NUMERIC_ANSWER
				+ "\",\"tolerance\":\"" + NUMERIC_TOLERANCE + "\",\"unit\":\"km\"}]}");
		payloads.put("true-false", "{\"allowNotStated\":true,\"statements\":[{\"text\":\"The sky is green\","
				+ "\"answer\":\"false\"},{\"text\":\"Water is wet\",\"answer\":\"true\"}]}");
		payloads.put("matching", "{\"pairs\":[{\"left\":\"cat\",\"right\":\"kitten\"},"
				+ "{\"left\":\"dog\",\"right\":\"puppy\"}]}");
		payloads.put("sort", "{\"columns\":[{\"title\":\"Fruit\",\"words\":[\"apple\",\"pear\"]},"
				+ "{\"title\":\"Colour\",\"words\":[\"red\",\"blue\"]}]}");
		payloads.put("reorder", "{\"mode\":\"words\",\"entries\":[{\"units\":[\"one\",\"two\",\"three\"],"
				+ "\"hint\":\"count\"}]}");
		payloads.put("label-pictures", "{\"mode\":\"pick\",\"pictures\":["
				+ "{\"mediaId\":\"" + LABEL_PICTURE_IDS.get(0) + "\",\"label\":\"" + LABEL_PICTURE_LABELS.get(0)
				+ "\"},"
				+ "{\"mediaId\":\"" + LABEL_PICTURE_IDS.get(1) + "\",\"label\":\"" + LABEL_PICTURE_LABELS.get(1)
				+ "\",\"alt\":\"Second alt\"},"
				+ "{\"mediaId\":\"" + LABEL_PICTURE_IDS.get(2) + "\",\"label\":\"" + LABEL_PICTURE_LABELS.get(2)
				+ "\"}],"
				+ "\"extraLabels\":[\"" + LABEL_PICTURE_EXTRA + "\"]}");
		payloads.put("voice-recording", "{\"prompt\":\"Read the text aloud\",\"text\":\"The cat sat on the mat.\","
				+ "\"timeLimitSeconds\":90}");
		payloads.put("photo-answer", "{\"prompt\":\"Photograph your written answer\",\"maxPhotos\":3}");
		return payloads;
	}

	/** Creates one item per type in the part, in the order of {@link #allTypePayloads}; returns the item ids. */
	protected List<UUID> createAllTypeItems(UUID teacherId, UUID partId) {
		List<UUID> ids = new ArrayList<>();
		int position = 1;
		for (Map.Entry<String, String> entry : allTypePayloads().entrySet()) {
			ids.add(createItem(teacherId, partId, entry.getKey(), entry.getValue(), position++,
					"Item " + entry.getKey()));
		}
		return ids;
	}

	/** The student view of the stored payload as the item type builds it, as a JSON tree. */
	@SuppressWarnings("unchecked")
	protected JsonNode expectedContent(String code, String payloadJson) {
		ItemType<Object> type = (ItemType<Object>) registry.find(code).orElseThrow();
		Object payload = JSON.readValue(payloadJson, type.payloadClass());
		return JSON.readTree(JSON.writeValueAsString(type.studentView(payload)));
	}

	protected static JsonNode tree(Response response) {
		return JSON.readTree(response.asString());
	}

	/** Captures the log events of the whole application while open. */
	public static final class LogCapture implements AutoCloseable {

		private final Logger root = (Logger) LoggerFactory.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);

		private final ListAppender<ILoggingEvent> appender = new ListAppender<>();

		public LogCapture() {
			appender.start();
			root.addAppender(appender);
		}

		/** Messages and stack traces of all captured events. */
		public String text() {
			StringBuilder text = new StringBuilder();
			for (ILoggingEvent event : List.copyOf(appender.list)) {
				text.append(event.getFormattedMessage()).append('\n');
				if (event.getThrowableProxy() != null) {
					text.append(ThrowableProxyUtil.asString(event.getThrowableProxy())).append('\n');
				}
			}
			return text.toString();
		}

		public int size() {
			return appender.list.size();
		}

		@Override
		public void close() {
			root.detachAppender(appender);
			appender.stop();
		}
	}
}
