package com.teachdash.homework.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.homework.support.HomeworkApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** homework R3 and api-errors R2-S7: scoping, roles, and the refusals of the 409 rules. */
class HomeworkRefusalsApiTest extends HomeworkApiTest {

	private static final String SECRET_TITLE = "Secret homework title";
	private static final String SECRET_INSTRUCTION = "Secret homework instruction";
	private static final String VALID_PATCH = "{\"title\": \"New\", \"instruction\": \"New text\", \"dueDate\": null}";

	/** One request of a scoping or role scenario. */
	private record Req(
			String method,
			String path,
			String body) {
	}

	private static Response send(TestClient client, Req request) {
		return switch (request.method()) {
			case "POST" -> postJson(client, request.path(), request.body());
			case "PATCH" -> patchJson(client, request.path(), request.body());
			case "PUT" -> client.put(request.path());
			case "DELETE" -> client.delete(request.path());
			default -> client.get(request.path());
		};
	}

	/** POST and the list of the student's homework in the course. */
	private static List<Req> collection(Object course, Object student, Object item) {
		return List.of(
				new Req("POST", homeworkPath(course, student), "{\"itemIds\": [\"" + item + "\"]}"),
				new Req("GET", homeworkPath(course, student), null));
	}

	/** GET, PATCH and DELETE of one homework. */
	private static List<Req> one(Object course, Object student, Object homework) {
		String path = homeworkPath(course, student, homework);
		return List.of(new Req("GET", path, null), new Req("PATCH", path, VALID_PATCH), new Req("DELETE", path, null));
	}

	/** PUT and DELETE of one item of a homework. */
	private static List<Req> item(Object course, Object student, Object homework, Object item) {
		String path = homeworkItemPath(course, student, homework, item);
		return List.of(new Req("PUT", path, null), new Req("DELETE", path, null));
	}

	private static List<Req> all(Object course, Object student, Object homework, Object item) {
		List<Req> requests = new ArrayList<>(collection(course, student, item));
		requests.addAll(one(course, student, homework));
		requests.addAll(item(course, student, homework, item));
		return requests;
	}

	private record Snapshot(
			List<HomeworkRow> homework,
			List<HomeworkItemRow> items) {
	}

	private Snapshot snapshot() {
		return new Snapshot(readAllHomework(), readAllHomeworkItems());
	}

	private static void assertError(Response response, int status, String code) {
		response.then().statusCode(status).body("code", equalTo(code)).body("$", not(hasKey("errors")));
	}

	private static void assertItemError(Response response, String code, String field) {
		response.then().statusCode(409).body("code", equalTo(code));
		assertEquals(List.of(error(field, code)), response.jsonPath().getList("errors"));
	}

	private void closeLesson(UUID course, UUID student, UUID lesson) {
		jdbc.sql(
				"delete from lesson_access where course_id = :course and student_id = :student and lesson_id = :lesson")
				.param("course", course)
				.param("student", student)
				.param("lesson", lesson)
				.update();
	}

