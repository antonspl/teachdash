package com.teachdash.accounts.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.teachdash.support.MutableClock;

class PasswordChangeLimiterTest {

	@Test
	void aReleaseAfterTheWindowRolledOverDoesNotDecrementTheNewWindow() {
		// given a limit of 2 per 15 minutes and a slot reserved in the first window
		MutableClock clock = new MutableClock();
		PasswordChangeLimiter limiter = new PasswordChangeLimiter(clock, 2, Duration.ofMinutes(15), 1000);
		UUID userId = UUID.randomUUID();
		var old = limiter.reserve(userId);

		// when the window rolls over, a new slot is reserved, and the old one is released
		clock.advance(Duration.ofMinutes(16));
		var current = limiter.reserve(userId);
		limiter.release(old);

		// then the new window still holds one slot: one more is allowed and the next is rejected
		assertEquals(0, current.retryAfterSeconds());
		assertEquals(0, limiter.reserve(userId).retryAfterSeconds());
		assertTrue(limiter.reserve(userId).retryAfterSeconds() > 0);
	}

	@Test
	void expiredEntriesAreDroppedBeforeALiveEntryWhenTheStoreIsFull() {
		// given a store of 2 users with a limit of 2: a locked user whose window expired, then a live user with one hit
		MutableClock clock = new MutableClock();
		PasswordChangeLimiter limiter = new PasswordChangeLimiter(clock, 2, Duration.ofMinutes(15), 2);
		UUID expiredLocked = UUID.randomUUID();
		UUID live = UUID.randomUUID();
		limiter.reserve(expiredLocked);
		limiter.reserve(expiredLocked);
		clock.advance(Duration.ofMinutes(10));
		limiter.reserve(live);
		clock.advance(Duration.ofMinutes(6));

		// when a third user arrives
		limiter.reserve(UUID.randomUUID());

		// then the live user kept its hit: one more slot is allowed and the next is rejected
		assertEquals(0, limiter.reserve(live).retryAfterSeconds());
		assertTrue(limiter.reserve(live).retryAfterSeconds() > 0);
	}
}
