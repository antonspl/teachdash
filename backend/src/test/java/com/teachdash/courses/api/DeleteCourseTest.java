package com.teachdash.courses.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.emptyOrNullString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.locks.LockSupport;

import javax.sql.DataSource;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import io.restassured.RestAssured;
import io.restassured.response.Response;

import com.teachdash.answers.support.HeldLock;
import com.teachdash.answers.support.VoiceAnswersApiTest;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.PhotoFixtures;
import com.teachdash.support.TestClient;

/** courses R6. */
class DeleteCourseTest extends VoiceAnswersApiTest {

	private static final String COURSES = "/api/teacher/courses";

	private static final String LOCK_ITEM = "select 1 from items where id = ? for update";

	private static final Duration REQUEST_LIMIT = Duration.ofSeconds(30);

	private static final Duration WAIT_LIMIT = Duration.ofSeconds(20);

	@Autowired
	private DataSource dataSource;

	private static String course(Object courseId) {
		return COURSES + "/" + courseId;
	}

	private static Map<String, Object> newCourse(String title, String instruction, String target) {
		Map<String, Object> body = new HashMap<>();
		body.put("title", title);
		body.put("instructionLanguage", instruction);
		body.put("targetLanguage", target);
		return body;
	}

	/** The stored rows below a course and its assignments, as "lessons|parts|items|assignments|access|answers". */
	private String stored(UUID courseId) {
		return jdbc.sql("""
				select (select count(*) from lessons where course_id = :c)
				    || '|' || (select count(*) from parts p join lessons l on l.id = p.lesson_id where l.course_id = :c)
				    || '|' || (select count(*) from items i join parts p on p.id = i.part_id
				               join lessons l on l.id = p.lesson_id where l.course_id = :c)
				    || '|' || (select count(*) from course_assignments where course_id = :c)
				    || '|' || (select count(*) from lesson_access where course_id = :c)
				    || '|' || (select count(*) from answers where course_id = :c)
				""")
				.param("c", courseId)
				.query(String.class)
				.single();
	}

	private boolean courseStored(UUID courseId) {
		return jdbc.sql("select count(*) from courses where id = :id").param("id", courseId)
				.query(Long.class).single() > 0;
	}

	private long countUsers(UUID... ids) {
		return jdbc.sql("select count(*) from users where id in (:ids)")
				.param("ids", List.of(ids))
				.query(Long.class)
				.single();
	}

	private long countTeacherStudents(UUID teacherId) {
		return jdbc.sql("select count(*) from teacher_students where teacher_id = :teacher")
				.param("teacher", teacherId)
				.query(Long.class)
				.single();
	}

	private void assertForeignNotFound(Response response) {
		response.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")))
				.body(not(containsString("Грамматика")))
				.body(not(containsString("Падежи")));
	}

	@Test
	@DisplayName("[courses/R6-S1] Deleting a course deletes everything under it, in en and ru courses")
	void deletingACourseDeletesEverythingUnderIt() {
		// given a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a lesson, a part and an item
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID hello = createPart(teacherA, greetings, "Hello", 1);
		UUID cats = createGapFillItem(teacherA, hello, "Cats", 1, 1, gap("cat"));
		// and the course "Литература 9 класс" (instruction "ru", no target) with a lesson "Басни Крылова", a part "Разминка" and an item "Стрекоза"
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID warmUp = createPart(teacherA, fables, "Разминка", 1);
		UUID dragonfly = createGapFillItem(teacherA, warmUp, "Стрекоза", 1, 1, gap("лето"));
		// and a course "Maths" with a lesson
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		createLesson(teacherA, maths, "Algebra", 1);
		// and the students "Anna" and "Борис" assigned to "English B1" and "Борис" also to "Литература 9 класс", the lessons open for them, and answers of both in the items
		UUID anna = assignedStudent(teacherA, english, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacherA, english, "Борис", "boris@example.com");
		assignCourse(literature, boris);
		createAccess(english, anna, greetings);
		createAccess(english, boris, greetings);
		createAccess(literature, boris, fables);
		createAnswer(anna, cats, "correct", "[\"cat\"]");
		createAnswer(boris, cats, "wrong", "[\"dog\"]");
		createAnswer(boris, dragonfly, "wrong", "[\"зима\"]");
		// and teacher B with a course with a lesson, an assigned student, access and an answer
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		Open other = openGapFillFor(teacherB, "Грамматика", "ru", null, "Вера", "vera@example.com", "Падежи",
				gap("кот"));
		createAnswer(other.student(), other.item(), "wrong", "[\"пёс\"]");
		String mathsBefore = stored(maths);
		String otherBefore = stored(other.course());
		TestClient teacher = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");

		// when teacher A deletes "English B1" and then "Литература 9 класс"
		var first = teacher.delete(course(english));
		var second = teacher.delete(course(literature));

		// then both responses are 204 with an empty body
		first.then().statusCode(204).body(emptyOrNullString());
		second.then().statusCode(204).body(emptyOrNullString());
		// and no lesson, part, item, assignment, access or answer of the two courses is stored
		assertEquals("0|0|0|0|0|0", stored(english));
		assertEquals("0|0|0|0|0|0", stored(literature));
		assertEquals(false, courseStored(english));
		assertEquals(false, courseStored(literature));
		// and "Anna" and "Борис" are still stored and still teacher A's students
		assertEquals(2, countUsers(anna, boris));
		assertEquals(2, countTeacherStudents(teacherA));
		// and neither student's course list shows the deleted courses and their student content is 404
		assertEmptyList(listCourses(annaClient));
		assertEmptyList(listCourses(borisClient));
		assertHidden(read(annaClient, english, greetings));
		assertHidden(read(borisClient, english, greetings));
		assertHidden(read(borisClient, literature, fables));
		// and "Maths" with its lesson and teacher B's course with all its data are exactly as before
		assertEquals(mathsBefore, stored(maths));
		assertEquals(otherBefore, stored(other.course()));
	}

