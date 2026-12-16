package com.teachdash.accounts.api;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.TestClient;

/** R31-S7. Own context with an IP limit of 3 and a high user limit. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-change-ip.max=3",
		"teachdash.rate-limit.password-change-ip.window=10m",
		"teachdash.rate-limit.password-change-user.max=1000000" })
class PasswordChangeIpCountTest extends PasswordLimitTestSupport {

	@Test
	@DisplayName("[accounts/R31-S7] Every attempt counts for the IP limit")
	void everyAttemptCountsForTheIpLimit() {
		// given a password change IP limit of 3 attempts per 10 minutes, a high user limit, and a logged-in teacher
		createTeacher("r31s7@example.com", PASSWORD);
		TestClient teacher = from(loggedInAs("r31s7@example.com"), "203.0.113.171");

		// when the teacher changes the password with the correct current password, then twice with a wrong current password, and then once more
		var first = change(teacher, PASSWORD);
		var second = change(teacher, WRONG);
		var third = change(teacher, WRONG);
		var fourth = change(teacher, WRONG);

		// then the responses are 204, 400 and 400
		first.then().statusCode(204);
		assertWrongPassword(second);
		assertWrongPassword(third);
		// and then 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		assertRateLimited(fourth, 1, 600);
	}
}
