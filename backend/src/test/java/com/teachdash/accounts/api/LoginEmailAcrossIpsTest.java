package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R15-S10. Own context with a pair limit of 2, an email limit of 4 and a high IP limit. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email-ip.max=2",
		"teachdash.rate-limit.login-email-ip.window=15m",
		"teachdash.rate-limit.login-email.max=4",
		"teachdash.rate-limit.login-email.window=15m",
		"teachdash.rate-limit.login-ip.max=1000000" })
class LoginEmailAcrossIpsTest extends ApiTest {

	private static final String PASSWORD = "teacher-pass-1";
	private static final String WRONG = "wrong-password-1";

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	@Test
	@DisplayName("[accounts/R15-S10] The email limit blocks every IP")
	void theEmailLimitBlocksEveryIp() {
		// given a login pair limit of 2 and an email limit of 4 failures per 15 minutes, a high IP limit, and an active teacher with a password
		createTeacher("r15s10@example.com", PASSWORD);
		TestClient ipOne = clientFrom("203.0.113.110");
		TestClient ipTwo = clientFrom("198.51.100.110");
		TestClient ipThree = clientFrom("192.0.2.110");

		// when clients from IP 1 and from IP 2 each log in twice with the teacher's email and a wrong password
		List<Integer> failures = List.of(
				ipOne.login("r15s10@example.com", WRONG).statusCode(),
				ipOne.login("r15s10@example.com", WRONG).statusCode(),
				ipTwo.login("r15s10@example.com", WRONG).statusCode(),
				ipTwo.login("r15s10@example.com", WRONG).statusCode());
		// and then a client from IP 3 logs in with that email and the correct password
		var response = ipThree.login("r15s10@example.com", PASSWORD);

		// then the four failures are 401
		assertEquals(List.of(401, 401, 401, 401), failures);
		// and the last response is 429 with code RATE_LIMITED and a Retry-After header between 1 and 900
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		long retryAfter = Long.parseLong(response.header("Retry-After"));
		org.hamcrest.MatcherAssert.assertThat(retryAfter, greaterThanOrEqualTo(1L));
		org.hamcrest.MatcherAssert.assertThat(retryAfter, lessThanOrEqualTo(900L));
	}
}
