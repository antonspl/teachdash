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

/** lesson-access R4. */
class ListLessonStudentsTest extends LessonAccessApiTest {

	private static final String PASSWORD = "teacher-pass-1";

	@Test
	@DisplayName("[lesson-access/R4-S1] Students are listed by name, in English and Russian, with the lesson's state")
	void studentsAreListedByNameInEnglishAndRussianWithTheLessonsState() {
		// given a logged-in teacher A with the course "English B1" with the lessons "Greetings" and "Food"
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		createLesson(teacherA, course, "Food", 2);
		// and the students "Boris", "anna", "Ёлка", "Анна", "яна" and two students both named "Zed" assigned to it, inserted in that order
		UUID zedLow = UUID.fromString("00000000-0000-0000-0000-000000000001");
		UUID zedHigh = UUID.fromString("ffffffff-0000-0000-0000-000000000002");
		UUID boris = assigned(teacherA, course, UUID.randomUUID(), "Boris", "boris@example.com");
		UUID anna = assigned(teacherA, course, UUID.randomUUID(), "anna", "anna@example.com");
		UUID elka = assigned(teacherA, course, UUID.randomUUID(), "Ёлка", "elka@example.com");
		UUID annaRu = assigned(teacherA, course, UUID.randomUUID(), "Анна", "anna-ru@example.com");
		UUID yana = assigned(teacherA, course, UUID.randomUUID(), "яна", "yana@example.com");
		// the higher id is inserted first, so only the id order can put the lower one first
		assigned(teacherA, course, zedHigh, "Zed", "zed2@example.com");
		assigned(teacherA, course, zedLow, "Zed", "zed1@example.com");
		// with "Greetings" open for "Анна" since a time T and closed for the others
		Instant opened = Instant.now(clock);
		createAccess(course, annaRu, greetings, opened);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists the students of the course for "Greetings"
		var response = listStudents(teacher, course, greetings);

		// then the response is 200 with the names "anna", "Boris", "Zed", "Zed", "Анна", "Ёлка", "яна" in that order
		response.then().statusCode(200)
				.body("name", equalTo(List.of("anna", "Boris", "Zed", "Zed", "Анна", "Ёлка", "яна")))
				// with the two "Zed" items ordered by id
				.body("id", equalTo(List.of(anna.toString(), boris.toString(), zedLow.toString(),
						zedHigh.toString(), annaRu.toString(), elka.toString(), yana.toString())))
				// and open true for "Анна" only, and false for the others
				.body("open", equalTo(List.of(false, false, false, false, true, false, false)));
		// and openedAt T for "Анна" and null for the others
		List<String> openedAt = response.jsonPath().getList("openedAt");
		for (int i = 0; i < 7; i++) {
			if (i == 4) {
				assertEquals(opened, Instant.parse(openedAt.get(i)));
			}
			else {
				assertEquals(null, openedAt.get(i));
			}
		}
	}

	@Test
	@DisplayName("[lesson-access/R4-S2] A list item has exactly four properties and the response is not cached")
	void aListItemHasExactlyFourPropertiesAndTheResponseIsNotCached() {
		// given a logged-in teacher A with the course "Литература 9 класс" with the lesson "Басни Крылова", and the student "Анна Иванова" with an email, assigned to it
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, course, "Басни Крылова", 1);
		UUID anna = assigned(teacherA, course, UUID.randomUUID(), "Анна Иванова", "anna.ivanova@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists the students of the course for the lesson
		var response = listStudents(teacher, course, fables);

		// then the response is 200 with a Cache-Control containing no-store
		response.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		// and the one item has exactly the properties id, name, open and openedAt
		response.then().body("$", hasSize(1));
		Map<String, Object> item = response.jsonPath().getMap("[0]");
		assertEquals(Set.of("id", "name", "open", "openedAt"), item.keySet());
		// with the student's id, the name "Анна Иванова", open false and openedAt null
		assertEquals(anna.toString(), item.get("id"));
		assertEquals("Анна Иванова", item.get("name"));
		assertEquals(false, item.get("open"));
		assertEquals(null, item.get("openedAt"));
		// and the response does not contain the email
		response.then().body(not(containsString("anna.ivanova@example.com")));
	}

