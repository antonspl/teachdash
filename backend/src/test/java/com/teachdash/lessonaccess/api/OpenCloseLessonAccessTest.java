package com.teachdash.lessonaccess.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.emptyOrNullString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.lessonaccess.support.LessonAccessApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

/** lesson-access R1. */
class OpenCloseLessonAccessTest extends LessonAccessApiTest {

	private static final String PASSWORD = "teacher-pass-1";

	@Test
	@DisplayName("[lesson-access/R1-S1] Open an English lesson and a Cyrillic lesson of a Russian course")
	void openAnEnglishLessonAndACyrillicLessonOfARussianCourse() {
		// given a logged-in teacher A with the course "English B1" with the lessons "Greetings" and "Food", the student "Anna Smith" assigned to it, and the clock fixed
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID anna = teacherStudent(teacherA, "Anna Smith", "anna@example.com");
		assignCourse(english, anna);
		// and also a course "Литература 9 класс" with the lesson "Басни Крылова" and the student "Анна Иванова" assigned to it
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID annaIvanova = teacherStudent(teacherA, "Анна Иванова", "anna.ivanova@example.com");
		assignCourse(literature, annaIvanova);
		TestClient teacher = loggedInAs("a@example.com");
		Instant now = Instant.now(clock);

		// when teacher A opens "Greetings" for the student
		var response = open(teacher, english, anna, greetings);

		// then the response is 204 with an empty body
		response.then().statusCode(204).body(emptyOrNullString());
		// and exactly one access is stored, for that course, student and lesson, with openedAt equal to the fixed clock value
		assertEquals(List.of(new AccessRow(english, anna, greetings, now)), readAccess());
		// and "Food" is still closed
		assertTrue(readAccess().stream().noneMatch(r -> r.lessonId().equals(food)));

		// when teacher A opens that lesson of the Russian course for "Анна Иванова"
		var russian = open(teacher, literature, annaIvanova, fables);

		// then the response is 204 with an empty body, and the lesson is stored as open for her
		russian.then().statusCode(204).body(emptyOrNullString());
		assertEquals(Set.of(key(english, anna, greetings), key(literature, annaIvanova, fables)), accessKeys());
	}

	@Test
	@DisplayName("[lesson-access/R1-S2] Opening again is a no-op, close then open gives a new time")
	void openingAgainIsANoOpCloseThenOpenGivesANewTime() {
		// given a logged-in teacher A with a course, a lesson and an assigned student, the lesson opened at a time T, and the clock advanced by one hour
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(course, anna);
		Instant opened = Instant.now(clock);
		createAccess(course, anna, lesson, opened);
		testClock().advance(Duration.ofHours(1));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A opens the lesson for the student again, then the clock advances by another hour, and teacher A closes the lesson and opens it again
		var repeat = open(teacher, course, anna, lesson);
		List<AccessRow> afterRepeat = readAccess();
		testClock().advance(Duration.ofHours(1));
		var close = close(teacher, course, anna, lesson);
		var reopen = open(teacher, course, anna, lesson);

		// then all responses are 204 with an empty body
		for (Response response : List.of(repeat, close, reopen)) {
			response.then().statusCode(204).body(emptyOrNullString());
		}
		// and after the first repeat exactly one access was stored with openedAt T
		assertEquals(List.of(new AccessRow(course, anna, lesson, opened)), afterRepeat);
		// and after the second open exactly one access is stored and its openedAt is T plus 2 hours
		assertEquals(List.of(new AccessRow(course, anna, lesson, opened.plus(Duration.ofHours(2)))), readAccess());
	}

