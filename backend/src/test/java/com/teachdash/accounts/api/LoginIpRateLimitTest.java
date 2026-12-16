package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mockingDetails;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.invocation.Invocation;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R14. Own context with a low IP limit; every test uses its own client address and its own email. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-ip.max=2",
		"teachdash.rate-limit.login-ip.window=10m" })
class LoginIpRateLimitTest extends ApiTest {

	private static final String PASSWORD = "teacher-pass-1";

	@MockitoSpyBean
	private PasswordEncoder passwordEncoder;

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	private static void assertRetryAfterBetween(String header, long min, long max) {
		org.hamcrest.MatcherAssert.assertThat(Long.parseLong(header), greaterThanOrEqualTo(min));
		org.hamcrest.MatcherAssert.assertThat(Long.parseLong(header), lessThanOrEqualTo(max));
	}

	@Test
	@DisplayName("[accounts/R14-S1] Attempt over the limit is rejected")
	void attemptOverTheLimitIsRejected() {
		// given a login IP limit of 2 attempts per 10 minutes and an active teacher with a password
		createTeacher("r14s1@example.com", PASSWORD);
		TestClient client = clientFrom("203.0.113.101");

		// when a client from one IP logs in twice with a wrong password, and then with the correct password
		var first = client.login("r14s1@example.com", "wrong-password-1");
		var second = client.login("r14s1@example.com", "wrong-password-1");
		var third = client.login("r14s1@example.com", PASSWORD);

		// then the first two responses are 401 with code INVALID_CREDENTIALS
		first.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		second.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		// and the third is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		assertRetryAfterBetween(third.header("Retry-After"), 1, 600);
		// and no session is started
		client.get("/api/me").then().statusCode(401);
	}

	@Test
	@DisplayName("[accounts/R14-S2] Successful logins count too")
	void successfulLoginsCountToo() {
		// given a login IP limit of 2 attempts per 10 minutes and an active teacher with a password
		createTeacher("r14s2@example.com", PASSWORD);
		TestClient client = clientFrom("203.0.113.102");

		// when a client from one IP logs in successfully twice and then a third time
		var first = client.login("r14s2@example.com", PASSWORD);
		var second = client.login("r14s2@example.com", PASSWORD);
		var third = client.login("r14s2@example.com", PASSWORD);

		// then the first two responses are 200 and the third is 429 with code RATE_LIMITED
		first.then().statusCode(200);
		second.then().statusCode(200);
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}

	@Test
	@DisplayName("[accounts/R14-S3] Limit is per IP and per endpoint")
	void limitIsPerIpAndPerEndpoint() {
		// given a login IP limit of 2, an active teacher with a password, and a client from IP 1 that has used up the limit
		createTeacher("r14s3@example.com", PASSWORD);
		TestClient ipOne = clientFrom("203.0.113.103");
		ipOne.login("r14s3@example.com", "wrong-password-1");
		ipOne.login("r14s3@example.com", "wrong-password-1");

		// when a client from IP 2 logs in with the correct password, and the client from IP 1 requests the join-link preview
		var loginFromIpTwo = clientFrom("198.51.100.103").login("r14s3@example.com", PASSWORD);
		var previewFromIpOne = ipOne.post("/api/join-links/preview", Map.of("token", "unknown-token-value"));
		var loginFromIpOne = ipOne.login("r14s3@example.com", PASSWORD);

		// then the login from IP 2 is 200 and the preview from IP 1 is not 429
		loginFromIpTwo.then().statusCode(200);
		previewFromIpOne.then().statusCode(not(equalTo(429)));
		// and the login from IP 1 is 429 (the limit applies, so the checks above are not vacuous)
		loginFromIpOne.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}

