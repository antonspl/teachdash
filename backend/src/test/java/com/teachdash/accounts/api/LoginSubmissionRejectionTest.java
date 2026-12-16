package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;

import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R15-S18. Own context with a pair limit and an email limit of 2 and a high IP limit. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email-ip.max=2",
		"teachdash.rate-limit.login-email-ip.window=15m",
		"teachdash.rate-limit.login-email.max=2",
		"teachdash.rate-limit.login-email.window=15m",
		"teachdash.rate-limit.login-ip.max=1000000" })
class LoginSubmissionRejectionTest extends ApiTest {

	private static final String PASSWORD = "teacher-pass-1";

	@Test
	@DisplayName("[accounts/R15-S18] A login rejected by CSRF or validation does not count")
	void aLoginRejectedByCsrfOrValidationDoesNotCount() {
		// given a login pair limit of 2 and an email limit of 2 failures per 15 minutes, a high IP limit, and an active teacher with a password
		createTeacher("r15s18@example.com", PASSWORD);
		TestClient client = newClient().withHeader("X-Forwarded-For", "203.0.113.118");

		// when a client logs in with the teacher's email twice without a CSRF token and twice with an invalid body
		var noCsrfOne = client.snapshot().withHeader("X-Forwarded-For", "203.0.113.118").withoutCsrfHeader()
				.login("r15s18@example.com", "wrong-password-1");
		var noCsrfTwo = client.snapshot().withHeader("X-Forwarded-For", "203.0.113.118").withoutCsrfHeader()
				.login("r15s18@example.com", "wrong-password-1");
		var invalidOne = client.post("/api/auth/login", Map.of("email", "r15s18@example.com"));
		var invalidTwo = client.post("/api/auth/login", Map.of("email", "r15s18@example.com"));
		// and then with a wrong password, and then with the correct password
		var wrong = client.login("r15s18@example.com", "wrong-password-1");
		var correct = client.login("r15s18@example.com", PASSWORD);

		// then the first two responses are 403, the next two are 400
		noCsrfOne.then().statusCode(403);
		noCsrfTwo.then().statusCode(403);
		invalidOne.then().statusCode(400);
		invalidTwo.then().statusCode(400);
		// and then 401 with code INVALID_CREDENTIALS and 200
		wrong.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		correct.then().statusCode(200);
	}
}