	@Test
	@DisplayName("[homework/R3-S1] Another teacher's course, student, homework or item and malformed ids are one identical 404")
	void foreignAndMalformedIdsAreOneIdentical404() {
		// given teacher A with Anna (both courses) and "Вера" (English B2 only)
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID b1 = createCourse(teacherA, "English B1", "en", "en");
		UUID b2 = createCourse(teacherA, "English B2", "en", "en");
		UUID anna = assignedStudent(teacherA, b1, "Anna Smith", "anna@example.com");
		assignCourse(b2, anna);
		UUID vera = assignedStudent(teacherA, b2, "Вера", "vera@example.com");
		// and a lesson open for Anna in each course holding a gap-fill item, the one of B2 open for "Вера" too
		UUID lessonB1 = createLesson(teacherA, b1, "Greetings", 1);
		createAccess(b1, anna, lessonB1);
		UUID itemB1 = createGapFillItem(teacherA, createPart(teacherA, lessonB1, "Hello", 1), "One", 1, 1, gap("cat"));
		UUID lessonB2 = createLesson(teacherA, b2, "Articles", 1);
		createAccess(b2, anna, lessonB2);
		createAccess(b2, vera, lessonB2);
		UUID partB2 = createPart(teacherA, lessonB2, "Hello", 1);
		UUID itemB2 = createGapFillItem(teacherA, partB2, "Two", 1, 1, gap("cat"));
		UUID itemB2Other = createGapFillItem(teacherA, partB2, "Three", 2, 1, gap("cat"));
		// and the homework of Anna in B1 and in B2 and of "Вера" in B2
		Instant now = Instant.now(clock);
		UUID annaB1 = createHomework(teacherA, b1, anna, SECRET_TITLE, SECRET_INSTRUCTION, "2026-03-20", "new", now,
				itemB1);
		UUID annaB2 = createHomework(teacherA, b2, anna, SECRET_TITLE, SECRET_INSTRUCTION, "2026-03-20", "new", now,
				itemB2);
		UUID veraB2 = createHomework(teacherA, b2, vera, SECRET_TITLE, SECRET_INSTRUCTION, "2026-03-20", "new", now,
				itemB2Other);
		// and teacher B with a course, "Борис" assigned to it, his homework and an item in an open lesson
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", null);
		UUID boris = assignedStudent(teacherB, courseB, "Борис", "boris@example.com");
		UUID lessonB = createLesson(teacherB, courseB, "Глагол", 1);
		createAccess(courseB, boris, lessonB);
		UUID itemB = createGapFillItem(teacherB, createPart(teacherB, lessonB, "Hello", 1), "Four", 1, 1, gap("cat"));
		UUID borisHomework = createHomework(teacherB, courseB, boris, SECRET_TITLE, SECRET_INSTRUCTION, "2026-03-20",
				"new", now, itemB);
		// and a student "Глеб" removed from teacher B
		UUID gleb = teacherStudent(teacherB, "Глеб", "gleb@example.com");
		jdbc.sql("delete from teacher_students where student_id = :student").param("student", gleb).update();
		TestClient a = loggedInAs("a@example.com");
		TestClient b = loggedInAs("b@example.com");
		Snapshot before = snapshot();
		UUID unknown = UUID.randomUUID();

		// when teacher A sends the requests at every place that must not be found
		List<Req> requests = new ArrayList<>();
		requests.addAll(all(courseB, boris, borisHomework, itemB));
		requests.addAll(all(b1, boris, borisHomework, itemB1));
		requests.addAll(all(b1, vera, veraB2, itemB2));
		requests.addAll(one(b2, vera, annaB2));
		requests.addAll(item(b2, vera, annaB2, itemB2));
		requests.addAll(one(b2, anna, veraB2));
		requests.addAll(item(b2, anna, veraB2, itemB2Other));
		requests.addAll(one(b2, anna, annaB1));
		requests.addAll(item(b2, anna, annaB1, itemB1));
		requests.addAll(one(b1, anna, annaB2));
		requests.addAll(item(b1, anna, annaB2, itemB2));
		requests.addAll(all(b1, gleb, annaB1, itemB1));
		requests.addAll(item(b1, anna, annaB1, itemB));
		requests.addAll(item(b1, anna, annaB1, itemB2));
		for (Object id : List.of(unknown, "abc", "123")) {
			requests.addAll(all(id, anna, annaB1, itemB1));
			requests.addAll(all(b1, id, annaB1, itemB1));
			requests.addAll(one(b1, anna, id));
			requests.addAll(item(b1, anna, id, itemB1));
			requests.addAll(item(b1, anna, annaB1, id));
		}
		List<Response> responses = new ArrayList<>();
		for (Req request : requests) {
			responses.add(send(a, request));
		}
		// and teacher B sends the same for A's course and homework
		List<Response> responsesB = new ArrayList<>();
		for (Req request : all(b1, anna, annaB1, itemB1)) {
			responsesB.add(send(b, request));
		}
		responses.addAll(responsesB);

		// then every response is 404 NOT_FOUND with no errors property, equal bodies and none of the stored text
		JsonNode first = bodyOf(responses.get(0));
		for (Response response : responses) {
			assertError(response, 404, "NOT_FOUND");
			response.then().body(not(containsString(SECRET_TITLE))).body(not(containsString(SECRET_INSTRUCTION)));
			assertEquals(first, bodyOf(response));
		}
		// and no row has changed or been created
		assertEquals(before, snapshot());
	}