	@Test
	@DisplayName("[lesson-access/R1-S3] Close a lesson, also when it is already closed")
	void closeALessonAlsoWhenItIsAlreadyClosed() {
		// given a logged-in teacher A with a course with the lessons "Greetings", "Food" and "Travel", and the students "Anna" and "Борис" assigned to it
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		UUID food = createLesson(teacherA, course, "Food", 2);
		UUID travel = createLesson(teacherA, course, "Travel", 3);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		assignCourse(course, anna);
		assignCourse(course, boris);
		// with "Greetings" and "Food" open for "Anna", "Greetings" open for "Борис" and "Travel" closed for both
		createAccess(course, anna, greetings);
		createAccess(course, anna, food);
		createAccess(course, boris, greetings);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A closes "Greetings" for "Anna", then closes it for "Anna" again, and then closes "Travel" for "Anna"
		var first = close(teacher, course, anna, greetings);
		var second = close(teacher, course, anna, greetings);
		var third = close(teacher, course, anna, travel);

		// then all three responses are 204 with an empty body
		for (Response response : List.of(first, second, third)) {
			response.then().statusCode(204).body(emptyOrNullString());
		}
		// and "Anna" has only "Food" open, and "Борис" still has "Greetings" open
		assertEquals(Set.of(key(course, anna, food), key(course, boris, greetings)), accessKeys());
	}

	@Test
	@DisplayName("[lesson-access/R1-S4] Access is independent per student, lesson and course")
	void accessIsIndependentPerStudentLessonAndCourse() {
		// given a logged-in teacher A with the courses "English B1" (lessons "Greetings" and "Food") and "Литература 9 класс" (lesson "Басни Крылова")
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		// and the students "Anna" (assigned to both courses) and "Борис" (assigned to "English B1" only)
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		assignCourse(english, anna);
		assignCourse(literature, anna);
		assignCourse(english, boris);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A opens "Greetings" for "Anna" and for "Борис", "Food" for "Anna", and "Басни Крылова" for "Anna", and then closes "Greetings" for "Борис"
		List<Response> responses = List.of(
				open(teacher, english, anna, greetings),
				open(teacher, english, boris, greetings),
				open(teacher, english, anna, food),
				open(teacher, literature, anna, fables),
				close(teacher, english, boris, greetings));

		// then all responses are 204
		for (Response response : responses) {
			response.then().statusCode(204);
		}
		// and exactly three accesses are stored
		assertEquals(Set.of(key(english, anna, greetings), key(english, anna, food), key(literature, anna, fables)),
				accessKeys());
		assertEquals(3, countAccess());
	}

	/** Data of R1-S5 and R1-S6: teacher A's courses and students, and teacher B's course and student. */
	private record Fixture(
			UUID english,
			UUID greetings,
			UUID maths,
			UUID algebra,
			UUID grammar,
			UUID verb,
			UUID anna,
			UUID vera,
			UUID dina,
			UUID boris,
			UUID admin) {
	}

	private Fixture notFoundFixture() {
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID vera = teacherStudent(teacherA, "Вера", "vera@example.com");
		UUID dina = teacherStudent(teacherA, "Дина", "dina@example.com");
		assignCourse(english, anna);
		assignCourse(maths, anna);
		assignCourse(maths, dina);
		UUID boris = teacherStudent(teacherB, "Борис", "boris@example.com");
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID verb = createLesson(teacherB, grammar, "Глагол", 1);
		assignCourse(grammar, boris);
		UUID admin = createAdmin("admin@example.com", "admin-password-1");
		return new Fixture(english, greetings, maths, algebra, grammar, verb, anna, vera, dina, boris, admin);
	}

	private static void assertNotFoundWithoutNames(List<Response> responses) {
		for (Response response : responses) {
			assertNotFound(response);
			response.then()
					.body(not(containsString("Борис")))
					.body(not(containsString("Вера")))
					.body(not(containsString("Дина")))
					.body(not(containsString("Грамматика")))
					.body(not(containsString("Глагол")));
		}
	}

