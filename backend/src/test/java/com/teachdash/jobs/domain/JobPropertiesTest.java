package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Guard tests of the settings validation; not spec scenarios. */
class JobPropertiesTest {

	private static final Duration POLL = Duration.ofSeconds(1);

	@Test
	@DisplayName("Settings with positive limits and leases are accepted")
	void validSettingsAreAccepted() {
		// when
		// then
		assertDoesNotThrow(() -> new JobProperties(1, POLL, Map.of("echo", 1), Map.of("echo", 1),
				Map.of("echo", Duration.ofSeconds(1))));
	}

	@Test
	@DisplayName("Zero threads are rejected")
	void zeroThreadsAreRejected() {
		// when
		// then
		assertThrows(IllegalArgumentException.class, () -> new JobProperties(0, POLL, null, null, null));
	}

	@Test
	@DisplayName("A type concurrency below one is rejected")
	void zeroTypeConcurrencyIsRejected() {
		// when
		// then
		assertThrows(IllegalArgumentException.class,
				() -> new JobProperties(4, POLL, Map.of("echo", 0), null, null));
	}

	@Test
	@DisplayName("A per-key concurrency below one is rejected")
	void zeroKeyConcurrencyIsRejected() {
		// when
		// then
		assertThrows(IllegalArgumentException.class,
				() -> new JobProperties(4, POLL, null, Map.of("echo", 0), null));
	}

	@Test
	@DisplayName("A zero lease is rejected")
	void zeroLeaseIsRejected() {
		// when
		// then
		assertThrows(IllegalArgumentException.class,
				() -> new JobProperties(4, POLL, null, null, Map.of("echo", Duration.ZERO)));
	}

	@Test
	@DisplayName("A negative lease is rejected")
	void negativeLeaseIsRejected() {
		// when
		// then
		assertThrows(IllegalArgumentException.class,
				() -> new JobProperties(4, POLL, null, null, Map.of("echo", Duration.ofSeconds(-1))));
	}
}
