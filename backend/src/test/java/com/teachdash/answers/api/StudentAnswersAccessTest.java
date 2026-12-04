package com.teachdash.answers.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.AnswersReadApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** answers R8: which lessons a student can read the answers of, and who is refused. */
class StudentAnswersAccessTest extends AnswersReadApiTest {

	private static final String SECRET = "zqstored";

	/** A lesson of the course with one gap-fill item the student has answered, stored directly. */
	private UUID answeredLesson(UUID teacher, UUID course, String title, int position, UUID student) {
		UUID lesson = createLesson(teacher, course, title, position);
		UUID part = createPart(teacher, lesson, "Part of " + title, 1);
		UUID item = createGapFillItem(teacher, part, "Item of " + title, 1, 1, gap("cat"));
		createAnswer(student, item, "wrong", "[\"" + SECRET + "\"]");
		return lesson;
	}

	private static void assertSameHidden(List<Response> responses) {
		for (Response response : responses) {
			assertHidden(response);
			response.then()
					.body(not(containsString("Greetings")))
					.body(not(containsString("Food")))
					.body(not(containsString("Travel")))
					.body(not(containsString("Глагол")))
					.body(not(containsString(SECRET)));
			assertEquals(bodyOf(responses.get(0)), bodyOf(response));
		}
	}

	@Test
	@DisplayName("[answers/R8-S10] A lesson that is not open for the student is one 404, whatever id is wrong")
	void aLessonThatIsNotOpenIsOne404() {
		// given teacher A with the students "Anna" and "Вера" (assigned to no course)
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		teacherStudent(teacherA, "Вера", "vera@example.com");
		// and the course "English B1" with "Greetings" open for Anna and "Food" closed, each with an answered item
		UUID b1 = createCourse(teacherA, "English B1", "en", "en");
		assignCourse(b1, anna);
		UUID greetings = answeredLesson(teacherA, b1, "Greetings", 1, anna);
		createAccess(b1, anna, greetings);
		UUID food = answeredLesson(teacherA, b1, "Food", 2, anna);
		// and the course "English B2" with "Travel" open for Anna, answered
		UUID b2 = createCourse(teacherA, "English B2", "en", "en");
		assignCourse(b2, anna);
		UUID travel = answeredLesson(teacherA, b2, "Travel", 1, anna);
		createAccess(b2, anna, travel);
		// and teacher B with the course "Грамматика" and the lesson "Глагол" open for their student "Борис"
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID boris = assignedStudent(teacherB, grammar, "Борис", "boris@example.com");
		UUID verb = answeredLesson(teacherB, grammar, "Глагол", 1, boris);
		createAccess(grammar, boris, verb);
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");

		// when Anna reads the answers of lessons that are not open for her, in the wrong course or with wrong ids
		List<Response> hidden = new ArrayList<>();
		hidden.add(studentReads(annaClient, b1, food));
		hidden.add(studentReads(annaClient, b1, travel));
		hidden.add(studentReads(annaClient, b2, greetings));
		hidden.add(studentReads(annaClient, grammar, verb));
		hidden.add(studentReads(annaClient, b1, verb));
		hidden.add(studentReads(annaClient, grammar, greetings));
		hidden.add(studentReads(annaClient, b1, UUID.randomUUID()));
		hidden.add(studentReads(annaClient, UUID.randomUUID(), greetings));
		for (String malformed : List.of("abc", "123")) {
			hidden.add(studentReads(annaClient, b1, malformed));
			hidden.add(studentReads(annaClient, malformed, greetings));
		}
		// and "Вера" reads "Greetings" and "Борис" reads it through A's course
		hidden.add(studentReads(veraClient, b1, greetings));
		hidden.add(studentReads(borisClient, b1, greetings));
		// and Anna reads the lesson open for her
		Response control = studentReads(annaClient, b1, greetings);

		// then the lesson open for her is read
		JsonNode entries = okEntries(control, 1);
		assertEquals(strings(SECRET), entries.get(0).get("answer"));
		// and every other response is the same 404 that names no title and no answer
		assertSameHidden(hidden);
	}

	@Test
	@DisplayName("[answers/R8-S11] A removed student and the student of a deactivated teacher are not found")
	void aRemovedStudentAndTheStudentOfADeactivatedTeacherAreNotFound() {
		// given "Anna" of teacher A and "Вера" of teacher B, each with a lesson open and an answered item, and a valid session
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID courseA = createCourse(teacherA, "English B1", "en", "en");
		UUID anna = assignedStudent(teacherA, courseA, "Anna", "anna@example.com");
		UUID lessonA = answeredLesson(teacherA, courseA, "Greetings", 1, anna);
		createAccess(courseA, anna, lessonA);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", null);
		UUID vera = assignedStudent(teacherB, courseB, "Вера", "vera@example.com");
		UUID lessonB = answeredLesson(teacherB, courseB, "Глагол", 1, vera);
		createAccess(courseB, vera, lessonB);
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient teacherAClient = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();

		// when teacher A removes Anna, the admin deactivates teacher B, and each student reads the answers of their lesson
		teacherAClient.delete("/api/teacher/students/" + anna).then().statusCode(204);
		admin.post("/api/admin/teachers/" + teacherB + "/deactivate").then().statusCode(204);
		Response annaResponse = studentReads(annaClient, courseA, lessonA);
		Response veraResponse = studentReads(veraClient, courseB, lessonB);

		// then both responses are 404 with no stored answer
		for (Response response : List.of(annaResponse, veraResponse)) {
			assertHidden(response);
			response.then().body(not(containsString(SECRET)));
		}
	}

	@Test
	@DisplayName("[answers/R8-S12] A teacher, an admin and a visitor are refused before the lookup")
	void aTeacherAnAdminAndAVisitorAreRefused() {
		// given teacher A with a student assigned to a course with an open lesson holding an answered item
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com");
		UUID lesson = answeredLesson(teacher, course, "Greetings", 1, student);
		createAccess(course, student, lesson);
		// and an admin and a client with no session
		TestClient studentClient = loggedInAs("anna@example.com");
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();

		// when the student, teacher A, the admin and the client read the answers, and teacher A reads an unknown lesson id
		Response entitled = studentReads(studentClient, course, lesson);
		Response asTeacher = studentReads(teacherClient, course, lesson);
		Response asAdmin = studentReads(admin, course, lesson);
		Response asVisitor = studentReads(visitor, course, lesson);
		Response asTeacherUnknown = studentReads(teacherClient, course, UUID.randomUUID());

		// then the student reads their answers
		okEntries(entitled, 1);
		// and teacher A and the admin get 403 and the client gets 401, none with a stored answer
		for (Response response : List.of(asTeacher, asAdmin, asTeacherUnknown)) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN")).body(not(containsString(SECRET)));
		}
		asVisitor.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED")).body(not(containsString(SECRET)));
	}
}
