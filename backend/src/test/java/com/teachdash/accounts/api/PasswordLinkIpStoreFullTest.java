package com.teachdash.accounts.api;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R32-S6. Own context with an IP limit of 2 and a key store of 1. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-link-ip.max=2",
		"teachdash.rate-limit.password-link-ip.window=10m",
		"teachdash.rate-limit.max-keys=1" })
class PasswordLinkIpStoreFullTest extends PasswordLimitTestSupport {

	private Response useLink(TestClient client, String token) {
		return client.post("/api/password-links", Map.of("token", token, "password", NEW_PASSWORD));
	}

	@Test
	@DisplayName("[accounts/R32-S6] A full IP store lets a new IP through")
	void aFullIpStoreLetsANewIpThrough() {
		// given a set-password-by-link IP limit of 2 attempts per 10 minutes, a key store of 1, a valid link, and a client from IP 1 that has used up the limit and filled the store
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID userId = createUser("TEACHER", "Anna", "r32s6@example.com", null, true);
		String token = createToken(userId, "SET_PASSWORD", false, adminId);
		TestClient ipOne = newClient().withHeader("X-Forwarded-For", "203.0.113.126");
		useLink(ipOne, "unknown-token-value-1");
		useLink(ipOne, "unknown-token-value-1");

		// when a client from IP 2 uses the valid link, and then the client from IP 1 uses an unknown token
		var fromIpTwo = useLink(newClient().withHeader("X-Forwarded-For", "198.51.100.126"), token);
		var fromIpOne = useLink(ipOne, "unknown-token-value-1");

		// then the use from IP 2 is 200, not 429
		fromIpTwo.then().statusCode(200);
		// and the request from IP 1 is 429 with code RATE_LIMITED
		assertRateLimited(fromIpOne);
	}
}
