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

/** answers R9: which students and lessons a teacher can read the answers of, and who is refused. */
class TeacherAnswersAccessTest extends AnswersReadApiTest {

	private static final String SECRET = "zqstored";

	/** A lesson of the course with one gap-fill item the student has answered, stored directly. */
	private UUID answeredLesson(UUID teacher, UUID course, String title, int position, UUID student) {
		UUID lesson = createLesson(teacher, course, title, position);
		UUID part = createPart(teacher, lesson, "Part of " + title, 1);
		UUID item = createGapFillItem(teacher, part, "Item of " + title, 1, 1, gap("cat"));
		createAnswer(student, item, "wrong", "[\"" + SECRET + "\"]");
		return lesson;
	}

	@Test
	@DisplayName("[answers/R9-S6] Another teacher's course, student and lesson, a lesson of another course and an unassigned student are one 404")
	void anythingOutsideTheTeachersOwnDataIsOne404() {
		// given teacher A with the students "Anna" and "Вера" ("Вера" assigned to "English B2" only)
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID vera = teacherStudent(teacherA, "Вера", "vera@example.com");
		// and the course "English B1" with Anna and the lesson "Greetings", and "English B2" with both and the lesson "Travel"
		UUID b1 = createCourse(teacherA, "English B1", "en", "en");
		assignCourse(b1, anna);
		UUID greetings = answeredLesson(teacherA, b1, "Greetings", 1, anna);
		UUID b2 = createCourse(teacherA, "English B2", "en", "en");
		assignCourse(b2, anna);
		assignCourse(b2, vera);
		UUID travel = answeredLesson(teacherA, b2, "Travel", 1, anna);
		// and teacher B with the course "Грамматика", the lesson "Глагол" and the student "Борис" with an answered item
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID boris = assignedStudent(teacherB, grammar, "Борис", "boris@example.com");
		UUID verb = answeredLesson(teacherB, grammar, "Глагол", 1, boris);
		TestClient a = loggedInAs("a@example.com");
		TestClient b = loggedInAs("b@example.com");

		// when teacher A reads with data of another teacher, a lesson of another course or an unassigned student
		List<Response> hidden = new ArrayList<>();
		hidden.add(teacherReads(a, grammar, anna, verb));
		hidden.add(teacherReads(a, b1, anna, verb));
		hidden.add(teacherReads(a, grammar, anna, greetings));
		hidden.add(teacherReads(a, b1, anna, travel));
		hidden.add(teacherReads(a, grammar, boris, verb));
		hidden.add(teacherReads(a, b1, boris, greetings));
		hidden.add(teacherReads(a, grammar, boris, greetings));
		hidden.add(teacherReads(a, b1, vera, greetings));
		hidden.add(teacherReads(a, b1, UUID.randomUUID(), greetings));
		hidden.add(teacherReads(a, b1, anna, UUID.randomUUID()));
		hidden.add(teacherReads(a, UUID.randomUUID(), anna, greetings));
		for (String malformed : List.of("abc", "123")) {
			hidden.add(teacherReads(a, b1, malformed, greetings));
			hidden.add(teacherReads(a, b1, anna, malformed));
			hidden.add(teacherReads(a, malformed, anna, greetings));
		}
		// and teacher B reads "Борис" with A's lesson id
		hidden.add(teacherReads(b, grammar, boris, greetings));
		// and teacher A reads Anna's own lesson
		Response control = teacherReads(a, b1, anna, greetings);

		// then Anna's own lesson is read
		JsonNode entries = okEntries(control, 1);
		assertEquals(strings(SECRET), entries.get(0).get("answer"));
		// and every other response is the same 404 that names no title and no answer
		for (Response response : hidden) {
			assertHidden(response);
			response.then()
					.body(not(containsString("Greetings")))
					.body(not(containsString("Travel")))
					.body(not(containsString("Глагол")))
					.body(not(containsString(SECRET)));
			assertEquals(bodyOf(hidden.get(0)), bodyOf(response));
		}
	}

	@Test
	@DisplayName("[answers/R9-S7] A removed student is not found, and a deactivated teacher is unauthenticated")
	void aRemovedStudentIsNotFoundAndADeactivatedTeacherIsUnauthenticated() {
		// given teachers A and B, each with a student assigned to a course with a lesson and an answered item
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID courseA = createCourse(teacherA, "English B1", "en", "en");
		UUID anna = assignedStudent(teacherA, courseA, "Anna", "anna@example.com");
		UUID lessonA = answeredLesson(teacherA, courseA, "Greetings", 1, anna);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", null);
		UUID vera = assignedStudent(teacherB, courseB, "Вера", "vera@example.com");
		UUID lessonB = answeredLesson(teacherB, courseB, "Глагол", 1, vera);
		TestClient a = loggedInAs("a@example.com");
		TestClient b = loggedInAs("b@example.com");
		TestClient admin = loggedInAdmin();

		// when each teacher reads, teacher A removes their student, the admin deactivates teacher B, and each reads again
		Response aBefore = teacherReads(a, courseA, anna, lessonA);
		Response bBefore = teacherReads(b, courseB, vera, lessonB);
		a.delete("/api/teacher/students/" + anna).then().statusCode(204);
		admin.post("/api/admin/teachers/" + teacherB + "/deactivate").then().statusCode(204);
		Response aAfter = teacherReads(a, courseA, anna, lessonA);
		Response bAfter = teacherReads(b, courseB, vera, lessonB);

		// then both teachers read before
		okEntries(aBefore, 1);
		okEntries(bBefore, 1);
		// and teacher A gets 404 with no stored answer and teacher B gets 401
		assertHidden(aAfter);
		aAfter.then().body(not(containsString(SECRET)));
		bAfter.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED")).body(not(containsString(SECRET)));
	}

	@Test
	@DisplayName("[answers/R9-S8] A student, an admin and a visitor are refused before the lookup")
	void aStudentAnAdminAndAVisitorAreRefused() {
		// given teacher A with a student assigned to a course with a lesson holding an answered item
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com");
		UUID lesson = answeredLesson(teacher, course, "Greetings", 1, student);
		createAccess(course, student, lesson);
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient studentClient = loggedInAs("anna@example.com");
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();

		// when teacher A, the student, the admin and the client read, and the student and the admin read an unknown lesson id
		Response entitled = teacherReads(teacherClient, course, student, lesson);
		Response asStudent = teacherReads(studentClient, course, student, lesson);
		Response asAdmin = teacherReads(admin, course, student, lesson);
		Response asVisitor = teacherReads(visitor, course, student, lesson);
		Response studentUnknown = teacherReads(studentClient, course, student, UUID.randomUUID());
		Response adminUnknown = teacherReads(admin, course, student, UUID.randomUUID());

		// then teacher A reads the answers
		okEntries(entitled, 1);
		// and the student and the admin get 403 and the client gets 401, none with a stored answer
		for (Response response : List.of(asStudent, asAdmin, studentUnknown, adminUnknown)) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN")).body(not(containsString(SECRET)));
		}
		asVisitor.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED")).body(not(containsString(SECRET)));
	}
}