	@Test
	@DisplayName("[accounts/R14-S4] Limit resets after the window")
	void limitResetsAfterTheWindow() {
		// given a login IP limit of 2 attempts per 10 minutes, an active teacher with a password, and a client that has used up the limit
		createTeacher("r14s4@example.com", PASSWORD);
		TestClient client = clientFrom("203.0.113.104");
		client.login("r14s4@example.com", "wrong-password-1");
		client.login("r14s4@example.com", "wrong-password-1");

		// when the client logs in before the window ends, then 10 minutes pass and the client logs in with the correct password
		var beforeWindowEnds = client.login("r14s4@example.com", PASSWORD);
		testClock().advance(Duration.ofMinutes(10));
		var response = client.login("r14s4@example.com", PASSWORD);

		// then the first response is 429 (the limit applied) and the response after the window is 200
		beforeWindowEnds.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		response.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R14-S5] A limited attempt runs no password check")
	void aLimitedAttemptRunsNoPasswordCheck() {
		// given a login IP limit of 2 attempts per 10 minutes, an active teacher with a password, and a client that has used up the limit
		createTeacher("r14s5@example.com", PASSWORD);
		TestClient client = clientFrom("203.0.113.105");
		client.login("r14s5@example.com", "wrong-password-1");
		client.login("r14s5@example.com", "wrong-password-1");
		clearInvocations(passwordEncoder);

		// when the client logs in with the teacher's email and the correct password
		var response = client.login("r14s5@example.com", PASSWORD);

		// then the response is 429 with code RATE_LIMITED
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		// and no password hash check runs
		long hashChecks = mockingDetails(passwordEncoder).getInvocations().stream()
				.map(Invocation::getMethod)
				.filter(method -> method.getName().equals("matches"))
				.count();
		assertEquals(0L, hashChecks);
	}

	@Test
	@DisplayName("[accounts/R14-S6] A limited attempt without a CSRF token still gets 429")
	void aLimitedAttemptWithoutACsrfTokenStillGets429() {
		// given a login IP limit of 2 attempts per 10 minutes and a client that has used up the limit
		TestClient client = clientFrom("203.0.113.106");
		client.login("r14s6@example.com", "wrong-password-1");
		client.login("r14s6@example.com", "wrong-password-1");

		// when the client sends a login request without a CSRF token
		var response = client.withoutCsrfHeader().login("r14s6@example.com", "wrong-password-1");

		// then the response is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		assertRetryAfterBetween(response.header("Retry-After"), 1, 600);
	}

	@Test
	@DisplayName("[accounts/R14-S7] An IPv6 client is limited by its /64 prefix")
	void anIpv6ClientIsLimitedByItsPrefix() {
		// given a login IP limit of 2 attempts per 10 minutes and an active teacher with a password
		createTeacher("r14s7@example.com", PASSWORD);

		// when a client logs in twice from one IPv6 address, then from another address in the same /64, and then from an address in a different /64, all with the correct password
		var first = clientFrom("2001:db8:7:1::1").login("r14s7@example.com", PASSWORD);
		var second = clientFrom("2001:db8:7:1::1").login("r14s7@example.com", PASSWORD);
		var third = clientFrom("2001:db8:7:1:aaaa:bbbb:cccc:dddd").login("r14s7@example.com", PASSWORD);
		var fourth = clientFrom("2001:db8:7:2::1").login("r14s7@example.com", PASSWORD);

		// then the first two responses are 200, the third is 429 with code RATE_LIMITED, and the fourth is 200
		first.then().statusCode(200);
		second.then().statusCode(200);
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		fourth.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R14-S9] A limited login with an invalid body still gets 429")
	void aLimitedLoginWithAnInvalidBodyStillGets429() {
		// given a login IP limit of 2 attempts per 10 minutes and a client that has used up the limit
		TestClient client = clientFrom("203.0.113.109");
		client.login("r14s9@example.com", "wrong-password-1");
		client.login("r14s9@example.com", "wrong-password-1");

		// when the client sends a login request with an invalid body
		var response = client.post("/api/auth/login", Map.of());

		// then the response is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		assertRetryAfterBetween(response.header("Retry-After"), 1, 600);
	}
}
