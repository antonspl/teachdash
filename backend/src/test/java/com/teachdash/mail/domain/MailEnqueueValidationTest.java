package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.mail.support.MailTest;

/** mail R3-S7: an invalid recipient or a subject with a line break is refused. */
class MailEnqueueValidationTest extends MailTest {

	@Test
	@DisplayName("[mail/R3-S7] An invalid recipient or a subject with a line break is refused and writes nothing")
	void invalidInputIsRefusedAndWritesNothing() {
		// given
		String to = address("anna");
		Map<String, String> title = Map.of("title", "Hello");

		// when
		assertThrows(IllegalArgumentException.class,
				() -> enqueueInTransaction(to + "\nBcc: x@example.com", "test-title", MailLocale.EN, title));
		assertThrows(IllegalArgumentException.class,
				() -> enqueueInTransaction(to + ", b@example.com", "test-title", MailLocale.EN, title));
		assertThrows(IllegalArgumentException.class,
				() -> enqueueInTransaction("", "test-title", MailLocale.EN, title));
		assertThrows(IllegalArgumentException.class,
				() -> enqueueInTransaction("not-an-address", "test-title", MailLocale.EN, title));
		assertThrows(IllegalArgumentException.class,
				() -> enqueueInTransaction(null, "test-title", MailLocale.EN, title));
		assertThrows(IllegalArgumentException.class, () -> enqueueInTransaction(to, "test-title", MailLocale.EN,
				Map.of("title", "Hi\r\nBcc: x@example.com")));
		for (int i = 0; i < 5; i++) {
			enqueueHello(to);
		}

		// then
		assertEquals(5, jobsFor(to).size());
		assertEquals(5, mailJobs().size());
	}
}