	@Test
	@DisplayName("[lesson-access/R1-S5] Another teacher's, unknown, malformed and mismatched ids are not found on open")
	void anotherTeachersUnknownMalformedAndMismatchedIdsAreNotFoundOnOpen() {
		// given teacher A logged in with the courses "English B1" and "Maths", the students "Anna", "Вера" and "Дина", a student "Борис" of teacher B, an admin, and teacher B's course "Грамматика" with the lesson "Глагол"
		Fixture f = notFoundFixture();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A opens the lesson in the not-found cases
		List<Response> responses = List.of(
				open(teacher, f.english, f.boris, f.greetings),
				open(teacher, f.english, f.vera, f.greetings),
				open(teacher, f.english, f.dina, f.greetings),
				open(teacher, f.english, f.admin, f.greetings),
				open(teacher, f.english, UUID.randomUUID(), f.greetings),
				open(teacher, f.english, "not-a-uuid", f.greetings),
				open(teacher, f.grammar, f.anna, f.verb),
				open(teacher, f.grammar, f.anna, f.greetings),
				open(teacher, UUID.randomUUID(), f.anna, f.greetings),
				open(teacher, "not-a-uuid", f.anna, f.greetings),
				open(teacher, f.english, f.anna, f.algebra),
				open(teacher, f.english, f.anna, f.verb),
				open(teacher, f.english, f.anna, UUID.randomUUID()),
				open(teacher, f.english, f.anna, "not-a-uuid"));

		// then all fourteen responses are 404 NOT_FOUND with no errors property, none contains the names
		assertEquals(14, responses.size());
		assertNotFoundWithoutNames(responses);
		// and no access is stored
		assertEquals(0, countAccess());
	}

	@Test
	@DisplayName("[lesson-access/R1-S6] Another teacher's, unknown and malformed ids are not found on close")
	void anotherTeachersUnknownAndMalformedIdsAreNotFoundOnClose() {
		// given teacher A logged in with the same data, "Greetings" open for "Anna" and "Глагол" open for "Борис"
		Fixture f = notFoundFixture();
		createAccess(f.english, f.anna, f.greetings);
		createAccess(f.grammar, f.boris, f.verb);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A closes the lesson in the not-found cases
		List<Response> responses = List.of(
				close(teacher, f.english, f.boris, f.greetings),
				close(teacher, f.english, f.vera, f.greetings),
				close(teacher, f.english, f.dina, f.greetings),
				close(teacher, f.english, UUID.randomUUID(), f.greetings),
				close(teacher, f.grammar, f.anna, f.verb),
				close(teacher, "not-a-uuid", f.anna, f.greetings),
				close(teacher, f.english, f.anna, f.algebra),
				close(teacher, f.english, f.anna, f.verb),
				close(teacher, f.english, f.anna, UUID.randomUUID()),
				close(teacher, f.english, f.anna, "not-a-uuid"));

		// then all ten responses are 404 NOT_FOUND with no errors property, none contains the names
		assertEquals(10, responses.size());
		assertNotFoundWithoutNames(responses);
		// and both open accesses are still stored
		assertEquals(Set.of(key(f.english, f.anna, f.greetings), key(f.grammar, f.boris, f.verb)), accessKeys());
	}

