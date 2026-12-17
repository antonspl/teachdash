package com.teachdash.sharelinks.api;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestPropertySource;

import io.restassured.response.Response;

import com.teachdash.sharelinks.support.ShareCopyCourseApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R6-S8. Own context: the IP store of the share Limiter holds two keys. */
@DirtiesContext
@TestPropertySource(properties = {
		"teachdash.rate-limit.share-preview.max=2",
		"teachdash.rate-limit.share-preview.window=10m",
		"teachdash.rate-limit.max-keys=2" })
class ShareFullStoreAtLimitTest extends ShareCopyCourseApiTest {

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
	@DisplayName("[content-sharing/R6-S8] A request from a new key is rejected when the key store is full and every window is at its limit")
	void aRequestFromANewKeyIsRejectedWhenTheKeyStoreIsFullAndEveryWindowIsAtItsLimit() {
		// given max-keys of 2, a preview limit of 2 requests per 10 minutes, a valid course link of teacher A
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		String token = insertCourseLink(teacherA, course);
		namedTeacher("Борис Орлов", "b@example.com");
		TestClient ipOne = teacherFrom("b@example.com", "203.0.113.73");
		TestClient ipTwo = teacherFrom("b@example.com", "198.51.100.73");
		TestClient ipThree = teacherFrom("b@example.com", "192.0.2.73");
		// and clients from IP 1 and IP 2 that have each made two requests
		preview(ipOne, token);
		preview(ipOne, token);
		preview(ipTwo, token);
		preview(ipTwo, token);

		// when a client from IP 3 requests the preview, and the clients from IP 1 and IP 2 request it again
		Response fromIpThree = preview(ipThree, token);
		Response againFromIpOne = preview(ipOne, token);
		Response againFromIpTwo = preview(ipTwo, token);

		// then the request from IP 3 is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		assertRateLimitedWithRetryAfter(fromIpThree);
		// and the requests from IP 1 and IP 2 are 429
		againFromIpOne.then().statusCode(429);
		againFromIpTwo.then().statusCode(429);
	}
}
