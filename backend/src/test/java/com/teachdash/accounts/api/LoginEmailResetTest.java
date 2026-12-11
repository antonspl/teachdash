package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R15-S3. Own context: it needs an email limit of 3 where the other R15 scenarios use 2. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email-ip.max=1000000",
		"teachdash.rate-limit.login-email.max=3",
		"teachdash.rate-limit.login-email.window=15m",
		"teachdash.rate-limit.login-ip.max=1000000" })
class LoginEmailResetTest extends ApiTest {

	@Test
	@DisplayName("[accounts/R15-S3] A successful login resets the email counter")
	void aSuccessfulLoginResetsTheEmailCounter() {
		// given a login email limit of 3 failures per 15 minutes, a high pair limit and IP limit, and an active teacher with a password
		createTeacher("r15s3@example.com", "teacher-pass-1");
		TestClient client = newClient();

		// when someone logs in twice with a wrong password, then with the correct password, then twice more with a wrong password, and then with the correct password
		List<Integer> statuses = List.of(
				client.login("r15s3@example.com", "wrong-password-1").statusCode(),
				client.login("r15s3@example.com", "wrong-password-1").statusCode(),
				client.login("r15s3@example.com", "teacher-pass-1").statusCode(),
				client.login("r15s3@example.com", "wrong-password-1").statusCode(),
				client.login("r15s3@example.com", "wrong-password-1").statusCode(),
				client.login("r15s3@example.com", "teacher-pass-1").statusCode());
		// and, to show the limit applies, three more wrong passwords and then the correct one
		List<Integer> afterwards = List.of(
				client.login("r15s3@example.com", "wrong-password-1").statusCode(),
				client.login("r15s3@example.com", "wrong-password-1").statusCode(),
				client.login("r15s3@example.com", "wrong-password-1").statusCode(),
				client.login("r15s3@example.com", "teacher-pass-1").statusCode());

		// then the responses are 401, 401, 200, 401, 401 and 200
		assertEquals(List.of(401, 401, 200, 401, 401, 200), statuses);
		// and the later ones are 401, 401, 401 and 429
		assertEquals(List.of(401, 401, 401, 429), afterwards);
	}
}
