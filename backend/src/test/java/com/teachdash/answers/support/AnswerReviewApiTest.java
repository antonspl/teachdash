package com.teachdash.answers.support;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.media.support.AnswerFiles;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.json.JsonMapper;

/**
 * Base of the tests of the teacher's work on one student's answers (answers R12 to R14): a voice answer fixture, the
 * comment and verdict columns read and set by direct SQL, the whole-table state, and the race helper.
 */
public abstract class AnswerReviewApiTest extends AnswersReadApiTest {

	protected static final String LOCK_ANSWER = "select 1 from answers where student_id = ? and item_id = ? for update";

	protected static final String SECRET_KEY = "секретныйключ";

	protected static final String SECRET_ANSWER = "секретныйответ";

	protected static final String SECRET_FAULT = "секретныйсбой";

	private static final Duration REQUEST_LIMIT = Duration.ofSeconds(30);

	private static final JsonMapper BODY_MAPPER = JsonMapper.builder().build();

	@Autowired
	protected DataSource dataSource;

	/** Teacher A with a course, a lesson open for the student, a voice-recording item the student has answered. */
	public record Answered(
			VoiceOpen open,
			UUID item,
			TestClient student,
			TestClient teacher,
			Row file) {

		public UUID studentId() {
			return open.student();
		}
	}

	/** A lesson of the course with one voice item the student has answered with a file. */
	public record AnsweredLesson(
			UUID lesson,
			UUID item,
			Row file) {
	}

	/** The comment columns of an answer as stored. */
	public record Comment(
			String text,
			Instant commentedAt) {
	}

	/** The result and the time of the verdict as stored. */
	public record Verdict(
			String result,
			Instant checkedAt) {
	}

	/** One request of a race: what to do before it and the request itself. */
	public record Step(
			String name,
			Runnable before,
			Callable<Response> request) {
	}

	public record Raced(
			List<Response> responses) {
	}

	/** Teacher A, "English B1" (en, en), "Anna Smith" with the lesson open and the voice item "Say hello" answered. */
	protected Answered answeredVoice() {
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		return answeredVoiceFor(teacher, "English B1", "en", "en", "Anna Smith", "anna@example.com");
	}

	protected Answered answeredVoiceFor(
			UUID teacher,
			String courseTitle,
			String instruction,
			String target,
			String studentName,
			String studentEmail) {
		VoiceOpen open = openVoiceLesson(teacher, courseTitle, instruction, target, studentName, studentEmail);
		UUID item = createItem(teacher, open.part(), "voice-recording", VOICE_NO_TEXT, 1, "Say hello");
		TestClient studentClient = loggedInAs(studentEmail);
		Row file = submitVoice(studentClient, teacher, open.student(), open.course(), open.lesson(), item);
		return new Answered(open, item, studentClient, loggedInAs("a@example.com"), file);
	}

	protected static String commentPath(Object course, Object student, Object lesson, Object item) {
		return "/api/teacher/courses/" + course + "/students/" + student + "/lessons/" + lesson + "/items/" + item
				+ "/answer/comment";
	}

	protected static String verdictPath(Object course, Object student, Object lesson, Object item) {
		return "/api/teacher/courses/" + course + "/students/" + student + "/lessons/" + lesson + "/items/" + item
				+ "/answer/verdict";
	}

