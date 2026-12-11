package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R15-S13, S15. Own context with a pair limit of 2, an email limit of 3 and a high IP limit. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email-ip.max=2",
		"teachdash.rate-limit.login-email-ip.window=15m",
		"teachdash.rate-limit.login-email.max=3",
		"teachdash.rate-limit.login-email.window=15m",
		"teachdash.rate-limit.login-ip.max=1000000" })
class LoginPairAndEmailLimitTest extends ApiTest {

	private static final String PASSWORD = "teacher-pass-1";
	private static final String WRONG = "wrong-password-1";

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	@Test
	@DisplayName("[accounts/R15-S13] The longer Retry-After wins")
	void theLongerRetryAfterWins() {
		// given a login pair limit of 2 and an email limit of 3 failures per 15 minutes, a high IP limit, and an active teacher with a password
		createTeacher("r15s13@example.com", PASSWORD);
		TestClient ipOne = clientFrom("203.0.113.113");
		TestClient ipTwo = clientFrom("198.51.100.113");

		// when a client from IP 2 logs in once with a wrong password, 10 minutes pass
		ipTwo.login("r15s13@example.com", WRONG);
		testClock().advance(Duration.ofMinutes(10));
		// and a client from IP 1 logs in twice with a wrong password, and then logs in with the correct password
		ipOne.login("r15s13@example.com", WRONG);
		ipOne.login("r15s13@example.com", WRONG);
		var response = ipOne.login("r15s13@example.com", PASSWORD);

		// then the last response is 429 with code RATE_LIMITED and a Retry-After header between 850 and 900
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		long retryAfter = Long.parseLong(response.header("Retry-After"));
		org.hamcrest.MatcherAssert.assertThat(retryAfter, greaterThanOrEqualTo(850L));
		org.hamcrest.MatcherAssert.assertThat(retryAfter, lessThanOrEqualTo(900L));
	}

	@Test
	@DisplayName("[accounts/R15-S15] A pair rejection does not count for the email")
	void aPairRejectionDoesNotCountForTheEmail() {
		// given a login pair limit of 2 and an email limit of 3 failures per 15 minutes, a high IP limit, and an active teacher with a password
		createTeacher("r15s15@example.com", PASSWORD);
		TestClient ipOne = clientFrom("203.0.113.115");
		TestClient ipTwo = clientFrom("198.51.100.115");

		// when a client from IP 1 logs in twice with the teacher's email and a wrong password, and then once more with a wrong password
		var first = ipOne.login("r15s15@example.com", WRONG);
		var second = ipOne.login("r15s15@example.com", WRONG);
		var third = ipOne.login("r15s15@example.com", WRONG);
		// and then a client from IP 2 logs in with that email and a wrong password, and then with the correct password
		var fourth = ipTwo.login("r15s15@example.com", WRONG);
		var fifth = ipTwo.login("r15s15@example.com", PASSWORD);

		// then the responses are 401, 401, 429, 401 and 429, and each 429 has code RATE_LIMITED
		first.then().statusCode(401);
		second.then().statusCode(401);
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		fourth.then().statusCode(401);
		fifth.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}
}
