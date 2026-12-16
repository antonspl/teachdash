package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R15-S19. Own context with an IP limit of 3 and a pair limit and an email limit of 2. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-ip.max=3",
		"teachdash.rate-limit.login-ip.window=10m",
		"teachdash.rate-limit.login-email-ip.max=2",
		"teachdash.rate-limit.login-email-ip.window=15m",
		"teachdash.rate-limit.login-email.max=2",
		"teachdash.rate-limit.login-email.window=15m" })
class LoginIpPrecedenceTest extends ApiTest {

	private static final String PASSWORD = "teacher-pass-1";

	@Test
	@DisplayName("[accounts/R15-S19] The IP limit wins when an email limit is hit too")
	void theIpLimitWinsWhenAnEmailLimitIsHitToo() {
		// given a login IP limit of 3 attempts per 10 minutes, a login pair limit and an email limit of 2 failures per 15 minutes, and an active teacher with a password
		createTeacher("r15s19@example.com", PASSWORD);
		TestClient client = newClient().withHeader("X-Forwarded-For", "203.0.113.119");

		// when a client logs in twice with the teacher's email and a wrong password, and then twice with the correct password
		var first = client.login("r15s19@example.com", "wrong-password-1");
		var second = client.login("r15s19@example.com", "wrong-password-1");
		var third = client.login("r15s19@example.com", PASSWORD);
		var fourth = client.login("r15s19@example.com", PASSWORD);

		// then the first two responses are 401 with code INVALID_CREDENTIALS
		first.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		second.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		// and the third is 429 with code RATE_LIMITED and a Retry-After header between 850 and 900
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		org.hamcrest.MatcherAssert.assertThat(Long.parseLong(third.header("Retry-After")), greaterThanOrEqualTo(850L));
		org.hamcrest.MatcherAssert.assertThat(Long.parseLong(third.header("Retry-After")), lessThanOrEqualTo(900L));
		// and the fourth is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		fourth.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		org.hamcrest.MatcherAssert.assertThat(Long.parseLong(fourth.header("Retry-After")), greaterThanOrEqualTo(1L));
		org.hamcrest.MatcherAssert.assertThat(Long.parseLong(fourth.header("Retry-After")), lessThanOrEqualTo(600L));
	}
}
