package com.teachdash.studentcontent.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

import com.teachdash.studentcontent.support.StudentContentApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

/** student-content R4. */
class ReadHiddenLessonTest extends StudentContentApiTest {

	private static void assertHiddenWithout(Response response, String... names) {
		assertHidden(response);
		for (String name : names) {
			response.then().body(not(containsString(name)));
		}
	}

	@Test
	@DisplayName("[student-content/R4-S1] A lesson is closed by default and closed lessons are not found")
	void aLessonIsClosedByDefaultAndClosedLessonsAreNotFound() {
		// given a logged-in student "Anna" and a student "Борис" of the same teacher A, both assigned to the course "English B1" with the lessons "Greetings" and "Food"
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		UUID food = createLesson(teacherA, course, "Food", 2);
		UUID anna = assignedStudent(teacherA, course, "Anna", "anna@example.com");
		assignedStudent(teacherA, course, "Борис", "boris@example.com");
		// and "Greetings" open for "Anna" only
		createAccess(course, anna, greetings);
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");

		// when "Anna" reads "Food", "Борис" reads "Greetings", and "Anna" reads "Greetings"
		Response closed = read(annaClient, course, food);
		Response notOpened = read(borisClient, course, greetings);
		Response open = read(annaClient, course, greetings);

		// then the first two responses are 404 NOT_FOUND with no errors property and with no-store, neither contains "Greetings" or "Food"
		assertHiddenWithout(closed, "Greetings", "Food");
		assertHiddenWithout(notOpened, "Greetings", "Food");
		// and the third is 200
		open.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-content/R4-S2] Closing a lesson makes the next read not found")
	void closingALessonMakesTheNextReadNotFound() {
		// given a logged-in student with a lesson open for them, and the teacher's lesson-access endpoints
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		SimpleLesson data = simpleLesson(teacherA, "Anna", "anna@example.com");
		TestClient student = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when the student reads the lesson, the teacher closes it, the student reads it again, the teacher opens it again, and the student reads it a third time
		Response first = read(student, data.courseId(), data.lessonId());
		var close = close(teacher, data.courseId(), data.studentId(), data.lessonId());
		Response second = read(student, data.courseId(), data.lessonId());
		var reopen = open(teacher, data.courseId(), data.studentId(), data.lessonId());
		Response third = read(student, data.courseId(), data.lessonId());

		// then the teacher's calls are 204, the first and the third responses are 200
		close.then().statusCode(204);
		reopen.then().statusCode(204);
		first.then().statusCode(200);
		third.then().statusCode(200);
		// and the second is 404 NOT_FOUND with no errors property, with no-store and none of the lesson's titles in the body
		assertHiddenWithout(second, "Greetings", "Hello", "Rule", "Rule text");
	}

	@Test
	@DisplayName("[student-content/R4-S3] A lesson of a course the student is not assigned to is not found")
	void aLessonOfACourseTheStudentIsNotAssignedToIsNotFound() {
		// given teacher A with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra")
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		// and the students "Anna" (assigned to "Maths" only, with "Algebra" open), "Вера" (assigned to no course) and "Дина" (assigned to "English B1" with "Greetings" open)
		UUID anna = assignedStudent(teacherA, maths, "Anna", "anna@example.com");
		createAccess(maths, anna, algebra);
		teacherStudent(teacherA, "Вера", "vera@example.com");
		UUID dina = assignedStudent(teacherA, english, "Дина", "dina@example.com");
		createAccess(english, dina, greetings);
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient dinaClient = loggedInAs("dina@example.com");

		// when "Anna" reads "Greetings" in "English B1"; "Вера" reads "Greetings" in "English B1"; "Дина" reads "Algebra" in "English B1"; and "Дина" reads "Algebra" in "Maths"
		List<Response> responses = List.of(
				read(annaClient, english, greetings),
				read(veraClient, english, greetings),
				read(dinaClient, english, algebra),
				read(dinaClient, maths, algebra));

		// then all four responses are 404 NOT_FOUND with no errors property, and none contains the names
		for (Response response : responses) {
			assertHiddenWithout(response, "Greetings", "Algebra", "English B1", "Maths");
		}
	}

