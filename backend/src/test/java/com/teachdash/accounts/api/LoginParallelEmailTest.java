package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

/** R15-S11. Own context with an email limit of 3 and a high pair limit. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email-ip.max=1000000",
		"teachdash.rate-limit.login-email.max=3",
		"teachdash.rate-limit.login-email.window=15m",
		"teachdash.rate-limit.login-ip.max=1000",
		"teachdash.rate-limit.login-ip.window=10m" })
class LoginParallelEmailTest extends ApiTest {

	@Test
	@DisplayName("[accounts/R15-S11] Parallel failures cannot exceed the limit")
	void parallelFailuresCannotExceedTheLimit() throws Exception {
		// given a login email limit of 3 failures per 15 minutes, a high pair limit, a login IP limit of 1000 attempts per 10 minutes, and an active teacher with a password
		createTeacher("r15s11@example.com", "teacher-pass-1");

		// when 20 logins with the teacher's email and a wrong password are sent in parallel from distinct IPs
		List<Callable<io.restassured.response.Response>> calls = new ArrayList<>();
		for (int i = 1; i <= 20; i++) {
			TestClient client = newClient().withHeader("X-Forwarded-For", "203.0.113." + i);
			calls.add(() -> client.login("r15s11@example.com", "wrong-password-1"));
		}
		var responses = Parallel.run(calls);

		// then exactly 3 responses are 401 with code INVALID_CREDENTIALS and exactly 17 are 429 with code RATE_LIMITED
		assertEquals(3L,
				responses.stream().filter(
						r -> r.statusCode() == 401 && "INVALID_CREDENTIALS".equals(r.jsonPath().getString("code")))
						.count());
		assertEquals(17L, responses.stream()
				.filter(r -> r.statusCode() == 429 && "RATE_LIMITED".equals(r.jsonPath().getString("code"))).count());
	}
}
