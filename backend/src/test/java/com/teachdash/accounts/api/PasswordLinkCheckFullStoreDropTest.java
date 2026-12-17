package com.teachdash.accounts.api;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R30-S4. Own context: the IP store holds two keys. */
@DirtiesContext
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-link-check.max=2",
		"teachdash.rate-limit.password-link-check.window=10m",
		"teachdash.rate-limit.max-keys=2" })
class PasswordLinkCheckFullStoreDropTest extends ApiTest {

	private static final String CHECK = "/api/password-links/check";

	private Response check(TestClient client, String token) {
		return client.post(CHECK, Map.of("token", token));
	}

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	@Test
	@DisplayName("[accounts/R30-S4] A full key store drops a below-limit key for a new key and keeps the key at its limit blocked")
	void aFullKeyStoreDropsABelowLimitKeyAndKeepsTheKeyAtItsLimitBlocked() {
		// given max-keys of 2, a link check limit of 2 requests per 10 minutes, and an unused set-password link
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID annaId = createUser("TEACHER", "Anna", "anna@example.com", null, true);
		String token = createToken(annaId, "SET_PASSWORD", false, adminId);
		// and a client from IP 1 that has made two checks (at its limit)
		TestClient ipOne = clientFrom("203.0.113.34");
		check(ipOne, token);
		check(ipOne, token);
		// and a client from IP 2 that has made one
		check(clientFrom("198.51.100.34"), token);

		// when a client from IP 3 checks the link, and the client from IP 1 checks it again
		var fromIpThree = check(clientFrom("192.0.2.34"), token);
		var fromIpOne = check(ipOne, token);

		// then the check from IP 3 is 204
		fromIpThree.then().statusCode(204);
		// and the check from IP 1 is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		assertRateLimitedWithRetryAfter(fromIpOne);
	}
}
