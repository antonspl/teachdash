package com.teachdash.enrolment.api;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R11-S7. Own context: the IP store of the preview holds two keys. */
@DirtiesContext
@TestPropertySource(properties = {
		"teachdash.rate-limit.preview.max=3",
		"teachdash.rate-limit.preview.window=10m",
		"teachdash.rate-limit.max-keys=2" })
class JoinLinkLowestCountDroppedTest extends ApiTest {

	private static final String PREVIEW = "/api/join-links/preview";

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	private Response preview(TestClient client, String token) {
		return client.post(PREVIEW, Map.of("token", token));
	}

	@Test
	@DisplayName("[student-enrolment/R11-S7] The key with the lowest count is dropped first and the other keeps its count")
	void theKeyWithTheLowestCountIsDroppedFirstAndTheOtherKeepsItsCount() {
		// given max-keys of 2, a preview limit of 3 requests per 10 minutes, and teacher A with a join link
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		String token = createJoinLink(teacherA);
		// and a client from IP 1 that has made two previews
		TestClient ipOne = clientFrom("203.0.113.62");
		preview(ipOne, token);
		preview(ipOne, token);
		// and then a client from IP 2 that has made one
		preview(clientFrom("198.51.100.62"), token);

		// when a client from IP 3 requests the preview, and then the client from IP 1 requests it twice
		var fromIpThree = preview(clientFrom("192.0.2.62"), token);
		var firstFromIpOne = preview(ipOne, token);
		var secondFromIpOne = preview(ipOne, token);

		// then the preview from IP 3 is 200, the first preview from IP 1 is 200
		fromIpThree.then().statusCode(200);
		firstFromIpOne.then().statusCode(200);
		// and the second is 429 with code RATE_LIMITED
		assertRateLimitedWithRetryAfter(secondFromIpOne);
	}
}
