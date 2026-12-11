package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.sharelinks.support.ShareCopyCourseApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R10: who may copy a course, and the CSRF token. */
class ShareCopyCourseSecurityTest extends ShareCopyCourseApiTest {

	@Test
	@DisplayName("[content-sharing/R10-S3] Only active teachers copy, and a missing CSRF token is rejected")
	void onlyActiveTeachersCopyAndAMissingCsrfTokenIsRejected() {
		// given a valid course link of teacher A
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, english, "Greetings", 1);
		String token = insertCourseLink(teacherA, english);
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
		// and a logged-in teacher B with one course
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		TestClient withoutCsrf = loggedInAs("b@example.com").withoutCsrfHeader();
		CourseWritten before = courseWritten();

		// when the admin, the student, teacher D and the client each post the copy with the valid token and a valid title
		List<Response> forbidden = List.of(copyCourse(admin, token, "Копия курса"),
				copyCourse(student, token, "Копия курса"));
		List<Response> unauthenticated = List.of(copyCourse(deactivated, token, "Копия курса"),
				copyCourse(anonymous, token, "Копия курса"));
		// and teacher B posts it without a CSRF token
		Response csrf = copyCourse(withoutCsrf, token, "Копия курса");
		CourseWritten after = courseWritten();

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
		// and no course, lesson or file is created, and teacher B still has one course
		assertEquals(before, after);
		assertEquals(1, countCourses(teacherB));
		// and none contains content of the link
		List<Response> all = new ArrayList<>(forbidden);
		all.addAll(unauthenticated);
		all.add(csrf);
		for (Response response : all) {
			assertNoText(response, "English B1", "Greetings", "Ольга Петрова");
		}
	}
}
