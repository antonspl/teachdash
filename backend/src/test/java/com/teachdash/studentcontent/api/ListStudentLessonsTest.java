package com.teachdash.studentcontent.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

import com.teachdash.studentcontent.support.StudentContentApiTest;
import com.teachdash.support.TestClient;

/** student-content R2. */
class ListStudentLessonsTest extends StudentContentApiTest {

	private static List<Boolean> openMarks(Response response) {
		List<Boolean> marks = new ArrayList<>();
		for (JsonNode item : tree(response)) {
			marks.add(item.get("open").asBoolean());
		}
		return marks;
	}

	private static void assertHiddenWithout(Response response, String... names) {
		assertHidden(response);
		for (String name : names) {
			response.then().body(not(containsString(name)));
		}
	}

	@Test
	@DisplayName("[student-content/R2-S1] Lessons are listed in position order with this student's open mark")
	void lessonsAreListedInPositionOrderWithThisStudentsOpenMark() {
		// given teacher A with the course "English B1" with the lessons "Greetings" (position 1), "Food" (position 2) and "Travel" (position 3), created in that order
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID travel = createLesson(teacherA, english, "Travel", 3);
		// and "Travel" moved to position 2
		jdbc.sql("update lessons set position = case id when :travel then 2 else 3 end where id in (:travel, :food)")
				.param("travel", travel)
				.param("food", food)
				.update();
		// and the students "Anna" and "Борис" assigned to it
		UUID anna = assignedStudent(teacherA, english, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacherA, english, "Борис", "boris@example.com");
		// and "Food" open for "Anna" only and "Greetings" open for "Борис" only
		createAccess(english, anna, food);
		createAccess(english, boris, greetings);
		// and a second course "Maths" of teacher A with the lesson "Algebra" open for "Anna"
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		assignCourse(maths, anna);
		createAccess(maths, anna, algebra);
		TestClient annaClient = loggedInAs("anna@example.com");

		// when "Anna" lists the lessons of "English B1"
		Response response = listLessons(annaClient, english);

		// then the response is 200 with no-store, the lessons in order and every item with exactly id, title and open
		assertEquals(List.of("Greetings", "Travel", "Food"), lessonTitles(response));
		// and open is false for "Greetings" and "Travel" and true for "Food"
		assertEquals(List.of(false, false, true), openMarks(response));
		JsonNode body = tree(response);
		assertEquals(greetings.toString(), body.get(0).get("id").asString());
		assertEquals(travel.toString(), body.get(1).get("id").asString());
		assertEquals(food.toString(), body.get(2).get("id").asString());
		// and there is no position, openedAt, parts, items or content anywhere in the body, and nothing about "Algebra"
		response.then().body(not(containsString("position")))
				.body(not(containsString("openedAt")))
				.body(not(containsString("parts")))
				.body(not(containsString("items")))
				.body(not(containsString("content")))
				.body(not(containsString("Algebra")));
	}

	@Test
	@DisplayName("[student-content/R2-S2] A Russian course with Cyrillic lesson titles")
	void aRussianCourseWithCyrillicLessonTitles() {
		// given a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID anna = assignedStudent(teacherA, course, "Анна Иванова", "anna@example.com");
		// and the lessons "Басни Крылова" (open for her) and "Пушкин" (closed), each with a part and an item
		UUID fables = createLesson(teacherA, course, "Басни Крылова", 1);
		UUID pushkin = createLesson(teacherA, course, "Пушкин", 2);
		UUID fablesPart = createPart(teacherA, fables, "Часть про ворону", 1);
		createItem(teacherA, fablesPart, "theory", "{\"text\":\"Текст басни\"}", 1, "Задание про лису");
		UUID pushkinPart = createPart(teacherA, pushkin, "Часть про Онегина", 1);
		createItem(teacherA, pushkinPart, "theory", "{\"text\":\"Текст поэмы\"}", 1, "Задание про Татьяну");
		createAccess(course, anna, fables);
		TestClient student = loggedInAs("anna@example.com");

		// when "Анна Иванова" lists the lessons of the course
		Response response = listLessons(student, course);

		// then the response is 200 with "Басни Крылова" with open true and "Пушкин" with open false
		assertEquals(List.of("Басни Крылова", "Пушкин"), lessonTitles(response));
		assertEquals(List.of(true, false), openMarks(response));
		// and both titles are returned exactly as stored, readable as UTF-8
		String raw = new String(response.asByteArray(), StandardCharsets.UTF_8);
		assertTrue(raw.contains("Басни Крылова"));
		assertTrue(raw.contains("Пушкин"));
		// and no part or item title of either lesson is in the body
		response.then().body(not(containsString("Часть про ворону")))
				.body(not(containsString("Задание про лису")))
				.body(not(containsString("Часть про Онегина")))
				.body(not(containsString("Задание про Татьяну")));
	}

