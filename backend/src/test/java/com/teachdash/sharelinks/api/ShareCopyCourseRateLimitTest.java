package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import org.hamcrest.MatcherAssert;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import io.restassured.response.Response;

import com.teachdash.sharelinks.support.ShareCopyCourseApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R10, rate limit. Own context with a low limit; every test uses its own client addresses. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.share-preview.max=3",
		"teachdash.rate-limit.share-preview.window=10m" })
class ShareCopyCourseRateLimitTest extends ShareCopyCourseApiTest {

	private static final String PREVIEW = "/api/teacher/share/preview";

	private TestClient teacherFrom(String email, String ip) {
		return loggedInAs(email).withHeader("X-Forwarded-For", ip);
	}

	@Test
	@DisplayName("[content-sharing/R10-S13] The course copy shares one per-IP budget with the previews and the lesson copy")
	void theCourseCopySharesOnePerIpBudgetWithThePreviewsAndTheLessonCopy() {
		// given a preview limit of 3 requests per 10 minutes, a valid course link of teacher A with a lesson
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		String token = insertCourseLink(teacherA, english);
		// and a logged-in teacher B on one IP with one course
		UUID teacherB0 = namedTeacher("Борис Орлов", "b@example.com");
		UUID targetB = createCourse(teacherB0, "Мой английский", "en", "en");
		TestClient teacherB = teacherFrom("b@example.com", "203.0.113.61");
		// and teacher C on another IP
		namedTeacher("Вера Смирнова", "c@example.com");
		TestClient teacherC = teacherFrom("c@example.com", "198.51.100.61");
		long coursesBefore = countRows("courses");

		// when teacher B posts the preview once, copies the course with an unknown token once, copies a lesson with an unknown token once (third request), and then copies the course with the valid token
		Response first = teacherB.post(PREVIEW, Map.of("token", token));
		Response second = copyCourse(teacherB, "unknown-token-value", "Budget copy");
		Response third = copyShared(teacherB, "unknown-token-value", greetings, targetB);
		Response fourth = copyCourse(teacherB, token, "Budget copy");
		long coursesAfterFourth = countRows("courses");
		// and teacher C copies the course from IP 2
		Response fromTeacherC = copyCourse(teacherC, token, "Budget copy");
		// and then 10 minutes pass and teacher B copies the course from IP 1
		testClock().advance(Duration.ofMinutes(10));
		Response afterWindow = copyCourse(teacherB, token, "Budget copy");

		// then the first three responses are 200, 404 and 404
		first.then().statusCode(200);
		second.then().statusCode(404);
		third.then().statusCode(404);
		// and the fourth is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		fourth.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		long retryAfter = Long.parseLong(fourth.header("Retry-After"));
		MatcherAssert.assertThat(retryAfter, greaterThanOrEqualTo(1L));
		MatcherAssert.assertThat(retryAfter, lessThanOrEqualTo(600L));
		// and no content of the link and no course written
		assertNoText(fourth, "English B1", "Greetings", "Ольга Петрова");
		assertEquals(coursesBefore, coursesAfterFourth);
		// and teacher C's response is 201
		fromTeacherC.then().statusCode(201);
		// and the last response is 201
		afterWindow.then().statusCode(201);
	}
}
