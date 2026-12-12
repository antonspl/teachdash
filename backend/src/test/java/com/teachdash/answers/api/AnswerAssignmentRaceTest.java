package com.teachdash.answers.api;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.time.Duration;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import javax.sql.DataSource;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.answers.support.AnswersApiTest;
import com.teachdash.answers.support.HeldLock;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/**
 * answers R6: a submit racing the end of the student's assignment. Each test holds one row lock in its own transaction,
 * starts the two requests one after the other, waits until each is seen waiting behind that lock (directly or through
 * the other request) and then releases it. The red form relies on the default deadlock_timeout of 1 s.
 */
class AnswerAssignmentRaceTest extends AnswersApiTest {

	private static final Duration REQUEST_LIMIT = Duration.ofSeconds(30);

	private static final String LOCK_ITEM = "select 1 from items where id = ? for update";

	private static final String LOCK_ACCESS = """
			select 1 from lesson_access where course_id = ? and student_id = ? and lesson_id = ? for share
			""";

	@Autowired
	private DataSource dataSource;

	private record Raced(
			Response first,
			Response second) {
	}

	/** Starts the first request, waits until it waits behind the lock, then the same for the second, then releases. */
	private Raced race(
			HeldLock lock,
			String firstName,
			Callable<Response> first,
			String secondName,
			Callable<Response> second) throws Exception {
		ExecutorService pool = Executors.newFixedThreadPool(2);
		try {
			Set<Integer> waiting = new HashSet<>();
			Future<Response> firstRequest = pool.submit(first);
			lock.awaitNewWaiter(jdbc, waiting, firstName, firstRequest);
			Future<Response> secondRequest = pool.submit(second);
			lock.awaitNewWaiter(jdbc, waiting, secondName, secondRequest);
			lock.release();
			return new Raced(responseOf(firstName, firstRequest), responseOf(secondName, secondRequest));
		}
		finally {
			lock.release();
			pool.shutdownNow();
			if (!pool.awaitTermination(REQUEST_LIMIT.toSeconds(), TimeUnit.SECONDS)) {
				throw new AssertionError("a request did not end within " + REQUEST_LIMIT + " after the race");
			}
		}
	}

