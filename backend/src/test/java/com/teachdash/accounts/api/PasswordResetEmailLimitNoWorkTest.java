package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.support.SameThreadResetTest;

/** R19-S9. Own context with an address limit of 1. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-reset-ip.max=1000000",
		"teachdash.rate-limit.password-reset-ip.window=10m",
		"teachdash.rate-limit.password-reset-email.max=1",
		"teachdash.rate-limit.password-reset-email.window=1h" })
class PasswordResetEmailLimitNoWorkTest extends SameThreadResetTest {

	@Test
	@DisplayName("[accounts/R19-S9] A limited request does no account work")
	void aLimitedRequestDoesNoAccountWork() {
		// given smtp mode, a password reset address limit of 1 request per hour, a high IP limit, an active teacher with a password, and a first request that already used the limit
		String email = address("anna.r19s9");
		UUID teacherId = createTeacher(email, "old-password-1");
		requestReset(fromIp("203.0.113.191"), email);

		// when the worker has run due jobs and a visitor requests a password reset for the teacher's address again
		worker.runDue();
		var limited = requestReset(fromIp("203.0.113.192"), email);
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED
		assertRateLimited(limited);
		// and only one link is stored and only one mail was sent
		assertEquals(1, tokenCount(teacherId));
		assertEquals(1, sender.sentTo(email).size());
	}
}