	@Test
	@DisplayName("[courses/R6-S2] The file links go and the files stay for the cleanup job")
	void theFileLinksGoAndTheFilesStayForTheCleanupJob() {
		// given a logged-in teacher A with a course whose item has an image linked
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen first = openVoiceLesson(teacherA, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID firstItem = createGapFillItem(teacherA, first.part(), "Cats", 1, 1, gap("cat"));
		Row image = files().createLibraryImage(teacherA, PhotoFixtures.png(300), "image/png", Instant.now(clock));
		linkItem(firstItem, image);
		// and a student's answer in it with a file linked
		Row answerFile = files().linkedFile(first.student(), teacherA, firstItem, PhotoFixtures.png(301));
		// and a second course of teacher A with an item that links its own file
		VoiceOpen second = openVoiceLesson(teacherA, "Литература 9 класс", "ru", null, "Борис", "boris@example.com");
		UUID secondItem = createGapFillItem(teacherA, second.part(), "Стрекоза", 1, 1, gap("лето"));
		Row ownImage = files().createLibraryImage(teacherA, PhotoFixtures.png(302), "image/png", Instant.now(clock));
		linkItem(secondItem, ownImage);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A deletes the first course
		var response = teacher.delete(course(first.course()));

		// then the response is 204
		response.then().statusCode(204);
		// and no item_media or answer_media link of the course is stored
		assertEquals(0, jdbc.sql("select count(*) from item_media where item_id = :item").param("item", firstItem)
				.query(Long.class).single());
		assertEquals(0, countRows("answer_media"));
		// and both stored files and their records are still stored
		for (Row file : List.of(image, answerFile)) {
			assertTrue(files().rowExists(file.id()));
			assertTrue(files().bytesExist(file));
		}
		// and the second course's link is unchanged
		assertEquals(List.of(ownImage.id()), jdbc.sql("select media_id from item_media where item_id = :item")
				.param("item", secondItem).query(UUID.class).list());
		assertTrue(files().rowExists(ownImage.id()));
		assertTrue(files().bytesExist(ownImage));
	}

	private void linkItem(UUID item, Row file) {
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", item)
				.param("media", file.id())
				.update();
	}

	@Test
	@DisplayName("[courses/R6-S3] A deleted course leaves the list, and its title and its slot are free")
	void aDeletedCourseLeavesTheListAndItsTitleAndSlotAreFree() {
		// given a logged-in teacher A with 20 courses including "English B1" (and a student assigned to it)
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		for (int i = 1; i <= 19; i++) {
			createCourse(teacherA, "Курс " + i, "ru", null);
		}
		assignedStudent(teacherA, english, "Anna", "anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A deletes "English B1", lists the courses, and then creates a course "English B1"
		var deleted = teacher.delete(course(english));
		var listed = teacher.getWithQuery(COURSES, "size", "100");
		var created = teacher.post(COURSES, newCourse("English B1", "en", "en"));

		// then the delete is 204
		deleted.then().statusCode(204);
		// and the list has 19 courses without "English B1"
		listed.then().statusCode(200)
				.body("total", equalTo(19))
				.body("items", hasSize(19))
				.body("items.title", not(org.hamcrest.Matchers.hasItem("English B1")));
		// and the create is 201 (no TITLE_TAKEN, no COURSE_LIMIT_REACHED), after which the teacher has 20 courses
		created.then().statusCode(201).body("title", equalTo("English B1"));
		assertEquals(20, countCourses(teacherA));
	}

	@Test
	@DisplayName("[courses/R6-S4] Another teacher's, unknown and malformed ids are not found")
	void anotherTeachersUnknownAndMalformedIdsAreNotFound() {
		// given teacher A logged in with the courses "English B1" and "Maths"
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		// and a course "Грамматика" of teacher B with a lesson "Падежи" open for a student
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID cases = createLesson(teacherB, grammar, "Падежи", 1);
		UUID vera = assignedStudent(teacherB, grammar, "Вера", "vera@example.com");
		createAccess(grammar, vera, cases);
		String grammarBefore = stored(grammar);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A deletes teacher B's course, a course with an unknown id and the course id "not-a-uuid"
		List<Response> responses = List.of(
				teacher.delete(course(grammar)),
				teacher.delete(course(UUID.randomUUID())),
				teacher.delete(course("not-a-uuid")));

		// then all three responses are 404 with code NOT_FOUND and no errors property, none containing "Грамматика" or "Падежи"
		responses.forEach(this::assertForeignNotFound);
		// and both of teacher A's courses and all of teacher B's data are still stored
		assertEquals(true, courseStored(english));
		assertEquals(true, courseStored(maths));
		assertEquals(true, courseStored(grammar));
		assertEquals(grammarBefore, stored(grammar));
	}

	@Test
	@DisplayName("[courses/R6-S5] Only active teachers delete courses, and role and session errors come first")
	void onlyActiveTeachersDeleteCoursesAndRoleAndSessionErrorsComeFirst() {
		// given a course of teacher A, a logged-in admin, a logged-in student
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		TestClient admin = loggedInAdmin();
		createStudent("student@example.com", "student-pass-1");
		TestClient student = loggedInAs("student@example.com");
		// and a logged-in teacher A who is then deactivated
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		// and a client with a CSRF cookie and no session, a client with neither session nor CSRF token, and a logged-in teacher B
		TestClient anonymous = newClient();
		createTeacher("b@example.com", TEACHER_PASSWORD);
		TestClient withoutCsrf = loggedInAs("b@example.com").withoutCsrfHeader();

		// when the admin, the student, teacher A and the client each delete the course
		String path = course(course);
		var adminResponse = admin.delete(path);
		var studentResponse = student.delete(path);
		var deactivatedResponse = deactivated.delete(path);
		var anonymousResponse = anonymous.delete(path);
		// and the client with neither session nor CSRF token deletes it
		var bareResponse = RestAssured.given().port(port).delete(path);
		// and teacher B deletes it without a CSRF token
		var csrfResponse = withoutCsrf.delete(path);
		// and the admin and teacher A each delete the course id "not-a-uuid"
		var adminMalformed = admin.delete(course("not-a-uuid"));
		var deactivatedMalformed = deactivated.delete(course("not-a-uuid"));

		// then the admin's and the student's responses are 403 FORBIDDEN
		for (Response response : List.of(adminResponse, studentResponse)) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's are 401 UNAUTHENTICATED
		for (Response response : List.of(deactivatedResponse, anonymousResponse)) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher B's and the client's with neither session nor CSRF token are 403 CSRF_INVALID
		for (Response response : List.of(csrfResponse, bareResponse)) {
			response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		}
		// and for the malformed id the admin's response is 403 and teacher A's is 401 (neither is a 404)
		adminMalformed.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedMalformed.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and the course is still stored
		assertEquals(true, courseStored(course));
	}

	@Test
	@DisplayName("[courses/R6-S6] A second delete is not found")
	void aSecondDeleteIsNotFound() {
		// given a logged-in teacher A with a course and a student assigned to it
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		assignedStudent(teacherA, course, "Anna", "anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A deletes the course twice
		var first = teacher.delete(course(course));
		var second = teacher.delete(course(course));

		// then the first response is 204
		first.then().statusCode(204);
		// and the second is 404 with code NOT_FOUND and no errors property
		second.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")));
	}

	@Test
	@DisplayName("[courses/R6-S7] A submit arriving during a course delete")
	void aSubmitArrivingDuringACourseDelete() throws Exception {
		// given a logged-in student "Anna Smith" and a student "Борис" assigned to the course "English B1" of teacher A, the lesson "Greetings" open for both, holding the gap-fill item "Cats" with the gap ("cat"), Борис's stored answer ["dog"], no answer of Anna in this course
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID boris = anotherOpenStudent(open, "Борис", "boris@example.com");
		createAnswer(boris, open.item(), "wrong", "[\"dog\"]");
		// and a stored answer of Anna in a second course of teacher A
		UUID course2 = createCourse(open.teacher(), "English B2", "en", "en");
		assignCourse(course2, open.student());
		UUID part2 = createPart(open.teacher(), createLesson(open.teacher(), course2, "Food", 1), "Fruit", 1);
		UUID item2 = createGapFillItem(open.teacher(), part2, "Dogs", 1, 1, gap("dog"));
		createAnswer(open.student(), item2, "correct", "[\"dog\"]");
		TestClient anna = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when the test holds the item row FOR UPDATE, Anna submits ["cat"], teacher A deletes "English B1", and the test releases the lock after seeing both wait
		Response submit;
		Response delete;
		boolean deleteWaited;
		try (HeldLock lock = new HeldLock(dataSource, LOCK_ITEM, open.item())) {
			ExecutorService pool = Executors.newFixedThreadPool(2);
			try {
				Set<Integer> waiting = new HashSet<>();
				Future<Response> submitRequest = pool.submit(
						() -> submit(anna, open.course(), open.lesson(), open.item(), "cat"));
				lock.awaitNewWaiter(jdbc, waiting, "the submit", submitRequest);
				Future<Response> deleteRequest = pool.submit(() -> teacher.delete(course(open.course())));
				deleteWaited = awaitWaiterOrEnd(lock, waiting, deleteRequest);
				lock.release();
				submit = responseOf("the submit", submitRequest);
				delete = responseOf("the delete", deleteRequest);
			}
			finally {
				lock.release();
				pool.shutdownNow();
				if (!pool.awaitTermination(REQUEST_LIMIT.toSeconds(), TimeUnit.SECONDS)) {
					throw new AssertionError("a request did not end within " + REQUEST_LIMIT + " after the race");
				}
			}
		}
		// and then Anna submits ["cat"] again
		var again = submit(anna, open.course(), open.lesson(), open.item(), "cat");

		// then the first submit is 200 or the uniform 404 (never a 500)
		assertAll(
				() -> assertEquals(204, delete.statusCode(), described("the delete", delete)),
				() -> assertTrue(submit.statusCode() == 200
						|| (submit.statusCode() == 404 && "NOT_FOUND".equals(submit.jsonPath().getString("code"))),
						described("the submit", submit)));
		// and the delete is 204 after it was seen waiting
		assertTrue(deleteWaited, "the delete was not seen waiting for the held lock");
		// and no answer, lesson_access row or assignment of the course exists
		assertEquals("0|0|0|0|0|0", stored(open.course()));
		// and the second submit is the uniform 404
		assertNotFoundResponse(again);
		// and Anna's answer in the second course is unchanged
		var kept = readAnswer(open.student(), item2);
		assertNotNull(kept, "Anna's answer in the second course is gone");
		assertEquals("[\"dog\"]", kept.answer().replace(" ", ""));
	}

	/**
	 * Waits until a backend not in {@code known} waits behind the lock (true), or the request ends first (false). A
	 * stub that answers at once ends without waiting; the test then fails at its THEN step, not here.
	 */
	private boolean awaitWaiterOrEnd(HeldLock lock, Set<Integer> known, Future<?> request) {
		long deadline = System.nanoTime() + WAIT_LIMIT.toNanos();
		while (System.nanoTime() < deadline) {
			Set<Integer> now = lock.waiters(jdbc);
			now.removeAll(known);
			if (!now.isEmpty()) {
				known.addAll(now);
				return true;
			}
			if (request.isDone()) {
				return false;
			}
			LockSupport.parkNanos(Duration.ofMillis(5).toNanos());
		}
		throw new AssertionError("the delete was not seen waiting for the held lock within " + WAIT_LIMIT);
	}

	private static Response responseOf(String name, Future<Response> request) throws Exception {
		try {
			return request.get(REQUEST_LIMIT.toSeconds(), TimeUnit.SECONDS);
		}
		catch (TimeoutException e) {
			throw new AssertionError(name + " did not end within " + REQUEST_LIMIT, e);
		}
	}

	private static String described(String name, Response response) {
		return name + " answered " + response.statusCode() + " " + response.asString();
	}
}
