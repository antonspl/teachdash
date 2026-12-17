package com.teachdash.sharelinks.api;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestPropertySource;

import io.restassured.response.Response;

import com.teachdash.sharelinks.support.ShareCopyCourseApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R6-S7. Own context: the IP store of the share Limiter holds two keys. */
@DirtiesContext
@TestPropertySource(properties = {
		"teachdash.rate-limit.share-preview.max=2",
		"teachdash.rate-limit.share-preview.window=10m",
		"teachdash.rate-limit.max-keys=2" })
class ShareFullStoreOldestDroppedTest extends ShareCopyCourseApiTest {

	private static final String PREVIEW = "/api/teacher/share/preview";

	private static final String PREVIEW_LESSON = "/api/teacher/share/preview/lesson";

	private static Response preview(TestClient client, String token) {
		return client.post(PREVIEW, Map.of("token", token));
	}

	private static Response previewLesson(TestClient client, String token, Object lessonId) {
		return client.post(PREVIEW_LESSON, Map.of("token", token, "lessonId", lessonId.toString()));
	}

	private TestClient teacherFrom(String email, String ip) {
		return loggedInAs(email).withHeader("X-Forwarded-For", ip);
	}

	@Test
	@DisplayName("[content-sharing/R6-S7] With equal counts the oldest window is dropped")
	void withEqualCountsTheOldestWindowIsDropped() {
		// given max-keys of 2, a preview limit of 2 requests per 10 minutes, a valid course link of teacher A
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		String token = insertCourseLink(teacherA, course);
		namedTeacher("Борис Орлов", "b@example.com");
		TestClient ipOne = teacherFrom("b@example.com", "203.0.113.72");
		TestClient ipTwo = teacherFrom("b@example.com", "198.51.100.72");
		TestClient ipThree = teacherFrom("b@example.com", "192.0.2.72");
		// and a request from IP 1, and a minute later a request from IP 2 (both counts are 1)
		preview(ipOne, token);
		testClock().advance(Duration.ofMinutes(1));
		preview(ipTwo, token);

		// when a request from IP 3, and then two requests from IP 2
		Response fromIpThree = preview(ipThree, token);
		Response firstFromIpTwo = preview(ipTwo, token);
		Response secondFromIpTwo = preview(ipTwo, token);

		// then the request from IP 3 is 200, the first request from IP 2 is 200
		fromIpThree.then().statusCode(200);
		firstFromIpTwo.then().statusCode(200);
		// and the second is 429 with code RATE_LIMITED
		assertRateLimitedWithRetryAfter(secondFromIpTwo);
	}
}