	@Test
	@DisplayName("[student-content/R2-S3] Lessons are closed by default and the mark follows the teacher's open and close")
	void lessonsAreClosedByDefaultAndTheMarkFollowsTheTeachersOpenAndClose() {
		// given a logged-in student with a course assigned, with the lessons "Greetings" and "Food" never opened for them
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		createLesson(teacherA, course, "Food", 2);
		UUID anna = assignedStudent(teacherA, course, "Anna", "anna@example.com");
		TestClient student = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when the student lists the lessons, the teacher opens "Greetings", the student lists again, the teacher closes "Greetings", and the student lists a third time
		Response first = listLessons(student, course);
		var opening = open(teacher, course, anna, greetings);
		Response second = listLessons(student, course);
		var closing = close(teacher, course, anna, greetings);
		Response third = listLessons(student, course);

		// then open is false for both lessons in the first list, true for "Greetings" only in the second, and false for both in the third
		assertEquals(List.of("Greetings", "Food"), lessonTitles(first));
		assertEquals(List.of(false, false), openMarks(first));
		opening.then().statusCode(204);
		assertEquals(List.of("Greetings", "Food"), lessonTitles(second));
		assertEquals(List.of(true, false), openMarks(second));
		closing.then().statusCode(204);
		assertEquals(List.of("Greetings", "Food"), lessonTitles(third));
		assertEquals(List.of(false, false), openMarks(third));
	}

	@Test
	@DisplayName("[student-content/R2-S4] A course without lessons gives an empty list")
	void aCourseWithoutLessonsGivesAnEmptyList() {
		// given a logged-in student with an assigned course that has no lessons
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		assignedStudent(teacherA, course, "Anna", "anna@example.com");
		TestClient student = loggedInAs("anna@example.com");

		// when the student lists the lessons of the course
		Response response = listLessons(student, course);

		// then the response is 200 with an empty array and no-store
		assertEmptyList(response);
	}

	@Test
	@DisplayName("[student-content/R2-S5] A course that is not assigned to the student is not found")
	void aCourseThatIsNotAssignedToTheStudentIsNotFound() {
		// given teacher A with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra")
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, english, "Greetings", 1);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		createLesson(teacherA, maths, "Algebra", 1);
		// and the students "Anna" (assigned to "English B1" only) and "Вера" (assigned to no course)
		assignedStudent(teacherA, english, "Anna", "anna@example.com");
		teacherStudent(teacherA, "Вера", "vera@example.com");
		// and teacher B with the course "Грамматика" (lesson "Глагол") and the student "Борис" assigned to it
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", "ru");
		createLesson(teacherB, grammar, "Глагол", 1);
		assignedStudent(teacherB, grammar, "Борис", "boris@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");

		// when "Anna" lists the lessons of "Maths", of "Грамматика", of an unknown course id and of the course id "not-a-uuid"
		List<Response> responses = new ArrayList<>(List.of(
				listLessons(annaClient, maths),
				listLessons(annaClient, grammar),
				listLessons(annaClient, UUID.randomUUID()),
				listLessons(annaClient, "not-a-uuid"),
				// and "Вера" lists the lessons of "English B1", and "Борис" lists the lessons of "English B1"
				listLessons(veraClient, english),
				listLessons(borisClient, english)));

