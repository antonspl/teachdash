package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R15-S9. Own context: the whole store holds one key, which would starve the other R15 tests. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email.max=2",
		"teachdash.rate-limit.login-email.window=15m",
		"teachdash.rate-limit.max-keys=1",
		"teachdash.rate-limit.login-ip.max=4",
		"teachdash.rate-limit.login-ip.window=10m" })
class LoginEmailFullStoreTest extends ApiTest {

	@Test
	@DisplayName("[accounts/R15-S9] A full store does not record a new email")
	void aFullStoreDoesNotRecordANewEmail() {
		// given a login email limit of 2 failures per 15 minutes, max-keys of 1, a login IP limit of 4 attempts per 10 minutes, and an active teacher with a password
		createTeacher("r15s9@example.com", "teacher-pass-1");
		TestClient client = newClient().withHeader("X-Forwarded-For", "203.0.113.119");
		// and one failed login from the same IP for another email that fills the store
		client.login("r15s9-other@example.com", "wrong-password-1").then().statusCode(401);

		// when a client logs in three times with the teacher's email and a wrong password, and then once more
		var first = client.login("r15s9@example.com", "wrong-password-1");
		var second = client.login("r15s9@example.com", "wrong-password-1");
		var third = client.login("r15s9@example.com", "wrong-password-1");
		var fourth = client.login("r15s9@example.com", "wrong-password-1");

		// then the first three responses are 401 with code INVALID_CREDENTIALS
		first.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		second.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		third.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		// and the fourth is 429 with code RATE_LIMITED from the IP limit
		fourth.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}
}
