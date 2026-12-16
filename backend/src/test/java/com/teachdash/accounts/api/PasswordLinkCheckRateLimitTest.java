package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R30-S1, R30-S2. Own context with low limits; every test uses its own client addresses. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-link-check.max=2",
		"teachdash.rate-limit.password-link-check.window=10m" })
class PasswordLinkCheckRateLimitTest extends ApiTest {

	private static final String CHECK = "/api/password-links/check";
	private static final String UNKNOWN_TOKEN = "unknown-token-value-0123456789abcdefghijklmnopq";

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	private Response check(TestClient client, String token) {
		return client.post(CHECK, Map.of("token", token));
	}

	@Test
	@DisplayName("[accounts/R30-S1] Request over the limit is rejected")
	void requestOverTheLimitIsRejected() {
		// given a link check limit of 2 requests per 10 minutes, and an unused set-password link
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID annaId = createUser("TEACHER", "Anna", "anna@example.com", null, true);
		String token = createToken(annaId, "SET_PASSWORD", false, adminId);
		TestClient client = clientFrom("203.0.113.31");

		// when a client from one IP checks an unknown token twice, and then the link
		var first = check(client, UNKNOWN_TOKEN);
		var second = check(client, UNKNOWN_TOKEN);
		var third = check(client, token);

		// then the first two responses are 410
		first.then().statusCode(410);
		second.then().statusCode(410);
		// and the third is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		long retryAfter = Long.parseLong(third.header("Retry-After"));
		org.hamcrest.MatcherAssert.assertThat(retryAfter, greaterThanOrEqualTo(1L));
		org.hamcrest.MatcherAssert.assertThat(retryAfter, lessThanOrEqualTo(600L));
		// and the link still sets the password
		newClient().post("/api/password-links", Map.of("token", token, "password", "new-password-1"))
				.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R30-S2] Limit is per IP and per endpoint")
	void limitIsPerIpAndPerEndpoint() {
		// given a link check limit of 2 requests per 10 minutes, an unused set-password link, and a client from IP 1 that has used up the limit
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID annaId = createUser("TEACHER", "Anna", "anna@example.com", null, true);
		String token = createToken(annaId, "SET_PASSWORD", false, adminId);
		createTeacher("teacher@example.com", "teacher-pass-1");
		TestClient ipOne = clientFrom("203.0.113.32");
		check(ipOne, UNKNOWN_TOKEN);
		check(ipOne, UNKNOWN_TOKEN);

		// when a client from IP 2 checks the link, and the client from IP 1 logs in as an existing teacher
		var fromIpTwo = check(clientFrom("198.51.100.32"), token);
		var loginFromIpOne = ipOne.login("teacher@example.com", "teacher-pass-1");

		// then the check from IP 2 is 204, and the login from IP 1 is 200
		fromIpTwo.then().statusCode(204);
		loginFromIpOne.then().statusCode(200);
	}
}
