package com.teachdash.lessonaccess.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.lessonaccess.support.LessonAccessApiTest;
import com.teachdash.support.TestClient;

/** lesson-access R2. */
class ListLessonAccessTest extends LessonAccessApiTest {

	private static final String PASSWORD = "teacher-pass-1";

	@Test
	@DisplayName("[lesson-access/R2-S1] Lessons are listed in position order with the student's access")
	void lessonsAreListedInPositionOrderWithTheStudentsAccess() {
		// given a logged-in teacher A with the course "English B1" with the lessons created in the order "Greetings", "Food", "Travel" and then "Travel" moved to position 2, and the student "Anna" assigned to it
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		UUID food = createLesson(teacherA, course, "Food", 2);
		UUID travel = createLesson(teacherA, course, "Travel", 3);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(course, anna);
		// with "Food" open for "Anna" since a time T
		Instant opened = Instant.now(clock);
		createAccess(course, anna, food, opened);
		TestClient teacher = loggedInAs("a@example.com");
		teacher.patch("/api/teacher/courses/" + course + "/lessons/" + travel + "/position", Map.of("position", 2))
				.then().statusCode(200);

		// when teacher A lists the lessons of the course for "Anna"
		var response = list(teacher, course, anna);

		// then the response is 200 with the lessons "Greetings", "Travel", "Food" in that order, positions 1, 2 and 3
		response.then().statusCode(200)
				.body("title", equalTo(List.of("Greetings", "Travel", "Food")))
				.body("id", equalTo(List.of(greetings.toString(), travel.toString(), food.toString())))
				.body("position", equalTo(List.of(1, 2, 3)))
				// and open false for "Greetings" and "Travel" and true for "Food"
				.body("open", equalTo(List.of(false, false, true)));
		// and openedAt T for "Food" and null for the others
		List<String> openedAt = response.jsonPath().getList("openedAt");
		assertEquals(null, openedAt.get(0));
		assertEquals(null, openedAt.get(1));
		assertEquals(opened, Instant.parse(openedAt.get(2)));
	}

	@Test
	@DisplayName("[lesson-access/R2-S2] A list item has exactly five properties, and a course without lessons gives an empty list")
	void aListItemHasExactlyFivePropertiesAndACourseWithoutLessonsGivesAnEmptyList() {
		// given a logged-in teacher A with the course "Литература 9 класс" with the lessons "Басни Крылова" (open for the student since a time T) and "Пушкин" (closed), and the student "Анна Иванова" assigned to it
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, course, "Басни Крылова", 1);
		createLesson(teacherA, course, "Пушкин", 2);
		UUID anna = teacherStudent(teacherA, "Анна Иванова", "anna@example.com");
		assignCourse(course, anna);
		Instant opened = Instant.now(clock);
		createAccess(course, anna, fables, opened);
		// and a course with no lessons and the student assigned to it
		UUID empty = createCourse(teacherA, "Пустой курс", "ru", null);
		assignCourse(empty, anna);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists the lessons of the course for the student
		var response = list(teacher, course, anna);
		var emptyResponse = list(teacher, empty, anna);

