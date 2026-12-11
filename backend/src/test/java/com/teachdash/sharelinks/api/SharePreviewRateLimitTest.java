package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.hamcrest.Matchers.not;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import org.hamcrest.MatcherAssert;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import io.restassured.response.Response;

import com.teachdash.sharelinks.support.SharePreviewApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R6, rate limit. Own context with a low limit; every test uses its own client addresses. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.share-preview.max=3",
		"teachdash.rate-limit.share-preview.window=10m" })
class SharePreviewRateLimitTest extends SharePreviewApiTest {

	private TestClient teacherFrom(String email, String ip) {
		return loggedInAs(email).withHeader("X-Forwarded-For", ip);
	}

	@Test
	@DisplayName("[content-sharing/R6-S4] A request over the limit is rejected, and both endpoints share one budget")
	void aRequestOverTheLimitIsRejectedAndBothEndpointsShareOneBudget() {
		// given a preview limit of 3 requests per 10 minutes, a valid course link of teacher A with a lesson
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		String token = insertCourseLink(teacherA, course);
		// and a logged-in teacher B on one IP
		createTeacher("b@example.com", TEACHER_PASSWORD);
		TestClient teacherB = teacherFrom("b@example.com", "203.0.113.41");

		// when teacher B posts the preview twice with an unknown token, opens the lesson with the valid token once (third request), and then posts the preview with the valid token
		Response first = preview(teacherB, "unknown-token-value");
		Response second = preview(teacherB, "unknown-token-value");
		Response third = previewLesson(teacherB, token, lesson);
		Response fourth = preview(teacherB, token);

		// then the first three responses are 404, 404 and 200
		first.then().statusCode(404);
		second.then().statusCode(404);
		third.then().statusCode(200);
		// and the fourth is 429 with code RATE_LIMITED, a Retry-After header between 1 and 600 and no content of the link
		fourth.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		long retryAfter = Long.parseLong(fourth.header("Retry-After"));
		MatcherAssert.assertThat(retryAfter, greaterThanOrEqualTo(1L));
		MatcherAssert.assertThat(retryAfter, lessThanOrEqualTo(600L));
		assertNoText(fourth, "English B1", "Greetings", "Ольга Петрова");
	}

	@Test
	@DisplayName("[content-sharing/R6-S5] The limit is per IP and resets after the window")
	void theLimitIsPerIpAndResetsAfterTheWindow() {
		// given a preview limit of 3 requests per 10 minutes (the class limit), a valid link of teacher A
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		String token = insertCourseLink(teacherA, course);
		// and teacher B who has used up the limit from IP 1
		createTeacher("b@example.com", TEACHER_PASSWORD);
		createTeacher("c@example.com", TEACHER_PASSWORD);
		TestClient teacherB = teacherFrom("b@example.com", "203.0.113.42");
		for (int i = 0; i < 3; i++) {
			preview(teacherB, "unknown-token-value");
		}

		// when teacher C requests the preview from IP 2
		Response fromTeacherC = preview(teacherFrom("c@example.com", "198.51.100.42"), token);
		// and teacher B requests the lesson endpoint from IP 1 and the join preview from IP 1
		Response lessonFromB = previewLesson(teacherB, token, lesson);
		Response joinPreview = teacherB.post("/api/join-links/preview", Map.of("token", token));
		// and then 10 minutes pass and teacher B requests the preview from IP 1
		testClock().advance(Duration.ofMinutes(10));
		Response afterWindow = preview(teacherB, token);

		// then teacher C's response is 200
		fromTeacherC.then().statusCode(200);
		// and teacher B's lesson request is 429 with code RATE_LIMITED
		lessonFromB.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		// and the join preview is not 429
		joinPreview.then().statusCode(not(equalTo(429)));
		// and the last response is 200
		afterWindow.then().statusCode(200);
	}
}
