package com.teachdash.jobs.support;

import java.util.HashMap;
import java.util.Map;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;

/** Reads the counter jobs.finished as a change since {@link #snapshot()}, so earlier tests do not count. */
public final class JobMetrics {

	private static final String COUNTER = "jobs.finished";

	private final MeterRegistry registry;
	private Map<String, Double> baseline = Map.of();

	public JobMetrics(MeterRegistry registry) {
		this.registry = registry;
	}

	public void snapshot() {
		baseline = current();
	}

	/** The count of one series since the snapshot, 0 when there is none. */
	public double finished(String type, String outcome) {
		return series().getOrDefault(key(type, outcome), 0.0);
	}

	/** Every series that counted something since the snapshot, keyed "type/outcome". */
	public Map<String, Double> series() {
		Map<String, Double> changed = new HashMap<>();
		current().forEach((key, value) -> {
			double delta = value - baseline.getOrDefault(key, 0.0);
			if (delta != 0) {
				changed.put(key, delta);
			}
		});
		return changed;
	}

	public static String key(String type, String outcome) {
		return type + "/" + outcome;
	}

	private Map<String, Double> current() {
		Map<String, Double> values = new HashMap<>();
		for (Counter counter : registry.find(COUNTER).counters()) {
			values.put(key(counter.getId().getTag("type"), counter.getId().getTag("outcome")), counter.count());
		}
		return values;
	}
}
