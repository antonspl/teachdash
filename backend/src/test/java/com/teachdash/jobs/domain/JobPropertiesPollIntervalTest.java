package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Guard tests of the poll interval validation; not spec scenarios. */
class JobPropertiesPollIntervalTest {

	@Test
	@DisplayName("A zero poll interval is rejected")
	void zeroPollIntervalIsRejected() {
		// when
		// then
		assertThrows(IllegalArgumentException.class, () -> new JobProperties(4, Duration.ZERO, null, null, null));
	}

	@Test
	@DisplayName("A negative poll interval is rejected")
	void negativePollIntervalIsRejected() {
		// when
		// then
		assertThrows(IllegalArgumentException.class,
				() -> new JobProperties(4, Duration.ofMillis(-1), null, null, null));
	}
}
