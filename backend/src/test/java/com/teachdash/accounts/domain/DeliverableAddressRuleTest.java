package com.teachdash.accounts.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;

import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.common.ApiException;
import com.teachdash.mail.domain.MailLocale;

/** Non-scenario checks of the accounts mail wiring: the start-up guard bean and the copied address rule. */
class DeliverableAddressRuleTest extends SmtpModeTest {

	@Autowired
	private ApplicationContext context;

	@Autowired
	private PasswordLinkService links;

	@Test
	void theMailDeliveryGuardIsPartOfTheApplication() {
		// given the started application
		// when the context is asked for the guard
		MailDeliveryGuard guard = context.getBean(MailDeliveryGuard.class);

		// then the bean exists, so the start-up refusal of R17 is active
		assertNotNull(guard);
	}

	@Test
	void theAccountsRuleAgreesWithTheMailQueue() {
		// given addresses the mail queue accepts and refuses
		String unique = UUID.randomUUID().toString().substring(0, 8);
		List<String> samples = List.of(
				"anna." + unique + "@example.com",
				"a+b." + unique + "@example.com",
				"\"a,b." + unique + "\"@example.com",
				"a,b." + unique + "@example.com",
				"a b." + unique + "@example.com",
				"anna." + unique + "@@example.com",
				"anna." + unique,
				"@example.com",
				"anna." + unique + "@",
				"<anna." + unique + "@example.com>",
				"a." + unique + "@example.com;b@example.com",
				"x".repeat(320 - "@example.com".length()) + "@example.com",
				"x".repeat(320 - "@example.com".length() + 1) + "@example.com",
				"");

		for (String sample : samples) {
			// when each sample goes to the mail queue and to the accounts rule
			boolean queueAccepts = queueAccepts(sample);
			boolean ruleAccepts = ruleAccepts(sample);

			// then both give the same answer
			assertEquals(queueAccepts, ruleAccepts, "sample: " + sample);
		}
		assertEquals(false, ruleAccepts("\"a,b\"@example.com"));
		assertEquals(true, ruleAccepts("anna." + unique + "@example.com"));
	}

	private boolean queueAccepts(String to) {
		try {
			transaction.executeWithoutResult(
					status -> mailService.enqueue(to, "test-hello", MailLocale.EN, Map.of("name", "Anna")));
			return true;
		}
		catch (IllegalArgumentException e) {
			return false;
		}
	}

	private boolean ruleAccepts(String to) {
		try {
			links.requireDeliverable(to);
			return true;
		}
		catch (ApiException e) {
			return false;
		}
	}
}
