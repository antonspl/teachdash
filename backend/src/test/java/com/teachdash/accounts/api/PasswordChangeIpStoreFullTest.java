package com.teachdash.accounts.api;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.TestClient;

/** R31-S12. Own context with an IP limit of 2 and a key store of 1. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-change-ip.max=2",
		"teachdash.rate-limit.password-change-ip.window=10m",
		"teachdash.rate-limit.password-change-user.max=1000000",
		"teachdash.rate-limit.max-keys=1" })
class PasswordChangeIpStoreFullTest extends PasswordLimitTestSupport {

	@Test
	@DisplayName("[accounts/R31-S12] A full IP store lets a new IP through")
	void aFullIpStoreLetsANewIpThrough() {
		// given a password change IP limit of 2 attempts per 10 minutes, a key store of 1, a high user limit, a logged-in teacher, and a client from IP 1 that has used up the limit and filled the store
		createTeacher("r31s12@example.com", PASSWORD);
		TestClient teacher = loggedInAs("r31s12@example.com");
		TestClient ipOne = from(teacher, "203.0.113.112");
		change(ipOne, WRONG);
		change(ipOne, WRONG);

		// when a client from IP 2 changes the password with a wrong current password, and then the client from IP 1 does the same
		var fromIpTwo = change(from(teacher, "198.51.100.112"), WRONG);
		var fromIpOne = change(ipOne, WRONG);

		// then the change from IP 2 is 400 with code WRONG_PASSWORD, not 429
		assertWrongPassword(fromIpTwo);
		// and the change from IP 1 is 429 with code RATE_LIMITED
		assertRateLimited(fromIpOne);
	}
}