	@Test
	@DisplayName("[homework/R3-S2] A student and an admin get 403, a deactivated teacher and a visitor get 401, and the check order holds")
	void rolesAndCheckOrderHold() {
		// given teacher A with Anna assigned to a course and a homework holding an item in an open lesson
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID spare = createGapFillItem(open.teacher(), open.part(), "Spare", 2, 1, gap("cat"));
		Instant now = Instant.now(clock);
		UUID homework = createHomework(open.teacher(), open.course(), open.student(), SECRET_TITLE, SECRET_INSTRUCTION,
				"2026-03-20", "new", now, open.item());
		// and a homework on review
		UUID review = createHomework(open.teacher(), open.course(), open.student(), SECRET_TITLE, SECRET_INSTRUCTION,
				"2026-03-20", "on review", now,
				createGapFillItem(open.teacher(), open.part(), "Sent", 3, 1, gap("cat")));
		// and another student, an admin, a visitor and teacher B logged in and then deactivated
		createStudent("boris@example.com", "student-pass-1");
		createTeacher("b@example.com", TEACHER_PASSWORD);
		TestClient student = loggedInAs("anna@example.com");
		TestClient otherStudent = loggedInAs("boris@example.com");
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();
		TestClient teacherB = loggedInAs("b@example.com");
		admin.post("/api/admin/teachers/" + userId("b@example.com") + "/deactivate").then().statusCode(204);
		TestClient teacherA = loggedInAs("a@example.com");
		Snapshot before = snapshot();
		List<Req> requests = all(open.course(), open.student(), homework, spare);

		// when the students, the admin, the visitor and teacher B send every request
		List<Response> forbidden = new ArrayList<>();
		for (TestClient client : List.of(student, otherStudent, admin)) {
			for (Req request : requests) {
				forbidden.add(send(client, request));
			}
		}
		List<Response> unauthenticated = new ArrayList<>();
		for (TestClient client : List.of(visitor, teacherB)) {
			for (Req request : requests) {
				unauthenticated.add(send(client, request));
			}
		}
		// and teacher A sends PATCH with an invalid body to an unknown homework and to the one on review, and a valid one
		Response unknown = patchJson(teacherA, homeworkPath(open.course(), open.student(), UUID.randomUUID()),
				"{\"title\": \"  \"}");
		Response invalid = patchJson(teacherA, homeworkPath(open.course(), open.student(), review),
				"{\"title\": \"  \"}");
		Response valid = patchJson(teacherA, homeworkPath(open.course(), open.student(), review), VALID_PATCH);

		// then the students and the admin get 403 and the visitor and teacher B get 401, with no stored text
		for (Response response : forbidden) {
			assertError(response, 403, "FORBIDDEN");
			response.then().body(not(containsString(SECRET_TITLE))).body(not(containsString(SECRET_INSTRUCTION)));
		}
		for (Response response : unauthenticated) {
			assertError(response, 401, "UNAUTHENTICATED");
			response.then().body(not(containsString(SECRET_TITLE))).body(not(containsString(SECRET_INSTRUCTION)));
		}
		// and teacher A gets 404, 400 and 409
		assertError(unknown, 404, "NOT_FOUND");
		invalid.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"));
		assertError(valid, 409, "HOMEWORK_LOCKED");
		// and no row has changed
		assertEquals(before, snapshot());
	}

	private UUID userId(String email) {
		return jdbc.sql("select id from users where lower(email) = lower(:email)")
				.param("email", email)
				.query(UUID.class)
				.single();
	}

