package com.teachdash.accounts.api;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.lessThanOrEqualTo;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R30-S5. Own context: the IP store holds two keys. */
@DirtiesContext
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-link-check.max=2",
		"teachdash.rate-limit.password-link-check.window=10m",
		"teachdash.rate-limit.max-keys=2" })
class PasswordLinkCheckKeyFloodTest extends ApiTest {

	private static final String CHECK = "/api/password-links/check";

	private Response check(TestClient client, String token) {
		return client.post(CHECK, Map.of("token", token));
	}

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	@Test
	@DisplayName("[accounts/R30-S5] Other keys flooding a full key store do not reset a key at its limit")
	void otherKeysFloodingAFullKeyStoreDoNotResetAKeyAtItsLimit() {
		// given max-keys of 2, a link check limit of 2 requests per 10 minutes, and an unused set-password link
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID annaId = createUser("TEACHER", "Anna", "anna@example.com", null, true);
		String token = createToken(annaId, "SET_PASSWORD", false, adminId);
		// and a client from IP 1 that has made two checks and been rejected once, with Retry-After A
		TestClient ipOne = clientFrom("203.0.113.35");
		check(ipOne, token);
		check(ipOne, token);
		long retryAfterA = assertRateLimitedWithRetryAfter(check(ipOne, token));

		// when clients from 20 other IPs check the link once each, and then the client from IP 1 checks it again
		List<Response> others = new ArrayList<>();
		for (int i = 1; i <= 20; i++) {
			others.add(check(clientFrom("198.51.100." + i), token));
		}
		var fromIpOne = check(ipOne, token);

		// then each of the 20 checks is 204
		for (Response other : others) {
			other.then().statusCode(204);
		}
		// and the check from IP 1 is 429 with code RATE_LIMITED and a Retry-After header that is at most A
		long retryAfter = assertRateLimitedWithRetryAfter(fromIpOne);
		assertThat(retryAfter, lessThanOrEqualTo(retryAfterA));
	}
}
