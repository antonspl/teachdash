package com.teachdash.jobs.domain;

import java.time.Duration;
import java.util.Map;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The queue settings; types not listed in a map use the defaults. */
@ConfigurationProperties("teachdash.jobs")
public record JobProperties(
		@DefaultValue("4") int threads,
		@DefaultValue("1s") Duration pollInterval,
		Map<String, Integer> concurrency,
		Map<String, Integer> concurrencyPerKey,
		Map<String, Duration> lease) {

	public static final int DEFAULT_TYPE_LIMIT = 4;

	public static final Duration DEFAULT_LEASE = Duration.ofMinutes(5);

	public JobProperties {
		if (threads < 1) {
			throw new IllegalArgumentException("teachdash.jobs.threads must be at least 1, got " + threads);
		}
		if (pollInterval == null || pollInterval.isZero() || pollInterval.isNegative()) {
			throw new IllegalArgumentException("teachdash.jobs.poll-interval must be positive, got " + pollInterval);
		}
		concurrency = concurrency == null ? Map.of() : Map.copyOf(concurrency);
		concurrencyPerKey = concurrencyPerKey == null ? Map.of() : Map.copyOf(concurrencyPerKey);
		lease = lease == null ? Map.of() : Map.copyOf(lease);
		concurrency.forEach((type, limit) -> requirePositive("concurrency." + type, limit));
		concurrencyPerKey.forEach((type, limit) -> requirePositive("concurrency-per-key." + type, limit));
		lease.forEach((type, duration) -> {
			if (duration.isZero() || duration.isNegative()) {
				throw new IllegalArgumentException("teachdash.jobs.lease." + type + " must be positive");
			}
		});
	}

	private static void requirePositive(String name, int limit) {
		if (limit < 1) {
			throw new IllegalArgumentException("teachdash.jobs." + name + " must be at least 1, got " + limit);
		}
	}

	public int typeLimit(String type) {
		return concurrency.getOrDefault(type, DEFAULT_TYPE_LIMIT);
	}

	/** The running jobs allowed per concurrency key of the type, or {@link Integer#MAX_VALUE} when none is set. */
	public int keyLimit(String type) {
		return concurrencyPerKey.getOrDefault(type, Integer.MAX_VALUE);
	}

	public Duration leaseOf(String type) {
		return lease.getOrDefault(type, DEFAULT_LEASE);
	}
}