	@Test
	@DisplayName("[homework/R3-S3] An item of a closed lesson, of a lesson never opened or of another course is refused")
	void anItemOfAClosedOrForeignLessonIsRefused() {
		// given teacher A with Anna assigned to "English B1" and the lesson "Greetings" open for her
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID anna = assignedStudent(teacher, course, "Anna Smith", "anna@example.com");
		UUID greetings = createLesson(teacher, course, "Greetings", 1);
		createAccess(course, anna, greetings);
		UUID greetingsPart = createPart(teacher, greetings, "Hello", 1);
		UUID open = createGapFillItem(teacher, greetingsPart, "Open", 1, 1, gap("cat"));
		UUID spare = createGapFillItem(teacher, greetingsPart, "Spare", 2, 1, gap("cat"));
		// and the lesson "Articles" closed for her and the lesson "Travel" never opened
		UUID articles = createLesson(teacher, course, "Articles", 2);
		createAccess(course, anna, articles);
		closeLesson(course, anna, articles);
		UUID closed = createGapFillItem(teacher, createPart(teacher, articles, "Hello", 1), "Closed", 1, 1, gap("cat"));
		UUID travel = createLesson(teacher, course, "Travel", 3);
		UUID never = createGapFillItem(teacher, createPart(teacher, travel, "Hello", 1), "Never", 1, 1, gap("cat"));
		// and an item in a lesson of "English B2" open for her
		UUID b2 = createCourse(teacher, "English B2", "en", "en");
		assignCourse(b2, anna);
		UUID lessonB2 = createLesson(teacher, b2, "Verbs", 1);
		createAccess(b2, anna, lessonB2);
		UUID foreign = createGapFillItem(teacher, createPart(teacher, lessonB2, "Hello", 1), "Foreign", 1, 1,
				gap("cat"));
		// and a second student for whom "Articles" is open
		UUID boris = assignedStudent(teacher, course, "Boris Ivanov", "boris@example.com");
		createAccess(course, boris, articles);
		// and a homework of Anna
		UUID homework = createHomework(teacher, course, anna, spare);
		Snapshot before = snapshot();
		TestClient client = loggedInAs("a@example.com");
		String path = homeworkPath(course, anna);

		// when teacher A sends the requests of the scenario
		Response mixed = postJson(client, path, "{\"itemIds\": [\"%s\", \"%s\"]}".formatted(open, closed));
		Response never409 = postJson(client, path, "{\"itemIds\": [\"%s\"]}".formatted(never));
		Response put = client.put(homeworkItemPath(course, anna, homework, closed));
		Response foreignAlone = postJson(client, path, "{\"itemIds\": [\"%s\"]}".formatted(foreign));
		Response foreignSecond = postJson(client, path, "{\"itemIds\": [\"%s\", \"%s\"]}".formatted(closed, foreign));
		Response badDate = postJson(client, path,
				"{\"dueDate\": \"20.03.2026\", \"itemIds\": [\"%s\"]}".formatted(foreign));

		// then the refusals name the failing item
		assertItemError(mixed, "LESSON_NOT_OPEN", "itemIds[1]");
		assertItemError(never409, "LESSON_NOT_OPEN", "itemIds[0]");
		assertError(put, 409, "LESSON_NOT_OPEN");
		// and the item of another course is 404, and the first failing item wins
		assertError(foreignAlone, 404, "NOT_FOUND");
		assertItemError(foreignSecond, "LESSON_NOT_OPEN", "itemIds[0]");
		// and the input check comes before any item lookup
		assertErrors(badDate, List.of(error("dueDate", "INVALID_FORMAT")));
		// and nothing is created or added
		assertEquals(before, snapshot());
	}

