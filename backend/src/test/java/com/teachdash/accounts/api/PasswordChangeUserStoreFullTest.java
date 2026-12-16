package com.teachdash.accounts.api;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.TestClient;

/** R31-S14. Own context with a user limit of 2 and a key store of 1. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-change-user.max=2",
		"teachdash.rate-limit.password-change-user.window=15m",
		"teachdash.rate-limit.password-change-ip.max=1000000",
		"teachdash.rate-limit.max-keys=1" })
class PasswordChangeUserStoreFullTest extends PasswordLimitTestSupport {

	@Test
	@DisplayName("[accounts/R31-S14] A full user store still records a new user")
	void aFullUserStoreStillRecordsANewUser() {
		// given a password change user limit of 2 failed checks per 15 minutes, a key store of 1, a high IP limit, a first teacher with one failed check that fills the store, and a second logged-in teacher
		createTeacher("r31s14-a@example.com", PASSWORD);
		createTeacher("r31s14-b@example.com", PASSWORD);
		assertWrongPassword(change(loggedInAs("r31s14-a@example.com"), WRONG));
		TestClient second = loggedInAs("r31s14-b@example.com");

		// when the second teacher changes the password twice with a wrong current password, and then with the correct one
		var first = change(second, WRONG);
		var again = change(second, WRONG);
		var correct = change(second, PASSWORD);

		// then the first two responses are 400 with code WRONG_PASSWORD and the third is 429 with code RATE_LIMITED
		assertWrongPassword(first);
		assertWrongPassword(again);
		assertRateLimited(correct);
	}
}