		// then every item has exactly the properties id, title, position, open and openedAt
		response.then().statusCode(200).body("$", hasSize(2));
		for (int i = 0; i < 2; i++) {
			Map<String, Object> item = response.jsonPath().getMap("[" + i + "]");
			assertEquals(Set.of("id", "title", "position", "open", "openedAt"), item.keySet());
		}
		// and the first item has the lesson's id, the title "Басни Крылова", position 1, open true and openedAt T
		Map<String, Object> first = response.jsonPath().getMap("[0]");
		assertEquals(fables.toString(), first.get("id"));
		assertEquals("Басни Крылова", first.get("title"));
		assertEquals(1, first.get("position"));
		assertEquals(true, first.get("open"));
		assertEquals(opened, Instant.parse((String) first.get("openedAt")));
		// and the second has the title "Пушкин", position 2, open false and openedAt null
		Map<String, Object> second = response.jsonPath().getMap("[1]");
		assertEquals("Пушкин", second.get("title"));
		assertEquals(2, second.get("position"));
		assertEquals(false, second.get("open"));
		assertEquals(null, second.get("openedAt"));
		// and for a course with no lessons the response is 200 with an empty array
		emptyResponse.then().statusCode(200).body("$", empty());
	}

	@Test
	@DisplayName("[lesson-access/R2-S3] The list shows only this student's access in this course")
	void theListShowsOnlyThisStudentsAccessInThisCourse() {
		// given a logged-in teacher A with the courses "English B1" (lessons "Greetings" and "Food") and "Maths" (lesson "Algebra"), the students "Anna" and "Борис" both assigned to both courses
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		for (UUID student : List.of(anna, boris)) {
			assignCourse(english, student);
			assignCourse(maths, student);
		}
		// with "Greetings" open for "Anna" and for "Борис", "Food" open for "Борис" only, and "Algebra" open for "Anna"
		createAccess(english, anna, greetings);
		createAccess(english, boris, greetings);
		createAccess(english, boris, food);
		createAccess(maths, anna, algebra);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists the lessons of "English B1" for "Anna"
		var response = list(teacher, english, anna);

		// then the response is 200 with exactly two items, "Greetings" with open true and "Food" with open false
		response.then().statusCode(200)
				.body("$", hasSize(2))
				.body("title", equalTo(List.of("Greetings", "Food")))
				.body("open", equalTo(List.of(true, false)))
				// and it does not contain "Algebra"
				.body(not(containsString("Algebra")));
	}

	@Test
	@DisplayName("[lesson-access/R2-S4] Another teacher's, unknown and malformed ids are not found")
	void anotherTeachersUnknownAndMalformedIdsAreNotFound() {
		// given teacher A logged in with the course "English B1" and the students "Anna" (assigned), "Вера" (assigned to no course) and "Дина" (assigned to another course of teacher A only)
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID vera = teacherStudent(teacherA, "Вера", "vera@example.com");
		UUID dina = teacherStudent(teacherA, "Дина", "dina@example.com");
		assignCourse(english, anna);
		assignCourse(maths, dina);
		// and a student "Борис" of teacher B, an admin, and teacher B's course "Грамматика" with the lesson "Глагол" and "Борис" assigned to it
		UUID boris = teacherStudent(teacherB, "Борис", "boris@example.com");
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID verb = createLesson(teacherB, grammar, "Глагол", 1);
		assignCourse(grammar, boris);
		createAccess(grammar, boris, verb);
		UUID admin = createAdmin("admin@example.com", "admin-password-1");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists the lessons of "English B1" for "Борис", "Вера", "Дина", the admin's id, an unknown student id and "not-a-uuid", and of "Грамматика" for "Anna" and for "Борис", of an unknown course and of "not-a-uuid" for "Anna"
		List<Response> responses = List.of(
				list(teacher, english, boris),
				list(teacher, english, vera),
				list(teacher, english, dina),
				list(teacher, english, admin),
				list(teacher, english, UUID.randomUUID()),
				list(teacher, english, "not-a-uuid"),
				list(teacher, grammar, anna),
				list(teacher, grammar, boris),
				list(teacher, UUID.randomUUID(), anna),
				list(teacher, "not-a-uuid", anna));

		// then all ten responses are 404 NOT_FOUND with no errors property, and none contains the names
		assertEquals(10, responses.size());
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
	@DisplayName("[lesson-access/R2-S5] Only active teachers read, and a role or session error comes before a malformed id")
	void onlyActiveTeachersReadAndARoleOrSessionErrorComesBeforeAMalformedId() {
		// given a course with a lesson and an assigned student of teacher A
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, course, "Greetings", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(course, anna);
		// and a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, and a client with a CSRF cookie and no session
		TestClient admin = loggedInAdmin();
		TestClient student = loggedInAs("anna@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		TestClient anonymous = newClient();

		// when each of them lists the lessons of the course for the student, and the admin and teacher A then each list the course "not-a-uuid" for the student "not-a-uuid"
		var adminResponse = list(admin, course, anna);
		var studentResponse = list(student, course, anna);
		var deactivatedResponse = list(deactivated, course, anna);
		var anonymousResponse = list(anonymous, course, anna);
		var adminMalformed = list(admin, "not-a-uuid", "not-a-uuid");
		var deactivatedMalformed = list(deactivated, "not-a-uuid", "not-a-uuid");

		// then the admin's and the student's responses are 403 FORBIDDEN
		for (Response response : List.of(adminResponse, studentResponse)) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's responses are 401 UNAUTHENTICATED
		for (Response response : List.of(deactivatedResponse, anonymousResponse)) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and for "not-a-uuid" the admin's response is 403 and teacher A's is 401, neither a 404
		adminMalformed.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedMalformed.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
	}
}
