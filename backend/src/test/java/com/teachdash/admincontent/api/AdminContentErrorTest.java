package com.teachdash.admincontent.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** admin-content R1: refusals. */
class AdminContentErrorTest extends AdminContentApiTest {

	@Test
	@DisplayName("[admin-content/R1-S4] An unknown, malformed or non-teacher teacherId is not found")
	void anUnknownMalformedOrNonTeacherTeacherIdIsNotFound() {
		// given a logged-in admin, teacher A with the course "English B1" with the lesson "Greetings", a student and the admin's own id
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID student = createStudent("student@example.com", "student-pass-1");
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		TestClient admin = loggedInAs("admin@example.com");

		// when the admin requests the four routes under four bad teacherId values
		List<Response> responses = new ArrayList<>();
		for (String teacherId : List.of(UUID.randomUUID().toString(), "not-a-uuid", student.toString(),
				adminId.toString())) {
			responses.add(admin.get(courses(teacherId)));
			responses.add(admin.get(course(teacherId, english)));
			responses.add(admin.get(lessons(teacherId, english)));
			responses.add(admin.get(lesson(teacherId, english, greetings)));
		}

		// then all 16 responses are 404 NOT_FOUND without errors, equal apart from instance, none containing the titles
		assertEquals(16, responses.size());
		assertUniformNotFound(responses, "English B1", "Greetings");
	}

	@Test
	@DisplayName("[admin-content/R1-S5] Another teacher's course is not found under the given teacher")
	void anotherTeachersCourseIsNotFoundUnderTheGivenTeacher() {
		// given a logged-in admin, teacher A with the course "English B1" and teacher B with the course "Грамматика" with the lesson "Падежи"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		createCourse(teacherA, "English B1", "en", "en");
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID cases = createLesson(teacherB, grammar, "Падежи", 1);
		TestClient admin = loggedInAdmin();

		// when the admin lists A's courses, reads "Грамматика", lists its lessons and reads "Падежи" under A, and reads an unknown and a malformed course id under A
		var list = admin.get(courses(teacherA));
		List<Response> refused = List.of(
				admin.get(course(teacherA, grammar)),
				admin.get(lessons(teacherA, grammar)),
				admin.get(lesson(teacherA, grammar, cases)),
				admin.get(course(teacherA, UUID.randomUUID())),
				admin.get(course(teacherA, "not-a-uuid")));

		// then the list is 200 and holds only "English B1" with total 1
		list.then().statusCode(200)
				.body("total", equalTo(1))
				.body("items.title", equalTo(List.of("English B1")));
		// and the other five are 404 NOT_FOUND without errors, equal apart from instance, none containing the foreign titles
		assertEquals(5, refused.size());
		assertUniformNotFound(refused, "Грамматика", "Падежи");
		list.then().body(not(containsString("Грамматика")));
	}

	@Test
	@DisplayName("[admin-content/R1-S6] Anonymous, teacher and student are refused on every route")
	void anonymousTeacherAndStudentAreRefusedOnEveryRoute() {
		// given teacher A with the course "English B1" with the lesson "Greetings", a client with no session, teachers A and B and a student, logged in
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		createTeacher("b@example.com", "teacher-pass-1");
		createStudent("student@example.com", "student-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		TestClient anonymous = newClient();
		TestClient asTeacherA = loggedInAs("a@example.com");
		TestClient asTeacherB = loggedInAs("b@example.com");
		TestClient asStudent = loggedInAs("student@example.com");

		// when each of them requests the four routes under teacher A
		List<String> paths = List.of(
				courses(teacherA),
				course(teacherA, english),
				lessons(teacherA, english),
				lesson(teacherA, english, greetings));
		List<Response> noSession = new ArrayList<>();
		List<Response> refused = new ArrayList<>();
		for (String path : paths) {
			noSession.add(anonymous.get(path));
			refused.add(asTeacherA.get(path));
			refused.add(asTeacherB.get(path));
			refused.add(asStudent.get(path));
		}

		// then the client with no session gets 401 UNAUTHENTICATED (guard: holds without the endpoints)
		for (Response response : noSession) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher A, teacher B and the student get 403 FORBIDDEN (guard)
		for (Response response : refused) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and none contains the titles
		for (Response response : concat(noSession, refused)) {
			response.then().body(not(containsString("English B1"))).body(not(containsString("Greetings")));
		}
	}

	private static List<Response> concat(List<Response> first, List<Response> second) {
		List<Response> all = new ArrayList<>(first);
		all.addAll(second);
		return all;
	}
}
