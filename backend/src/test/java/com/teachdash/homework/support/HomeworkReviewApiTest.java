package com.teachdash.homework.support;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/**
 * Base of the tests of the teacher's review of a homework (homework R7 to R9): paths, the requests of the three writes,
 * the plain refusals and a setup of teacher A with one student, one lesson and answered items, all created directly.
 */
public abstract class HomeworkReviewApiTest extends StudentHomeworkApiTest {

	protected static final String VALID_COMMENT = "{\"comment\": \"Fine\"}";

	protected static final String STATE_DONE = "{\"state\": \"done\"}";

	/** One request of a scoping or role scenario. */
	protected record Req(
			String method,
			String path,
			String body) {
	}

	/** Teacher A (a@example.com) with a course, a student who is logged in by email, a lesson open for them and a part. */
	protected record Setup(
			UUID teacher,
			UUID course,
			UUID student,
			UUID lesson,
			UUID part) {
	}

	/** The stored answers with their verdict and comment, as comparable text. */
	protected record Rows(
			List<HomeworkRow> homework,
			List<HomeworkItemRow> items,
			List<String> answers) {
	}

	protected static String statePath(Object course, Object student, Object homework, Object item) {
		return homeworkItemPath(course, student, homework, item) + "/state";
	}

	protected static String returnPath(Object course, Object student, Object homework) {
		return homeworkPath(course, student, homework) + "/return";
	}

	protected static String completePath(Object course, Object student, Object homework) {
		return homeworkPath(course, student, homework) + "/complete";
	}

	protected static String waitingPath() {
		return "/api/teacher/homework/waiting";
	}

	protected static Response putState(TestClient client, String path, String body) {
		return client.put(path, body);
	}

	protected static Response sendReq(TestClient client, Req request) {
		return switch (request.method()) {
			case "PUT" ->
				request.body() == null ? client.put(request.path()) : client.put(request.path(), request.body());
			case "POST" ->
				request.body() == null ? client.post(request.path()) : client.post(request.path(), request.body());
			default -> client.get(request.path());
		};
	}

	protected static Req getReq(Object course, Object student, Object homework) {
		return new Req("GET", homeworkPath(course, student, homework), null);
	}

	protected static Req stateReq(Object course, Object student, Object homework, Object item) {
		return new Req("PUT", statePath(course, student, homework, item), STATE_DONE);
	}

	protected static Req returnReq(Object course, Object student, Object homework, String body) {
		return new Req("POST", returnPath(course, student, homework), body);
	}

	protected static Req completeReq(Object course, Object student, Object homework, String body) {
		return new Req("POST", completePath(course, student, homework), body);
	}

	protected static String commentBody(String comment) {
		return "{\"comment\": \"" + comment + "\"}";
	}

	protected static void assertPlainError(Response response, int status, String code) {
		response.then().statusCode(status).body("code", equalTo(code)).body("$", not(hasKey("errors")));
	}

	protected static void assertNotOnReview(Response response) {
		assertPlainError(response, 409, "HOMEWORK_NOT_ON_REVIEW");
	}

	protected static void assertMalformed(Response response) {
		assertPlainError(response, 400, "MALFORMED_REQUEST");
	}

	protected Setup setup(String courseTitle, String instruction, String target, String studentName,
			String studentEmail) {
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, courseTitle, instruction, target);
		UUID student = assignedStudent(teacher, course, studentName, studentEmail);
		UUID lesson = createLesson(teacher, course, "Greetings", 1);
		createAccess(course, student, lesson);
		return new Setup(teacher, course, student, lesson, createPart(teacher, lesson, "Hello", 1));
	}

	protected Setup englishSetup() {
		return setup("English B1", "en", "en", "Anna Smith", "anna@example.com");
	}

	/** A gap-fill item in the part of the setup, in the next free position. */
	protected UUID item(Setup setup, String title) {
		int position = (int) countItems(setup.part()) + 1;
		return createGapFillItem(setup.teacher(), setup.part(), title, position, 1, gap("cat"));
	}

	/** A gap-fill item answered by the student of the setup. */
	protected UUID answeredItem(Setup setup, String title) {
		UUID item = item(setup, title);
		createAnswer(setup.student(), item, "wrong", "[\"dog\"]");
		return item;
	}

	/** A homework of the setup with the given status holding one fresh item in the given state. */
	protected UUID homeworkWithItem(Setup setup, String status, String state) {
		UUID item = item(setup, "Item " + countItems(setup.part()));
		UUID homework = homeworkOf(setup.teacher(), setup.course(), setup.student(), status, item);
		setItemState(homework, item, state);
		return homework;
	}

	/** A homework of the setup holding the given items, in the given states and status. */
	protected UUID homeworkWithStates(Setup setup, String status, List<UUID> items, String... states) {
		UUID homework = homeworkOf(setup.teacher(), setup.course(), setup.student(), status,
				items.toArray(UUID[]::new));
		for (int i = 0; i < states.length; i++) {
			setItemState(homework, items.get(i), states[i]);
		}
		return homework;
	}

	protected List<String> statesOf(UUID homework) {
		return readHomeworkItems(homework).stream().map(HomeworkItemRow::state).toList();
	}

	protected void setComment(UUID student, UUID item, String text, Instant at) {
		jdbc.sql(
				"update answers set comment_text = :text, commented_at = :at where student_id = :student and item_id = :item")
				.param("text", text)
				.param("at", Timestamp.from(at))
				.param("student", student)
				.param("item", item)
				.update();
	}

	protected void setVerdict(UUID student, UUID item, String result, Instant at) {
		jdbc.sql(
				"update answers set result = :result, checked_at = :at where student_id = :student and item_id = :item")
				.param("result", result)
				.param("at", Timestamp.from(at))
				.param("student", student)
				.param("item", item)
				.update();
	}

	protected Rows rows() {
		List<String> answers = jdbc.sql("""
				select concat_ws('|', student_id, item_id, result, answer::text, submitted_at, checked_at, comment_text,
				                 commented_at)
				from answers order by student_id, item_id
				""")
				.query(String.class)
				.list();
		return new Rows(readAllHomework(), readAllHomeworkItems(), answers);
	}

	protected void deactivate(TestClient admin, String email) {
		UUID id = jdbc.sql("select id from users where lower(email) = lower(:email)")
				.param("email", email)
				.query(UUID.class)
				.single();
		admin.post("/api/admin/teachers/" + id + "/deactivate").then().statusCode(204);
	}
}