	@Test
	@DisplayName("[lesson-access/R4-S3] A course with no assigned students gives an empty list")
	void aCourseWithNoAssignedStudentsGivesAnEmptyList() {
		// given a logged-in teacher A with a course with a lesson, and teacher A's own student assigned to no course
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		teacherStudent(teacherA, "Anna", "anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists the students of the course for the lesson
		var response = listStudents(teacher, course, lesson);

		// then the response is 200 with an empty array
		response.then().statusCode(200).body("$", empty());
	}

	@Test
	@DisplayName("[lesson-access/R4-S4] The list shows only this lesson's access and this course's assigned students")
	void theListShowsOnlyThisLessonsAccessAndThisCoursesAssignedStudents() {
		// given a logged-in teacher A with the courses "English B1" (lessons "Greetings" and "Food") and "Maths" (lesson "Algebra")
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		// the students "Anna" and "Борис" assigned to "English B1" and "Maths"
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		for (UUID student : List.of(anna, boris)) {
			assignCourse(english, student);
			assignCourse(maths, student);
		}
		// with "Greetings" open for "Anna", "Food" open for "Борис", and "Algebra" open for both
		createAccess(english, anna, greetings);
		createAccess(english, boris, food);
		createAccess(maths, anna, algebra);
		createAccess(maths, boris, algebra);
		// teacher A's own student "Вера" assigned to no course
		teacherStudent(teacherA, "Вера", "vera@example.com");
		// and teacher B's student "Глеб" with an open lesson in teacher B's course
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID bCourse = createCourse(teacherB, "Грамматика", "ru", null);
		UUID bLesson = createLesson(teacherB, bCourse, "Глагол", 1);
		UUID gleb = teacherStudent(teacherB, "Глеб", "gleb@example.com");
		assignCourse(bCourse, gleb);
		createAccess(bCourse, gleb, bLesson);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists the students of "English B1" for "Greetings"
		var response = listStudents(teacher, english, greetings);

		// then the response is 200 with exactly two items, "Anna" with open true and "Борис" with open false
		response.then().statusCode(200)
				.body("$", hasSize(2))
				.body("name", equalTo(List.of("Anna", "Борис")))
				.body("open", equalTo(List.of(true, false)))
				// and it does not contain "Вера" or "Глеб"
				.body(not(containsString("Вера")))
				.body(not(containsString("Глеб")));
	}

	@Test
	@DisplayName("[lesson-access/R4-S5] Another teacher's, unknown, malformed and mismatched ids are not found")
	void anotherTeachersUnknownMalformedAndMismatchedIdsAreNotFound() {
		// given teacher A logged in with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra"), a student "Anna" assigned to "English B1"
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(english, anna);
		// and teacher B's course "Грамматика" with the lesson "Глагол" and the student "Борис" assigned to it
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID verb = createLesson(teacherB, grammar, "Глагол", 1);
		UUID boris = teacherStudent(teacherB, "Борис", "boris@example.com");
		assignCourse(grammar, boris);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists the students of "Грамматика" for "Глагол", of "Грамматика" for "Greetings", of a course with an unknown id and of the course "not-a-uuid" for "Greetings"
		// and of "English B1" for the lesson "Глагол" of teacher B, the lesson "Algebra" of her other course, an unknown lesson id and the lesson id "not-a-uuid"
		List<Response> responses = List.of(
				listStudents(teacher, grammar, verb),
				listStudents(teacher, grammar, greetings),
				listStudents(teacher, UUID.randomUUID(), greetings),
				listStudents(teacher, "not-a-uuid", greetings),
				listStudents(teacher, english, verb),
				listStudents(teacher, english, algebra),
				listStudents(teacher, english, UUID.randomUUID()),
				listStudents(teacher, english, "not-a-uuid"));

		// then all eight responses are 404 with code NOT_FOUND and no errors property
		assertEquals(8, responses.size());
		for (Response response : responses) {
			assertNotFound(response);
			// and none contains "Борис", "Грамматика", "Глагол" or "Algebra"
			response.then()
					.body(not(containsString("Борис")))
					.body(not(containsString("Грамматика")))
					.body(not(containsString("Глагол")))
					.body(not(containsString("Algebra")));
		}
	}

	@Test
	@DisplayName("[lesson-access/R4-S6] Only active teachers read, and a role or session error comes before a malformed id")
	void onlyActiveTeachersReadAndARoleOrSessionErrorComesBeforeAMalformedId() {
		// given a course with a lesson and an assigned student of teacher A
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(course, anna);
		// and a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, and a client with a CSRF cookie and no session
		TestClient admin = loggedInAdmin();
		TestClient student = loggedInAs("anna@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		TestClient anonymous = newClient();

		// when each of them lists the students of the course for the lesson, and the admin and teacher A then each list the students of the course "not-a-uuid" for the lesson "not-a-uuid"
		var adminResponse = listStudents(admin, course, lesson);
		var studentResponse = listStudents(student, course, lesson);
		var deactivatedResponse = listStudents(deactivated, course, lesson);
		var anonymousResponse = listStudents(anonymous, course, lesson);
		var adminMalformed = listStudents(admin, "not-a-uuid", "not-a-uuid");
		var deactivatedMalformed = listStudents(deactivated, "not-a-uuid", "not-a-uuid");

		// then the admin's and the student's responses are 403 with code FORBIDDEN
		for (Response response : List.of(adminResponse, studentResponse)) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's responses are 401 with code UNAUTHENTICATED
		for (Response response : List.of(deactivatedResponse, anonymousResponse)) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and for "not-a-uuid" the admin's response is 403 and teacher A's is 401, neither a 404
		adminMalformed.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedMalformed.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
	}

	/** A student of the teacher with the given id, assigned to the course. */
	private UUID assigned(UUID teacherId, UUID courseId, UUID id, String name, String email) {
		createUser(id, "STUDENT", name, email, "student-pass-1", true, "en");
		assignStudent(teacherId, id);
		assignCourse(courseId, id);
		return id;
	}
}