	@Test
	@DisplayName("[homework/R3-S4] An item that is not answerable is refused")
	void anItemThatIsNotAnswerableIsRefused() {
		// given teacher A with a student, a lesson open for them holding a gap-fill, a link and an image item
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID link = createItem(open.teacher(), open.part(), "link",
				"{\"url\":\"https://example.com/page\",\"title\":\"Link title\",\"note\":\"Link note\"}", 2, "Page");
		UUID image = createItem(open.teacher(), open.part(), "image",
				"{\"mediaId\":\"" + UUID.randomUUID() + "\",\"caption\":\"Cap\"}", 3, "Picture");
		// and a homework of the student holding a second gap-fill item
		UUID second = createGapFillItem(open.teacher(), open.part(), "Second", 4, 1, gap("cat"));
		UUID homework = createHomework(open.teacher(), open.course(), open.student(), second);
		Snapshot before = snapshot();
		TestClient client = loggedInAs("a@example.com");
		String path = homeworkPath(open.course(), open.student());

		// when teacher A sends the two POST and the PUT
		Response mixed = postJson(client, path, "{\"itemIds\": [\"%s\", \"%s\"]}".formatted(open.item(), link));
		Response imageOnly = postJson(client, path, "{\"itemIds\": [\"%s\"]}".formatted(image));
		Response put = client.put(homeworkItemPath(open.course(), open.student(), homework, image));

		// then they are 409 ITEM_NOT_ANSWERABLE, the PUT with no errors property
		assertItemError(mixed, "ITEM_NOT_ANSWERABLE", "itemIds[1]");
		assertItemError(imageOnly, "ITEM_NOT_ANSWERABLE", "itemIds[0]");
		assertError(put, 409, "ITEM_NOT_ANSWERABLE");
		// and nothing is created or added
		assertEquals(before, snapshot());
	}

	@Test
	@DisplayName("[homework/R3-S5] An item of another open homework of the same student is refused, unless that homework is completed")
	void anItemOfAnotherOpenHomeworkIsRefused() {
		// given teacher A with Anna and Boris and a lesson open for both holding "One" to "Five"
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID anna = open.student();
		UUID boris = anotherOpenStudent(open, "Boris Ivanov", "boris@example.com");
		UUID one = open.item();
		UUID two = createGapFillItem(open.teacher(), open.part(), "Two", 2, 1, gap("cat"));
		UUID three = createGapFillItem(open.teacher(), open.part(), "Three", 3, 1, gap("cat"));
		UUID four = createGapFillItem(open.teacher(), open.part(), "Four", 4, 1, gap("cat"));
		UUID five = createGapFillItem(open.teacher(), open.part(), "Five", 5, 1, gap("cat"));
		// and the homework of Anna new with "One", on review with "Two", completed with "Three", new with "Five"
		Instant now = Instant.now(clock);
		createHomework(open.teacher(), open.course(), anna, null, null, null, "new", now, one);
		createHomework(open.teacher(), open.course(), anna, null, null, null, "on review", now, two);
		createHomework(open.teacher(), open.course(), anna, null, null, null, "completed", now, three);
		UUID withFive = createHomework(open.teacher(), open.course(), anna, null, null, null, "new", now, five);
		// and a homework of Boris holding "Four"
		createHomework(open.teacher(), open.course(), boris, four);
		TestClient client = loggedInAs("a@example.com");
		Snapshot before = snapshot();

		// when teacher A sends for Anna POST with ["Four", "One"], ["Two"] and ["Three"], PUT of "One", and for Boris POST ["One"]
		Response firstTaken = postJson(client, homeworkPath(open.course(), anna),
				"{\"itemIds\": [\"%s\", \"%s\"]}".formatted(four, one));
		Response onReview = postJson(client, homeworkPath(open.course(), anna),
				"{\"itemIds\": [\"%s\"]}".formatted(two));
		Response completed = postJson(client, homeworkPath(open.course(), anna),
				"{\"itemIds\": [\"%s\"]}".formatted(three));
		Response put = client.put(homeworkItemPath(open.course(), anna, withFive, one));
		Response boris201 = postJson(client, homeworkPath(open.course(), boris),
				"{\"itemIds\": [\"%s\"]}".formatted(one));

		// then the open ones are refused and the item of a completed homework and Boris's are free
		assertItemError(firstTaken, "ITEM_IN_HOMEWORK", "itemIds[1]");
		assertItemError(onReview, "ITEM_IN_HOMEWORK", "itemIds[0]");
		completed.then().statusCode(201);
		assertError(put, 409, "ITEM_IN_HOMEWORK");
		boris201.then().statusCode(201);
		// and the refused requests created nothing
		assertEquals(before.homework().size() + 2, readAllHomework().size());
		assertEquals(before.items().size() + 2, readAllHomeworkItems().size());
	}

