package com.teachdash.accounts.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.MutableClock;

/** D27: a release only takes effect in the window the slot was reserved in. */
class LoginEmailLimiterTest {

	@Test
	@DisplayName("A release after the window rolled over does not decrement the new window (D27)")
	void aReleaseAfterTheWindowRolledOverDoesNotDecrementTheNewWindow() {
		// given a pair limit of 2 per 15 minutes and a high email limit
		MutableClock clock = new MutableClock();
		LoginEmailLimiter limiter = new LoginEmailLimiter(
				clock, 2, Duration.ofMinutes(15), 1_000_000, Duration.ofMinutes(15), 1000);
		var old = limiter.reserve("anna@example.com", "203.0.113.1");

		// when the window rolls over, a new slot is reserved, and the old one is released
		clock.advance(Duration.ofMinutes(16));
		var current = limiter.reserve("anna@example.com", "203.0.113.1");
		limiter.release(old);

		// then the new window still holds one slot: one more is allowed and the next is rejected
		assertEquals(0, current.retryAfterSeconds());
		assertEquals(0, limiter.reserve("anna@example.com", "203.0.113.1").retryAfterSeconds());
		assertTrue(limiter.reserve("anna@example.com", "203.0.113.1").retryAfterSeconds() > 0);
	}
}
