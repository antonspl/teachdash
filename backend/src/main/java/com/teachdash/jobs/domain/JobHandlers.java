package com.teachdash.jobs.domain;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Component;

/** The handlers by type; two handlers of one type stop the application at startup. */
@Component
public class JobHandlers {

	private final Map<String, JobHandler> byType = new HashMap<>();

	public JobHandlers(List<JobHandler> handlers) {
		for (JobHandler handler : handlers) {
			JobHandler previous = byType.put(handler.type(), handler);
			if (previous != null) {
				throw new IllegalStateException("Two job handlers for the type " + handler.type() + ": "
						+ previous.getClass().getName() + " and " + handler.getClass().getName());
			}
		}
	}

	public JobHandler find(String type) {
		return byType.get(type);
	}

	public Set<String> types() {
		return Set.copyOf(byType.keySet());
	}
}
