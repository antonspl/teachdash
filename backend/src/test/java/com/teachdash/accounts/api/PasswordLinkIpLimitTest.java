package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R32-S1 to S5. Own context with an IP limit of 2. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-link-ip.max=2",
		"teachdash.rate-limit.password-link-ip.window=10m" })
class PasswordLinkIpLimitTest extends PasswordLimitTestSupport {

	private static final String UNKNOWN_TOKEN = "unknown-token-value-1";

	private TestClient fromIp(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	private Response useLink(TestClient client, String token) {
		return client.post("/api/password-links", Map.of("token", token, "password", NEW_PASSWORD));
	}

	private String linkFor(String email) {
		UUID adminId = createAdmin("admin-" + email, "admin-password-1");
		UUID userId = createUser("TEACHER", "Anna", email, null, true);
		return createToken(userId, "SET_PASSWORD", false, adminId);
	}

	@Test
	@DisplayName("[accounts/R32-S1] An attempt over the limit is rejected")
	void anAttemptOverTheLimitIsRejected() {
		// given a set-password-by-link IP limit of 2 attempts per 10 minutes
		String token = linkFor("r32s1@example.com");
		TestClient client = fromIp("203.0.113.121");

		// when a client from one IP uses an unknown link token twice, and then a valid link
		var first = useLink(client, UNKNOWN_TOKEN);
		var second = useLink(client, UNKNOWN_TOKEN);
		var third = useLink(client, token);

		// then the first two responses are 410
		first.then().statusCode(410);
		second.then().statusCode(410);
		// and the third is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		assertRateLimited(third, 1, 600);
	}

	@Test
	@DisplayName("[accounts/R32-S2] A successful use counts too")
	void aSuccessfulUseCountsToo() {
		// given a set-password-by-link IP limit of 2 attempts per 10 minutes and three valid links for three accounts
		String first = linkFor("r32s2-a@example.com");
		String second = linkFor("r32s2-b@example.com");
		String third = linkFor("r32s2-c@example.com");
		TestClient client = fromIp("203.0.113.122");

		// when a client from one IP uses the first two links, and then the third
		var firstUse = useLink(client, first);
		var secondUse = useLink(client, second);
		var thirdUse = useLink(client, third);

		// then the first two responses are 200 and the third is 429 with code RATE_LIMITED
		firstUse.then().statusCode(200);
		secondUse.then().statusCode(200);
		assertRateLimited(thirdUse);
	}

	@Test
	@DisplayName("[accounts/R32-S3] A limited attempt leaves the link unused")
	void aLimitedAttemptLeavesTheLinkUnused() {
		// given a set-password-by-link IP limit of 2 attempts per 10 minutes, a valid link, and a client that has used up the limit
		String token = linkFor("r32s3@example.com");
		TestClient client = fromIp("203.0.113.123");
		useLink(client, UNKNOWN_TOKEN);
		useLink(client, UNKNOWN_TOKEN);

		// when the client uses the valid link with a valid new password
		var limited = useLink(client, token);
		// and the account is checked right after, and then 10 minutes pass and the client uses the same link again
		boolean passwordSet = jdbc
				.sql("select password_hash is not null from users where lower(email) = 'r32s3@example.com'")
				.query(Boolean.class).single();
		var loginAfterLimited = fromIp("203.0.113.223").login("r32s3@example.com", NEW_PASSWORD);
		var meAfterLimited = client.get("/api/me");
		testClock().advance(Duration.ofMinutes(10));
		var afterWindow = useLink(client, token);

		// then the first response is 429 with code RATE_LIMITED and the account has no new password and no session
		assertRateLimited(limited);
		assertEquals(false, passwordSet);
		loginAfterLimited.then().statusCode(401);
		meAfterLimited.then().statusCode(401);
		// and the second is 200
		afterWindow.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R32-S4] The limit is per IP and per endpoint")
	void theLimitIsPerIpAndPerEndpoint() {
		// given a set-password-by-link IP limit of 2 attempts per 10 minutes, a valid link, and a client from IP 1 that has used up the limit
		String token = linkFor("r32s4@example.com");
		createTeacher("r32s4-other@example.com", PASSWORD);
		TestClient ipOne = fromIp("203.0.113.124");
		useLink(ipOne, UNKNOWN_TOKEN);
		useLink(ipOne, UNKNOWN_TOKEN);

		// when a client from IP 2 uses the valid link, and the client from IP 1 logs in with the correct password of another account
		var useFromIpOne = useLink(ipOne, UNKNOWN_TOKEN);
		var fromIpTwo = useLink(fromIp("198.51.100.124"), token);
		var loginFromIpOne = fromIp("203.0.113.124").login("r32s4-other@example.com", PASSWORD);

		// then the use from IP 2 is 200
		fromIpTwo.then().statusCode(200);
		// and the login from IP 1 is not 429
		loginFromIpOne.then().statusCode(not(429));
		// and the use from IP 1 is 429 (the limit applies, so the checks above are not vacuous)
		assertRateLimited(useFromIpOne);
	}

	@Test
	@DisplayName("[accounts/R32-S5] A limited attempt without a CSRF token or with an invalid body still gets 429")
	void aLimitedAttemptWithoutACsrfTokenOrWithAnInvalidBodyStillGets429() {
		// given a set-password-by-link IP limit of 2 attempts per 10 minutes, and a client that has used up the limit
		TestClient client = fromIp("203.0.113.125");
		useLink(client, UNKNOWN_TOKEN);
		useLink(client, UNKNOWN_TOKEN);

		// when the client sends a request without a CSRF token, and then one with an empty body
		var withoutCsrf = fromIp("203.0.113.125").withoutCsrfHeader().post("/api/password-links",
				Map.of("token", UNKNOWN_TOKEN, "password", NEW_PASSWORD));
		var emptyBody = client.post("/api/password-links", Map.of());

		// then both responses are 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		assertRateLimited(withoutCsrf, 1, 600);
		assertRateLimited(emptyBody, 1, 600);
	}
}
