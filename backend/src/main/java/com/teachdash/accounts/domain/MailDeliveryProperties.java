package com.teachdash.accounts.domain;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("teachdash.mail")
public record MailDeliveryProperties(
		@DefaultValue("smtp") MailDelivery delivery) {

	public MailDeliveryProperties {
		if (delivery == null) {
			throw new IllegalArgumentException("teachdash.mail.delivery must not be blank");
		}
	}
}
