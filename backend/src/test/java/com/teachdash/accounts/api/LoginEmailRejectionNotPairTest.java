package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R15-S17. Own context with an email limit of 2 per 5 minutes and a pair limit of 3 per 15 minutes. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email.max=2",
		"teachdash.rate-limit.login-email.window=5m",
		"teachdash.rate-limit.login-email-ip.max=3",
		"teachdash.rate-limit.login-email-ip.window=15m",
		"teachdash.rate-limit.login-ip.max=1000000" })
class LoginEmailRejectionNotPairTest extends ApiTest {

	@Test
	@DisplayName("[accounts/R15-S17] An email rejection does not count for the pair")
	void anEmailRejectionDoesNotCountForThePair() {
		// given a login email limit of 2 failures per 5 minutes, a login pair limit of 3 failures per 15 minutes, a high IP limit, and an active teacher with a password
		createTeacher("r15s17@example.com", "teacher-pass-1");
		TestClient client = newClient().withHeader("X-Forwarded-For", "203.0.113.117");

		// when a client from IP 1 logs in three times with the teacher's email and a wrong password
		var first = client.login("r15s17@example.com", "wrong-password-1");
		var second = client.login("r15s17@example.com", "wrong-password-1");
		var third = client.login("r15s17@example.com", "wrong-password-1");
		// and after 5 minutes twice more with a wrong password
		testClock().advance(Duration.ofMinutes(5));
		var fourth = client.login("r15s17@example.com", "wrong-password-1");
		var fifth = client.login("r15s17@example.com", "wrong-password-1");

		// then the responses are 401, 401 and 429 with code RATE_LIMITED
		first.then().statusCode(401);
		second.then().statusCode(401);
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		// and then 401 and 429 with code RATE_LIMITED (the pair has 3 failures, the rejected attempt not among them)
		fourth.then().statusCode(401);
		fifth.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}
}
