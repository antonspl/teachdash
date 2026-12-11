package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R15-S14. Own context with a store of 2 keys: a lock must survive new keys. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email.max=2",
		"teachdash.rate-limit.login-email.window=15m",
		"teachdash.rate-limit.login-email-ip.max=1000000",
		"teachdash.rate-limit.max-keys=2",
		"teachdash.rate-limit.login-ip.max=1000000" })
class LoginEmailFloodTest extends ApiTest {

	@Test
	@DisplayName("[accounts/R15-S14] A locked email stays locked after the store is flooded")
	void aLockedEmailStaysLockedAfterTheStoreIsFlooded() {
		// given a login email limit of 2 failures per 15 minutes, a high pair limit and IP limit, max-keys of 2, and an active teacher with a password who has two failed logins
		createTeacher("r15s14@example.com", "teacher-pass-1");
		TestClient client = newClient().withHeader("X-Forwarded-For", "203.0.113.114");
		client.login("r15s14@example.com", "wrong-password-1");
		client.login("r15s14@example.com", "wrong-password-1");

		// when 1 minute passes, a client logs in once with a wrong password for a second email, then once for a third email
		testClock().advance(Duration.ofMinutes(1));
		var second = client.login("r15s14-second@example.com", "wrong-password-1");
		var third = client.login("r15s14-third@example.com", "wrong-password-1");
		// and then logs in with the teacher's email and the correct password
		var last = client.login("r15s14@example.com", "teacher-pass-1");

		// then the failures for the second and third email are 401 with code INVALID_CREDENTIALS
		second.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		third.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		// and the last response is 429 with code RATE_LIMITED
		last.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}
}