		// then all six responses are 404 NOT_FOUND with no errors property and no-store, and none contains any of the titles
		for (Response response : responses) {
			assertHiddenWithout(response, "Greetings", "Algebra", "Глагол", "English B1", "Maths", "Грамматика");
		}
	}

	@Test
	@DisplayName("[student-content/R2-S6] A removed student and a student of a deactivated teacher get not found")
	void aRemovedStudentAndAStudentOfADeactivatedTeacherGetNotFound() {
		// given teacher A with two students "Anna" and "Борис" assigned to a course with a lesson
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, course, "Greetings", 1);
		assignedStudent(teacherA, course, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacherA, course, "Борис", "boris@example.com");
		// and teacher B with a student "Вера" assigned to a course with a lesson
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", "ru");
		createLesson(teacherB, courseB, "Глагол", 1);
		assignedStudent(teacherB, courseB, "Вера", "vera@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();

		// when teacher A removes "Борис" as a student and the admin deactivates teacher B
		var removal = teacher.delete("/api/teacher/students/" + boris);
		var deactivation = admin.post("/api/admin/teachers/" + teacherB + "/deactivate");
		// and then "Борис" lists the lessons of teacher A's course, "Вера" lists the lessons of teacher B's course, and "Anna" lists the lessons of teacher A's course
		Response borisResponse = listLessons(borisClient, course);
		Response veraResponse = listLessons(veraClient, courseB);
		Response annaResponse = listLessons(annaClient, course);

		// then the removal and the deactivation succeed
		removal.then().statusCode(204);
		deactivation.then().statusCode(204);
		// and the responses for "Борис" and "Вера" are 404 NOT_FOUND with no errors property and contain no title of a lesson or a course
		assertHiddenWithout(borisResponse, "Greetings", "English B1");
		assertHiddenWithout(veraResponse, "Глагол", "Грамматика");
		// and the response for "Anna" is 200 with the lesson
		assertEquals(List.of("Greetings"), lessonTitles(annaResponse));
	}

	@Test
	@DisplayName("[student-content/R2-S7] Only active students read, and a role or session error comes before a malformed id")
	void onlyActiveStudentsReadAndARoleOrSessionErrorComesBeforeAMalformedId() {
		// given a course with a lesson assigned to a logged-in student
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, course, "Greetings", 1);
		assignedStudent(teacherA, course, "Anna", "anna@example.com");
		TestClient student = loggedInAs("anna@example.com");
		// and a logged-in teacher A, a logged-in admin, a client with no session
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();
		TestClient anonymous = newClient();
		// and a second logged-in student of the same course whose account is then set inactive directly in the database
		UUID second = assignedStudent(teacherA, course, "Борис", "boris@example.com");
		TestClient secondClient = loggedInAs("boris@example.com");
		setInactive(second);

		// when teacher A, the admin and the client each list the lessons of the course, then each lists the lessons of the course "not-a-uuid"
		List<Response> real = List.of(
				listLessons(teacher, course),
				listLessons(admin, course),
				listLessons(anonymous, course));
		List<Response> malformed = List.of(
				listLessons(teacher, "not-a-uuid"),
				listLessons(admin, "not-a-uuid"),
				listLessons(anonymous, "not-a-uuid"));
		// and the second student lists the lessons of the course with the old session
		Response inactive = listLessons(secondClient, course);
		// and the active student reads the same course
		Response active = listLessons(student, course);

		// then the active student gets the lesson, so the 401 below comes from the inactive account
		assertEquals(List.of("Greetings"), lessonTitles(active));
		// and the teacher's and the admin's responses are 403 FORBIDDEN, the client's responses are 401 UNAUTHENTICATED, in both calls
		for (List<Response> responses : List.of(real, malformed)) {
			assertForbidden(responses.get(0));
			assertForbidden(responses.get(1));
			assertUnauthenticated(responses.get(2));
		}
		// and the second student's response is 401 UNAUTHENTICATED
		assertUnauthenticated(inactive);
	}
}