	@Test
	@DisplayName("[homework/R3-S6] The limits of 50 items and 100 homework are refused")
	void theLimitsAreRefused() {
		// given teacher A with Anna and Boris and a lesson open for both holding 52 gap-fill items
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID anna = open.student();
		UUID boris = anotherOpenStudent(open, "Boris Ivanov", "boris@example.com");
		List<UUID> items = new ArrayList<>(List.of(open.item()));
		for (int i = 2; i <= 52; i++) {
			items.add(createGapFillItem(open.teacher(), open.part(), "Item " + i, i, 1, gap("cat")));
		}
		// and a homework of Anna holding 50 of them
		UUID full = createHomework(open.teacher(), open.course(), anna, items.subList(0, 50).toArray(UUID[]::new));
		// and 98 further homework of Anna, each holding a different item of another lesson
		UUID other = createLesson(open.teacher(), open.course(), "Other", 2);
		UUID otherPart = createPart(open.teacher(), other, "Hello", 1);
		UUID first = null;
		for (int i = 1; i <= 98; i++) {
			UUID item = createGapFillItem(open.teacher(), otherPart, "Other " + i, i, 1, gap("cat"));
			first = first == null ? item : first;
			createHomework(open.teacher(), open.course(), anna, item);
		}
		// and a homework of Boris holding 1 item
		createHomework(open.teacher(), open.course(), boris, first);
		TestClient client = loggedInAs("a@example.com");
		String path = homeworkPath(open.course(), anna);

		// when teacher A sends PUT of the 51st item, POST with the 52nd, and POST with the 51st
		Response put = client.put(homeworkItemPath(open.course(), anna, full, items.get(50)));
		Response hundredth = postJson(client, path, "{\"itemIds\": [\"%s\"]}".formatted(items.get(51)));
		Response over = postJson(client, path, "{\"itemIds\": [\"%s\"]}".formatted(items.get(50)));

		// then the PUT is refused and the homework still holds 50 items
		assertError(put, 409, "HOMEWORK_ITEM_LIMIT_REACHED");
		assertEquals(50, homeworkItemIds(full).size());
		// and the first POST is 201 and the second is 409 HOMEWORK_LIMIT_REACHED
		hundredth.then().statusCode(201);
		assertError(over, 409, "HOMEWORK_LIMIT_REACHED");
		// and Anna has 100 homework while Boris's count is unaffected
		assertEquals(100, countHomeworkOf(anna));
		assertEquals(1, countHomeworkOf(boris));
	}

	@Test
	@DisplayName("[homework/R3-S9] The limit of 100 counts only homework that is not completed")
	void theLimitCountsOnlyHomeworkThatIsNotCompleted() {
		// given teacher A with Anna and Boris assigned to a course and a lesson open for both holding free gap-fill items
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID anna = open.student();
		UUID boris = anotherOpenStudent(open, "Boris Ivanov", "boris@example.com");
		UUID freeForAnna = createGapFillItem(open.teacher(), open.part(), "Free A", 2, 1, gap("cat"));
		UUID freeForBoris = createGapFillItem(open.teacher(), open.part(), "Free B", 3, 1, gap("cat"));
		// and 100 homework of Anna, 30 of them completed and 70 new, on review or returned
		Instant now = Instant.now(clock);
		List<UUID> completed = new ArrayList<>();
		List<String> openStatuses = List.of("new", "on review", "returned");
		for (int i = 0; i < 100; i++) {
			String status = i < 30 ? "completed" : openStatuses.get(i % 3);
			UUID homework = createHomework(open.teacher(), open.course(), anna, null, null, null, status, now,
					open.item());
			if (i < 30) {
				completed.add(homework);
			}
		}
		// and 100 homework of Boris, none completed
		for (int i = 0; i < 100; i++) {
			createHomework(open.teacher(), open.course(), boris, null, null, null, openStatuses.get(i % 3), now,
					open.item());
		}
		TestClient client = loggedInAs("a@example.com");

		// when teacher A sends POST with a free item for Anna and for Boris, and then DELETE of one of Anna's completed homework
		Response forAnna = postJson(client, homeworkPath(open.course(), anna),
				"{\"itemIds\": [\"%s\"]}".formatted(freeForAnna));
		Response forBoris = postJson(client, homeworkPath(open.course(), boris),
				"{\"itemIds\": [\"%s\"]}".formatted(freeForBoris));
		Response deleted = client.delete(homeworkPath(open.course(), anna, completed.get(0)));

		// then Anna's POST is 201 (70 counted, now 71) and Boris's is 409 HOMEWORK_LIMIT_REACHED with no errors property
		forAnna.then().statusCode(201);
		assertError(forBoris, 409, "HOMEWORK_LIMIT_REACHED");
		// and the DELETE is 409 HOMEWORK_LOCKED
		assertError(deleted, 409, "HOMEWORK_LOCKED");
	}