	private static Response responseOf(String name, Future<Response> request)
			throws InterruptedException, ExecutionException {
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

	private long countInCourse(String table, UUID student, UUID course) {
		return jdbc.sql("select count(*) from " + table + " where student_id = :student and course_id = :course")
				.param("student", student)
				.param("course", course)
				.query(Long.class)
				.single();
	}

	/** No answer, access row or assignment of the student exists in the course. */
	private void assertNothingLeft(UUID student, UUID course) {
		assertAll(
				() -> assertEquals(0, countInCourse("answers", student, course), "answers of the student"),
				() -> assertEquals(0, countInCourse("lesson_access", student, course), "lesson_access of the student"),
				() -> assertEquals(0, countInCourse("course_assignments", student, course),
						"assignment of the student"));
	}

	private void assertAnswerKept(UUID student, UUID item, String expectedAnswer) {
		AnswerRow row = readAnswer(student, item);
		assertNotNull(row, "the answer of another student or course is gone");
		assertEquals(expectedAnswer, row.answer().replace(" ", ""));
	}

	@Test
	@DisplayName("[answers/R6-S1] An unassign arriving during a first submit")
	void anUnassignArrivingDuringAFirstSubmit() throws Exception {
		// given a logged-in student "Anna Smith" and a student "Борис" assigned to the course "English B1" of teacher A, the lesson open for both, holding the gap-fill item "Cats" with the gap ("cat"), Борис's stored answer ["dog"], no answer of Anna in this course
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

		// when the test holds the item row FOR UPDATE, Anna submits ["cat"], teacher A removes Anna's assignment to the course, and the test releases the lock after seeing both wait
		Raced raced;
		try (HeldLock lock = new HeldLock(dataSource, LOCK_ITEM, open.item())) {
			raced = race(lock,
					"the submit", () -> submit(anna, open.course(), open.lesson(), open.item(), "cat"),
					"the unassign", () -> teacher.delete(
							"/api/teacher/courses/" + open.course() + "/students/" + open.student()));
		}

		// then the submit is 200 and the unassign is 204
		assertAll(
				() -> assertEquals(200, raced.first().statusCode(), described("the submit", raced.first())),
				() -> assertEquals(204, raced.second().statusCode(), described("the unassign", raced.second())));
		// and no answer, lesson_access row or assignment of Anna exists in the course
		assertNothingLeft(open.student(), open.course());
		// and Борис's answer ["dog"] and Anna's answer in the second course are unchanged
		assertAnswerKept(boris, open.item(), "[\"dog\"]");
		assertAnswerKept(open.student(), item2, "[\"dog\"]");
	}

	@Test
	@DisplayName("[answers/R6-S2] A student removal arriving during a first submit")
	void aStudentRemovalArrivingDuringAFirstSubmit() throws Exception {
		// given a logged-in student "Борис Иванов" and a student "Anna" assigned to the course "Английский B1" of teacher A, the lesson open for both, holding the gap-fill item "Кошки" with the gap ("cat"), Anna's stored answer ["dog"], and no answer of Борис
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		Open open = openGapFillFor(teacher, "Английский B1", "ru", "en", "Борис Иванов", "boris@example.com", "Кошки",
				gap("cat"));
		UUID anna = anotherOpenStudent(open, "Anna", "anna@example.com");
		createAnswer(anna, open.item(), "wrong", "[\"dog\"]");
		TestClient boris = loggedInAs("boris@example.com");
		TestClient teacherClient = loggedInAs("a@example.com");

		// when the test holds the item row FOR UPDATE, Борис submits ["cat"], teacher A removes Борис from their students, and the test releases the lock after seeing both wait
		Raced raced;
		try (HeldLock lock = new HeldLock(dataSource, LOCK_ITEM, open.item())) {
			raced = race(lock,
					"the submit", () -> submit(boris, open.course(), open.lesson(), open.item(), "cat"),
					"the removal", () -> teacherClient.delete("/api/teacher/students/" + open.student()));
		}

		// then the submit is 200 and the removal is 204
		assertAll(
				() -> assertEquals(200, raced.first().statusCode(), described("the submit", raced.first())),
				() -> assertEquals(204, raced.second().statusCode(), described("the removal", raced.second())));
		// and no answer, lesson_access row or assignment of Борис exists
		assertNothingLeft(open.student(), open.course());
		// and Anna's answer ["dog"] is unchanged
		assertAnswerKept(anna, open.item(), "[\"dog\"]");
	}

	@Test
	@DisplayName("[answers/R6-S3] A teacher deactivation arriving during a first submit")
	void aTeacherDeactivationArrivingDuringAFirstSubmit() throws Exception {
		// given a logged-in student "Anna Smith" assigned to a course of teacher A, with a lesson open holding a gap-fill item with the gap ("cat"), no answer of Anna
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		TestClient anna = loggedInAs("anna@example.com");
		// and a student "Вера" of teacher B with a stored answer
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		Open other = openGapFillFor(teacherB, "Грамматика", "ru", "en", "Вера", "vera@example.com", "Кот", gap("cat"));
		createAnswer(other.student(), other.item(), "wrong", "[\"dog\"]");
		TestClient admin = loggedInAdmin();

		// when the test holds the item row FOR UPDATE, Anna submits ["cat"], the admin deactivates teacher A, and the test releases the lock after seeing both wait
		Raced raced;
		try (HeldLock lock = new HeldLock(dataSource, LOCK_ITEM, open.item())) {
			raced = race(lock,
					"the submit", () -> submit(anna, open.course(), open.lesson(), open.item(), "cat"),
					"the deactivation", () -> admin.post("/api/admin/teachers/" + open.teacher() + "/deactivate"));
		}

		// then the submit is 200 and the deactivation is 204
		assertAll(
				() -> assertEquals(200, raced.first().statusCode(), described("the submit", raced.first())),
				() -> assertEquals(204, raced.second().statusCode(), described("the deactivation", raced.second())));
		// and no answer, lesson_access row or assignment of Anna exists
		assertNothingLeft(open.student(), open.course());
		// and Вера's answer is unchanged
		assertAnswerKept(other.student(), other.item(), "[\"dog\"]");
	}

	@Test
	@DisplayName("[answers/R6-S4] A submit arriving while the ending is already in progress")
	void aSubmitArrivingWhileTheEndingIsAlreadyInProgress() throws Exception {
		// given a logged-in student "Борис" assigned to a course of teacher A with a lesson open holding the gap-fill item "Кошки" with the gap ("кот"), no answer of Борис
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		Open open = openGapFillFor(teacher, "Английский B1", "ru", "en", "Борис", "boris@example.com", "Кошки",
				gap("кот"));
		TestClient boris = loggedInAs("boris@example.com");
		TestClient teacherClient = loggedInAs("a@example.com");

		// when the test holds a FOR SHARE lock on Борис's lesson_access row, teacher A removes Борис's assignment, then Борис submits ["кот"], and the test releases the lock after seeing both wait
		Raced raced;
		try (HeldLock lock = new HeldLock(dataSource, LOCK_ACCESS, open.course(), open.student(), open.lesson())) {
			raced = race(lock,
					"the unassign", () -> teacherClient.delete(
							"/api/teacher/courses/" + open.course() + "/students/" + open.student()),
					"the submit", () -> submit(boris, open.course(), open.lesson(), open.item(), "кот"));
		}

		// then the unassign is 204 and the submit is the uniform 404
		assertAll(
				() -> assertEquals(204, raced.first().statusCode(), described("the unassign", raced.first())),
				() -> assertEquals(404, raced.second().statusCode(), described("the submit", raced.second())),
				() -> assertEquals("NOT_FOUND", raced.second().jsonPath().getString("code"),
						described("the submit", raced.second())));
		// and no answer, lesson_access row or assignment of Борис exists
		assertNothingLeft(open.student(), open.course());
	}
}
