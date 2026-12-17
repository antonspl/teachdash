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

/** R11-S8. Own context: the IP store of the preview holds two keys. */
@DirtiesContext
@TestPropertySource(properties = {
		"teachdash.rate-limit.preview.max=3",
		"teachdash.rate-limit.preview.window=10m",
		"teachdash.rate-limit.max-keys=2" })
class JoinLinkExpiredDroppedFirstTest extends ApiTest {

	private static final String PREVIEW = "/api/join-links/preview";

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	private Response preview(TestClient client, String token) {
		return client.post(PREVIEW, Map.of("token", token));
	}

	@Test
	@DisplayName("[student-enrolment/R11-S8] Expired windows are dropped before any below-limit window")
	void expiredWindowsAreDroppedBeforeAnyBelowLimitWindow() {
		// given max-keys of 2, a preview limit of 3 requests per 10 minutes, and teacher A with a join link
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		String token = createJoinLink(teacherA);
		// and a client from IP 1 that has made two previews
		TestClient ipOne = clientFrom("203.0.113.63");
		preview(ipOne, token);
		preview(ipOne, token);
		// and 5 minutes later a client from IP 2 that has made one
		testClock().advance(Duration.ofMinutes(5));
		TestClient ipTwo = clientFrom("198.51.100.63");
		preview(ipTwo, token);

		// when 6 more minutes pass (the window of IP 1 has ended, the window of IP 2 has not)
		testClock().advance(Duration.ofMinutes(6));
		// and a client from IP 3 requests the preview, and then the client from IP 2 requests it three times
		var fromIpThree = preview(clientFrom("192.0.2.63"), token);
		var firstFromIpTwo = preview(ipTwo, token);
		var secondFromIpTwo = preview(ipTwo, token);
		var thirdFromIpTwo = preview(ipTwo, token);

		// then the preview from IP 3 is 200, the first two previews from IP 2 are 200
		fromIpThree.then().statusCode(200);
		firstFromIpTwo.then().statusCode(200);
		secondFromIpTwo.then().statusCode(200);
		// and the third is 429 with code RATE_LIMITED
		assertRateLimitedWithRetryAfter(thirdFromIpTwo);
	}
}