	@Test
	@DisplayName("[lesson-access/R1-S7] Only active teachers change access")
	void onlyActiveTeachersChangeAccess() {
		// given a course with a lesson and an assigned student of teacher A, the lesson open for the student
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(course, anna);
		Instant opened = Instant.now(clock);
		createAccess(course, anna, lesson, opened);
		// and a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
		TestClient admin = loggedInAdmin();
		TestClient student = loggedInAs("anna@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		TestClient anonymous = newClient();
		createTeacher("b@example.com", PASSWORD);
		TestClient withoutCsrf = loggedInAs("b@example.com").withoutCsrfHeader();

		// when each of them opens and closes the lesson for the student, and teacher B does so without a CSRF token
		List<Response> adminResponses = List.of(open(admin, course, anna, lesson), close(admin, course, anna, lesson));
		List<Response> studentResponses = List.of(open(student, course, anna, lesson),
				close(student, course, anna, lesson));
		List<Response> deactivatedResponses = List.of(open(deactivated, course, anna, lesson),
				close(deactivated, course, anna, lesson));
		List<Response> anonymousResponses = List.of(open(anonymous, course, anna, lesson),
				close(anonymous, course, anna, lesson));
		List<Response> csrfResponses = List.of(open(withoutCsrf, course, anna, lesson),
				close(withoutCsrf, course, anna, lesson));

		// then the admin's and the student's responses are 403 FORBIDDEN
		for (Response response : List.of(adminResponses.get(0), adminResponses.get(1), studentResponses.get(0),
				studentResponses.get(1))) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's responses are 401 UNAUTHENTICATED
		for (Response response : List.of(deactivatedResponses.get(0), deactivatedResponses.get(1),
				anonymousResponses.get(0), anonymousResponses.get(1))) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher B's are 403 CSRF_INVALID
		for (Response response : csrfResponses) {
			response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		}
		// and the access is still stored and unchanged
		assertEquals(List.of(new AccessRow(course, anna, lesson, opened)), readAccess());
	}

	@Test
	@DisplayName("[lesson-access/R1-S8] A role or session error comes before a malformed id")
	void aRoleOrSessionErrorComesBeforeAMalformedId() {
		// given a logged-in admin, and a logged-in teacher A who is then deactivated
		TestClient admin = loggedInAdmin();
		createTeacher("a@example.com", PASSWORD);
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();

		// when the admin and teacher A each open the lesson "not-a-uuid" in the course "not-a-uuid" for the student "not-a-uuid"
		var adminResponse = open(admin, "not-a-uuid", "not-a-uuid", "not-a-uuid");
		var deactivatedResponse = open(deactivated, "not-a-uuid", "not-a-uuid", "not-a-uuid");

		// then the admin's response is 403 FORBIDDEN and teacher A's is 401 UNAUTHENTICATED, neither is a 404
		adminResponse.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedResponse.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
	}

	@Test
	@DisplayName("[lesson-access/R1-S9] Opening in parallel with the unassign or the student's removal gives 204 or 404 and leaves no orphan access")
	void openingInParallelWithTheUnassignOrTheStudentsRemovalLeavesNoOrphanAccess() throws Exception {
		// given a logged-in teacher A with a course with 5 lessons, a student "Анна" and a student "Boris" both assigned to the course, and the clock fixed
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		List<UUID> lessons = new ArrayList<>();
		for (int i = 1; i <= 5; i++) {
			lessons.add(createLesson(teacherA, course, "Lesson " + i, i));
		}
		UUID anna = teacherStudent(teacherA, "Анна", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Boris", "boris@example.com");
		assignCourse(course, anna);
		assignCourse(course, boris);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A unassigns "Анна" from the course and opens each of the 5 lessons for "Анна" at the same time
		List<Callable<Response>> unassignCalls = new ArrayList<>();
		unassignCalls.add(() -> teacher.delete("/api/teacher/courses/" + course + "/students/" + anna));
		for (UUID lesson : lessons) {
			unassignCalls.add(() -> open(teacher, course, anna, lesson));
		}
		List<Response> unassignResponses = Parallel.run(unassignCalls);
		// and then removes "Boris" and opens each of the 5 lessons for "Boris" at the same time
		List<Callable<Response>> removalCalls = new ArrayList<>();
		removalCalls.add(() -> teacher.delete("/api/teacher/students/" + boris));
		for (UUID lesson : lessons) {
			removalCalls.add(() -> open(teacher, course, boris, lesson));
		}
		List<Response> removalResponses = Parallel.run(removalCalls);

		// then both the unassign and the removal responses are 204
		unassignResponses.get(0).then().statusCode(204);
		removalResponses.get(0).then().statusCode(204);
		// and each open response is 204 or 404 NOT_FOUND and none is a 500
		List<Response> opens = new ArrayList<>(unassignResponses.subList(1, unassignResponses.size()));
		opens.addAll(removalResponses.subList(1, removalResponses.size()));
		for (Response response : opens) {
			assertTrue(response.statusCode() == 204 || response.statusCode() == 404,
					"unexpected status " + response.statusCode());
			if (response.statusCode() == 404) {
				response.then().body("code", equalTo("NOT_FOUND"));
			}
		}
		// and "Анна" is not assigned to the course, "Boris" is no longer teacher A's student
		assertEquals(0, jdbc.sql("select count(*) from course_assignments where student_id = :s")
				.param("s", anna).query(Long.class).single());
		assertEquals(0, jdbc.sql("select count(*) from teacher_students where student_id = :s")
				.param("s", boris).query(Long.class).single());
		// and no access of either student is stored
		assertEquals(0, countAccess());
	}
}
