package com.teachdash.accounts.domain;

import org.springframework.boot.context.properties.ConfigurationProperties;

// STUB: accepts any value and has no default; becomes a record of the MailDelivery enum with @DefaultValue("smtp") and a refused blank value
@ConfigurationProperties("teachdash.mail")
public record MailDeliveryProperties(
		String delivery) {
}
