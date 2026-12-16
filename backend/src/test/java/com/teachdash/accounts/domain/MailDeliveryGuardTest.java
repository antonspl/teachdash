package com.teachdash.accounts.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

/** accounts R17-S2 to R17-S5: the binding of the delivery mode and the start-up guard, no database. */
class MailDeliveryGuardTest {

	@Configuration(proxyBeanMethods = false)
	@EnableConfigurationProperties(MailDeliveryProperties.class)
	static class Config {
	}

	private final ApplicationContextRunner runner = new ApplicationContextRunner()
			.withUserConfiguration(Config.class, MailDeliveryGuard.class);

	private static String causes(Throwable failure) {
		StringBuilder messages = new StringBuilder();
		for (Throwable t = failure; t != null; t = t.getCause()) {
			messages.append(t.getMessage()).append('\n');
		}
		return messages.toString();
	}

	@Test
	@DisplayName("[accounts/R17-S2] The default mode is smtp")
	void theDefaultModeIsSmtp() {
		// given a configuration with no teachdash.mail.delivery value
		// when the delivery properties are bound
		runner.withPropertyValues("APP_BASE_URL=https://teachdash.example").run(context -> {
			assertNull(context.getStartupFailure());

			// then the mode is smtp
			assertEquals(MailDelivery.SMTP, context.getBean(MailDeliveryProperties.class).delivery());
		});
	}

	@Test
	@DisplayName("[accounts/R17-S3] Response mode with an https base URL stops start-up")
	void responseModeWithAnHttpsBaseUrlStopsStartUp() {
		// given teachdash.mail.delivery=response
		var response = runner.withPropertyValues("teachdash.mail.delivery=response");

		// when the application starts with an https base URL and, in turn, the same in other case with a leading space
		response.withPropertyValues("APP_BASE_URL=https://teachdash.example").run(context -> {
			// then the start fails with a message that names teachdash.mail.delivery and APP_BASE_URL
			assertNotNull(context.getStartupFailure());
			String messages = causes(context.getStartupFailure());
			assertTrue(messages.contains("teachdash.mail.delivery"), messages);
			assertTrue(messages.contains("APP_BASE_URL"), messages);
		});
		response.withPropertyValues("APP_BASE_URL= HTTPS://teachdash.example").run(context -> {
			// and the second start fails with the same names
			assertNotNull(context.getStartupFailure());
			String messages = causes(context.getStartupFailure());
			assertTrue(messages.contains("teachdash.mail.delivery"), messages);
			assertTrue(messages.contains("APP_BASE_URL"), messages);
		});
	}

	@Test
	@DisplayName("[accounts/R17-S4] Allowed combinations start")
	void allowedCombinationsStart() {
		// given no other problem in the configuration
		// when the application starts with response and a plain http URL, and with smtp and an https URL
		runner.withPropertyValues("teachdash.mail.delivery=response", "APP_BASE_URL=http://localhost:5173")
				.run(context -> {
					// then the first start succeeds and the mode is response
					assertNull(context.getStartupFailure());
					assertEquals(MailDelivery.RESPONSE, context.getBean(MailDeliveryProperties.class).delivery());
				});
		runner.withPropertyValues("teachdash.mail.delivery=smtp", "APP_BASE_URL=https://teachdash.example")
				.run(context -> {
					// and the second start succeeds and the mode is smtp
					assertNull(context.getStartupFailure());
					assertEquals(MailDelivery.SMTP, context.getBean(MailDeliveryProperties.class).delivery());
				});
	}

	@Test
	@DisplayName("[accounts/R17-S5] An unknown or blank mode stops start-up")
	void anUnknownOrBlankModeStopsStartUp() {
		// given teachdash.mail.delivery set in turn to "mail" and to a blank value
		// when the application starts with each
		for (String mode : new String[] { "mail", " " }) {
			runner.withPropertyValues("teachdash.mail.delivery=" + mode, "APP_BASE_URL=http://localhost:5173")
					.run(context ->
					// then the start fails
					assertNotNull(context.getStartupFailure(), "mode '" + mode + "' started"));
		}
	}
}