	/** A comment body with the text and submittedAt as JSON strings, written by Jackson. */
	protected static String body(String text, Object submittedAt) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("text", text);
		body.put("submittedAt", String.valueOf(submittedAt));
		return BODY_MAPPER.writeValueAsString(body);
	}

	protected static String verdictBody(String result, Object submittedAt) {
		return "{\"result\": \"" + result + "\", \"submittedAt\": \"" + submittedAt + "\"}";
	}

	protected static Response put(TestClient client, Object course, Object student, Object lesson, Object item,
			String body) {
		return client.put(commentPath(course, student, lesson, item), body);
	}

	protected static Response put(Answered a, UUID item, String body) {
		return put(a.teacher(), a.open().course(), a.studentId(), a.open().lesson(), item, body);
	}

	protected static Response put(Answered a, String body) {
		return put(a, a.item(), body);
	}

	protected static Response delete(TestClient client, Object course, Object student, Object lesson, Object item) {
		return client.delete(commentPath(course, student, lesson, item));
	}

	protected static Response delete(Answered a, UUID item) {
		return delete(a.teacher(), a.open().course(), a.studentId(), a.open().lesson(), item);
	}

	protected Instant now() {
		return Instant.now(clock).truncatedTo(ChronoUnit.MILLIS);
	}

	/** The submittedAt of the stored answer, as the read gives it. */
	protected String submittedAtOf(UUID student, UUID item) {
		return readAnswer(student, item).submittedAt().toString();
	}

	protected Comment commentOf(UUID student, UUID item) {
		return jdbc
				.sql("select comment_text, commented_at from answers where student_id = :student and item_id = :item")
				.param("student", student)
				.param("item", item)
				.query((rs, i) -> new Comment(rs.getString("comment_text"),
						rs.getTimestamp("commented_at") == null ? null : rs.getTimestamp("commented_at").toInstant()))
				.single();
	}

	/** Stores a comment directly. */
	protected void setComment(UUID student, UUID item, String text, Instant commentedAt) {
		jdbc.sql(
				"update answers set comment_text = :text, commented_at = :at where student_id = :student and item_id = :item")
				.param("text", text)
				.param("at", Timestamp.from(commentedAt))
				.param("student", student)
				.param("item", item)
				.update();
	}

	protected Verdict verdictOf(UUID student, UUID item) {
		return jdbc.sql("select result, checked_at from answers where student_id = :student and item_id = :item")
				.param("student", student)
				.param("item", item)
				.query((rs, i) -> new Verdict(rs.getString("result"),
						rs.getTimestamp("checked_at") == null ? null : rs.getTimestamp("checked_at").toInstant()))
				.single();
	}

	/** Stores a verdict directly: the result and the time it was set. */
	protected void setVerdict(UUID student, UUID item, String result, Instant checkedAt) {
		jdbc.sql(
				"update answers set result = :result, checked_at = :at where student_id = :student and item_id = :item")
				.param("result", result)
				.param("at", Timestamp.from(checkedAt))
				.param("student", student)
				.param("item", item)
				.update();
	}

	protected void setSubmittedAt(UUID student, UUID item, Instant submittedAt) {
		jdbc.sql("update answers set submitted_at = :at where student_id = :student and item_id = :item")
				.param("at", Timestamp.from(submittedAt))
				.param("student", student)
				.param("item", item)
				.update();
	}

	/** Every stored answer with its verdict, comment, answer, snapshot and times, as comparable text. */
	protected List<String> tableState() {
		return jdbc.sql("""
				select student_id || '|' || item_id || '|' || result || '|' || coalesce(checked_at::text, '-') || '|'
				       || submitted_at::text || '|' || answer::text || '|' || item_version || '|'
				       || item_snapshot::text || '|' || coalesce(comment_text, '-') || '|'
				       || coalesce(commented_at::text, '-')
				from answers order by student_id, item_id
				""")
				.query(String.class)
				.list();
	}

	protected static String stateKey(UUID student, UUID item) {
		return student + "|" + item + "|";
	}

	protected static List<String> without(List<String> state, UUID student, UUID... items) {
		List<String> kept = new ArrayList<>();
		for (String row : state) {
			boolean removed = false;
			for (UUID item : items) {
				removed |= row.startsWith(stateKey(student, item));
			}
			if (!removed) {
				kept.add(row);
			}
		}
		return kept;
	}

	protected static List<AnswerFiles.Link> withoutLinks(List<AnswerFiles.Link> links, UUID student, UUID... items) {
		List<AnswerFiles.Link> kept = new ArrayList<>();
		for (AnswerFiles.Link link : links) {
			if (!(link.studentId().equals(student) && List.of(items).contains(link.itemId()))) {
				kept.add(link);
			}
		}
		return kept;
	}

	/** A new lesson of the course, open for the student, with a voice item answered with a file. */
	protected AnsweredLesson answeredLesson(Answered a, String title, int position) {
		VoiceOpen open = a.open();
		UUID lesson = createLesson(open.teacher(), open.course(), title, position);
		UUID part = createPart(open.teacher(), lesson, "Part", 1);
		UUID item = voiceItem(open.teacher(), part, 1);
		createAccess(open.course(), open.student(), lesson);
		Row file = submitVoice(a.student(), open.teacher(), open.student(), open.course(), lesson, item);
		return new AnsweredLesson(lesson, item, file);
	}

	protected UUID lessonOf(UUID item) {
		return jdbc
				.sql("select l.id from items i join parts p on p.id = i.part_id join lessons l on l.id = p.lesson_id "
						+ "where i.id = :item")
				.param("item", item)
				.query(UUID.class)
				.single();
	}

	/** An item in a new part of the lesson, answered directly by the student. */
	protected UUID answeredItem(UUID teacher, UUID lesson, String type, String payload, UUID student) {
		UUID part = createPart(teacher, lesson, "Part", 1);
		UUID item = createItem(teacher, part, type, payload, 1, "Item");
		createAnswer(student, item, "unchecked", "{\"mediaId\": \"" + UUID.randomUUID() + "\"}");
		return item;
	}

	protected static void assertNoContent(Response response) {
		assertEquals(204, response.statusCode(), response.asString());
		assertEquals("", response.asString());
	}

	protected static void assertConflict(Response response, String code) {
		response.then().statusCode(409)
				.body("code", equalTo(code))
				.body("$", not(hasKey("errors")));
	}

	protected static String described(String name, Response response) {
		return name + " answered " + response.statusCode() + " " + response.asString();
	}

	/** Starts each request after the previous one is seen waiting behind the lock, then releases the lock. */
	protected Raced race(HeldLock lock, Step... steps) throws Exception {
		ExecutorService pool = Executors.newFixedThreadPool(2);
		try {
			Set<Integer> waiting = new HashSet<>();
			List<Future<Response>> requests = new ArrayList<>();
			for (Step step : steps) {
				step.before().run();
				Future<Response> request = pool.submit(step.request());
				requests.add(request);
				lock.awaitNewWaiter(jdbc, waiting, step.name(), request);
			}
			lock.release();
			List<Response> responses = new ArrayList<>();
			for (int i = 0; i < steps.length; i++) {
				responses.add(requests.get(i).get(REQUEST_LIMIT.toSeconds(), TimeUnit.SECONDS));
			}
			return new Raced(responses);
		}
		finally {
			lock.release();
			pool.shutdownNow();
			if (!pool.awaitTermination(REQUEST_LIMIT.toSeconds(), TimeUnit.SECONDS)) {
				throw new AssertionError("a request did not end within " + REQUEST_LIMIT + " after the race");
			}
		}
	}

	private long countInCourse(String table, UUID student, UUID course) {
		return jdbc.sql("select count(*) from " + table + " where student_id = :student and course_id = :course")
				.param("student", student)
				.param("course", course)
				.query(Long.class)
				.single();
	}

	protected void assertNothingLeft(UUID student, UUID course) {
		assertAll(
				() -> assertEquals(0, countInCourse("answers", student, course), "answers of the student"),
				() -> assertEquals(0, countInCourse("lesson_access", student, course), "lesson_access of the student"),
				() -> assertEquals(0, countInCourse("course_assignments", student, course),
						"assignment of the student"));
	}
}
