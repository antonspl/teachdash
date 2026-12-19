package com.teachdash.accounts.api;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.support.SameThreadResetTest;

/** R19-S5. Own context with an IP limit of 2 and a key store of 1. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-reset-ip.max=2",
		"teachdash.rate-limit.password-reset-ip.window=10m",
		"teachdash.rate-limit.password-reset-email.max=1000000",
		"teachdash.rate-limit.password-reset-email.window=1h",
		"teachdash.rate-limit.max-keys=1" })
class PasswordResetIpStoreFullTest extends SameThreadResetTest {

	@Test
	@DisplayName("[accounts/R19-S5] A full IP store lets a new IP through")
	void aFullIpStoreLetsANewIpThrough() {
		// given a password reset IP limit of 2 requests per 10 minutes, a key store of 1, an active teacher, and a client from IP 1 that has used up the limit and filled the store
		String email = address("anna.r19s5");
		createTeacher(email, "old-password-1");
		var ipOne = fromIp("203.0.113.135");
		requestReset(ipOne, email);
		requestReset(ipOne, email);

		// when a client from IP 2 requests a password reset, and then the client from IP 1 requests one
		var fromIpTwo = requestReset(fromIp("198.51.100.135"), email);
		var fromIpOne = requestReset(ipOne, email);

		// then the request from IP 2 is 202, not 429
		fromIpTwo.then().statusCode(202);
		// and the request from IP 1 is 429 with code RATE_LIMITED
		assertRateLimited(fromIpOne);
	}
}
