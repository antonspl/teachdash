package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import com.teachdash.common.ApiException;
import com.teachdash.mail.support.MailTest;

/** mail R3-S4 and R3-S5: five mails an hour to one address. */
class MailThrottleTest extends MailTest {

	@Test
	@DisplayName("[mail/R3-S4] The sixth mail to one address within an hour is refused with 429 and writes no job")
	void sixthMailIsRefused() {
		// given
		String anna = address("anna");
		String ben = address("ben");
		for (int i = 0; i < 5; i++) {
			enqueueHello(anna);
		}
		testClock().advance(Duration.ofMinutes(10));

		// when
		ApiException refused = assertThrows(ApiException.class, () -> enqueueHello(anna.toUpperCase()));
		enqueueHello(ben);

		// then
		assertEquals(HttpStatus.TOO_MANY_REQUESTS, refused.status());
		assertEquals("RATE_LIMITED", refused.code());
		assertEquals(3000L, refused.retryAfterSeconds());
		assertEquals(5, jobsFor(anna).size());
		assertEquals(0, jobsFor(anna.toUpperCase()).size());
		assertEquals(1, jobsFor(ben).size());
		assertEquals(6, mailJobs().size());
	}

	@Test
	@DisplayName("[mail/R3-S5] The throttle window ends after an hour")
	void windowEndsAfterAnHour() {
		// given
		String to = address("anna");
		for (int i = 0; i < 5; i++) {
			enqueueHello(to);
		}
		assertThrows(ApiException.class, () -> enqueueHello(to));

		// when
		testClock().advance(Duration.ofHours(1).minusSeconds(1));
		ApiException early = assertThrows(ApiException.class, () -> enqueueHello(to));
		testClock().advance(Duration.ofSeconds(1));
		enqueueHello(to);

		// then
		assertEquals(1L, early.retryAfterSeconds());
		assertEquals(6, jobsFor(to).size());
	}
}
