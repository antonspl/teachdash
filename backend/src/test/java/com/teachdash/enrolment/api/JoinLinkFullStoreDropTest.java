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

/** R11-S6. Own context: the IP store of the preview holds two keys. */
@DirtiesContext
@TestPropertySource(properties = {
		"teachdash.rate-limit.preview.max=2",
		"teachdash.rate-limit.preview.window=10m",
		"teachdash.rate-limit.max-keys=2" })
class JoinLinkFullStoreDropTest extends ApiTest {

	private static final String PREVIEW = "/api/join-links/preview";

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	private Response preview(TestClient client, String token) {
		return client.post(PREVIEW, Map.of("token", token));
	}

	@Test
	@DisplayName("[student-enrolment/R11-S6] A full key store drops a below-limit key for a new key and keeps the key at its limit blocked")
	void aFullKeyStoreDropsABelowLimitKeyAndKeepsTheKeyAtItsLimitBlocked() {
		// given max-keys of 2, a preview limit of 2 requests per 10 minutes, and teacher A with a join link
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		String token = createJoinLink(teacherA);
		// and a client from IP 1 that has made two previews (at its limit)
		TestClient ipOne = clientFrom("203.0.113.61");
		preview(ipOne, token);
		preview(ipOne, token);
		// and a client from IP 2 that has made one
		preview(clientFrom("198.51.100.61"), token);

		// when a client from IP 3 requests the preview, and the client from IP 1 requests it again
		var fromIpThree = preview(clientFrom("192.0.2.61"), token);
		var fromIpOne = preview(ipOne, token);

		// then the preview from IP 3 is 200
		fromIpThree.then().statusCode(200);
		// and the preview from IP 1 is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		assertRateLimitedWithRetryAfter(fromIpOne);
	}
}
