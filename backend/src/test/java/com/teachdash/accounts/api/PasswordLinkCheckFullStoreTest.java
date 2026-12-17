package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R30-S3. Own context: the whole IP store holds one key. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-link-check.max=2",
		"teachdash.rate-limit.password-link-check.window=10m",
		"teachdash.rate-limit.max-keys=1" })
class PasswordLinkCheckFullStoreTest extends ApiTest {

	private static final String CHECK = "/api/password-links/check";

	private Response check(TestClient client, String token) {
		return client.post(CHECK, Map.of("token", token));
	}

	@Test
	@DisplayName("[accounts/R30-S3] A request from a new key is rejected when the key store is full")
	void aRequestFromANewKeyIsRejectedWhenTheKeyStoreIsFull() {
		// given max-keys of 1, an unused set-password link, and a client from IP 1 that has made two checks
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID annaId = createUser("TEACHER", "Anna", "anna@example.com", null, true);
		String token = createToken(annaId, "SET_PASSWORD", false, adminId);
		TestClient ipOne = newClient().withHeader("X-Forwarded-For", "203.0.113.33");
		check(ipOne, token);
		check(ipOne, token);

		// when a client from IP 2 checks the link, and the client from IP 1 checks it again
		var fromIpTwo = check(newClient().withHeader("X-Forwarded-For", "198.51.100.33"), token);
		var fromIpOne = check(ipOne, token);

		// then the check from IP 2 is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		fromIpTwo.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		assertRateLimitedWithRetryAfter(fromIpTwo);
		// and the check from IP 1 is 429 with code RATE_LIMITED
		fromIpOne.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}
}
