package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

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
		ApiException refused = refusalOf(anna.toUpperCase());
		enqueueHello(ben);

		// then
		assertNotNull(refused);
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
		ApiException sixth = refusalOf(to);

		// when
		testClock().advance(Duration.ofHours(1).minusSeconds(1));
		ApiException early = refusalOf(to);
		testClock().advance(Duration.ofSeconds(1));
		ApiException afterWindow = refusalOf(to);
		ApiException secondInNewWindow = refusalOf(to);
		for (int i = 0; i < 3; i++) {
			enqueueHello(to);
		}
		ApiException sixthInNewWindow = refusalOf(to);

		// then
		assertNotNull(sixth);
		assertNotNull(early);
		assertEquals(1L, early.retryAfterSeconds());
		assertNull(afterWindow);
		assertNull(secondInNewWindow);
		assertNotNull(sixthInNewWindow);
		assertEquals(3600L, sixthInNewWindow.retryAfterSeconds());
		assertEquals(10, jobsFor(to).size());
	}

	private ApiException refusalOf(String to) {
		try {
			enqueueHello(to);
			return null;
		}
		catch (ApiException refused) {
			return refused;
		}
	}
}
