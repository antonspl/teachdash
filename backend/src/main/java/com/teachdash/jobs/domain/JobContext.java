package com.teachdash.jobs.domain;

import java.time.Duration;
import java.util.UUID;

import tools.jackson.databind.JsonNode;

public interface JobContext {

	UUID jobId();

	/** The number of this run, starting at 1. */
	int attempt();

	int maxAttempts();

	JsonNode payload();

	/** The stored progress, an empty object when none was stored. */
	JsonNode progress();

	/** Stores the progress; not null. */
	void setProgress(JsonNode progress);

	/** Moves the lease end to now plus the lease of the type. */
	void extendLease();

	/** Moves the lease end to now plus the given lease, which must be positive. */
	void extendLease(Duration lease);
}