	private long countHomeworkOf(UUID student) {
		return jdbc.sql("select count(*) from homework where student_id = :student")
				.param("student", student)
				.query(Long.class)
				.single();
	}

	@Test
	@DisplayName("[homework/R3-S7] The 409 rules are checked in order and the first failing item names the error")
	void the409RulesAreCheckedInOrder() {
		// given teacher A with a student, an open lesson holding "Free", "Taken" and a link item
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID free = open.item();
		UUID taken = createGapFillItem(open.teacher(), open.part(), "Taken", 2, 1, gap("cat"));
		UUID link = createItem(open.teacher(), open.part(), "link",
				"{\"url\":\"https://example.com/page\",\"title\":\"Link title\",\"note\":\"Link note\"}", 3, "Page");
		// and a closed lesson holding "Shut"
		UUID closed = createLesson(open.teacher(), open.course(), "Closed", 2);
		UUID shut = createGapFillItem(open.teacher(), createPart(open.teacher(), closed, "Hello", 1), "Shut", 1, 1,
				gap("cat"));
		// and the student having 100 homework, one of them holding "Taken"
		createHomework(open.teacher(), open.course(), open.student(), taken);
		UUID filler = createGapFillItem(open.teacher(), createPart(open.teacher(), closed, "More", 2), "Filler", 1, 1,
				gap("cat"));
		for (int i = 1; i < 100; i++) {
			createHomework(open.teacher(), open.course(), open.student(), filler);
		}
		TestClient client = loggedInAs("a@example.com");
		Snapshot before = snapshot();
		String path = homeworkPath(open.course(), open.student());

		// when teacher A sends POST with the five lists of the scenario
		Response shutFirst = postJson(client, path,
				"{\"itemIds\": [\"%s\", \"%s\", \"%s\"]}".formatted(free, shut, taken));
		Response linkFirst = postJson(client, path, "{\"itemIds\": [\"%s\", \"%s\"]}".formatted(link, taken));
		Response shutOnly = postJson(client, path, "{\"itemIds\": [\"%s\"]}".formatted(shut));
		Response takenOnly = postJson(client, path, "{\"itemIds\": [\"%s\"]}".formatted(taken));
		Response freeOnly = postJson(client, path, "{\"itemIds\": [\"%s\"]}".formatted(free));

		// then the item rules come first, in their order, and the limit last
		assertItemError(shutFirst, "LESSON_NOT_OPEN", "itemIds[1]");
		assertItemError(linkFirst, "ITEM_NOT_ANSWERABLE", "itemIds[0]");
		assertItemError(shutOnly, "LESSON_NOT_OPEN", "itemIds[0]");
		assertItemError(takenOnly, "ITEM_IN_HOMEWORK", "itemIds[0]");
		assertError(freeOnly, 409, "HOMEWORK_LIMIT_REACHED");
		// and nothing is created
		assertEquals(before, snapshot());
	}

