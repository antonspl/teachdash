package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

/** R31-S16. Own context with a user limit of 3 and an IP limit of 1000. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-change-user.max=3",
		"teachdash.rate-limit.password-change-user.window=15m",
		"teachdash.rate-limit.password-change-ip.max=1000",
		"teachdash.rate-limit.password-change-ip.window=10m" })
class PasswordChangeParallelTest extends PasswordLimitTestSupport {

	@Test
	@DisplayName("[accounts/R31-S16] Parallel failures cannot exceed the user limit")
	void parallelFailuresCannotExceedTheUserLimit() throws Exception {
		// given a password change user limit of 3 failed checks per 15 minutes, a password change IP limit of 1000 attempts per 10 minutes, and a logged-in teacher
		createTeacher("r31s16@example.com", PASSWORD);
		TestClient teacher = loggedInAs("r31s16@example.com");

		// when 20 changes with a wrong current password are sent in parallel
		List<Callable<io.restassured.response.Response>> calls = new ArrayList<>();
		for (int i = 0; i < 20; i++) {
			TestClient copy = teacher.snapshot();
			calls.add(() -> change(copy, WRONG));
		}
		var responses = Parallel.run(calls);

		// then exactly 3 responses are 400 with code WRONG_PASSWORD and exactly 17 are 429 with code RATE_LIMITED
		assertEquals(3L, responses.stream()
				.filter(r -> r.statusCode() == 400 && "WRONG_PASSWORD".equals(r.jsonPath().getString("code")))
				.count());
		assertEquals(17L, responses.stream()
				.filter(r -> r.statusCode() == 429 && "RATE_LIMITED".equals(r.jsonPath().getString("code")))
				.count());
	}
}