	@Test
	@DisplayName("[student-content/R4-S4] Another teacher's data is not found at any level")
	void anotherTeachersDataIsNotFoundAtAnyLevel() {
		// given teacher A with the student "Anna" assigned to the course "English B1" with the lesson "Greetings" open (a part "Hello" with an item "Rule")
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID anna = assignedStudent(teacherA, english, "Anna", "anna@example.com");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID hello = createPart(teacherA, greetings, "Hello", 1);
		createItem(teacherA, hello, "theory", "{\"text\":\"Rule text\"}", 1, "Rule");
		createAccess(english, anna, greetings);
		// and teacher B with a student "Борис" assigned to the course "Грамматика" with the lesson "Глагол" open (a part "Формы" with an item "Спряжение")
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID boris = assignedStudent(teacherB, grammar, "Борис", "boris@example.com");
		UUID verb = createLesson(teacherB, grammar, "Глагол", 1);
		UUID forms = createPart(teacherB, verb, "Формы", 1);
		createItem(teacherB, forms, "theory", "{\"text\":\"Текст спряжения\"}", 1, "Спряжение");
		createAccess(grammar, boris, verb);
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");

		// when "Anna" reads "Глагол" in "Грамматика"; "Anna" reads "Greetings" in "Грамматика"; "Anna" reads "Глагол" in "English B1"; "Борис" reads "Greetings" in "English B1"; and "Anna" reads "Greetings" in "English B1"
		List<Response> hidden = List.of(
				read(annaClient, grammar, verb),
				read(annaClient, grammar, greetings),
				read(annaClient, english, verb),
				read(borisClient, english, greetings));
		Response own = read(annaClient, english, greetings);

		// then the first four responses are 404 NOT_FOUND with no errors property, and none contains the names of either teacher's data
		for (Response response : hidden) {
			assertHiddenWithout(response, "Глагол", "Грамматика", "Формы", "Спряжение", "Greetings", "Hello", "Rule");
		}
		// and the last is 200 and contains only teacher A's part "Hello" and item "Rule", nothing of teacher B's
		own.then().statusCode(200)
				.body("parts.title", equalTo(List.of("Hello")))
				.body("parts[0].items.title", equalTo(List.of("Rule")))
				.body(not(containsString("Глагол")))
				.body(not(containsString("Формы")))
				.body(not(containsString("Спряжение")));
	}

	@Test
	@DisplayName("[student-content/R4-S5] Unknown and malformed ids are not found")
	void unknownAndMalformedIdsAreNotFound() {
		// given a logged-in student with a lesson open for them in an assigned course
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		SimpleLesson data = simpleLesson(teacherA, "Anna", "anna@example.com");
		TestClient student = loggedInAs("anna@example.com");

		// when the student reads that lesson in an unknown course id, in the course id "not-a-uuid", reads an unknown lesson id in the assigned course, and the lesson id "not-a-uuid"
		List<Response> responses = List.of(
				read(student, UUID.randomUUID(), data.lessonId()),
				read(student, "not-a-uuid", data.lessonId()),
				read(student, data.courseId(), UUID.randomUUID()),
				read(student, data.courseId(), "not-a-uuid"));

		// then all four responses are 404 NOT_FOUND with no errors property and none contains a title of the course or the lesson
		for (Response response : responses) {
			assertHiddenWithout(response, "English B1", "Greetings", "Hello", "Rule");
		}
	}

