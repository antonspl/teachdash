package com.teachdash.mail.domain;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Sender address, the SMTP host (mirrored from spring.mail.host) and the per-recipient throttle. */
@ConfigurationProperties("teachdash.mail")
public record MailProperties(
		String from,
		String host,
		@DefaultValue Throttle throttle) {

	public record Throttle(
			@DefaultValue("5") int max,
			@DefaultValue("1h") Duration window) {
	}

	public MailProperties {
		from = from == null ? "" : from;
		host = host == null ? "" : host;
		throttle = throttle == null ? new Throttle(5, Duration.ofHours(1)) : throttle;
	}

	public boolean configured() {
		return !from.isBlank() && !host.isBlank();
	}
}
