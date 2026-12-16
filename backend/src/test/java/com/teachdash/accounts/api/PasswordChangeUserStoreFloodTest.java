package com.teachdash.accounts.api;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.TestClient;

/** R31-S15. Own context with a user limit of 2 and a key store of 2. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-change-user.max=2",
		"teachdash.rate-limit.password-change-user.window=15m",
		"teachdash.rate-limit.password-change-ip.max=1000000",
		"teachdash.rate-limit.max-keys=2" })
class PasswordChangeUserStoreFloodTest extends PasswordLimitTestSupport {

	@Test
	@DisplayName("[accounts/R31-S15] A locked user stays locked after the store is flooded")
	void aLockedUserStaysLockedAfterTheStoreIsFlooded() {
		// given a password change user limit of 2 failed checks per 15 minutes, a key store of 2, a high IP limit, a first teacher with two failed checks, and two more logged-in teachers
		createTeacher("r31s15-a@example.com", PASSWORD);
		createTeacher("r31s15-b@example.com", PASSWORD);
		createTeacher("r31s15-c@example.com", PASSWORD);
		TestClient locked = loggedInAs("r31s15-a@example.com");
		change(locked, WRONG);
		change(locked, WRONG);
		TestClient other = loggedInAs("r31s15-b@example.com");
		TestClient another = loggedInAs("r31s15-c@example.com");

		// when 1 minute passes, each of the two other teachers changes the password once with a wrong current password
		testClock().advance(Duration.ofMinutes(1));
		var otherFailure = change(other, WRONG);
		var anotherFailure = change(another, WRONG);
		// and the first teacher changes it with the correct current password
		var lockedChange = change(locked, PASSWORD);

		// then the failures of the two other teachers are 400 with code WRONG_PASSWORD and the last response is 429 with code RATE_LIMITED
		assertWrongPassword(otherFailure);
		assertWrongPassword(anotherFailure);
		assertRateLimited(lockedChange);
	}
}
