package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.sharelinks.support.ShareCopyApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R8: who may copy, and the CSRF token. */
class ShareCopySecurityTest extends ShareCopyApiTest {

	@Test
	@DisplayName("[content-sharing/R8-S11] Only active teachers copy, and a missing CSRF token is rejected")
	void onlyActiveTeachersCopyAndAMissingCsrfTokenIsRejected() {
		// given a valid link of teacher A with a lesson
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		String token = insertLessonLink(teacherA, greetings);
		// a logged-in admin, a logged-in student of teacher A
		TestClient admin = loggedInAdmin();
		assignedStudent(teacherA, english, "Анна Иванова", "student@example.com");
		TestClient student = loggedInAs("student@example.com");
		// a logged-in teacher D who is then deactivated
		UUID teacherD = namedTeacher("Игорь Сидоров", "d@example.com");
		TestClient deactivated = loggedInAs("d@example.com");
		jdbc.sql("update users set active = false where id = :id").param("id", teacherD).update();
		// a client with a CSRF cookie and no session
		TestClient anonymous = newClient();
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		TestClient withoutCsrf = loggedInAs("b@example.com").withoutCsrfHeader();
		Written before = written();

		// when the admin, the student, teacher D and the client each post the copy with the valid token, a valid lesson and a target course
		List<Response> forbidden = List.of(copyShared(admin, token, greetings, target),
				copyShared(student, token, greetings, target));
		List<Response> unauthenticated = List.of(copyShared(deactivated, token, greetings, target),
				copyShared(anonymous, token, greetings, target));
		// and teacher B posts it without a CSRF token
		Response csrf = copyShared(withoutCsrf, token, greetings, target);
		Written after = written();

		// then the admin's and the student's responses are 403 with code FORBIDDEN
		for (Response response : forbidden) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and teacher D's and the client's are 401 with code UNAUTHENTICATED
		for (Response response : unauthenticated) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher B's is 403 with code CSRF_INVALID
		csrf.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		// and nothing is written
		assertEquals(before, after);
		// and none contains content of the link
		List<Response> all = new ArrayList<>(forbidden);
		all.addAll(unauthenticated);
		all.add(csrf);
		for (Response response : all) {
			assertNoText(response, "English B1", "Greetings", "Ольга Петрова");
		}
	}
}
