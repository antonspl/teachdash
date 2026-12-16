package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.mail.support.MailTest;

/** mail R3-S3: a template without an en file is refused whatever the locale. */
class MailEnTemplateRequiredTest extends MailTest {

	@Test
	@DisplayName("[mail/R3-S3] A template with only a ru file is refused for ru, writes no job and uses no throttle slot")
	void templateWithoutEnFileIsRefused() {
		// given
		String to = address("anna");

		// when
		for (int i = 0; i < 6; i++) {
			assertThrows(IllegalArgumentException.class,
					() -> enqueueInTransaction(to, "test-ru-only", MailLocale.RU, Map.of("name", "Анна")));
		}
		for (int i = 0; i < 5; i++) {
			enqueueHello(to);
		}

		// then
		assertEquals(5, jobsFor(to).size());
		assertEquals(5, mailJobs().size());
	}
}
