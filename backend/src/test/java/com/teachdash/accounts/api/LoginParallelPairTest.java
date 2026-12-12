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

/** R15-S16. Own context with a pair limit of 3 and a high email limit. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email-ip.max=3",
		"teachdash.rate-limit.login-email-ip.window=15m",
		"teachdash.rate-limit.login-email.max=1000000",
		"teachdash.rate-limit.login-ip.max=1000",
		"teachdash.rate-limit.login-ip.window=10m" })
class LoginParallelPairTest extends ApiTest {

	@Test
	@DisplayName("[accounts/R15-S16] Parallel failures from one IP cannot exceed the pair limit")
	void parallelFailuresFromOneIpCannotExceedThePairLimit() throws Exception {
		// given a login pair limit of 3 failures per 15 minutes, a high email limit, a login IP limit of 1000 attempts per 10 minutes, and an active teacher with a password
		createTeacher("r15s16@example.com", "teacher-pass-1");

		// when 20 logins with the teacher's email and a wrong password are sent in parallel from one IP
		List<Callable<io.restassured.response.Response>> calls = new ArrayList<>();
		for (int i = 0; i < 20; i++) {
			TestClient client = newClient().withHeader("X-Forwarded-For", "203.0.113.116");
			calls.add(() -> client.login("r15s16@example.com", "wrong-password-1"));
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
