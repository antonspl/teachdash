package com.teachdash.media.domain;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The cleanup settings; a grace below one day stops the start so a typo cannot delete uploads in flight. */
@ConfigurationProperties("teachdash.media.cleanup")
public record MediaCleanupProperties(
		@DefaultValue("true") boolean enabled,
		@DefaultValue("0 0 3 * * *") String cron,
		@DefaultValue("7d") Duration grace) {

	private static final Duration MINIMUM_GRACE = Duration.ofDays(1);

	public MediaCleanupProperties {
		if (grace.compareTo(MINIMUM_GRACE) < 0) {
			throw new IllegalArgumentException("teachdash.media.cleanup.grace must be at least 1 day, got " + grace);
		}
	}
}
