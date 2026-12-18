package com.teachdash.accounts.api;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.support.SameThreadResetTest;

/** R19-S11. Own context with an address limit of 2 and a key store of 2. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-reset-ip.max=1000000",
		"teachdash.rate-limit.password-reset-ip.window=10m",
		"teachdash.rate-limit.password-reset-email.max=2",
		"teachdash.rate-limit.password-reset-email.window=1h",
		"teachdash.rate-limit.max-keys=2" })
class PasswordResetEmailStoreFullTest extends SameThreadResetTest {

	@Test
	@DisplayName("[accounts/R19-S11] A full address store evicts an address below its limit first")
	void aFullAddressStoreEvictsAnAddressBelowItsLimitFirst() {
		// given a password reset address limit of 2 requests per hour, a high IP limit, a key store of 2, and an address that has used up the limit
		String first = address("anna.r19s11");
		String second = address("bea.r19s11");
		String third = address("cora.r19s11");
		requestReset(fromIp("203.0.113.201"), first);
		requestReset(fromIp("203.0.113.202"), first);
		testClock().advance(Duration.ofMinutes(1));

		// when a client requests a password reset once for a second address, once for a third address, and then again for the first address
		var forSecond = requestReset(fromIp("203.0.113.203"), second);
		var forThird = requestReset(fromIp("203.0.113.204"), third);
		var forFirstAgain = requestReset(fromIp("203.0.113.205"), first);

		// then the requests for the second and third address are 202
		forSecond.then().statusCode(202);
		forThird.then().statusCode(202);
		// and the last response is 429 with code RATE_LIMITED
		assertRateLimited(forFirstAgain);
	}
}
