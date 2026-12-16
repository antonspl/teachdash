package com.teachdash.accounts.domain;

import java.util.Locale;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/** Refuses to start in response mode with an https base URL, so links never leak in a response in production (R17). */
@Component
public class MailDeliveryGuard {

	MailDeliveryGuard(
			MailDeliveryProperties properties,
			Environment environment,
			@Value("${APP_BASE_URL}") String baseUrl) {
		// The binder reads a blank value as absent and applies the default, so the raw value is checked here.
		String raw = environment.getProperty("teachdash.mail.delivery");
		if (raw != null && raw.isBlank()) {
			throw new IllegalStateException("teachdash.mail.delivery must not be blank");
		}
		if (properties.delivery() == MailDelivery.RESPONSE
				&& baseUrl.trim().toLowerCase(Locale.ROOT).startsWith("https://")) {
			throw new IllegalStateException(
					"teachdash.mail.delivery=response is not allowed with an https APP_BASE_URL");
		}
	}
}