	@Test
	@DisplayName("[homework/R3-S8] A homework that is not new refuses every edit, add, remove and delete")
	void aHomeworkThatIsNotNewRefusesEveryWrite() {
		// given teacher A with a student and a lesson open for them holding "One", "Two" and "Three"
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID one = open.item();
		UUID two = createGapFillItem(open.teacher(), open.part(), "Two", 2, 1, gap("cat"));
		UUID three = createGapFillItem(open.teacher(), open.part(), "Three", 3, 1, gap("cat"));
		// and three homework with the statuses on review, returned and completed, each holding "One"
		Instant created = Instant.now(clock);
		List<String> statuses = List.of("on review", "returned", "completed");
		List<UUID> homework = new ArrayList<>();
		for (String status : statuses) {
			homework.add(createHomework(open.teacher(), open.course(), open.student(), SECRET_TITLE,
					SECRET_INSTRUCTION, "2026-03-20", status, created, one));
		}
		// and the clock moved on
		testClock().advance(Duration.ofHours(1));
		TestClient client = loggedInAs("a@example.com");
		Snapshot before = snapshot();

		// when teacher A sends the four writes and the read for each of them
		List<Response> writes = new ArrayList<>();
		List<Response> reads = new ArrayList<>();
		for (UUID id : homework) {
			String path = homeworkPath(open.course(), open.student(), id);
			writes.add(patchJson(client, path, VALID_PATCH));
			writes.add(client.put(homeworkItemPath(open.course(), open.student(), id, three)));
			writes.add(client.delete(homeworkItemPath(open.course(), open.student(), id, one)));
			writes.add(client.delete(path));
			writes.add(client.put(homeworkItemPath(open.course(), open.student(), id, one)));
			reads.add(client.get(path));
		}
		// and DELETE of "Two" and PUT of an unknown item through the homework on review
		Response notInIt = client.delete(homeworkItemPath(open.course(), open.student(), homework.get(0), two));
		Response unknownItem = client.put(
				homeworkItemPath(open.course(), open.student(), homework.get(0), UUID.randomUUID()));

		// then every write is 409 HOMEWORK_LOCKED with no errors property
		for (Response response : writes) {
			assertError(response, 409, "HOMEWORK_LOCKED");
		}
		// and the reads are 200 with the stored status and the item
		for (int i = 0; i < statuses.size(); i++) {
			reads.get(i).then().statusCode(200);
			JsonNode body = tree(reads.get(i));
			assertEquals(statuses.get(i), body.get("status").asString());
			assertEquals(1, body.get("items").size());
			assertEquals(one.toString(), body.get("items").get(0).get("itemId").asString());
		}
		// and the 404 comes before HOMEWORK_LOCKED
		assertError(notInIt, 404, "NOT_FOUND");
		assertError(unknownItem, 404, "NOT_FOUND");
		// and nothing changed, updated_at included
		assertEquals(before, snapshot());
	}

	@Test
	@DisplayName("[api-errors/R2-S7] Homework create item rules name the failing item")
	void homeworkCreateItemRulesNameTheFailingItem() {
		// given teacher A with a student, a lesson open for them holding a gap-fill item and one closed holding another
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID closed = createLesson(open.teacher(), open.course(), "Closed", 2);
		UUID shut = createGapFillItem(open.teacher(), createPart(open.teacher(), closed, "Hello", 1), "Shut", 1, 1,
				gap("cat"));
		UUID spare = createGapFillItem(open.teacher(), open.part(), "Spare", 2, 1, gap("cat"));
		UUID homework = createHomework(open.teacher(), open.course(), open.student(), spare);
		TestClient client = loggedInAs("a@example.com");

		// when teacher A creates a homework with the open and the closed item, and sends PUT of the closed item
		Response create = postJson(client, homeworkPath(open.course(), open.student()),
				"{\"itemIds\": [\"%s\", \"%s\"]}".formatted(open.item(), shut));
		Response put = client.put(homeworkItemPath(open.course(), open.student(), homework, shut));

		// then the create names itemIds[1] and the PUT has no errors property
		assertItemError(create, "LESSON_NOT_OPEN", "itemIds[1]");
		assertError(put, 409, "LESSON_NOT_OPEN");
	}
}