	@Test
	@DisplayName("[student-content/R4-S6] A removed student and a student of a deactivated teacher get not found")
	void aRemovedStudentAndAStudentOfADeactivatedTeacherGetNotFound() {
		// given teacher A with two students "Anna" and "Борис" assigned to a course with a lesson open for both
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Hello", 1);
		createItem(teacherA, part, "theory", "{\"text\":\"Rule text\"}", 1, "Rule");
		UUID anna = assignedStudent(teacherA, course, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacherA, course, "Борис", "boris@example.com");
		createAccess(course, anna, lesson);
		createAccess(course, boris, lesson);
		// and teacher B with a student "Вера" assigned to a course with a lesson open for her
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", null);
		UUID lessonB = createLesson(teacherB, courseB, "Глагол", 1);
		UUID vera = assignedStudent(teacherB, courseB, "Вера", "vera@example.com");
		createAccess(courseB, vera, lessonB);
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();

		// when teacher A removes "Борис" as a student, the admin deactivates teacher B
		var removal = teacher.delete("/api/teacher/students/" + boris);
		var deactivation = admin.post("/api/admin/teachers/" + teacherB + "/deactivate");
		// and then "Борис" reads teacher A's lesson, "Вера" reads teacher B's lesson, and "Anna" reads teacher A's lesson
		Response borisResponse = read(borisClient, course, lesson);
		Response veraResponse = read(veraClient, courseB, lessonB);
		Response annaResponse = read(annaClient, course, lesson);

		// then the removal and the deactivation succeed
		removal.then().statusCode(204);
		deactivation.then().statusCode(204);
		// and the responses for "Борис" and "Вера" are 404 NOT_FOUND with no errors property and contain no title of the lesson or the course
		assertHiddenWithout(borisResponse, "Greetings", "English B1", "Hello", "Rule");
		assertHiddenWithout(veraResponse, "Глагол", "Грамматика");
		// and the response for "Anna" is 200
		annaResponse.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-content/R4-S7] Only active students read, and a role or session error comes before a malformed id")
	void onlyActiveStudentsReadAndARoleOrSessionErrorComesBeforeAMalformedId() {
		// given a course with an open lesson for an assigned student
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		SimpleLesson data = simpleLesson(teacherA, "Anna", "anna@example.com");
		// and a second logged-in student of the same course with the lesson open
		UUID second = assignedStudent(teacherA, data.courseId(), "Борис", "boris@example.com");
		createAccess(data.courseId(), second, data.lessonId());
		// and a logged-in teacher A, a logged-in admin, a client with no session
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();
		TestClient anonymous = newClient();
		TestClient secondClient = loggedInAs("boris@example.com");
		// and the second student's account then set inactive directly in the database
		jdbc.sql("update users set active = false where id = :id").param("id", second).update();

		// when teacher A, the admin and the client each read the lesson, then each reads the lesson "not-a-uuid" in the course "not-a-uuid"
		List<Response> real = List.of(
				read(teacher, data.courseId(), data.lessonId()),
				read(admin, data.courseId(), data.lessonId()),
				read(anonymous, data.courseId(), data.lessonId()));
		List<Response> malformed = List.of(
				read(teacher, "not-a-uuid", "not-a-uuid"),
				read(admin, "not-a-uuid", "not-a-uuid"),
				read(anonymous, "not-a-uuid", "not-a-uuid"));
		// and the second student reads the still-open lesson with the old session
		Response inactive = read(secondClient, data.courseId(), data.lessonId());

		// then the teacher's and the admin's responses are 403 FORBIDDEN, the client's responses are 401 UNAUTHENTICATED, in both calls
		for (List<Response> responses : List.of(real, malformed)) {
			responses.get(0).then().statusCode(403).body("code", equalTo("FORBIDDEN"));
			responses.get(1).then().statusCode(403).body("code", equalTo("FORBIDDEN"));
			responses.get(2).then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and the second student's response is 401 UNAUTHENTICATED
		inactive.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
	}

	@Test
	@DisplayName("[student-content/R4-S8] A read in parallel with a close gives the whole lesson or not found")
	void aReadInParallelWithACloseGivesTheWholeLessonOrNotFound() throws Exception {
		// given a logged-in student with a lesson open for them with 3 parts of 5 items each, and the teacher logged in
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		for (int p = 1; p <= 3; p++) {
			UUID part = createPart(teacherA, lesson, "Part " + p, p);
			for (int i = 1; i <= 5; i++) {
				createItem(teacherA, part, "theory", "{\"text\":\"Text " + p + "." + i + "\"}", i,
						"Item " + p + "." + i);
			}
		}
		UUID anna = assignedStudent(teacherA, course, "Anna", "anna@example.com");
		createAccess(course, anna, lesson);
		TestClient student = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when the student reads the lesson several times in parallel with the teacher closing it
		List<Callable<Response>> calls = new ArrayList<>();
		calls.add(() -> close(teacher, course, anna, lesson));
		for (int i = 0; i < 10; i++) {
			calls.add(() -> read(student, course, lesson));
		}
		List<Response> responses = Parallel.run(calls);
		Response after = read(student, course, lesson);

		// then the close is 204
		responses.get(0).then().statusCode(204);
		// and every read is either 200 with all 3 parts and all 15 items or 404 NOT_FOUND, none is a 500 or a partial lesson
		for (Response response : responses.subList(1, responses.size())) {
			if (response.statusCode() == 200) {
				JsonNode parts = tree(response).get("parts");
				assertEquals(3, parts.size());
				int items = 0;
				for (int p = 0; p < parts.size(); p++) {
					items += parts.get(p).get("items").size();
				}
				assertEquals(15, items);
			}
			else {
				assertTrue(response.statusCode() == 404, "unexpected status " + response.statusCode());
				assertHidden(response);
			}
		}
		// and a read after the close is 404
		assertHidden(after);
	}
}
