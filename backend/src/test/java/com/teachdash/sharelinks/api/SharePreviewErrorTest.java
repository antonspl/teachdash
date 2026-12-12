package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.common.TokenGenerator;
import com.teachdash.sharelinks.support.SharePreviewApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R6, errors and access. */
class SharePreviewErrorTest extends SharePreviewApiTest {

	private static final String OTHER_TEACHER_NAME = "Игорь Сидоров";

	@Test
	@DisplayName("[content-sharing/R6-S1] Every invalid link gives the identical 404 on both endpoints")
	void everyInvalidLinkGivesTheIdentical404OnBothEndpoints() {
		// given teacher A with a course link C0 (then regenerated to C1, so C0 is old)
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		String c0 = insertCourseLink(teacherA, english);
		jdbc.sql("delete from share_links where course_id = :course").param("course", english).update();
		insertCourseLink(teacherA, english);
		// a lesson link L1 (then disabled)
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		String l1 = insertLessonLink(teacherA, fables);
		jdbc.sql("delete from share_links where lesson_id = :lesson").param("lesson", fables).update();
		// a course link C2 of teacher D who is then deactivated
		UUID teacherD = namedTeacher(OTHER_TEACHER_NAME, "d@example.com");
		UUID dCourse = createCourse(teacherD, "Deutsch A2", "en", "de");
		String c2 = insertCourseLink(teacherD, dCourse);
		jdbc.sql("update users set active = false where id = :id").param("id", teacherD).update();
		// a valid course link C3 whose lesson "Greetings" is used for the lesson endpoint
		UUID french = createCourse(teacherA, "Français A1", "en", "fr");
		UUID greetings = createLesson(teacherA, french, "Greetings", 1);
		insertCourseLink(teacherA, french);
		// and a logged-in teacher B
		createTeacher("b@example.com", TEACHER_PASSWORD);
		TestClient teacherB = loggedInAs("b@example.com");
		// and a random 43-character token and a 64-character token not stored
		String random43 = TokenGenerator.generate();
		String random64 = (TokenGenerator.generate() + TokenGenerator.generate()).substring(0, 64);

		// when teacher B previews the tokens of C0, L1, C2, the random 43-character token and the 64-character token, and opens "Greetings" through each of them
		List<Response> responses = new ArrayList<>();
		for (String token : List.of(c0, l1, c2, random43, random64)) {
			responses.add(preview(teacherB, token));
			responses.add(previewLesson(teacherB, token, greetings));
		}

		// then all ten responses are 404 with code NOT_FOUND, no errors property, bodies equal apart from instance, no ETag
		assertEquals(10, responses.size());
		// and none contains a title, a teacher name or a language
		assertUniformNotFound(responses, "English B1", "Français", "Greetings", "Литература", "Басни", "Deutsch",
				"Ольга", "Игорь",
				"\"en\"", "\"ru\"", "\"de\"");
	}

	@Test
	@DisplayName("[content-sharing/R6-S2] An invalid token or lesson id is a 400")
	void anInvalidTokenOrLessonIdIsA400() {
		// given a logged-in teacher B and a valid course link of teacher A
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, english, "Greetings", 1);
		String token = insertCourseLink(teacherA, english);
		createTeacher("b@example.com", TEACHER_PASSWORD);
		TestClient teacherB = loggedInAs("b@example.com");

		// when teacher B posts the preview with a token that is empty, blank, missing, and 65 characters long
		Response empty = teacherB.post(PREVIEW, Map.of("token", ""));
		Response blank = teacherB.post(PREVIEW, Map.of("token", "   "));
		Response missing = teacherB.post(PREVIEW, new HashMap<String, Object>());
		Response tooLong = teacherB.post(PREVIEW, Map.of("token", "a".repeat(65)));
		// and posts the lesson endpoint with a valid token and no lessonId, and with a valid token and the lessonId "not-a-uuid"
		Response noLessonId = teacherB.post(PREVIEW_LESSON, Map.of("token", token));
		Response malformed = teacherB.post(PREVIEW_LESSON, Map.of("token", token, "lessonId", "not-a-uuid"));

		// then all six responses are 400 with code VALIDATION_FAILED and an errors property naming the field
		assertValidationFailed(empty, "token");
		assertValidationFailed(blank, "token");
		assertValidationFailed(missing, "token");
		assertValidationFailed(tooLong, "token");
		assertValidationFailed(noLessonId, "lessonId");
		assertValidationFailed(malformed, "lessonId");
		// and none contains content of the link
		for (Response response : List.of(empty, blank, missing, tooLong, noLessonId, malformed)) {
			assertNoText(response, "English B1", "Greetings", "Ольга Петрова");
		}
	}

	@Test
	@DisplayName("[content-sharing/R6-S3] Only active teachers open a link, and a missing CSRF token is rejected")
	void onlyActiveTeachersOpenALinkAndAMissingCsrfTokenIsRejected() {
		// given a valid course link of teacher A with a lesson
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		String token = insertCourseLink(teacherA, english);
		// a logged-in admin, a logged-in student of teacher A
		TestClient admin = loggedInAdmin();
		UUID student = teacherStudent(teacherA, "Анна Иванова", "student@example.com");
		assignCourse(english, student);
		TestClient studentClient = loggedInAs("student@example.com");
		// a logged-in teacher D who is then deactivated
		UUID teacherD = namedTeacher("Игорь Сидоров", "d@example.com");
		TestClient deactivated = loggedInAs("d@example.com");
		jdbc.sql("update users set active = false where id = :id").param("id", teacherD).update();
		// a client with a CSRF cookie and no session, and a logged-in teacher B
		TestClient anonymous = newClient();
		createTeacher("b@example.com", TEACHER_PASSWORD);
		TestClient withoutCsrf = loggedInAs("b@example.com").withoutCsrfHeader();

		// when the admin, the student, teacher D and the client each post both endpoints with the valid token, and teacher B posts both without a CSRF token
		List<Response> forbidden = List.of(
				preview(admin, token), previewLesson(admin, token, greetings),
				preview(studentClient, token), previewLesson(studentClient, token, greetings));
		List<Response> unauthenticated = List.of(
				preview(deactivated, token), previewLesson(deactivated, token, greetings),
				preview(anonymous, token), previewLesson(anonymous, token, greetings));
		List<Response> csrf = List.of(preview(withoutCsrf, token), previewLesson(withoutCsrf, token, greetings));

		// then the admin's and the student's four responses are 403 with code FORBIDDEN
		for (Response response : forbidden) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and teacher D's and the client's are 401 with code UNAUTHENTICATED
		for (Response response : unauthenticated) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher B's two are 403 with code CSRF_INVALID
		for (Response response : csrf) {
			response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		}
		// and none contains content of the link
		List<Response> all = new ArrayList<>(forbidden);
		all.addAll(unauthenticated);
		all.addAll(csrf);
		for (Response response : all) {
			assertNoText(response, "English B1", "Greetings", "Ольга Петрова");
		}
	}
}
